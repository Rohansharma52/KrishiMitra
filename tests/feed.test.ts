import { describe, expect, it } from "vitest";
import { cropForCommodity } from "../src/data/crops";

/** Names as they appear in the live data.gov.in feed. */
describe("matching mandi names to crops", () => {
  it.each([
    ["Wheat", "wheat"], ["Paddy(Common)", "paddy"], ["Bengal Gram(Gram)(Whole)", "gram"], ["Arhar(Tur/Red Gram)(Whole)", "tur"],
    ["Soyabean", "soybean"], ["Barley(Jau)", "barley"], ["Jowar(Sorghum)", "jowar"], ["Bajra(Pearl Millet/Cumbu)", "bajra"],
    ["Green Gram(Moong)(Whole)", "moong"], ["Black Gram(Urd Beans)(Whole)", "urad"], ["Mustard", "mustard"], ["Lentil(Masur)(Whole)", "lentil"],
  ])("%s is %s", (name, id) => expect(cropForCommodity(name)?.id).toBe(id));

  it.each(["Turnip", "Turmeric", "Bengal Gram Dal(Chana Dal)", "Gram Raw(Chholia)", "Paddy(Basmati)", "Arhar Dal(Tur Dal)", "Green Gram Dal(Moong Dal)", "Black Gram Dal(Urd Dal)", "Mustard Oil", "Rice", "Sweet Potato", "Onion Green"])(
    "%s is not compared with a support price", (name) => expect(cropForCommodity(name)).toBeUndefined());
});
