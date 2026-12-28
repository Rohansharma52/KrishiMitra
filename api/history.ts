import { z } from "zod";
import { sql } from "./_lib/db.js";
import { handler } from "./_lib/http.js";
import { requireUser } from "./_lib/session.js";
import { parse } from "./_lib/validate.js";

/** A check that the phone did by itself: only what it found, never the photo. */
const phoneScan = z.object({
  by: z.literal("phone"),
  crop: z.enum(["wheat", "paddy", "cotton", "apple", "grape", "maize", "pepper", "potato", "tomato"]),
  guesses: z.array(z.object({ id: z.string().regex(/^[a-z_]{3,40}$/), share: z.number().min(0).max(1) })).min(1).max(3),
  sure: z.boolean(),
});

export default handler(["GET", "POST", "DELETE"], async (req, res) => {
  const user = await requireUser(req);
  if (req.method === "DELETE") {
    await sql(`DELETE FROM chat_messages WHERE user_id = $1`, [user.id]);
    await sql(`DELETE FROM scans WHERE user_id = $1`, [user.id]);
    return res.status(200).json({ messages: [], scans: [] });
  }
  if (req.method === "POST") {
    await sql(`INSERT INTO scans (user_id, result) VALUES ($1, $2)`, [user.id, JSON.stringify(parse(phoneScan, req.body))]);
    return res.status(201).json({ saved: true });
  }
  const [messages, scans] = await Promise.all([
    sql(`SELECT role, content AS text, created_at AS at FROM chat_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 40`, [user.id]),
    sql(`SELECT id::text, result, created_at AS at FROM scans WHERE user_id = $1 ORDER BY id DESC LIMIT 20`, [user.id]),
  ]);
  return res.status(200).json({ messages: messages.reverse(), scans });
});
