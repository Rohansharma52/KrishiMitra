import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CROPS } from "../src/data/crops";
import { SCHEMES } from "../src/data/schemes";
import { core, CORE_LANGUAGES } from "../src/lib/core";
import { hi } from "../src/lib/hi";
import { sky, weatherAlerts } from "../src/lib/weather";

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(folder, entry.name)] : []));
const code = (folder: string) => files(folder).map((file) => readFileSync(file, "utf8")).join("\n");

describe("Hindi", () => {
  it("covers every literal passed to t()", () => {
    const used = [...code("src").matchAll(/(?<!\w)t\(\s*"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]);
    const conditional = [...code("src").matchAll(/(?<!\w)t\([^")]*\? "([^"]+)" : "([^"]+)"/g)].flatMap((match) => [match[1], match[2]]);
    expect(used.length).toBeGreaterThan(150);
    expect([...new Set([...used, ...conditional])].filter((text) => !(text in hi))).toEqual([]);
  });

  it("covers crops, schemes, skies and warnings", () => {
    const day = { date: "2026-06-01", code: 95, max: 45, min: 1, rainMm: 50, rainChance: 90, wind: 60, et0: 5 };
    const texts = [...CROPS.map((crop) => crop.name), ...SCHEMES.flatMap((s) => [s.benefit, s.who, s.how]), ...Array.from({ length: 100 }, (_, i) => sky(i).label), ...weatherAlerts([day]).map((alert) => alert.text)];
    expect(texts.filter((text) => !(text in hi))).toEqual([]);
  });

  it("covers the registration and every reason a scheme can give", () => {
    const listed = readFileSync("src/pages/Register.tsx", "utf8").split("function Details")[0];
    const texts = [...listed.matchAll(/, "([A-Z][^"]+)"[\],]/g), ...listed.matchAll(/\["([A-Z][a-z][^"]+)"/g), ...readFileSync("src/lib/eligibility.ts", "utf8").matchAll(/reason: "([^"]+)"/g)].map((match) => match[1]);
    expect(texts.length).toBeGreaterThan(25);
    expect(texts.filter((text) => !(text in hi))).toEqual([]);
  });

  it("covers the errors a user can meet", () => {
    const thrown = [...code("api").matchAll(/ApiError\((?!400, "invalid|404|405)\d+, "\w+", "([^"]+)"/g)].map((match) => match[1]);
    expect(thrown.length).toBeGreaterThan(8);
    expect([...new Set(thrown)].filter((text) => !(text in hi))).toEqual([]);
  });

  it("has main words in six more languages, each in its own script and still in use", () => {
    const scripts = [/[\u0900-\u097F]/, /[\u0A00-\u0A7F]/, /[\u0980-\u09FF]/, /[\u0C00-\u0C7F]/, /[\u0B80-\u0BFF]/, /[\u0C80-\u0CFF]/];
    const marks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    expect(CORE_LANGUAGES).toHaveLength(scripts.length);
    for (const [english, words] of Object.entries(core)) {
      expect(hi, english).toHaveProperty([english]);
      expect(words).toHaveLength(scripts.length);
      words.forEach((word, i) => { expect(word).toMatch(scripts[i]); expect(marks(word)).toBe(marks(english)); });
    }
  });

  it("keeps every placeholder", () => {
    const marks = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    expect(Object.entries(hi).filter(([en, text]) => marks(en) !== marks(text)).map(([en]) => en)).toEqual([]);
  });
});
