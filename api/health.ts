import { hasDatabase, sql } from "./_lib/db.js";
import { channels } from "./_lib/delivery.js";
import { hasGemini } from "./_lib/gemini.js";
import { handler } from "./_lib/http.js";

/** Shows which services are set up, without revealing any setting. */
export default handler(["GET"], async (_req, res) => {
  const database = hasDatabase() ? await sql("SELECT 1").then(() => "ok", () => "error") : "not configured";
  return res.status(database === "error" ? 503 : 200).json({ database, ai: hasGemini() ? "configured" : "not configured", ...channels() });
});
