// A stand-in for Resend's sending interface, for browser tests on this computer only. It keeps the emails it is given
// so tests can read them, and can be told to fail, to test what happens when email is down. Nothing is delivered.
//
// Start: node tests/stand-in/email-server.mjs

import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

export const port = 54397;
const key = "stand-in-only-email-key";
let emails = [], failNext = 0;

const send = (response, status, body) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(body)); };

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const url = new URL(request.url, "http://stand-in");
  if (url.pathname === "/__reset") { emails = []; failNext = 0; return send(response, 200, {}); }
  if (url.pathname === "/__emails") return send(response, 200, emails);
  if (url.pathname === "/__fail") { failNext = Number(url.searchParams.get("count") ?? 1); return send(response, 200, {}); }
  if (url.pathname !== "/emails" || request.method !== "POST") return send(response, 404, { name: "not_found", message: "Not found" });
  if (request.headers.authorization !== `Bearer ${key}`) return send(response, 401, { name: "validation_error", message: "API key is invalid" });
  if (failNext > 0) { failNext -= 1; return send(response, 503, { name: "service_unavailable", message: "Stand-in outage" }); }
  const body = JSON.parse(Buffer.concat(chunks).toString());
  for (const field of ["from", "to", "subject", "text"]) if (!body[field]) return send(response, 422, { name: "missing_required_field", message: `Missing ${field}` });
  const idempotency = request.headers["idempotency-key"];
  const earlier = idempotency && emails.find((email) => email.idempotencyKey === idempotency);
  if (earlier) return send(response, 200, { id: earlier.id });
  const id = randomUUID();
  emails.push({ id, idempotencyKey: idempotency ?? null, ...body });
  send(response, 200, { id });
}).listen(port, "127.0.0.1", () => console.log(`Email stand-in on http://127.0.0.1:${port}`));
