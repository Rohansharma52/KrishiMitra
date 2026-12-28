/**
 * Crop reference data.
 *
 * msp / cost: rupees per quintal, approved by the Cabinet Committee on Economic
 *   Affairs. Kharif crops: marketing season 2026-27 (13 May 2026). Rabi crops:
 *   marketing season 2027-28 (30 September 2026). Sugarcane is the FRP for sugar
 *   season 2026-27. Cost is the official A2+FL cost of production. For jute the
 *   cost is worked out from the announced 61.8% margin.
 * yieldPerAcre: rounded all-India average in quintals. Users replace it with their own.
 * water: crop coefficients, stage lengths (days), root depth (m) and depletion
 *   fraction from FAO Irrigation and Drainage Paper 56, tables 11, 12 and 22.
 *   Mustard and chickpea stages are adapted from the closest crop listed there.
 */
export type Season = "kharif" | "rabi" | "annual";

export interface Msp {
  price: number;
  cost: number;
  yieldPerAcre: number;
  season: Season;
}
export interface WaterNeeds {
  kc: [initial: number, mid: number, end: number];
  stages: [initial: number, development: number, mid: number, late: number];
  rootDepth: number;
  depletion: number;
}
export interface Crop {
  id: string;
  name: string;
  hi: string;
  /** Matches this crop's names in the mandi feed, but not products or varieties its support price does not cover. */
  feed: RegExp;
  msp?: Msp;
  water?: WaterNeeds;
  /** Months, 1 = January. */
  sow?: number[];
  harvest?: number[];
}

export const MSP_SEASONS = { kharif: "2026-27", rabi: "2027-28", annual: "2026-27" } as const;

export const CROPS: Crop[] = [
  { id: "wheat", name: "Wheat", hi: "गेहूं", feed: /^wheat$/i, msp: { price: 2610, cost: 1264, yieldPerAcre: 14, season: "rabi" }, water: { kc: [0.3, 1.15, 0.3], stages: [15, 25, 50, 30], rootDepth: 1.2, depletion: 0.55 }, sow: [10, 11, 12], harvest: [3, 4] },
  { id: "paddy", name: "Paddy", hi: "धान", feed: /^paddy(?!.*basmati)/i, msp: { price: 2441, cost: 1627, yieldPerAcre: 17, season: "kharif" }, water: { kc: [1.05, 1.2, 0.75], stages: [30, 30, 60, 30], rootDepth: 0.6, depletion: 0.2 }, sow: [6, 7], harvest: [10, 11] },
  { id: "maize", name: "Maize", hi: "मक्का", feed: /^maize$/i, msp: { price: 2410, cost: 1544, yieldPerAcre: 13, season: "kharif" }, water: { kc: [0.3, 1.2, 0.5], stages: [20, 35, 40, 30], rootDepth: 1.2, depletion: 0.55 }, sow: [6, 7], harvest: [9, 10] },
  { id: "sugarcane", name: "Sugarcane", hi: "गन्ना", feed: /^sugarcane$/i, msp: { price: 365, cost: 182, yieldPerAcre: 320, season: "annual" }, water: { kc: [0.4, 1.25, 0.75], stages: [35, 60, 190, 80], rootDepth: 1.2, depletion: 0.65 }, sow: [2, 3, 10], harvest: [12, 1, 2, 3] },
  { id: "cotton", name: "Cotton", hi: "कपास", feed: /^cotton$/i, msp: { price: 8267, cost: 5511, yieldPerAcre: 5, season: "kharif" }, water: { kc: [0.35, 1.18, 0.6], stages: [30, 50, 60, 55], rootDepth: 1.3, depletion: 0.65 }, sow: [4, 5, 6], harvest: [10, 11, 12] },
  { id: "mustard", name: "Mustard", hi: "सरसों", feed: /^(mustard|rapeseed)(?!.*(oil|leaves|cake))/i, msp: { price: 6613, cost: 3367, yieldPerAcre: 6, season: "rabi" }, water: { kc: [0.35, 1.1, 0.35], stages: [20, 35, 45, 25], rootDepth: 1.2, depletion: 0.6 }, sow: [10, 11], harvest: [2, 3] },
  { id: "soybean", name: "Soybean", hi: "सोयाबीन", feed: /^soy[ab]/i, msp: { price: 5708, cost: 3805, yieldPerAcre: 4, season: "kharif" }, water: { kc: [0.4, 1.15, 0.5], stages: [20, 30, 45, 20], rootDepth: 0.9, depletion: 0.5 }, sow: [6, 7], harvest: [9, 10] },
  { id: "gram", name: "Chickpea", hi: "चना", feed: /^bengal gram(?!.*dal)/i, msp: { price: 5958, cost: 3751, yieldPerAcre: 5, season: "rabi" }, water: { kc: [0.4, 1.0, 0.35], stages: [20, 30, 45, 25], rootDepth: 0.8, depletion: 0.5 }, sow: [10, 11], harvest: [2, 3] },
  { id: "potato", name: "Potato", hi: "आलू", feed: /^potato$/i, water: { kc: [0.5, 1.15, 0.75], stages: [25, 30, 35, 25], rootDepth: 0.5, depletion: 0.35 }, sow: [10, 11], harvest: [1, 2, 3] },
  { id: "onion", name: "Onion", hi: "प्याज", feed: /^onion$/i, water: { kc: [0.7, 1.05, 0.75], stages: [15, 25, 70, 40], rootDepth: 0.4, depletion: 0.3 }, sow: [11, 12], harvest: [3, 4, 5] },
  { id: "tomato", name: "Tomato", hi: "टमाटर", feed: /^tomato$/i, water: { kc: [0.6, 1.15, 0.8], stages: [30, 40, 40, 25], rootDepth: 0.9, depletion: 0.4 }, sow: [6, 7, 10, 11], harvest: [9, 10, 1, 2, 3] },
  { id: "jowar", name: "Jowar", hi: "ज्वार", feed: /^jowar/i, msp: { price: 4023, cost: 2682, yieldPerAcre: 4, season: "kharif" }, sow: [6, 7], harvest: [9, 10] },
  { id: "bajra", name: "Bajra", hi: "बाजरा", feed: /^bajra/i, msp: { price: 2900, cost: 1858, yieldPerAcre: 6, season: "kharif" }, sow: [6, 7], harvest: [9, 10] },
  { id: "ragi", name: "Ragi", hi: "रागी", feed: /^ragi/i, msp: { price: 5205, cost: 3470, yieldPerAcre: 6, season: "kharif" }, sow: [6, 7], harvest: [10, 11] },
  { id: "tur", name: "Arhar (Tur)", hi: "अरहर", feed: /^(arhar|red gram|tur)\b(?!.*dal)/i, msp: { price: 8450, cost: 5496, yieldPerAcre: 3, season: "kharif" }, sow: [6, 7], harvest: [12, 1] },
  { id: "moong", name: "Moong", hi: "मूंग", feed: /^green gram(?!.*dal)/i, msp: { price: 8780, cost: 5438, yieldPerAcre: 2.5, season: "kharif" }, sow: [6, 7], harvest: [9] },
  { id: "urad", name: "Urad", hi: "उड़द", feed: /^black gram(?!.*dal)/i, msp: { price: 8200, cost: 5418, yieldPerAcre: 2.5, season: "kharif" }, sow: [6, 7], harvest: [9, 10] },
  { id: "groundnut", name: "Groundnut", hi: "मूंगफली", feed: /^groundnut$/i, msp: { price: 7517, cost: 5011, yieldPerAcre: 8, season: "kharif" }, sow: [6, 7], harvest: [10, 11] },
  { id: "sunflower", name: "Sunflower", hi: "सूरजमुखी", feed: /^sunflower( seed)?$/i, msp: { price: 8343, cost: 5562, yieldPerAcre: 4, season: "kharif" }, sow: [6, 7], harvest: [9, 10] },
  { id: "sesamum", name: "Sesame (Til)", hi: "तिल", feed: /^ses[ae]m/i, msp: { price: 10346, cost: 6897, yieldPerAcre: 2, season: "kharif" }, sow: [6, 7], harvest: [9, 10] },
  { id: "barley", name: "Barley", hi: "जौ", feed: /^barley/i, msp: { price: 2286, cost: 1447, yieldPerAcre: 12, season: "rabi" }, sow: [10, 11], harvest: [3, 4] },
  { id: "lentil", name: "Lentil (Masur)", hi: "मसूर", feed: /^(lentil|masur)(?!.*dal)/i, msp: { price: 7390, cost: 3854, yieldPerAcre: 4, season: "rabi" }, sow: [10, 11], harvest: [2, 3] },
  { id: "safflower", name: "Safflower", hi: "कुसुम", feed: /^safflower/i, msp: { price: 7215, cost: 4810, yieldPerAcre: 3, season: "rabi" }, sow: [10, 11], harvest: [2, 3] },
  { id: "jute", name: "Jute", hi: "जूट", feed: /^jute$/i, msp: { price: 5925, cost: 3662, yieldPerAcre: 11, season: "kharif" }, sow: [3, 4, 5], harvest: [7, 8, 9] },
];

export const FARM_CROPS = CROPS.filter((crop) => crop.water);
export const cropById = (id: string) => CROPS.find((crop) => crop.id === id);
export const cropForCommodity = (commodity: string) => CROPS.find((crop) => crop.feed.test(commodity.trim()));
