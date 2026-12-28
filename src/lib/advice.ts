import { cropById } from "@/data/crops";
import { formatDay } from "@/lib/dates";
import type { Lang, Translate } from "@/lib/i18n";
import type { Farm, IrrigationPlan } from "@/lib/irrigation";

const amount = (litres: number) => (litres >= 100_000 ? `${(litres / 100_000).toFixed(1)} lakh` : (Math.round(litres / 100) * 100).toLocaleString("en-IN"));

/** The day's decision in words: a headline to act on and the reason behind it. */
export function adviceText(plan: IrrigationPlan, farm: Farm, t: Translate, lang: Lang): { title: string; reason: string } {
  const name = t(cropById(farm.crop)?.name ?? farm.crop);
  const crop = lang === "en" ? name.toLowerCase() : name;
  const { advice } = plan;
  switch (advice.kind) {
    case "irrigate":
      return { title: t("Irrigate today"), reason: t("The soil has lost {mm} mm of water. Give about {l} litres for {a} acres ({d} mm depth).", { mm: Math.round(plan.depletionMm), l: amount(advice.litres), a: farm.acres, d: Math.round(advice.depthMm) }) };
    case "rain_coming":
      return { title: t("Hold off, rain is coming"), reason: t("Water is due, but {mm} mm of rain is forecast by tomorrow. Check the field after the rain.", { mm: Math.round(advice.rainMm) }) };
    case "wait":
      return advice.nextDate
        ? { title: t("No water needed today"), reason: t("Your {crop} will need water around {date}.", { crop, date: formatDay(advice.nextDate, lang, { weekday: "long", day: "numeric", month: "long" }) }) }
        : { title: t("No water needed this week"), reason: t("There is enough water in the soil for your {crop} for the next 7 days.", { crop }) };
    case "not_sown":
      return { title: t("Sowing in {n} days", { n: advice.days }), reason: t("Watering advice starts from your sowing date.") };
    case "harvest_due":
      return { title: t("Time to check for harvest"), reason: t("Your {crop} is {n} days old, past its usual growing period. Update the farm after harvest.", { crop, n: advice.age }) };
  }
}
