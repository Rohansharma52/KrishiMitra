import { z } from "zod";
import { sql } from "./_lib/db.js";
import { ApiError, clientIp, handler } from "./_lib/http.js";
import { rateLimit } from "./_lib/rateLimit.js";
import { currentUser, requireUser } from "./_lib/session.js";
import { parse } from "./_lib/validate.js";

const note = z.object({
  about: z.enum(["advice", "chat", "scan", "words", "app"]),
  /** What exactly was judged, such as a disease id or a piece of text. Never a photo. */
  subject: z.string().trim().max(200).default(""),
  good: z.boolean().nullable().default(null),
  text: z.string().trim().max(1000).default(""),
  lang: z.enum(["hi", "en", "ta", "mr", "te", "kn", "bn", "pa"]),
}).refine((value) => value.good !== null || value.text, "Write a few words first");

const isOwner = (email: string | null) => Boolean(email) && (process.env.ADMIN_EMAILS ?? "").toLowerCase().split(",").map((item) => item.trim()).includes(email!);

/** Anyone may leave feedback. Only the people named in ADMIN_EMAILS can read it. */
export default handler(["GET", "POST"], async (req, res) => {
  if (req.method === "GET") {
    const user = await requireUser(req);
    if (!isOwner(user.email)) throw new ApiError(403, "not_owner", "Only the owner of this app can see this");
    const [totals, notes] = await Promise.all([
      sql(`SELECT about, count(*) FILTER (WHERE good)::int AS yes, count(*) FILTER (WHERE NOT good)::int AS no, count(DISTINCT user_id)::int AS farmers FROM feedback GROUP BY about ORDER BY about`),
      sql(`SELECT about, subject, good, text, lang, created_at AS at FROM feedback WHERE text <> '' OR NOT good ORDER BY id DESC LIMIT 200`),
    ]);
    return res.status(200).json({ totals, notes });
  }
  rateLimit(`feedback:${clientIp(req)}`, 12);
  const value = parse(note, req.body);
  const user = await currentUser(req).catch(() => null);
  await sql(`INSERT INTO feedback (user_id, about, subject, good, text, lang) VALUES ($1, $2, $3, $4, $5, $6)`, [user?.id ?? null, value.about, value.subject, value.good, value.text, value.lang]);
  return res.status(201).json({ saved: true });
});
