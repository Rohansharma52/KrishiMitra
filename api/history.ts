import { sql } from "./_lib/db.js";
import { handler } from "./_lib/http.js";
import { requireUser } from "./_lib/session.js";

export default handler(["GET", "DELETE"], async (req, res) => {
  const user = await requireUser(req);
  if (req.method === "DELETE") {
    await sql(`DELETE FROM chat_messages WHERE user_id = $1`, [user.id]);
    await sql(`DELETE FROM scans WHERE user_id = $1`, [user.id]);
    return res.status(200).json({ messages: [], scans: [] });
  }
  const [messages, scans] = await Promise.all([
    sql(`SELECT role, content AS text, created_at AS at FROM chat_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 40`, [user.id]),
    sql(`SELECT id::text, result, created_at AS at FROM scans WHERE user_id = $1 ORDER BY id DESC LIMIT 20`, [user.id]),
  ]);
  return res.status(200).json({ messages: messages.reverse(), scans });
});
