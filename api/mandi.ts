import { ApiError, clientIp, handler, param } from "./_lib/http.js";
import { rateLimit } from "./_lib/rateLimit.js";

const RESOURCE = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";
// This key was already public in the first version of the project. Set DATA_GOV_API_KEY to use your own.
const DEFAULT_KEY = "579b464db66ec23bdd0000018bf158c7f99e48d37374f69df315b016";

/** The feed spells some states differently from the rest of the app. */
export const FEED_STATE: Record<string, string> = {
  Chhattisgarh: "Chattisgarh",
  Delhi: "NCT of Delhi",
  "Jammu & Kashmir": "Jammu and Kashmir",
  Kerala: "Keralam",
  "Andaman & Nicobar": "Andaman and Nicobar",
};

export interface MandiRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  date: string;
  min: number;
  max: number;
  modal: number;
}

export function normalise(raw: Record<string, unknown>): MandiRecord | null {
  const text = (key: string) => String(raw[key] ?? "").trim();
  const price = (key: string) => Math.round(Number(String(raw[key] ?? "").replace(/,/g, "")));
  const [day, month, year] = text("arrival_date").split("/");
  const record = {
    state: text("state"),
    district: text("district"),
    market: text("market"),
    commodity: text("commodity"),
    variety: text("variety"),
    date: year ? `${year}-${month}-${day}` : "",
    min: price("min_price"),
    max: price("max_price"),
    modal: price("modal_price"),
  };
  return record.commodity && record.market && record.modal > 0 ? record : null;
}

export default handler(["GET"], async (req, res) => {
  rateLimit(`mandi:${clientIp(req)}`, 60);
  const state = param(req, "state").slice(0, 60);
  const commodity = param(req, "commodity").slice(0, 80);
  if (!state && !commodity) throw new ApiError(400, "invalid_input", "Choose a state or a crop");

  const query = new URLSearchParams({ "api-key": process.env.DATA_GOV_API_KEY || DEFAULT_KEY, format: "json", limit: "1000" });
  if (state) query.set("filters[state.keyword]", FEED_STATE[state] ?? state);
  if (commodity) query.set("filters[commodity]", commodity);

  const response = await fetch(`${RESOURCE}?${query}`, { signal: AbortSignal.timeout(20_000) }).catch((error) => {
    console.error("data.gov.in unreachable", error?.name);
    return null;
  });
  const payload = response?.ok ? await response.json().catch(() => null) : null;
  if (!payload || !Array.isArray(payload.records)) {
    console.error("data.gov.in failed", response?.status);
    throw new ApiError(502, "mandi_unavailable", "The government price service is not answering. Please try again later.");
  }
  const records = payload.records.map(normalise).filter(Boolean);
  // Prices are published through the day; the CDN keeps a copy so the source is not hit on each visit.
  res.setHeader("Cache-Control", records.length ? "public, s-maxage=900, stale-while-revalidate=43200" : "no-store");
  return res.status(200).json({ records, total: Number(payload.total) || records.length, updatedAt: payload.updated_date ?? null });
});
