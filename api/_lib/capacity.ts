import { createHash } from "node:crypto";
import { hasDatabase, sql } from "./db.js";
import { ApiError, clientIp, type ApiRequest, type ApiResponse } from "./http.js";
import { rateLimit } from "./rateLimit.js";
import { currentUser, guestId } from "./session.js";

/**
 * The AI allowance is one pool shared by every farmer, so it is protected twice:
 * answers that do not depend on the person are stored and reused, and each
 * person has a daily share so that one cannot use up everyone's.
 */
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

const DAILY: Record<string, { guest: number; user: number }> = {
  chat: { guest: 30, user: 100 },
  diagnose: { guest: 15, user: 40 },
  schemes: { guest: 5, user: 15 },
  translate: { guest: 60, user: 60 },
};
/** Phones on one mobile network often share an address, so the per-address cap is far above one person's share. */
const ADDRESS_FACTOR = 40;

async function count(who: string, task: string): Promise<number> {
  const [row] = await sql<{ used: number }>(
    `INSERT INTO ai_usage (day, who, task, used) VALUES (current_date, $1, $2, 1)
     ON CONFLICT (day, who, task) DO UPDATE SET used = ai_usage.used + 1 RETURNING used`,
    [who, task],
  );
  return row.used;
}

/** Counts one AI call. Throws when the person, or the address, has used today's share. */
export async function spend(req: ApiRequest, res: ApiResponse, task: string) {
  const limits = DAILY[task];
  if (!limits || !hasDatabase()) return;
  const user = await currentUser(req).catch(() => null);
  const who = user ? `user:${user.id}` : `guest:${guestId(req, res)}`;
  rateLimit(`${task}:${who}`, 12);
  const used = await count(who, task);
  if (used > limits[user ? "user" : "guest"]) throw new ApiError(429, "daily_limit", "You have used today's AI questions. They start again tomorrow. Weather, prices and watering advice keep working.");
  // Only a digest of the address is kept.
  if ((await count(`address:${digest(clientIp(req)).slice(0, 24)}`, task)) > limits.guest * ADDRESS_FACTOR) {
    throw new ApiError(429, "daily_limit", "You have used today's AI questions. They start again tomorrow. Weather, prices and watering advice keep working.");
  }
  if (used === 1) await sql(`DELETE FROM ai_usage WHERE day < current_date - 7`);
}

/** Returns a stored answer for the same question, or makes one and stores it. */
export async function remember<T>(kind: string, question: unknown, days: number, make: () => Promise<T>): Promise<T> {
  if (!hasDatabase()) return make();
  const key = `${kind}:${digest(question)}`;
  const [hit] = await sql<{ value: T }>(`SELECT value FROM ai_cache WHERE key = $1 AND expires_at > now()`, [key]);
  if (hit) return hit.value;
  const value = await make();
  await store([[key, value]], days);
  return value;
}

async function store(entries: [string, unknown][], days: number) {
  await sql(
    `INSERT INTO ai_cache (key, value, expires_at)
     SELECT key, value::jsonb, now() + make_interval(days => $3::int) FROM unnest($1::text[], $2::text[]) AS entry(key, value)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`,
    [entries.map(([key]) => key), entries.map(([, value]) => JSON.stringify(value)), days],
  );
  if (Math.random() < 0.02) await sql(`DELETE FROM ai_cache WHERE expires_at < now()`);
}

/** Translates each sentence once for everybody. Only sentences nobody has asked for before reach the AI. */
export async function rememberEach(kind: string, texts: string[], days: number, make: (missing: string[]) => Promise<string[]>): Promise<string[]> {
  if (!hasDatabase()) return make(texts);
  const keys = texts.map((text) => `${kind}:${digest(text)}`);
  const rows = await sql<{ key: string; value: string }>(`SELECT key, value FROM ai_cache WHERE key = ANY($1::text[]) AND expires_at > now()`, [keys]);
  const known = new Map(rows.map((row) => [row.key, row.value]));
  const missing = [...new Set(texts.filter((_, index) => !known.has(keys[index])))];
  if (missing.length) {
    const made = await make(missing);
    const entries = missing.map((text, index): [string, string] => [`${kind}:${digest(text)}`, made[index]]);
    await store(entries, days);
    entries.forEach(([key, value]) => known.set(key, value));
  }
  return keys.map((key) => known.get(key)!);
}
