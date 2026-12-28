import { expect, it } from "vitest";
import { today } from "../src/lib/dates";
import { MSP_REVIEW, mspIsOld, schemesAreOld } from "../src/lib/facts";

// To pass again: check the official figures, then update src/data/crops.ts and MSP_REVIEW, or src/data/schemes.ts and SCHEMES_CHECKED.
it.each(Object.keys(MSP_REVIEW) as (keyof typeof MSP_REVIEW)[])("%s support prices are not due for a check", (season) => {
  expect(mspIsOld(season, today())).toBe(false);
});
it("scheme details are not due for a check", () => { expect(schemesAreOld(today())).toBe(false); });
