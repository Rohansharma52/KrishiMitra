import { useQuery } from "@tanstack/react-query";
import { daysBetween, today } from "@/lib/dates";

export interface Day {
  date: string;
  code: number;
  max: number;
  min: number;
  rainMm: number;
  rainChance: number;
  wind: number;
  et0: number;
}
export interface Hour { time: string; rainChance: number; wind: number; temp: number }
export interface Weather {
  now: { time: string; temp: number; humidity: number; wind: number; code: number; rainMm: number };
  past: Day[];
  /** Today first. */
  days: Day[];
  hours: Hour[];
}
export interface Place { lat: number; lon: number }

/** Open-Meteo serves at most 92 past days. */
const MAX_PAST_DAYS = 92;

async function getJson(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`Weather service answered ${response.status}`);
  return response.json();
}

export async function fetchWeather({ lat, lon }: Place, pastDays: number): Promise<Weather> {
  const query = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone: "Asia/Kolkata",
    past_days: String(pastDays),
    forecast_days: "7",
    current: "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,precipitation",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration",
    hourly: "precipitation_probability,wind_speed_10m,temperature_2m",
  });
  const { current, daily, hourly } = await getJson(`https://api.open-meteo.com/v1/forecast?${query}`);
  const all: Day[] = daily.time.map((date: string, i: number) => ({
    date,
    code: daily.weather_code[i] ?? 0,
    max: Math.round(daily.temperature_2m_max[i]),
    min: Math.round(daily.temperature_2m_min[i]),
    rainMm: daily.precipitation_sum[i] ?? 0,
    rainChance: daily.precipitation_probability_max[i] ?? 0,
    wind: Math.round(daily.wind_speed_10m_max[i] ?? 0),
    et0: daily.et0_fao_evapotranspiration[i] ?? 0,
  }));
  const first = current.time.slice(0, 10);
  return {
    now: {
      time: current.time,
      temp: Math.round(current.temperature_2m),
      humidity: Math.round(current.relative_humidity_2m),
      wind: Math.round(current.wind_speed_10m),
      code: current.weather_code,
      rainMm: current.precipitation,
    },
    past: all.filter((day) => day.date < first),
    days: all.filter((day) => day.date >= first),
    hours: hourly.time
      .map((time: string, i: number) => ({ time, rainChance: hourly.precipitation_probability[i] ?? 0, wind: hourly.wind_speed_10m[i], temp: hourly.temperature_2m[i] }))
      .filter((hour: Hour) => hour.time.slice(0, 13) >= current.time.slice(0, 13)),
  };
}

export function useWeather(place: Place | null, since?: string) {
  const pastDays = since ? Math.min(MAX_PAST_DAYS, Math.max(0, daysBetween(since, today()))) : 0;
  return useQuery({
    queryKey: ["weather", place?.lat, place?.lon, pastDays],
    queryFn: () => fetchWeather(place!, pastDays),
    enabled: Boolean(place),
    staleTime: 10 * 60_000,
    refetchInterval: 15 * 60_000,
  });
}

/** Finds a district's position. The state name picks the right one when several share a name. */
export async function findDistrict(district: string, state: string): Promise<Place | null> {
  const search = async (name: string) => {
    const query = new URLSearchParams({ name, count: "20", language: "en", format: "json", countryCode: "IN" });
    const { results = [] } = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${query}`);
    return results as { latitude: number; longitude: number; admin1?: string; country_code: string }[];
  };
  const plain = (text = "") => text.toLowerCase().replace(/&/g, "and").replace(/[^a-z]/g, "");
  for (const name of [district, district.replace(/\s*\(.*\)/, ""), district.split(" ")[0], state]) {
    const match = (await search(name)).find((result) => result.country_code === "IN" && plain(result.admin1).includes(plain(state)));
    if (match) return { lat: match.latitude, lon: match.longitude };
  }
  return null;
}

export type Sky = "clear" | "cloudy" | "fog" | "rain" | "storm" | "snow";
export function sky(code: number): { kind: Sky; label: string } {
  if (code === 0) return { kind: "clear", label: "Clear sky" };
  if (code <= 2) return { kind: "cloudy", label: "Partly cloudy" };
  if (code === 3) return { kind: "cloudy", label: "Cloudy" };
  if (code <= 48) return { kind: "fog", label: "Fog" };
  if (code <= 57) return { kind: "rain", label: "Drizzle" };
  if (code <= 67) return { kind: "rain", label: "Rain" };
  if (code <= 77) return { kind: "snow", label: "Snow" };
  if (code <= 82) return { kind: "rain", label: "Showers" };
  if (code <= 86) return { kind: "snow", label: "Snow" };
  return { kind: "storm", label: "Thunderstorm" };
}

export interface Alert { id: string; level: "warn" | "danger"; text: string; values: Record<string, string | number>; date: string }

/** Warnings for the next three days, taken only from the forecast. */
export function weatherAlerts(days: Day[]): Alert[] {
  return days.slice(0, 3).flatMap((day) => {
    const alerts: Alert[] = [];
    const add = (id: string, level: Alert["level"], text: string, values: Alert["values"]) => alerts.push({ id: `${id}-${day.date}`, level, text, values, date: day.date });
    if (day.code >= 95) add("storm", "danger", "Thunderstorm likely. Stay out of open fields.", {});
    if (day.rainMm >= 20) add("rain", "danger", "Heavy rain, about {mm} mm. Clear the drains and cover the harvest.", { mm: Math.round(day.rainMm) });
    if (day.max >= 40) add("heat", "danger", "Very hot, up to {t}°C. Irrigate early in the morning or in the evening.", { t: day.max });
    if (day.min <= 4) add("frost", "danger", "Frost risk, down to {t}°C. A light irrigation in the evening protects the crop.", { t: day.min });
    if (day.wind >= 30) add("wind", "warn", "Strong wind, up to {w} km/h. Do not spray.", { w: day.wind });
    return alerts;
  });
}

/** Longest daylight stretch in the next two days that is calm, dry and not too hot for spraying. */
export function sprayWindow(hours: Hour[]): { from: string; to: string } | null {
  let best: Hour[] = [];
  let run: Hour[] = [];
  for (const hour of hours.slice(0, 48)) {
    const clock = Number(hour.time.slice(11, 13));
    const good = clock >= 6 && clock <= 18 && hour.wind >= 2 && hour.wind <= 15 && hour.rainChance < 30 && hour.temp <= 32;
    run = good ? [...run, hour] : [];
    if (run.length > best.length) best = run;
  }
  return best.length >= 2 ? { from: best[0].time, to: best[best.length - 1].time } : null;
}
