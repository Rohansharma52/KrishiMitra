import { describe, expect, it } from "vitest";
import { SCHEMES } from "../src/data/schemes";
import { fit, type FarmerProfile } from "../src/lib/eligibility";

const farmer: FarmerProfile = { gender: "male", birthYear: 1990, category: "", tenure: "own", landAcres: 3, farming: "Crops", taxpayer: "no", soilTest: { ph: null, n: null, p: null, k: null } };
const verdict = (scheme: string, change: Partial<FarmerProfile> = {}) => fit(scheme, { ...farmer, ...change }, 2026).verdict;

describe("scheme matching", () => {
  it("has a reason for every scheme", () => { for (const scheme of SCHEMES) expect(fit(scheme.id, farmer, 2026).reason).toBeTruthy(); });
  it("PM-KISAN needs own land and no income tax payer", () => {
    expect(verdict("pmkisan")).toBe("likely");
    expect(verdict("pmkisan", { tenure: "rent" })).toBe("unlikely");
    expect(verdict("pmkisan", { taxpayer: "yes" })).toBe("unlikely");
    expect(verdict("pmkisan", { taxpayer: "" })).toBe("ask");
  });
  it("the pension scheme is for 18 to 40 year olds with up to 2 hectares", () => {
    expect(verdict("pmkmy")).toBe("likely");
    expect(verdict("pmkmy", { birthYear: 1980 })).toBe("unlikely");
    expect(verdict("pmkmy", { birthYear: 1985 })).toBe("ask");
    expect(verdict("pmkmy", { landAcres: 5 })).toBe("unlikely");
  });
  it("crop insurance is open to tenants but not to dairy", () => {
    expect(verdict("pmfby", { tenure: "rent" })).toBe("likely");
    expect(verdict("pmfby", { farming: "Dairy and livestock" })).toBe("unlikely");
  });
  it("the drip subsidy follows the size of the farm", () => {
    expect(fit("drip", farmer, 2026).reason).toContain("55%");
    expect(fit("drip", { ...farmer, landAcres: 9 }, 2026).reason).toContain("45%");
  });
});
