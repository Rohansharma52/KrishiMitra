import { ALL_STATES, DISTRICTS } from "@/data/indiaData";
import type { Place } from "@/state/app";

interface ReverseResult {
  countryCode?: string;
  principalSubdivision?: string;
  localityInfo?: { administrative?: { name: string; adminLevel?: number; description?: string }[] };
}

const plain = (text = "") => text.toLowerCase().replace(/&/g, "and").replace(/\b(district|national capital territory of|union territory of)\b/g, "").replace(/[^a-z]/g, "");

/** Turns the reverse geocoder's answer into a state and district from this app's list. */
export function readPlace(result: ReverseResult, lat: number, lon: number): Place | null {
  const subdivision = plain(result.principalSubdivision);
  if (result.countryCode !== "IN" || !subdivision) return null;
  const states = ALL_STATES.filter((state) => subdivision.includes(plain(state)) || (state === "Kerala" && subdivision === "keralam"));
  const options = states.flatMap((state) => DISTRICTS[state].map((district) => ({ state, ...district })));
  if (!options.length) return null;
  const levels = result.localityInfo?.administrative ?? [];
  const named = plain(levels.find((level) => level.adminLevel === 5 || /^district (of|in)\b/i.test(level.description ?? ""))?.name);
  const distance = (option: { lat: number; lon: number }) => Math.hypot(option.lat - lat, (option.lon - lon) * Math.cos((lat * Math.PI) / 180));
  const nearest = [...options].sort((a, b) => distance(a) - distance(b));
  const match = nearest.find((option) => plain(option.name) === named)
    ?? (named.length > 3 ? nearest.find((option) => plain(option.name).includes(named) || named.includes(plain(option.name))) : undefined)
    ?? nearest[0];
  return { state: match.state, district: match.name, lat, lon };
}

const NOT_SHARED = "Your phone or computer did not give its location. Turn on Location in its settings and try again, or choose your district.";
const FAR_KM = 150;

/** Used when the reverse geocoder does not answer: the district whose centre is closest. */
export function nearestPlace(lat: number, lon: number): Place | null {
  let best: Place | null = null;
  let least = FAR_KM;
  for (const state of ALL_STATES) {
    for (const district of DISTRICTS[state]) {
      const km = 111 * Math.hypot(district.lat - lat, (district.lon - lon) * Math.cos((lat * Math.PI) / 180));
      if (km < least) { least = km; best = { state, district: district.name, lat, lon }; }
    }
  }
  return best;
}

const ask = (options: PositionOptions) => new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));

/** Tries the quick way first (Wi-Fi and towers), then GPS. */
async function position(): Promise<GeolocationPosition> {
  if (!navigator.geolocation) throw new Error("This phone cannot share its location. Choose your district from the list.");
  const explain = (error: GeolocationPositionError) => new Error(error.code === 1 ? "Location is blocked. Allow it in the browser, or choose your district." : NOT_SHARED);
  try {
    return await ask({ enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 });
  } catch (first) {
    if ((first as GeolocationPositionError).code === 1) throw explain(first as GeolocationPositionError);
  }
  return ask({ enableHighAccuracy: true, timeout: 20_000, maximumAge: 60 * 60_000 }).catch((error: GeolocationPositionError) => { throw explain(error); });
}

/** The farmer's real position, rounded to about a kilometre before it leaves the phone. */
export async function currentPlace(): Promise<Place> {
  const { coords } = await position();
  const lat = Number(coords.latitude.toFixed(2));
  const lon = Number(coords.longitude.toFixed(2));
  const query = new URLSearchParams({ latitude: String(lat), longitude: String(lon), localityLanguage: "en" });
  const result: ReverseResult | null = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${query}`, { signal: AbortSignal.timeout(8_000) })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  if (result?.countryCode && result.countryCode !== "IN") throw new Error("Krishi Mitra works for places in India. Choose a district from the list.");
  const place = (result && readPlace(result, lat, lon)) ?? nearestPlace(lat, lon);
  if (!place) throw new Error("Your location could not be found. Choose your district from the list.");
  return place;
}

/** A district chosen from the list. */
export function listedPlace(state: string, name: string): Place | null {
  const district = DISTRICTS[state]?.find((item) => item.name === name);
  return district ? { state, district: name, lat: district.lat, lon: district.lon } : null;
}
