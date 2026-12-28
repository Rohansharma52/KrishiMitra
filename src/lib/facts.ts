import { CROPS, MSP_SEASONS, type Season } from "@/data/crops";
import { SCHEMES, SCHEMES_CHECKED } from "@/data/schemes";
import { daysBetween } from "@/lib/dates";
import { groupByCommodity, localPrice, type MandiRecord } from "@/lib/mandi";

/**
 * Support prices and scheme rules have no live feed: the government announces them
 * in press notes. So the app knows when each may be out of date and says so.
 * New kharif prices usually come by June, rabi and sugarcane prices by October.
 */
export const MSP_REVIEW: Record<Season, string> = { kharif: "2027-06-01", rabi: "2027-10-01", annual: "2027-10-01" };
const SCHEME_DAYS = 180;
export const mspIsOld = (season: Season, day: string) => day >= MSP_REVIEW[season];
export const schemesAreOld = (day: string) => daysBetween(SCHEMES_CHECKED, day) > SCHEME_DAYS;

const PRICE_LINES = 25;

/** The same figures the pages show, in plain text, so that the AI quotes them and does not guess. */
export function factsForAi(day: string, place: { state: string; district: string } | null, records: MandiRecord[]): string {
  const parts: string[] = [];
  if (place && records.length) {
    const lines = groupByCommodity(records).slice(0, PRICE_LINES).map((group) => {
      const near = group.crop && localPrice(group.crop, records, place.district);
      const from = near?.inDistrict ? near : group;
      return `${group.commodity} ${from.average} (${from.low}-${from.high}, ${near?.inDistrict ? `${place.district} district` : `${place.state} average`}, ${from.latest})`;
    });
    parts.push(`Mandi prices from data.gov.in, rupees per quintal: ${lines.join("; ")}.`);
  } else parts.push("Mandi prices are not loaded now.");
  const support = CROPS.filter((crop) => crop.msp).map((crop) => `${crop.name} ${crop.msp!.price} (${crop.msp!.season} ${MSP_SEASONS[crop.msp!.season]}${mspIsOld(crop.msp!.season, day) ? ", a newer price may exist" : ""})`);
  parts.push(`Government support prices, rupees per quintal: ${support.join("; ")}.`);
  parts.push(`Central schemes, checked on ${SCHEMES_CHECKED}: ${SCHEMES.map((scheme) => `${scheme.name}: ${scheme.benefit} ${scheme.who} ${scheme.how}${scheme.phone ? ` Helpline ${scheme.phone}.` : ""}`).join(" | ")}`);
  return parts.join("\n");
}
