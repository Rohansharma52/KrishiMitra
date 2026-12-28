import data from "@/data/districts.json";

export interface District { name: string; hi: string; lat: number; lon: number }

/**
 * The 791 districts with a Local Government Directory code, as of November 2026.
 * Names come from TheMapsDaily's india-regions tables (CC BY 4.0). Positions are
 * the middle of each district's post offices, checked against its main town.
 */
export const DISTRICTS: Record<string, District[]> = Object.fromEntries(
  Object.entries(data).map(([state, rows]) => [state, rows.map(([name, hi, lat, lon]) => ({ name, hi, lat, lon }) as District)]),
);
export const ALL_STATES = Object.keys(DISTRICTS).sort();

const STATE_NAMES_HI: Record<string, string> = {
  "Andhra Pradesh": "आंध्र प्रदेश",
  "Arunachal Pradesh": "अरुणाचल प्रदेश",
  "Assam": "असम",
  "Bihar": "बिहार",
  "Chhattisgarh": "छत्तीसगढ़",
  "Goa": "गोवा",
  "Gujarat": "गुजरात",
  "Haryana": "हरियाणा",
  "Himachal Pradesh": "हिमाचल प्रदेश",
  "Jharkhand": "झारखंड",
  "Karnataka": "कर्नाटक",
  "Kerala": "केरल",
  "Madhya Pradesh": "मध्य प्रदेश",
  "Maharashtra": "महाराष्ट्र",
  "Manipur": "मणिपुर",
  "Meghalaya": "मेघालय",
  "Mizoram": "मिजोरम",
  "Nagaland": "नागालैंड",
  "Odisha": "ओडिशा",
  "Punjab": "पंजाब",
  "Rajasthan": "राजस्थान",
  "Sikkim": "सिक्किम",
  "Tamil Nadu": "तमिलनाडु",
  "Telangana": "तेलंगाना",
  "Tripura": "त्रिपुरा",
  "Uttar Pradesh": "उत्तर प्रदेश",
  "Uttarakhand": "उत्तराखंड",
  "West Bengal": "पश्चिम बंगाल",
  "Delhi": "दिल्ली",
  "Jammu & Kashmir": "जम्मू और कश्मीर",
  "Ladakh": "लद्दाख",
  "Chandigarh": "चंडीगढ़",
  "Puducherry": "पुडुचेरी",
  "Andaman & Nicobar": "अंडमान और निकोबार",
  "Dadra & Nagar Haveli": "दादरा और नगर हवेली",
  "Daman & Diu": "दमन और दीव",
  "Lakshadweep": "लक्षद्वीप",
};

const DISTRICT_NAMES_HI = new Map(Object.values(DISTRICTS).flat().map(({ name, hi }) => [name, hi]));

/** A state or district name as shown on screen. */
export const placeName = (name: string, lang: string) => (lang === "hi" ? STATE_NAMES_HI[name] ?? DISTRICT_NAMES_HI.get(name) ?? name : name);
