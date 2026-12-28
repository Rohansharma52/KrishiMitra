import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import model from "../src/data/leafModel.json";
import { CAUSE_PREVENTION, CAUSE_STEPS, HEALTHY, LEAF_CROPS, LEAF_PROBLEMS, OTHER_CAUSES } from "../src/data/leafProblems";
import { decide, shares } from "../src/lib/leafDecision";
import { look, startEngine } from "../src/lib/leafModel";
import samples from "./fixtures/leaves.json";

const only = (id: string, share = 0.96) => model.classes.map((name) => (name === id ? share : (1 - share) / (model.classes.length - 1)));

describe("leaf knowledge", () => {
  it("covers every problem the model can name", () => {
    const named = model.classes.filter((id) => !id.endsWith("_healthy") && id !== "other_plant");
    expect(Object.keys(LEAF_PROBLEMS).sort()).toEqual([...named].sort());
    for (const problem of Object.values(LEAF_PROBLEMS)) for (const id of problem.alike) expect({ ...LEAF_PROBLEMS, ...OTHER_CAUSES }).toHaveProperty(id);
  });
  it("is written in Hindi as well, and never names a pesticide", () => {
    const pairs: (readonly [string, string])[] = [];
    const collect = (value: unknown): void => {
      if (Array.isArray(value) && value.length === 2 && value.every((item) => typeof item === "string") && /[\u0900-\u097F]/.test(value[1])) { pairs.push(value as unknown as [string, string]); return; }
      if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    [LEAF_CROPS, LEAF_PROBLEMS, OTHER_CAUSES, CAUSE_STEPS, CAUSE_PREVENTION, HEALTHY].forEach(collect);
    expect(pairs.length).toBe(Object.keys(LEAF_CROPS).length + Object.keys(LEAF_PROBLEMS).length * 4 + Object.keys(OTHER_CAUSES).length * 2 + Object.keys(CAUSE_STEPS).length * 4 + 3);
    expect(pairs.map((pair) => pair[0]).join(" ")).not.toMatch(/mancozeb|metalaxyl|copper|streptocycl|imidacloprid|chlorothalonil/i);
  });
});

describe("what the phone may say alone", () => {
  it("answers when the crop is named and it is sure", () => expect(decide(only("tomato_late_blight"), "tomato")).toMatchObject({ sure: true, guesses: [{ id: "tomato_late_blight" }] }));
  it("asks for help when it is not", () => expect(decide(only("tomato_late_blight", 0.12), "tomato").sure).toBe(false));
  it("only suggests when the crop is not named", () => expect(decide(only("tomato_late_blight"), null)).toMatchObject({ sure: false, guesses: [{ id: "tomato_late_blight" }] }));
  it("gives no guess for a plant it does not know", () => expect(decide(only("other_plant"), null)).toEqual({ sure: false, guesses: [] }));
  it("does not force a leaf into the wrong crop", () => expect(decide(only("tomato_late_blight"), "maize").sure).toBe(false));
  it("uses the crop the farmer named", () => {
    const split = model.classes.map((id) => (id === "potato_late_blight" ? 0.5 : id === "tomato_late_blight" ? 0.48 : 0.02 / (model.classes.length - 2)));
    expect(decide(split, null).sure).toBe(false);
    expect(decide(split, "potato")).toMatchObject({ sure: true, guesses: [{ id: "potato_late_blight" }] });
  });
  it("turns scores into shares", () => expect(shares([1, 1, 1, 1], 2)).toEqual([0.25, 0.25, 0.25, 0.25]));
});

describe("leaf model in WebAssembly", async () => {
  const bytes = (path: string) => { const file = readFileSync(path); return file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer; };
  const run = await startEngine(bytes("public/models/leafnet.wasm"), bytes("public/models/leaf-v2.bin"));
  it.each(samples)("matches PyTorch on $file", ({ file, probabilities }) => {
    const rgb = new Uint8Array(bytes(`tests/fixtures/${file}`));
    const rgba = new Uint8ClampedArray((rgb.length / 3) * 4);
    for (let i = 0; i < rgb.length / 3; i++) rgba.set([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], 255], i * 4);
    const result = look(run, rgba);
    const best = (list: number[]) => list.indexOf(Math.max(...list));
    expect(best(result)).toBe(best(probabilities));
    result.forEach((value, index) => expect(Math.abs(value - probabilities[index])).toBeLessThan(0.08));
  });
  it("refuses a damaged file", async () => expect(startEngine(bytes("public/models/leafnet.wasm"), new ArrayBuffer(64))).rejects.toThrow());
});
