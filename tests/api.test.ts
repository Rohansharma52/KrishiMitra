import { createSign, generateKeyPairSync } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import auth from "../api/auth/[action]";
import ai, { officialLink } from "../api/ai/[task]";
import farm from "../api/farm";
import feedback from "../api/feedback";
import history from "../api/history";
import mandi from "../api/mandi";
import { sql } from "../api/_lib/db";
import { extractJson } from "../api/_lib/gemini";
import type { ApiHandler, ApiRequest, ApiResponse } from "../api/_lib/http";
import { createToken, readToken } from "../api/_lib/session";

let server: Server;
let base = "";
const realFetch = globalThis.fetch;

beforeAll(async () => {
  server = createServer(async (rawReq, rawRes) => {
    const url = new URL(rawReq.url!, "http://x");
    const [, , group, name] = url.pathname.split("/");
    const req = rawReq as ApiRequest;
    const res = rawRes as ApiResponse;
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (body) => { res.end(JSON.stringify(body)); return res; };
    let body = "";
    for await (const chunk of req) body += chunk;
    req.body = body ? JSON.parse(body) : undefined;
    req.query = { ...Object.fromEntries(url.searchParams), action: name, task: name };
    const routes: Record<string, ApiHandler> = { auth, ai, farm, feedback, history, mandi };
    await routes[group](req, res);
  }).listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
afterAll(() => server.close());
afterEach(() => { globalThis.fetch = realFetch; vi.unstubAllEnvs(); });

async function call(path: string, body?: unknown, options: { cookie?: string; method?: string; headers?: Record<string, string> } = {}) {
  const response = await realFetch(`${base}/${path}`, {
    method: options.method ?? (body === undefined ? "GET" : "POST"),
    headers: { "Content-Type": "application/json", ...(options.cookie ? { cookie: options.cookie } : {}), ...options.headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "", headers: response.headers };
}
async function signIn(to: string) {
  const { data } = await call("auth/send-code", { to });
  return call("auth/verify-code", { to, code: data.devCode });
}
/** Replaces outgoing calls from the API with canned Gemini or data.gov.in replies. */
function upstream(reply: (url: string, init: RequestInit) => { status?: number; body: unknown }) {
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    const { status = 200, body } = reply(String(url), init);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return calls;
}
const gemini = (text: string, extra = {}) => ({ candidates: [{ content: { parts: [{ text: "hidden", thought: true }, { text }] }, ...extra }] });

describe("sign in", () => {
  it("accepts phone and email, and treats phone formats as one account", async () => {
    const first = await signIn("98765 43210");
    expect(first.status).toBe(200);
    expect(first.data.user.phone).toBe("9876543210");
    const again = await signIn("+91 9876543210");
    expect(again.data.user.id).toBe(first.data.user.id);
    expect((await signIn("Farmer@Example.com")).data.user.email).toBe("farmer@example.com");
  });
  it("rejects bad identifiers", async () => expect((await call("auth/send-code", { to: "12345" })).status).toBe(400));
  it("lets a code be used once", async () => {
    const { data } = await call("auth/send-code", { to: "once@example.com" });
    expect((await call("auth/verify-code", { to: "once@example.com", code: data.devCode })).status).toBe(200);
    expect((await call("auth/verify-code", { to: "once@example.com", code: data.devCode })).data.error.code).toBe("code_expired");
  });
  it("blocks guessing after five tries, even with the right code", async () => {
    const { data } = await call("auth/send-code", { to: "guess@example.com" });
    const wrong = data.devCode === "111111" ? "222222" : "111111";
    for (let i = 0; i < 5; i++) expect((await call("auth/verify-code", { to: "guess@example.com", code: wrong })).data.error.code).toBe("wrong_code");
    expect((await call("auth/verify-code", { to: "guess@example.com", code: data.devCode })).data.error.code).toBe("code_expired");
  });
  it("expires codes", async () => {
    const { data } = await call("auth/send-code", { to: "late@example.com" });
    await sql(`UPDATE otp_codes SET expires_at = now() - interval '1 second' WHERE identifier = 'late@example.com'`);
    expect((await call("auth/verify-code", { to: "late@example.com", code: data.devCode })).status).toBe(400);
  });
  it("limits how many codes one person can request", async () => {
    for (let i = 0; i < 3; i++) await call("auth/send-code", { to: "many@example.com" });
    expect((await call("auth/send-code", { to: "many@example.com" })).status).toBe(429);
  });
  it("never returns the code in production", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("SESSION_SECRET", "x");
    const { status, data } = await call("auth/send-code", { to: "prod@example.com" });
    expect(status).toBe(503);
    expect(JSON.stringify(data)).not.toMatch(/\d{6}/);
  });
  it("stores only a hash of the code", async () => {
    await sql("DELETE FROM otp_codes");
    const { data } = await call("auth/send-code", { to: "hash@example.com" });
    const rows = await sql("SELECT * FROM otp_codes");
    expect(JSON.stringify(rows)).not.toContain(data.devCode);
  });
});

describe("Google sign-in", () => {
  const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const token = (change: object = {}, key = pair.privateKey, header: object = {}) => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const text = `${encode({ alg: "RS256", kid: "k1", ...header })}.${encode({ iss: "https://accounts.google.com", aud: "our-app", exp: Date.now() / 1000 + 600, email: "Asha@Gmail.com", email_verified: true, name: "Asha", ...change })}`;
    return `${text}.${createSign("RSA-SHA256").update(text).sign(key, "base64url")}`;
  };
  const google = () => upstream(() => ({ body: { keys: [{ ...pair.publicKey.export({ format: "jwk" }), kid: "k1" }] } }));
  it("signs in with a token that Google signed for this app, and joins the email account", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "our-app");
    google();
    const first = await call("auth/google", { credential: token() });
    expect(first.data.user).toMatchObject({ email: "asha@gmail.com", name: "Asha" });
    await sql("DELETE FROM otp_codes");
    expect((await signIn("asha@gmail.com")).data.user.id).toBe(first.data.user.id);
  });
  it("refuses tokens for another app, unverified, expired, wrongly signed or unsigned", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "our-app");
    google();
    const bad = [token({ aud: "another-app" }), token({ email_verified: false }), token({ exp: 1 }), token({ iss: "https://evil.example" }), token({}, other.privateKey), token({}, pair.privateKey, { alg: "none" }), `${token().split(".").slice(0, 2).join(".")}.`, "not-a-token-at-all-really"];
    for (const credential of bad) expect((await call("auth/google", { credential })).status, credential.slice(0, 20)).toBe(401);
  });
  it("is off when no client id is set", async () => {
    google();
    expect((await call("auth/config")).data.google).toBe("");
    expect((await call("auth/google", { credential: token({ aud: "" }) })).status).toBe(401);
  });
});

describe("feedback", () => {
  it("is open to all, but only the owner can read it", async () => {
    await sql("DELETE FROM otp_codes");
    expect((await call("feedback", { about: "scan", subject: "tomato_late_blight", good: true, lang: "hi" })).status).toBe(201);
    expect((await call("feedback", { about: "words", subject: "Mandi", text: "Say bazaar", lang: "mr" })).status).toBe(201);
    expect((await call("feedback", { about: "app", lang: "hi" })).status).toBe(400);
    expect((await call("feedback")).status).toBe(401);
    vi.stubEnv("ADMIN_EMAILS", "owner@example.com");
    expect((await call("feedback", undefined, { cookie: (await signIn("nosy@example.com")).cookie })).status).toBe(403);
    const { data } = await call("feedback", undefined, { cookie: (await signIn("owner@example.com")).cookie });
    expect(data.totals.find((row: { about: string }) => row.about === "scan")).toMatchObject({ yes: 1, no: 0 });
    expect(data.notes).toEqual([expect.objectContaining({ about: "words", text: "Say bazaar" })]);
  });
});

describe("sessions", () => {
  it("rejects tampered and expired tokens", () => {
    const token = createToken("user-1");
    expect(readToken(token)).toBe("user-1");
    expect(readToken(`${Buffer.from('{"sub":"user-2","exp":9e15}').toString("base64url")}.${token.split(".")[1]}`)).toBeNull();
    expect(readToken(createToken("user-1", 0))).toBeNull();
    expect(readToken("nonsense")).toBeNull();
  });
  it("blocks writes from another site", async () => {
    expect((await call("auth/logout", {}, { headers: { origin: "https://evil.example" } })).status).toBe(403);
  });
});

describe("saved data", () => {
  const data = { crop: "wheat", soil: "loamy", method: "flood", acres: 2, sowDate: "2026-11-15", lastIrrigated: "2026-12-20", state: "Uttar Pradesh", district: "Meerut", lat: 29, lon: 77.7 };
  it("needs a session", async () => expect((await call("farm")).status).toBe(401));
  it("keeps each farmer's data separate", async () => {
    await sql("DELETE FROM otp_codes");
    const a = await signIn("a@example.com");
    const b = await signIn("b@example.com");
    expect((await call("farm", data, { cookie: a.cookie, method: "PUT" })).status).toBe(200);
    expect((await call("farm", undefined, { cookie: a.cookie })).data.farm).toEqual(data);
    expect((await call("farm", undefined, { cookie: b.cookie })).data.farm).toBeNull();
    expect((await call("farm", { ...data, acres: -1 }, { cookie: a.cookie, method: "PUT" })).status).toBe(400);
  });
  it("keeps farmer details, checks them, and lets them be changed one by one", async () => {
    await sql("DELETE FROM otp_codes");
    const { cookie, data: signed } = await signIn("details@example.com");
    expect(signed.user.profile).toBeNull();
    const profile = { gender: "female", birthYear: 1985, category: "OBC", tenure: "own", landAcres: 3, farming: "Crops", taxpayer: "no", soilTest: { ph: 7.2, n: 210, p: null, k: null } };
    expect((await call("auth/me", { name: "Asha", profile }, { cookie, method: "PATCH" })).data.user.profile).toEqual(profile);
    expect((await call("auth/me", { village: "Rampur" }, { cookie, method: "PATCH" })).data.user).toMatchObject({ village: "Rampur", profile });
    for (const bad of [{ birthYear: new Date().getFullYear() - 10 }, { landAcres: 0 }, { category: "x" }]) expect((await call("auth/me", { profile: { ...profile, ...bad } }, { cookie, method: "PATCH" })).status).toBe(400);
    // Anything that was not asked for, such as an Aadhaar number, is dropped.
    expect((await call("auth/me", { profile: { ...profile, aadhaar: "1" } }, { cookie, method: "PATCH" })).data.user.profile).toEqual(profile);
  });
  it("updates the profile and deletes the account with everything in it", async () => {
    await sql("DELETE FROM otp_codes");
    const { cookie, data: signed } = await signIn("gone@example.com");
    expect((await call("auth/me", { name: "Asha" }, { cookie, method: "PATCH" })).data.user.name).toBe("Asha");
    await call("farm", data, { cookie, method: "PUT" });
    await call("auth/me", undefined, { cookie, method: "DELETE" });
    expect((await call("auth/me", undefined, { cookie })).data.user).toBeNull();
    expect(await sql("SELECT 1 FROM farms WHERE user_id = $1", [signed.user.id])).toEqual([]);
  });
});

describe("AI", () => {
  const question = { lang: "en", messages: [{ role: "user", text: "When to sow wheat?" }] };
  it("says plainly when no key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("VITE_GEMINI_API_KEY", "");
    expect((await call("ai/chat", question)).data.error.code).toBe("ai_not_configured");
  });
  it("moves past a retired model and a used-up key, and hides thoughts", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k1,k2");
    vi.stubEnv("GEMINI_MODELS", "old,new");
    const calls = upstream((url, init) => {
      if (url.includes("/old:")) return { status: 404, body: {} };
      const key = (init.headers as Record<string, string>)["x-goog-api-key"];
      return key === "k1" ? { status: 429, body: {} } : { body: gemini("Sow in November.") };
    });
    expect((await call("ai/chat", question)).data).toEqual({ text: "Sow in November." });
    expect(calls.every((item) => !item.url.includes("k1"))).toBe(true);
  });
  it("retries without the thinking setting when a model rejects it", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    upstream((_url, init) => (String(init.body).includes("thinkingConfig") ? { status: 400, body: {} } : { body: gemini("ok") }));
    expect((await call("ai/chat", question)).data.text).toBe("ok");
  });
  it("reports quota separately", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    upstream(() => ({ status: 429, body: {} }));
    expect((await call("ai/chat", question)).data.error.code).toBe("ai_quota");
  });
  it("saves chat history for signed-in farmers", async () => {
    await sql("DELETE FROM otp_codes");
    const { cookie } = await signIn("chat@example.com");
    vi.stubEnv("GEMINI_API_KEY", "k");
    upstream(() => ({ body: gemini("Answer") }));
    await call("ai/chat", question, { cookie });
    expect((await call("history", undefined, { cookie })).data.messages.map((m: { text: string }) => m.text)).toEqual(["When to sow wheat?", "Answer"]);
  });
  it("refuses scheme lists that no search result supports", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    const ask = { lang: "en", state: "Punjab", category: "General", farmerType: "Crops", landAcres: 2 };
    const list = '[{"name":"A","link":"https://agri.punjab.gov.in/x"},{"name":"B","link":"https://fake.example/gov.in"}]';
    upstream(() => ({ body: gemini(list) }));
    expect((await call("ai/schemes", ask)).data.error.code).toBe("no_sources");
    upstream(() => ({ body: gemini("Here:\n```json\n" + list + "\n```", { groundingMetadata: { groundingChunks: [{ web: { uri: "https://x", title: "punjab.gov.in" } }] } }) }));
    const { data } = await call("ai/schemes", ask);
    expect(data.schemes.map((s: { link: string }) => s.link)).toEqual(["https://agri.punjab.gov.in/x", ""]);
  });
  it("links only to government sites", () => {
    expect(officialLink("https://pmkisan.gov.in/")).toBe("https://pmkisan.gov.in/");
    for (const bad of ["http://pmkisan.gov.in", "https://pmkisan-gov.in", "https://gov.in.evil.com", "javascript:alert(1)", ""]) expect(officialLink(bad)).toBe("");
  });
  it("reads JSON wrapped in prose", () => {
    expect(extractJson('Sure! {"a":[1]} Hope [this] helps')).toEqual({ a: [1] });
    expect(() => extractJson("no json")).toThrow();
  });
});

describe("AI allowance", () => {
  const finding = { status: "problem", crop: "Soybean", name: "Leaf spot", cause: "bacteria", severity: "low", certainty: "medium", summary: "s", signs: [], actions: [], prevention: [], alternatives: [{ name: "Rust", tell: "Rub the leaf" }] };
  it("answers the same photo from the store instead of asking again", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    const calls = upstream(() => ({ body: gemini(JSON.stringify(finding)) }));
    const first = await call("ai/diagnose", { lang: "en", image: "AAAA" });
    const second = await call("ai/diagnose", { lang: "en", image: "AAAA" });
    expect(first.data.alternatives).toEqual(finding.alternatives);
    expect(second.data).toEqual(first.data);
    expect(calls).toHaveLength(1);
    await call("ai/diagnose", { lang: "en", image: "BBBB" });
    expect(calls).toHaveLength(2);
  });
  it("translates a sentence once for everybody", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    const asked: string[][] = [];
    upstream((_url, init) => {
      const texts = JSON.parse(JSON.parse(String(init.body)).contents[0].parts[0].text) as string[];
      asked.push(texts);
      return { body: gemini(JSON.stringify(texts.map((text) => `mr:${text}`))) };
    });
    expect((await call("ai/translate", { lang: "mr", texts: ["One", "Two"] })).data.texts).toEqual(["mr:One", "mr:Two"]);
    expect((await call("ai/translate", { lang: "mr", texts: ["Two", "Three", "One"] })).data.texts).toEqual(["mr:Two", "mr:Three", "mr:One"]);
    expect(asked).toEqual([["One", "Two"], ["Three"]]);
  });
  it("stops one visitor at the daily share without stopping others", async () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    upstream(() => ({ body: gemini("ok") }));
    const ask = { lang: "en", messages: [{ role: "user", text: "Hello" }] };
    const { cookie } = await call("ai/chat", ask);
    expect(cookie).toMatch(/^km_guest=/);
    await sql("UPDATE ai_usage SET used = 30 WHERE who LIKE 'guest:%'");
    const stopped = await call("ai/chat", ask, { cookie });
    expect([stopped.status, stopped.data.error.code]).toEqual([429, "daily_limit"]);
    expect((await call("ai/chat", ask)).status).toBe(200);
    // A made-up cookie is not trusted, so it cannot be used to spend somebody else's share.
    expect((await call("ai/chat", ask, { cookie: "km_guest=someone.else" })).cookie).toMatch(/^km_guest=/);
  });
});

describe("checks made on the phone", () => {
  const scan = { by: "phone", crop: "tomato", guesses: [{ id: "tomato_late_blight", share: 0.94 }], sure: true };
  it("are saved for signed-in farmers only, and only in the expected form", async () => {
    await sql("DELETE FROM otp_codes");
    expect((await call("history", scan)).status).toBe(401);
    const { cookie } = await signIn("scan@example.com");
    expect((await call("history", scan, { cookie })).status).toBe(201);
    expect((await call("history", { ...scan, guesses: [{ id: "<b>x</b>", share: 1 }] }, { cookie })).status).toBe(400);
    expect((await call("history", undefined, { cookie })).data.scans.map((item: { result: unknown }) => item.result)).toEqual([scan]);
  });
});

describe("mandi", () => {
  it("passes filters on, cleans rows and lets the CDN cache them", async () => {
    const calls = upstream(() => ({ body: { total: 2, records: [{ state: "Chattisgarh", district: "Surajpur", market: "Surajpur APMC", commodity: "Sugarcane", variety: "x", arrival_date: "28/12/2026", min_price: 430, max_price: 430, modal_price: 430 }, {}] } }));
    const { data, headers } = await call("mandi?state=Chhattisgarh");
    expect(new URL(calls[0].url).searchParams.get("filters[state.keyword]")).toBe("Chattisgarh");
    expect(data.records).toHaveLength(1);
    expect(headers.get("cache-control")).toContain("s-maxage=900");
  });
  it("reports an outage instead of making up prices", async () => {
    upstream(() => ({ status: 500, body: {} }));
    const { status, headers } = await call("mandi?state=Punjab");
    expect(status).toBe(502);
    expect(headers.get("cache-control")).toBe("no-store");
  });
});
