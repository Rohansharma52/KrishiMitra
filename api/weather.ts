import { z } from "zod";
import { forecastQuery } from "../shared/forecast.js";
import { ApiError, clientIp, handler, param } from "./_lib/http.js";
import { rateLimit } from "./_lib/rateLimit.js";
import { parse } from "./_lib/validate.js";

const place = z.object({ lat: z.coerce.number().min(6).max(38), lon: z.coerce.number().min(67).max(98), past: z.coerce.number().int().min(0).max(92) });

/** Used when a phone cannot reach Open-Meteo. Neighbours share an answer, because places are rounded to about 10 km. */
export default handler(["GET"], async (req, res) => {
  rateLimit(`weather:${clientIp(req)}`, 30);
  const { lat, lon, past } = parse(place, { lat: param(req, "lat"), lon: param(req, "lon"), past: param(req, "past") });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${forecastQuery(lat, lon, past)}`, { signal: AbortSignal.timeout(12_000) }).catch(() => null);
  if (!response?.ok) {
    console.error("Open-Meteo failed", response?.status);
    throw new ApiError(502, "weather_unavailable", "The weather service is not answering. Please try again.");
  }
  res.setHeader("Cache-Control", "public, s-maxage=1200, stale-while-revalidate=7200");
  return res.status(200).json(await response.json());
});
