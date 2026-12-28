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

const position = () =>
  new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) reject(new Error("This phone cannot share its location. Choose your district from the list."));
    else navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 });
  }).catch((error: GeolocationPositionError | Error) => {
    if (error instanceof Error) throw error;
    throw new Error(error.code === 1 ? "Location is blocked. Allow it in the browser, or choose your district." : "Your location could not be found. Choose your district from the list.");
  });

/** The farmer's real position, rounded to about a kilometre before it leaves the phone. */
export async function currentPlace(): Promise<Place> {
  const { coords } = await position();
  const lat = Number(coords.latitude.toFixed(2));
  const lon = Number(coords.longitude.toFixed(2));
  const query = new URLSearchParams({ latitude: String(lat), longitude: String(lon), localityLanguage: "en" });
  const result: ReverseResult = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${query}`, { signal: AbortSignal.timeout(12_000) })
    .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.json(); })
    .catch(() => { throw new Error("Your location could not be found. Choose your district from the list."); });
  const place = readPlace(result, lat, lon);
  if (!place) throw new Error(result.countryCode && result.countryCode !== "IN" ? "Krishi Mitra works for places in India. Choose a district from the list." : "Your location could not be found. Choose your district from the list.");
  return place;
}

/** A district chosen from the list. */
export function listedPlace(state: string, name: string): Place | null {
  const district = DISTRICTS[state]?.find((item) => item.name === name);
  return district ? { state, district: name, lat: district.lat, lon: district.lon } : null;
}
