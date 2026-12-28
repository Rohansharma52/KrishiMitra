import { createPublicKey, verify } from "node:crypto";
import { ApiError } from "./http.js";

export const googleClientId = () => process.env.GOOGLE_CLIENT_ID?.trim() || "";

interface Key { kid: string; kty: string; n: string; e: string }
let keys: { list: Key[]; until: number } | null = null;

async function keyFor(kid: string): Promise<Key> {
  if (!keys || keys.until < Date.now() || !keys.list.some((key) => key.kid === kid)) {
    const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", { signal: AbortSignal.timeout(8_000) }).catch(() => null);
    if (!response?.ok) throw new ApiError(502, "google_unreachable", "Google sign-in is not answering. Please try again.");
    keys = { list: ((await response.json()) as { keys: Key[] }).keys, until: Date.now() + 3_600_000 };
  }
  const key = keys.list.find((item) => item.kid === kid);
  if (!key) throw refused();
  return key;
}
const refused = () => new ApiError(401, "google_refused", "Google sign-in did not work. Please try again.");
const part = (text: string) => JSON.parse(Buffer.from(text, "base64url").toString());

/** Checks that Google signed this token, for this app, just now, and returns the verified email address. */
export async function googleEmail(token: string, now = Date.now()): Promise<{ email: string; name: string }> {
  const pieces = token.split(".");
  let head, body;
  try { [head, body] = [part(pieces[0]), part(pieces[1])]; } catch { throw refused(); }
  if (pieces.length !== 3 || head.alg !== "RS256") throw refused();
  const key = createPublicKey({ key: { ...(await keyFor(String(head.kid))) }, format: "jwk" });
  if (!verify("RSA-SHA256", Buffer.from(`${pieces[0]}.${pieces[1]}`), key, Buffer.from(pieces[2], "base64url"))) throw refused();
  const issued = ["https://accounts.google.com", "accounts.google.com"].includes(body.iss);
  if (!issued || !googleClientId() || body.aud !== googleClientId() || !(body.exp * 1000 > now) || body.email_verified !== true) throw refused();
  return { email: String(body.email).toLowerCase(), name: String(body.name ?? "").slice(0, 80) };
}
