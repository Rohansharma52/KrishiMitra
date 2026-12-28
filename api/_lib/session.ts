import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { ApiError, isProduction, type ApiRequest, type ApiResponse } from "./http.js";
import { sql } from "./db.js";

const COOKIE = "km_session";
const MAX_AGE_S = 60 * 60 * 24 * 30;

export function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured) return configured;
  // The connection string is itself a secret, so one derived from it is safe
  // and means a deployment needs one less setting.
  const database = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (database) return createHash("sha256").update(`session:${database}`).digest("hex");
  if (isProduction()) throw new ApiError(503, "no_secret", "Accounts are not available on this server yet");
  return "local-development-only";
}

const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createToken(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp: now + MAX_AGE_S * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readToken(token: string, now = Date.now()): string | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return null;
  try {
    const { sub, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof sub === "string" && exp > now ? sub : null;
  } catch {
    return null;
  }
}

function writeCookie(res: ApiResponse, value: string, maxAge: number) {
  const secure = isProduction() ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}
const GUEST = "km_guest";
const readCookie = (req: ApiRequest, name: string) => new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(String(req.headers.cookie ?? ""))?.[1] ?? "";

/** A random, signed number for a visitor without an account. It only counts AI calls and says nothing about the person. */
export function guestId(req: ApiRequest, res: ApiResponse): string {
  const [id, signature] = readCookie(req, GUEST).split(".");
  if (id && signature && safeEqual(signature, sign(id))) return id;
  const fresh = randomUUID();
  res.setHeader("Set-Cookie", `${GUEST}=${fresh}.${sign(fresh)}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_S}${isProduction() ? "; Secure" : ""}`);
  return fresh;
}

export const startSession = (res: ApiResponse, userId: string) => writeCookie(res, createToken(userId), MAX_AGE_S);
export const endSession = (res: ApiResponse) => writeCookie(res, "", 0);

export interface User extends Record<string, unknown> {
  id: string;
  phone: string | null;
  email: string | null;
  name: string;
  state: string;
  district: string;
  village: string;
  lang: string;
  profile: unknown;
}
export const USER_COLUMNS = "id, phone, email, name, state, district, village, lang, profile";

export async function currentUser(req: ApiRequest): Promise<User | null> {
  const match = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!match) return null;
  const id = readToken(match[1]);
  if (!id) return null;
  const [user] = await sql<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  return user ?? null;
}

export async function requireUser(req: ApiRequest): Promise<User> {
  const user = await currentUser(req);
  if (!user) throw new ApiError(401, "signed_out", "Please sign in first");
  return user;
}
