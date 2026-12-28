import { createHmac, randomInt } from "node:crypto";
import { z } from "zod";
import { hasDatabase, sql } from "../_lib/db.js";
import { channels, sendEmail, sendSms } from "../_lib/delivery.js";
import { googleClientId, googleEmail } from "../_lib/google.js";
import { ApiError, clientIp, handler, isProduction, param, type ApiHandler } from "../_lib/http.js";
import { rateLimit } from "../_lib/rateLimit.js";
import { USER_COLUMNS, currentUser, endSession, requireUser, safeEqual, secret, startSession, type User } from "../_lib/session.js";
import { parse } from "../_lib/validate.js";

const CODE_MINUTES = 5;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_ID = 3; // per 10 minutes
const MAX_CODES_PER_IP = 15; // per hour

const identifier = z.string().trim().toLowerCase().max(200).transform((value, ctx) => {
  const digits = value.replace(/[\s()+-]/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
  if (/^[6-9]\d{9}$/.test(digits)) return { kind: "phone" as const, value: digits };
  if (z.string().email().safeParse(value).success) return { kind: "email" as const, value };
  ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number or an email address" });
  return z.NEVER;
});

const hashCode = (id: string, code: string) => createHmac("sha256", secret()).update(`${id}:${code}`).digest("hex");

const config: ApiHandler = async (_req, res) => {
  const ready = hasDatabase();
  const available = channels();
  const local = !isProduction();
  return res.status(200).json({ accounts: ready, sms: ready && (available.sms || local), email: ready && (available.email || local), search: process.env.GEMINI_SEARCH === "on", google: ready ? googleClientId() : "" });
};

const sendCode: ApiHandler = async (req, res) => {
  const { to } = parse(z.object({ to: identifier }), req.body);
  const ip = clientIp(req);
  const available = channels();
  const deliverable = to.kind === "phone" ? available.sms : available.email;
  if (!deliverable && isProduction()) {
    throw new ApiError(503, "channel_unavailable", to.kind === "phone" ? "SMS codes are not available. Use your email address." : "Email codes are not available. Use your mobile number.");
  }

  const [counts] = await sql<{ by_id: number; by_ip: number }>(
    `SELECT count(*) FILTER (WHERE identifier = $1 AND created_at > now() - interval '10 minutes')::int AS by_id,
            count(*) FILTER (WHERE ip = $2 AND created_at > now() - interval '1 hour')::int AS by_ip
       FROM otp_codes WHERE identifier = $1 OR ip = $2`,
    [to.value, ip],
  );
  if (counts.by_id >= MAX_CODES_PER_ID || counts.by_ip >= MAX_CODES_PER_IP) {
    throw new ApiError(429, "too_many_codes", "Too many codes requested. Wait 10 minutes and try again.");
  }

  const code = String(randomInt(100_000, 1_000_000));
  await sql(
    `INSERT INTO otp_codes (identifier, ip, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '${CODE_MINUTES} minutes')`,
    [to.value, ip, hashCode(to.value, code)],
  );
  if (deliverable) await (to.kind === "phone" ? sendSms(to.value, code) : sendEmail(to.value, code));
  await sql(`DELETE FROM otp_codes WHERE created_at < now() - interval '1 day'`);

  // Only reachable outside production: lets developers sign in without a mail or SMS account.
  return res.status(200).json({ sent: true, ...(deliverable ? {} : { devCode: code }) });
};

const verifyCode: ApiHandler = async (req, res) => {
  const { to, code } = parse(z.object({ to: identifier, code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }), req.body);

  // Counting the attempt in the same statement that reads the hash stops parallel guesses.
  const [record] = await sql<{ id: string; code_hash: string; attempts: number }>(
    `UPDATE otp_codes SET attempts = attempts + 1
      WHERE id = (SELECT id FROM otp_codes WHERE identifier = $1 ORDER BY created_at DESC LIMIT 1)
        AND NOT used AND expires_at > now() AND attempts < ${MAX_ATTEMPTS}
      RETURNING id, code_hash, attempts`,
    [to.value],
  );
  if (!record) throw new ApiError(400, "code_expired", "This code no longer works. Ask for a new one.");
  if (!safeEqual(record.code_hash, hashCode(to.value, code))) {
    throw new ApiError(400, "wrong_code", "Wrong code. Check it and try again.");
  }
  const claimed = await sql(`UPDATE otp_codes SET used = true WHERE id = $1 AND NOT used RETURNING id`, [record.id]);
  if (!claimed.length) throw new ApiError(400, "code_expired", "This code no longer works. Ask for a new one.");

  const column = to.kind;
  const [user] = await sql<User>(
    `INSERT INTO users (${column}) VALUES ($1)
     ON CONFLICT (${column}) DO UPDATE SET ${column} = EXCLUDED.${column} RETURNING ${USER_COLUMNS}`,
    [to.value],
  );
  startSession(res, user.id);
  return res.status(200).json({ user });
};

const google: ApiHandler = async (req, res) => {
  rateLimit(`google:${clientIp(req)}`, 20);
  const { credential } = parse(z.object({ credential: z.string().min(20).max(4096) }), req.body);
  const { email, name } = await googleEmail(credential);
  const [user] = await sql<User>(
    `INSERT INTO users (email, name) VALUES ($1, $2) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING ${USER_COLUMNS}`,
    [email, name],
  );
  startSession(res, user.id);
  return res.status(200).json({ user });
};

/** Only what changes an answer in the app. No Aadhaar, bank or land record numbers. */
const nutrient = z.number().min(0).max(5000).nullable();
const profile = z.object({
  gender: z.enum(["female", "male", "other", ""]),
  birthYear: z.number().int().min(1920).refine((year) => new Date().getFullYear() - year >= 18, "You must be 18 or older to register"),
  category: z.enum(["General", "OBC", "SC", "ST", ""]),
  tenure: z.enum(["own", "rent", "both"]),
  landAcres: z.number().positive("Enter your land in acres").max(10_000),
  farming: z.enum(["Crops", "Fruit and vegetables", "Dairy and livestock", "Fisheries", "Organic farming"]),
  taxpayer: z.enum(["yes", "no", ""]),
  soilTest: z.object({ ph: z.number().min(3).max(11).nullable(), n: nutrient, p: nutrient, k: nutrient }),
});

const me: ApiHandler = async (req, res) => {
  if (req.method === "GET") return res.status(200).json({ user: hasDatabase() ? await currentUser(req) : null });
  const user = await requireUser(req);
  if (req.method === "DELETE") {
    await sql(`DELETE FROM users WHERE id = $1`, [user.id]);
    endSession(res);
    return res.status(200).json({ deleted: true });
  }
  const text = z.string().trim().max(80);
  const next = { ...user, ...parse(z.object({ name: text, state: text, district: text, village: text, lang: z.enum(["hi", "en", "ta", "mr", "te", "kn", "bn", "pa"]), profile }).partial(), req.body) };
  const [updated] = await sql<User>(
    `UPDATE users SET name = $2, state = $3, district = $4, village = $5, lang = $6, profile = $7 WHERE id = $1 RETURNING ${USER_COLUMNS}`,
    [user.id, next.name, next.state, next.district, next.village, next.lang, next.profile ? JSON.stringify(next.profile) : null],
  );
  return res.status(200).json({ user: updated });
};

const logout: ApiHandler = async (_req, res) => {
  endSession(res);
  return res.status(200).json({ signedOut: true });
};

const routes: Record<string, [string[], ApiHandler]> = {
  config: [["GET"], config],
  "send-code": [["POST"], sendCode],
  "verify-code": [["POST"], verifyCode],
  google: [["POST"], google],
  me: [["GET", "PATCH", "DELETE"], me],
  logout: [["POST"], logout],
};

export default handler(["GET", "POST", "PATCH", "DELETE"], async (req, res) => {
  const route = routes[param(req, "action")];
  if (!route) throw new ApiError(404, "not_found", "Not found");
  if (!route[0].includes(req.method ?? "")) throw new ApiError(405, "method_not_allowed", "Method not allowed");
  return route[1](req, res);
});
