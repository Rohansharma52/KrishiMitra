import { describe, expect, it } from "vitest";
import { factsForAi, mspIsOld, schemesAreOld } from "../src/lib/facts";

const record = (commodity: string, district: string, modal: number) => ({ state: "Uttar Pradesh", district, market: district, commodity, variety: "Other", date: "2026-12-28", min: modal - 50, max: modal + 50, modal });

describe("facts for the AI", () => {
  const place = { state: "Uttar Pradesh", district: "Ghaziabad" };
  it("prefers the farmer's district and names the place and day", () => {
    const text = factsForAi("2026-12-29", place, [record("Wheat", "Ghaziabad", 2500), record("Wheat", "Agra", 2700)]);
    expect(text).toContain("Wheat 2500 (2500-2500, Ghaziabad district, 2026-12-28)");
    expect(text).toContain("Wheat 2610 (rabi 2027-28)");
    expect(text).toContain("PM-KISAN: ₹6,000");
  });
  it("says so when prices are missing, and fits the server's limit", () => {
    expect(factsForAi("2026-12-29", null, [])).toContain("not loaded");
    const many = Array.from({ length: 200 }, (_, i) => record(`Commodity with a long name ${i}`, "Ghaziabad", 1000 + i));
    expect(factsForAi("2028-01-01", place, many).length).toBeLessThan(9000);
  });
  it("knows when announced figures may be out of date", () => {
    expect([mspIsOld("kharif", "2027-05-31"), mspIsOld("kharif", "2027-06-01")]).toEqual([false, true]);
    expect([schemesAreOld("2027-03-01"), schemesAreOld("2027-09-01")]).toEqual([false, true]);
  });
});
