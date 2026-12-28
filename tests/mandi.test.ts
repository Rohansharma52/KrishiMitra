import { commodityHindi } from "../src/data/commodities";
import { describe, expect, it } from "vitest";
import { FEED_STATE, normalise } from "../api/mandi";
import { cropById, cropForCommodity, CROPS } from "@/data/crops";
import { groupByCommodity, localPrice, profit, sameDistrict } from "@/lib/mandi";

const raw = { state: "Uttar Pradesh", district: "Jalaun (Orai)", market: "Ait APMC", commodity: "Wheat", variety: "Other", arrival_date: "28/12/2026", min_price: 2700, max_price: "2,715", modal_price: 2708.8 };
const record = (over: object) => ({ ...normalise(raw)!, ...over });

describe("feed parsing", () => {
  it("normalises dates and prices", () => {
    expect(normalise(raw)).toMatchObject({ date: "2026-12-28", max: 2715, modal: 2709 });
  });
  it("drops rows without a usable price", () => {
    expect(normalise({ ...raw, modal_price: 0 })).toBeNull();
    expect(normalise({ ...raw, modal_price: "NR" })).toBeNull();
  });
  it("uses the feed's own state names", () => expect(FEED_STATE.Chhattisgarh).toBe("Chattisgarh"));
});

describe("crop matching", () => {
  it.each([
    ["Bengal Gram(Gram)(Whole)", "gram"], ["Green Gram(Moong)(Whole)", "moong"], ["Black Gram(Urd Beans)(Whole)", "urad"],
    ["Paddy(Common)", "paddy"], ["Bajra(Pearl Millet/Cumbu)", "bajra"], ["Soyabean", "soybean"], ["Groundnut", "groundnut"], ["Arhar(Tur/Red Gram)(Whole)", "tur"],
  ])("%s is %s", (name, id) => expect(cropForCommodity(name)?.id).toBe(id));
  it.each(["Green Gram Dal (Moong Dal)", "Arhar Dal(Tur Dal)", "Wheat Atta", "Onion Green", "Sweet Potato", "Cotton Seed", "Groundnut pods (raw)"])(
    "%s is not a farm crop price", (name) => expect(cropForCommodity(name)).toBeUndefined());
  it("never lets two crops claim one name", () => {
    for (const name of ["Bengal Gram(Gram)(Whole)", "Green Gram(Moong)(Whole)", "Wheat"]) expect(CROPS.filter((crop) => crop.feed.test(name))).toHaveLength(1);
  });
});

describe("prices", () => {
  const records = [record({ modal: 2600 }), record({ modal: 2800, district: "Meerut" }), record({ commodity: "Kinnow", modal: 900 })];
  it("prefers the farmer's district", () => {
    expect(localPrice(cropById("wheat")!, records, "Meerut")).toMatchObject({ average: 2800, inDistrict: true });
    expect(localPrice(cropById("wheat")!, records, "Agra")).toMatchObject({ average: 2700, inDistrict: false });
    expect(localPrice(cropById("maize")!, records, "Agra")).toBeNull();
  });
  it("groups farm crops first", () => expect(groupByCommodity(records).map((group) => group.commodity)).toEqual(["Wheat", "Kinnow"]));
  it("matches district names with notes", () => expect(sameDistrict("Jalaun (Orai)", "Jalaun")).toBe(true));
  it("works out profit", () => expect(profit({ price: 2610, cost: 1264, yieldPerAcre: 14, acres: 2 })).toEqual({ income: 73080, spend: 35392, profit: 37688, perAcre: 18844 }));
});

describe("commodity names", () => {
  it("shows Hindi for common vegetables, however the feed writes them", () => {
    expect(commodityHindi("Brinjal")).toBe("बैंगन");
    expect(commodityHindi("Bhindi(Ladies Finger)")).toBe("भिंडी");
    expect(commodityHindi("Bhindi")).toBe("भिंडी");
    expect(commodityHindi("Something new")).toBeUndefined();
  });
});
