import { describe, expect, it } from "vitest";
import { cropById } from "@/data/crops";
import { addDays } from "@/lib/dates";
import { cropCoefficient, LITRES_PER_MM_ACRE, planIrrigation, rootDepth, type Farm } from "@/lib/irrigation";

const TODAY = "2026-12-28";
const farm: Farm = { crop: "wheat", soil: "loamy", method: "flood", acres: 2, sowDate: "2026-11-15", lastIrrigated: "2026-12-20", state: "Uttar Pradesh", district: "Meerut", lat: 29, lon: 77.7 };
const weather = (from: string, count: number, et0 = 2, rain: Record<string, number> = {}) =>
  Array.from({ length: count }, (_, i) => { const date = addDays(from, i); return { date, et0, rainMm: rain[date] ?? 0 }; });
const wheat = cropById("wheat")!.water!;

describe("crop curves", () => {
  it("follows the FAO-56 coefficient through the stages", () => {
    expect(cropCoefficient(wheat, 5)).toBe(0.3);
    expect(cropCoefficient(wheat, 27.5)).toBeCloseTo(0.725);
    expect(cropCoefficient(wheat, 60)).toBe(1.15);
    expect(cropCoefficient(wheat, 500)).toBeCloseTo(0.3);
  });
  it("grows roots up to the maximum depth", () => {
    expect(rootDepth(wheat, 0)).toBe(0.25);
    expect(rootDepth(wheat, 400)).toBe(1.2);
  });
});

describe("planIrrigation", () => {
  it("waits soon after an irrigation", () => {
    const plan = planIrrigation(farm, weather("2026-12-20", 15), TODAY)!;
    expect(plan.advice.kind).toBe("wait");
    // Seven days (21 to 27 December) of about Kc 1.1 x 2 mm.
    expect(plan.depletionMm).toBeGreaterThan(14);
    expect(plan.depletionMm).toBeLessThan(17);
  });
  it("asks for water once the allowed depletion is passed, in the right quantity", () => {
    const plan = planIrrigation({ ...farm, lastIrrigated: "2026-11-16" }, weather("2026-11-16", 49, 5), TODAY)!;
    expect(plan.advice.kind).toBe("irrigate");
    if (plan.advice.kind !== "irrigate") return;
    expect(plan.advice.depthMm).toBeCloseTo(plan.depletionMm / 0.6);
    expect(plan.advice.litres).toBeCloseTo(plan.advice.depthMm * LITRES_PER_MM_ACRE * 2);
  });
  it("holds back when enough rain is forecast", () => {
    const plan = planIrrigation({ ...farm, lastIrrigated: "2026-11-16" }, weather("2026-11-16", 49, 5, { "2026-12-29": 90 }), TODAY)!;
    expect(plan.advice.kind).toBe("rain_coming");
  });
  it("counts past rain and ignores traces", () => {
    const dry = planIrrigation(farm, weather("2026-12-20", 15), TODAY)!;
    const trace = planIrrigation(farm, weather("2026-12-20", 15, 2, { "2026-12-24": 0.3 }), TODAY)!;
    const wet = planIrrigation(farm, weather("2026-12-20", 15, 2, { "2026-12-24": 5 }), TODAY)!;
    expect(trace.depletionMm).toBe(dry.depletionMm);
    expect(wet.depletionMm).toBeCloseTo(dry.depletionMm - 4);
  });
  it("names the next irrigation day inside the forecast", () => {
    const plan = planIrrigation({ ...farm, crop: "onion", lastIrrigated: "2026-12-24" }, weather("2026-12-24", 11, 4), TODAY)!;
    expect(plan.advice).toMatchObject({ kind: "wait" });
    if (plan.advice.kind === "wait") expect(plan.advice.nextDate! > TODAY).toBe(true);
  });
  it("handles crops not yet sown and crops past harvest", () => {
    expect(planIrrigation({ ...farm, sowDate: "2027-01-02", lastIrrigated: "2026-12-20" }, weather("2026-12-20", 15), TODAY)!.advice).toEqual({ kind: "not_sown", days: 5 });
    expect(planIrrigation({ ...farm, sowDate: "2026-06-01" }, weather("2026-12-20", 15), TODAY)!.advice.kind).toBe("harvest_due");
  });
});
