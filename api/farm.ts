import { z } from "zod";
import { sql } from "./_lib/db.js";
import { handler } from "./_lib/http.js";
import { requireUser } from "./_lib/session.js";
import { parse } from "./_lib/validate.js";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
export const farmSchema = z.object({
  crop: z.string().min(1).max(40),
  soil: z.enum(["sandy", "loamy", "clay", "black"]),
  method: z.enum(["flood", "sprinkler", "drip"]),
  acres: z.number().positive().max(10_000),
  sowDate: day,
  lastIrrigated: day,
  state: z.string().max(60),
  district: z.string().max(80),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export default handler(["GET", "PUT"], async (req, res) => {
  const user = await requireUser(req);
  if (req.method === "PUT") {
    const farm = parse(farmSchema, req.body);
    await sql(
      `INSERT INTO farms (user_id, data) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [user.id, JSON.stringify(farm)],
    );
    return res.status(200).json({ farm });
  }
  const [row] = await sql<{ data: unknown }>(`SELECT data FROM farms WHERE user_id = $1`, [user.id]);
  return res.status(200).json({ farm: row?.data ?? null });
});
