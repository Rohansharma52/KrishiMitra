import { cropById, type WaterNeeds } from "@/data/crops";
import { addDays, daysBetween } from "@/lib/dates";

export type Soil = "sandy" | "loamy" | "clay" | "black";
export type Method = "flood" | "sprinkler" | "drip";

export interface Farm {
  crop: string;
  soil: Soil;
  method: Method;
  acres: number;
  sowDate: string;
  lastIrrigated: string;
  state: string;
  district: string;
  lat: number;
  lon: number;
}

export interface WaterDay {
  date: string;
  /** FAO reference evapotranspiration, mm. */
  et0: number;
  rainMm: number;
}

/** Water the soil can hold for plants, mm per metre of root depth (within the FAO-56 table 19 ranges). */
const SOIL_WATER: Record<Soil, number> = { sandy: 80, loamy: 150, clay: 160, black: 180 };
/** Share of the applied water that reaches the roots. */
export const EFFICIENCY: Record<Method, number> = { flood: 0.6, sprinkler: 0.75, drip: 0.9 };
/** One millimetre of water over one acre. */
export const LITRES_PER_MM_ACRE = 4046.86;
const EFFECTIVE_RAIN = 0.8;
const MIN_ROOT_DEPTH = 0.25;

export function cropCoefficient({ kc, stages }: WaterNeeds, age: number): number {
  const [initial, development, mid, late] = stages;
  const [start, peak, end] = kc;
  if (age <= initial) return start;
  if (age <= initial + development) return start + ((peak - start) * (age - initial)) / development;
  if (age <= initial + development + mid) return peak;
  return peak + (end - peak) * Math.min(1, (age - initial - development - mid) / late);
}

export function rootDepth({ stages, rootDepth: max }: WaterNeeds, age: number): number {
  const growing = stages[0] + stages[1];
  return MIN_ROOT_DEPTH + (max - MIN_ROOT_DEPTH) * Math.min(1, Math.max(0, age) / growing);
}

/** Rain below a fifth of the day's evapotranspiration dries off before it reaches the roots (FAO-56). */
const usefulRain = (day: WaterDay) => (day.rainMm < 0.2 * day.et0 ? 0 : day.rainMm * EFFECTIVE_RAIN);

export type Advice =
  | { kind: "irrigate"; depthMm: number; litres: number }
  | { kind: "rain_coming"; rainMm: number; depthMm: number; litres: number }
  | { kind: "wait"; nextDate: string | null; days: number | null }
  | { kind: "not_sown"; days: number }
  | { kind: "harvest_due"; age: number };

export interface IrrigationPlan {
  advice: Advice;
  age: number;
  /** Water missing from the root zone at the start of today, mm. */
  depletionMm: number;
  /** Depletion at which the crop starts to suffer, mm. */
  limitMm: number;
  days: { date: string; depletionMm: number; limitMm: number }[];
}

/**
 * Daily soil water balance after FAO-56: the root zone is full on the last
 * irrigation day, loses Kc x ET0 every day and gains useful rain. Water is due
 * when the loss passes the crop's allowed depletion.
 */
export function planIrrigation(farm: Farm, weather: WaterDay[], today: string): IrrigationPlan | null {
  const needs = cropById(farm.crop)?.water;
  if (!needs) return null;

  const age = daysBetween(farm.sowDate, today);
  const duration = needs.stages.reduce((sum, days) => sum + days, 0);
  const limitAt = (day: string) =>
    SOIL_WATER[farm.soil] * rootDepth(needs, daysBetween(farm.sowDate, day)) * needs.depletion;

  const start = farm.lastIrrigated > farm.sowDate ? farm.lastIrrigated : farm.sowDate;
  let depletion = 0;
  let atToday = 0;
  const days: IrrigationPlan["days"] = [];
  for (const day of weather) {
    if (day.date === today) atToday = depletion;
    if (day.date >= today) days.push({ date: day.date, depletionMm: depletion, limitMm: limitAt(day.date) });
    if (day.date > start || (day.date === start && day.date !== farm.lastIrrigated)) {
      const use = cropCoefficient(needs, daysBetween(farm.sowDate, day.date)) * day.et0;
      depletion = Math.max(0, depletion + use - usefulRain(day));
    }
  }

  const limitMm = limitAt(today);
  const base = { age, depletionMm: atToday, limitMm, days };
  if (age < 0) return { ...base, advice: { kind: "not_sown", days: -age } };
  if (age > duration) return { ...base, advice: { kind: "harvest_due", age } };

  const depthMm = atToday / EFFICIENCY[farm.method];
  const litres = depthMm * LITRES_PER_MM_ACRE * farm.acres;
  if (atToday >= limitMm) {
    const soon = weather.filter((day) => day.date >= today && day.date <= addDays(today, 1));
    const rainMm = soon.reduce((sum, day) => sum + day.rainMm, 0);
    if (rainMm * EFFECTIVE_RAIN >= atToday * 0.5) return { ...base, advice: { kind: "rain_coming", rainMm, depthMm, litres } };
    return { ...base, advice: { kind: "irrigate", depthMm, litres } };
  }
  const next = days.find((day) => day.date > today && day.depletionMm >= day.limitMm);
  return { ...base, advice: { kind: "wait", nextDate: next?.date ?? null, days: next ? daysBetween(today, next.date) : null } };
}
