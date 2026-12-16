// A stand-in for the parts of Supabase the website uses: login with authenticator codes, database calls, and
// photograph storage. For browser tests on this computer only. It runs the project's real migrations in PGlite, so
// every access rule is the real one; only the login service and file storage are imitations.
//
// Start: node tests/stand-in/supabase-server.mjs

import { createHmac, createSign, createVerify, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { as, freshDatabase } from "../database/harness.ts";
import { accounts, standIn, standInPassword } from "./accounts.ts";
import { codeMatches, newSecret } from "./totp.ts";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const kid = randomUUID();
const jwk = { ...publicKey.export({ format: "jwk" }), kid, alg: "ES256", use: "sig", key_ops: ["verify"] };
const signingSecret = randomBytes(32);
const issuer = `${standIn.url}/auth/v1`;

let db, users, refreshTokens, challenges, emailTokens, files, outbox;

async function reset() {
  await db?.close();
  db = await freshDatabase();
  users = new Map();
  refreshTokens = new Map();
  challenges = new Map();
  emailTokens = new Map();
  files = new Map();
  outbox = [];
  for (const account of Object.values(accounts)) {
    users.set(account.id, {
      id: account.id, email: account.email, password: standInPassword, banned: false,
      factors: account.secret ? [{ id: randomUUID(), factor_type: "totp", friendly_name: "Authenticator app", status: "verified", secret: account.secret }] : [],
    });
    if (account.role) {
      await db.query("insert into public.admin_users (user_id, display_name, role, is_active) values ($1, $2, $3, $4)",
        [account.id, account.name, account.role, account.active]);
    }
  }
}

// ---------------------------------------------------------------- tokens
const b64 = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");

function sign(claims) {
  const head = b64({ alg: "ES256", typ: "JWT", kid });
  const body = b64(claims);
  const signature = createSign("SHA256").update(`${head}.${body}`).sign({ key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${signature.toString("base64url")}`;
}

function verify(token) {
  const [head, body, signature] = token.split(".");
  if (!head || !body || !signature) return null;
  try {
    const header = JSON.parse(Buffer.from(head, "base64url").toString());
    if (header.kid !== kid) return null;
    const ok = createVerify("SHA256").update(`${head}.${body}`).verify({ key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"));
    if (!ok) return null;
    const claims = JSON.parse(Buffer.from(body, "base64url").toString());
    return claims.exp * 1000 > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

const publicUser = (user) => ({
  id: user.id, aud: "authenticated", role: "authenticated", email: user.email, email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z", is_anonymous: false, banned_until: user.banned ? "3026-01-01T00:00:00Z" : undefined,
  factors: user.factors.map((factor) => ({ id: factor.id, factor_type: factor.factor_type, friendly_name: factor.friendly_name, status: factor.status, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" })),
});

function session(user, aal, sessionId = randomUUID()) {
  const now = Math.floor(Date.now() / 1000);
  const access_token = sign({
    iss: issuer, sub: user.id, aud: "authenticated", exp: now + 3600, iat: now, email: user.email, role: "authenticated",
    aal, amr: [{ method: aal === "aal2" ? "totp" : "password", timestamp: now }], session_id: sessionId, is_anonymous: false,
  });
  const refresh_token = randomBytes(16).toString("hex");
  refreshTokens.set(refresh_token, { userId: user.id, aal, sessionId });
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: now + 3600, refresh_token, user: publicUser(user) };
}

// ---------------------------------------------------------------- who is calling
function caller(request) {
  const bearer = (request.headers.authorization ?? "").replace(/^Bearer /, "");
  const claims = bearer.includes(".") ? verify(bearer) : null;
  if (claims) return { who: { role: "authenticated", user: claims.sub, mfa: claims.aal === "aal2" }, claims };
  const key = request.headers.apikey ?? bearer;
  if (key === standIn.secretKey) return { who: { role: "service_role" } };
  if (key === standIn.publishableKey) return { who: { role: "anon" } };
  return null;
}

// ---------------------------------------------------------------- HTTP
const send = (response, status, body, headers = {}) => {
  if (body instanceof Buffer) {
    response.writeHead(status, headers);
    return response.end(body);
  }
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(body === undefined ? "" : JSON.stringify(body));
};
const authError = (response, status, code, message) => send(response, status, { code: status, error_code: code, msg: message });

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function handleAuth(request, response, path, url, body) {
  const json = body.length && request.headers["content-type"]?.includes("json") ? JSON.parse(body.toString()) : {};
  const call = caller(request);

  if (path === "/.well-known/jwks.json") return send(response, 200, { keys: [jwk] });
  if (path === "/token" && url.searchParams.get("grant_type") === "password") {
    const user = [...users.values()].find((u) => u.email === String(json.email).toLowerCase());
    if (!user || user.password !== json.password) return authError(response, 400, "invalid_credentials", "Invalid login credentials");
    if (user.banned) return authError(response, 400, "user_banned", "User is banned");
    return send(response, 200, session(user, "aal1"));
  }
  if (path === "/token" && url.searchParams.get("grant_type") === "refresh_token") {
    const saved = refreshTokens.get(json.refresh_token);
    const user = saved && users.get(saved.userId);
    if (!saved || !user || user.banned) return authError(response, 400, "refresh_token_not_found", "Invalid Refresh Token");
    refreshTokens.delete(json.refresh_token);
    return send(response, 200, session(user, saved.aal, saved.sessionId));
  }
  if (path === "/recover") {
    const user = [...users.values()].find((u) => u.email === String(json.email).toLowerCase());
    if (user) {
      const tokenHash = randomBytes(20).toString("hex");
      emailTokens.set(tokenHash, { userId: user.id, type: "recovery" });
      outbox.push({ to: user.email, type: "recovery", tokenHash, redirectTo: url.searchParams.get("redirect_to") });
    }
    return send(response, 200, {});
  }
  if (path === "/verify" && request.method === "POST") {
    const saved = emailTokens.get(json.token_hash);
    if (!saved || saved.type !== json.type) return authError(response, 403, "otp_expired", "Email link is invalid or has expired");
    emailTokens.delete(json.token_hash);
    return send(response, 200, session(users.get(saved.userId), "aal1"));
  }

  // Everything below needs a login, or the secret key for the admin routes.
  if (path.startsWith("/admin/") || path === "/invite") {
    if (call?.who.role !== "service_role") return authError(response, 403, "not_admin", "User not allowed");
    if (path === "/invite") {
      const email = String(json.email).toLowerCase();
      if ([...users.values()].some((u) => u.email === email)) return authError(response, 422, "email_exists", "A user with this email address has already been registered");
      const user = { id: randomUUID(), email, password: null, banned: false, factors: [] };
      users.set(user.id, user);
      const tokenHash = randomBytes(20).toString("hex");
      emailTokens.set(tokenHash, { userId: user.id, type: "invite" });
      outbox.push({ to: email, type: "invite", tokenHash, redirectTo: url.searchParams.get("redirect_to") });
      return send(response, 200, publicUser(user));
    }
    const user = users.get(path.split("/")[3] ?? "");
    if (!user) return authError(response, 404, "user_not_found", "User not found");
    if (request.method === "DELETE") { users.delete(user.id); return send(response, 200, {}); }
    if (request.method === "PUT") { user.banned = json.ban_duration && json.ban_duration !== "none"; return send(response, 200, publicUser(user)); }
  }

  const user = call?.claims && users.get(call.claims.sub);
  if (!user) return authError(response, 401, "no_authorization", "This endpoint requires a valid Bearer token");
  if (path === "/user" && request.method === "GET") return send(response, 200, publicUser(user));
  if (path === "/user" && request.method === "PUT") {
    if (json.password) {
      if (user.factors.some((f) => f.status === "verified") && call.claims.aal !== "aal2") {
        return authError(response, 401, "insufficient_aal", "AAL2 session is required to update email or password when MFA is enabled.");
      }
      if (json.password === user.password) return authError(response, 422, "same_password", "New password should be different from the old password.");
      user.password = json.password;
    }
    return send(response, 200, publicUser(user));
  }
  if (path === "/logout") {
    for (const [token, saved] of refreshTokens) if (saved.sessionId === call.claims.session_id) refreshTokens.delete(token);
    return send(response, 204);
  }
  if (path === "/factors" && request.method === "POST") {
    const factor = { id: randomUUID(), factor_type: "totp", friendly_name: json.friendly_name, status: "unverified", secret: newSecret() };
    user.factors.push(factor);
    const uri = `otpauth://totp/${encodeURIComponent(json.issuer)}:${encodeURIComponent(user.email)}?secret=${factor.secret}&issuer=${encodeURIComponent(json.issuer)}`;
    const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><rect x="2" y="2" width="6" height="6"/></svg>`;
    return send(response, 200, { id: factor.id, type: "totp", friendly_name: factor.friendly_name, totp: { qr_code: qr, secret: factor.secret, uri } });
  }
  const factorMatch = /^\/factors\/([^/]+)(\/challenge|\/verify)?$/.exec(path);
  const factor = factorMatch && user.factors.find((f) => f.id === factorMatch[1]);
  if (factorMatch && !factor) return authError(response, 404, "mfa_factor_not_found", "Factor not found");
  if (factor && request.method === "DELETE") {
    user.factors = user.factors.filter((f) => f.id !== factor.id);
    return send(response, 200, { id: factor.id });
  }
  if (factor && factorMatch[2] === "/challenge") {
    const id = randomUUID();
    challenges.set(id, { factorId: factor.id, expires: Date.now() + 300_000 });
    return send(response, 200, { id, type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 });
  }
  if (factor && factorMatch[2] === "/verify") {
    const challenge = challenges.get(json.challenge_id);
    challenges.delete(json.challenge_id);
    if (!challenge || challenge.factorId !== factor.id || challenge.expires < Date.now()) return authError(response, 422, "mfa_challenge_expired", "Challenge expired");
    if (!codeMatches(factor.secret, String(json.code))) return authError(response, 422, "mfa_verification_failed", "Invalid TOTP code entered");
    factor.status = "verified";
    for (const [token, saved] of refreshTokens) if (saved.sessionId === call.claims.session_id) refreshTokens.delete(token);
    return send(response, 200, session(user, "aal2", call.claims.session_id));
  }
  return authError(response, 404, "not_found", `No stand-in for ${request.method} ${path}`);
}

const statusFor = { P0001: 400, P0002: 400, 42501: 403, 42883: 404, 23505: 409, 23503: 409, 23514: 400 };

// The simple table reads that scripts/check-database.mjs makes. Runs under the caller's real database rules.
async function handleRead(response, call, table, query) {
  const word = /^[a-z_]+$/, columns = query.get("select") ?? "*", filters = [], values = [];
  for (const [key, value] of query) {
    if (key === "select" || key === "limit") continue;
    if (!word.test(key) || !value.startsWith("eq.")) return send(response, 400, { code: "PGRST100", message: "Unsupported filter" });
    values.push(value.slice(3));
    filters.push(`${key} = $${values.length}`);
  }
  if (columns !== "*" && !columns.split(",").every((column) => word.test(column))) return send(response, 400, { code: "PGRST100", message: "Unsupported columns" });
  const from = `from public.${table}${filters.length ? ` where ${filters.join(" and ")}` : ""}`;
  try {
    const rows = await as(db, call.who, `select ${columns} ${from} limit ${Number(query.get("limit") ?? 1000)}`, values);
    const [total] = await as(db, call.who, `select count(*)::int as n ${from}`, values);
    return send(response, 200, rows, { "content-range": `0-${Math.max(rows.length - 1, 0)}/${total.n}` });
  } catch (error) {
    return send(response, statusFor[error.code] ?? 400, { code: error.code ?? "PGRST000", message: error.message, details: null, hint: null });
  }
}

async function handleRest(request, response, path, body, query) {
  const call = caller(request);
  const table = /^\/([a-z_]+)$/.exec(path)?.[1];
  if (call && table && request.method === "GET") return handleRead(response, call, table, query);
  const name = /^\/rpc\/([a-z_]+)$/.exec(path)?.[1];
  if (!call || !name) return send(response, 404, { code: "PGRST202", message: "Not found" });
  const args = body.length ? JSON.parse(body.toString()) : {};
  const names = Object.keys(args);
  const values = names.map((key) => { const v = args[key]; return v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v; });
  try {
    const [row] = await as(db, call.who, `select public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(", ")}) as result`, values, true);
    return send(response, 200, row?.result ?? null);
  } catch (error) {
    return send(response, statusFor[error.code] ?? 400, { code: error.code ?? "PGRST000", message: error.message, details: null, hint: null });
  }
}

const signature = (bucket, name) => createHmac("sha256", signingSecret).update(`${bucket}/${name}`).digest("hex");

async function canSee(who, bucket, name) {
  const rows = await as(db, who, "select 1 from storage.objects where bucket_id = $1 and name = $2", [bucket, name]);
  return rows.length > 0;
}

async function handleStorage(request, response, path, url, body) {
  const bucketName = /^\/bucket\/([a-z-]+)$/.exec(path)?.[1];
  if (bucketName && request.method === "GET") {
    const who = caller(request)?.who;
    const [found] = who ? await as(db, who, "select id, name, public from storage.buckets where id = $1", [bucketName]) : [];
    return found ? send(response, 200, found) : send(response, 400, { statusCode: "404", error: "not_found", message: "Bucket not found" });
  }
  const signed = /^\/object\/sign\/([^/]+)\/(.+)$/.exec(path);
  if (signed && request.method === "GET") {
    const [, bucket, name] = signed;
    const file = files.get(`${bucket}/${decodeURIComponent(name)}`);
    if (!file || url.searchParams.get("token") !== signature(bucket, decodeURIComponent(name))) return send(response, 400, { statusCode: "400", error: "InvalidSignature", message: "Invalid signature" });
    return send(response, 200, file.bytes, { "content-type": file.type });
  }
  const call = caller(request);
  if (!call) return send(response, 400, { statusCode: "403", error: "Unauthorized", message: "Missing key" });
  const signRequest = /^\/object\/sign\/([^/]+)$/.exec(path);
  if (signRequest) {
    const { paths } = JSON.parse(body.toString());
    const answers = [];
    for (const name of paths) {
      answers.push(await canSee(call.who, signRequest[1], name)
        ? { path: name, signedURL: `/object/sign/${signRequest[1]}/${name}?token=${signature(signRequest[1], name)}`, error: null }
        : { path: name, signedURL: null, error: "Either the object does not exist or you do not have access to it" });
    }
    return send(response, 200, answers);
  }
  const removal = /^\/object\/([^/]+)$/.exec(path);
  if (removal && request.method === "DELETE") {
    const { prefixes } = JSON.parse(body.toString());
    const removed = await as(db, call.who, "delete from storage.objects where bucket_id = $1 and name = any($2) returning name", [removal[1], prefixes], true);
    for (const { name } of removed) files.delete(`${removal[1]}/${name}`);
    return send(response, 200, removed);
  }
  const object = /^\/object\/([^/]+)\/(.+)$/.exec(path);
  if (!object) return send(response, 404, { statusCode: "404", error: "not_found", message: "Not found" });
  const [, bucket, name] = object;
  if (request.method === "GET") {
    const file = files.get(`${bucket}/${name}`);
    if (!file || !(await canSee(call.who, bucket, name))) return send(response, 400, { statusCode: "404", error: "not_found", message: "Object not found" });
    return send(response, 200, file.bytes, { "content-type": file.type });
  }
  if (request.method === "POST") {
    const [limits] = await as(db, { role: "service_role" }, "select allowed_mime_types, file_size_limit from storage.buckets where id = $1", [bucket]);
    const type = request.headers["content-type"];
    if (!limits || !limits.allowed_mime_types.includes(type) || body.length > limits.file_size_limit) {
      return send(response, 400, { statusCode: "415", error: "invalid_mime_type", message: "This file is not allowed in this bucket" });
    }
    try {
      await as(db, call.who, "insert into storage.objects (bucket_id, name, owner) values ($1, $2, $3)", [bucket, name, call.claims?.sub ?? null], true);
    } catch (error) {
      return send(response, 400, { statusCode: "403", error: "Unauthorized", message: error.message });
    }
    files.set(`${bucket}/${name}`, { bytes: body, type });
    return send(response, 200, { Key: `${bucket}/${name}`, Id: randomUUID() });
  }
  return send(response, 405, { statusCode: "405", error: "method_not_allowed", message: "Method not allowed" });
}

// Test controls: reset everything, read sent emails, run SQL as the database owner, look at a stored file.
async function handleControl(request, response, path, url, body) {
  if (path === "/__reset") { await reset(); return send(response, 200, { ok: true }); }
  if (path === "/__outbox") return send(response, 200, outbox);
  if (path === "/__sql") {
    const { sql, params = [] } = JSON.parse(body.toString());
    return send(response, 200, (await db.query(sql, params)).rows);
  }
  if (path === "/__file") {
    const file = files.get(url.searchParams.get("key") ?? "");
    return file ? send(response, 200, file.bytes, { "content-type": file.type }) : send(response, 404, {});
  }
  return send(response, 404, {});
}

await reset();
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, standIn.url);
    const body = await readBody(request);
    const path = decodeURIComponent(url.pathname);
    if (path === "/auth/v1/settings") return send(response, 200, { disable_signup: true });
    if (path.startsWith("/auth/v1")) return await handleAuth(request, response, path.slice(8), url, body);
    if (path.startsWith("/rest/v1")) return await handleRest(request, response, path.slice(8), body, url.searchParams);
    if (path.startsWith("/storage/v1")) return await handleStorage(request, response, path.slice(11), url, body);
    if (path.startsWith("/__")) return await handleControl(request, response, path, url, body);
    return send(response, 404, {});
  } catch (error) {
    console.error(error);
    return send(response, 500, { message: "Stand-in failure" });
  }
}).listen(Number(process.env.STAND_IN_PORT ?? standIn.port), "127.0.0.1", () => console.log(`Supabase stand-in on ${standIn.url}`));
