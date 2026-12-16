// A stand-in for Anthropic's Messages API, for browser tests on this computer only. It speaks the real streaming
// format, so the website's own code and Anthropic's library are tested as they are, but its replies are scripted:
// it is not an AI and is never used by the website itself. Real conversations are tested with the quality tests in
// AI_AGENT_SPECIFICATION.md §11, which need an Anthropic account and an approved budget.
//
// Start: node tests/stand-in/anthropic-server.mjs

import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

export const port = 54398;
const key = "stand-in-only-key";
let requests = [];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const textOf = (message) => (typeof message.content === "string" ? message.content
  : message.content.filter((block) => block.type === "text").map((block) => block.text).join(""));

/** Problems a real API would reject, so the tests fail if the website sends a malformed conversation. */
function check(body, first) {
  const problems = [];
  const { messages } = body;
  if (!Array.isArray(messages) || messages.length === 0 || messages[0].role !== "user") problems.push("must start with a user message");
  messages.forEach((message, index) => {
    if (index > 0 && message.role === messages[index - 1].role) problems.push(`two ${message.role} messages in a row at ${index}`);
    if (message.role !== "assistant" || typeof message.content === "string") return;
    const asked = message.content.filter((block) => block.type === "tool_use").map((block) => block.id);
    const next = messages[index + 1];
    const answered = next && Array.isArray(next.content) ? next.content.filter((block) => block.type === "tool_result").map((block) => block.tool_use_id) : [];
    if (asked.length && JSON.stringify(asked) !== JSON.stringify(answered)) problems.push(`tool requests at ${index} not answered in order`);
  });
  if (first && (JSON.stringify(first.system) !== JSON.stringify(body.system) || JSON.stringify(first.tools) !== JSON.stringify(body.tools))) {
    problems.push("system prompt or tools changed between requests, which defeats caching");
  }
  return problems;
}

function lastSearch(messages) {
  for (const message of [...messages].reverse()) {
    if (!Array.isArray(message.content)) continue;
    for (const block of message.content) {
      if (block.type !== "tool_result") continue;
      try { const result = JSON.parse(block.content); if (Array.isArray(result.homes)) return result; } catch { /* not JSON */ }
    }
  }
  return null;
}

/** The scripted reply: text, a tool request, or a refusal. */
function script(messages) {
  const last = messages.at(-1);
  const results = Array.isArray(last.content) ? last.content.filter((block) => block.type === "tool_result") : [];
  if (results.length) {
    const tool = messages.at(-2).content.find((block) => block.type === "tool_use" && block.id === results[0].tool_use_id);
    const result = JSON.parse(results[0].content);
    if (tool.name === "search_properties") {
      if (result.total_found === 0) return { text: `No homes match that search right now. Removing the ${result.would_find_homes_without?.[0]?.filter ?? "location"} filter would show more.` };
      return { text: `I found ${result.total_found} ${result.total_found === 1 ? "home" : "homes"} for sale. The newest is ${result.homes[0].title}. Would you like to set a budget?` };
    }
    if (result.rentals_on_this_website) return { text: "This website lists homes for sale only, so there are no rentals to show here. I can ask the agent to follow up with you about renting." };
    if (result.status === "waiting_for_visitor") return { text: "I've prepared a form below. Please check your details and press Confirm. Nothing is sent until you do." };
    return { text: "That listing is not available." };
  }
  const said = textOf(last).toLowerCase();
  if (said.includes("refusal test")) return { refuse: true };
  if (said.includes("oshawa")) return { tool: { name: "search_properties", input: { location: "oshawa" } } };
  if (said.includes("looking to rent")) return { tool: { name: "qualify_tenant", input: { location: "oshawa", min_bedrooms: 2, move_in: "March" } } };
  if (said.includes("speak with an agent")) return { tool: { name: "save_lead", input: { lead_type: "rental", summary: "Looking to rent a 2-bedroom in Oshawa from March; asked to speak with the agent.", callback_requested: true } } };
  if (said.includes("contact me")) return { tool: { name: "save_lead", input: { lead_type: "buyer", summary: "Looking for a home in Oshawa and asked to be contacted." } } };
  if (said.includes("saturday")) {
    const found = lastSearch(messages);
    return found?.homes[0] ? { tool: { name: "request_viewing", input: { listing_id: found.homes[0].listing_id, preferred_times: "Saturday morning" } } } : { text: "Which home would you like to see?" };
  }
  return { text: "I'm Ahmadi AI, an AI assistant. I can search the homes listed on this website and help you contact the agent." };
}

async function reply(response, body) {
  const plan = script(body.messages);
  const send = (type, data) => response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "request-id": `req_${randomUUID()}` });
  send("message_start", { message: { id: `msg_${randomUUID()}`, type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null,
    usage: { input_tokens: Math.ceil(JSON.stringify(body).length / 4), output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } } });
  let output = 0;
  if (plan.text || plan.refuse) {
    const words = plan.text ?? "I can help with";
    send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    for (let at = 0; at < words.length; at += 14) {
      send("content_block_delta", { index: 0, delta: { type: "text_delta", text: words.slice(at, at + 14) } });
      output += 3;
      await wait(25);
    }
    send("content_block_stop", { index: 0 });
  }
  if (plan.tool) {
    const json = JSON.stringify(plan.tool.input);
    send("content_block_start", { index: 0, content_block: { type: "tool_use", id: `toolu_${randomUUID().replaceAll("-", "")}`, name: plan.tool.name, input: {} } });
    for (let at = 0; at < json.length; at += 10) send("content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: json.slice(at, at + 10) } });
    send("content_block_stop", { index: 0 });
    output += 20;
  }
  const stop = plan.refuse ? "refusal" : plan.tool ? "tool_use" : "end_turn";
  send("message_delta", { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: output } });
  send("message_stop", {});
  response.end();
}

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const path = new URL(request.url, "http://stand-in").pathname;
  try {
    if (path === "/__reset") { requests = []; return response.end("{}"); }
    if (path === "/__requests") { response.setHeader("content-type", "application/json"); return response.end(JSON.stringify(requests)); }
    if (path !== "/v1/messages" || request.method !== "POST") { response.writeHead(404); return response.end(); }
    if (request.headers["x-api-key"] !== key && request.headers.authorization !== `Bearer ${key}`) {
      response.writeHead(401, { "content-type": "application/json" });
      return response.end(JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }));
    }
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const problems = check(body, requests[0]);
    requests.push({ ...body, problems });
    if (problems.length) {
      response.writeHead(400, { "content-type": "application/json" });
      return response.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: problems.join("; ") } }));
    }
    await reply(response, body);
  } catch (error) {
    response.writeHead(500);
    response.end(String(error));
  }
}).listen(port, "127.0.0.1", () => console.log(`Anthropic stand-in on http://127.0.0.1:${port}`));
