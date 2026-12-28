export interface SoilTest { ph: number | null; n: number | null; p: number | null; k: number | null }
export interface FarmerProfile {
  gender: "female" | "male" | "other" | "";
  birthYear: number;
  category: "General" | "OBC" | "SC" | "ST" | "";
  tenure: "own" | "rent" | "both";
  landAcres: number;
  farming: "Crops" | "Fruit and vegetables" | "Dairy and livestock" | "Fisheries" | "Organic farming";
  taxpayer: "yes" | "no" | "";
  soilTest: SoilTest;
}
export interface Fit { verdict: "likely" | "ask" | "unlikely"; reason: string; values?: Record<string, string | number> }

/** Small and marginal farmers hold up to 2 hectares. */
export const SMALL_ACRES = 4.94;

/** Compares a farmer's details with the published rules of a central scheme. It is a first look, not a decision. */
export function fit(scheme: string, farmer: FarmerProfile, year: number): Fit {
  const age = year - farmer.birthYear;
  const small = farmer.landAcres <= SMALL_ACRES;
  const owner = farmer.tenure !== "rent";
  const grows = !["Dairy and livestock", "Fisheries"].includes(farmer.farming);
  switch (scheme) {
    case "pmkisan":
      if (!owner) return { verdict: "unlikely", reason: "This scheme needs land in your family's name." };
      if (farmer.taxpayer === "yes") return { verdict: "unlikely", reason: "Families that pay income tax are left out." };
      return farmer.taxpayer === "no" ? { verdict: "likely", reason: "You own land and your family pays no income tax." } : { verdict: "ask", reason: "You own land. Families that pay income tax are left out." };
    case "pmfby":
      return grows ? { verdict: "likely", reason: "Open to owners and tenants, if your crop is notified in your area this season." } : { verdict: "unlikely", reason: "This insurance is only for crops." };
    case "kcc":
      return { verdict: "likely", reason: "Open to owners, tenants, dairy and fisheries. The bank decides." };
    case "drip":
      if (!grows) return { verdict: "unlikely", reason: "This subsidy is for watering crops." };
      return small ? { verdict: "likely", reason: "With {n} acres you count as a small farmer, so the subsidy is 55%.", values: { n: farmer.landAcres } } : { verdict: "likely", reason: "With {n} acres the subsidy is 45%.", values: { n: farmer.landAcres } };
    case "soil":
      return { verdict: "likely", reason: "Open to every farmer." };
    case "pmkmy":
      if (!small) return { verdict: "unlikely", reason: "Only for farmers with up to 2 hectares." };
      if (!owner) return { verdict: "unlikely", reason: "This scheme needs land in your family's name." };
      // Only the year of birth is known, so the ages at both ends are left open.
      if (age === 18 || age === 41) return { verdict: "ask", reason: "You must be between 18 and 40 on the day you join." };
      return age > 18 && age <= 40 ? { verdict: "likely", reason: "Your age and land are within the limit." } : { verdict: "unlikely", reason: "You must be between 18 and 40 on the day you join." };
    case "enam":
      return grows ? { verdict: "ask", reason: "It depends on whether your mandi is connected." } : { verdict: "unlikely", reason: "This market is for crops." };
    default:
      return { verdict: "ask", reason: "Ask your state whether applications are open." };
  }
}
