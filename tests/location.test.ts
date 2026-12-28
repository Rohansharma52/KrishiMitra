import { describe, expect, it } from "vitest";
import { ALL_STATES, DISTRICTS, placeName } from "../src/data/indiaData";
import { listedPlace, nearestPlace, readPlace } from "../src/lib/location";

const answer = (state: string, district: string, countryCode = "IN") => ({ countryCode, principalSubdivision: state, localityInfo: { administrative: [{ name: state, adminLevel: 4 }, { name: district, adminLevel: 5 }, { name: "Town", adminLevel: 6 }] } });

describe("district list", () => {
  const all = ALL_STATES.flatMap((state) => DISTRICTS[state]);
  it("has every coded district once per state, inside India, with a Hindi name", () => {
    expect(all).toHaveLength(791);
    for (const state of ALL_STATES) expect(new Set(DISTRICTS[state].map((d) => d.name)).size).toBe(DISTRICTS[state].length);
    expect(all.filter((d) => !(d.lat > 6 && d.lat < 37 && d.lon > 68 && d.lon < 98))).toEqual([]);
    expect(all.filter((d) => !/[\u0900-\u097F]/.test(d.hi))).toEqual([]);
    expect(placeName("Ghaziabad", "hi")).toBe("गाजियाबाद");
  });
  it("gives a listed district its own position", () => {
    expect(listedPlace("Bihar", "Aurangabad")).toMatchObject({ lat: 24.75, lon: 84.37 });
    expect(listedPlace("Bihar", "Nowhere")).toBeNull();
  });
});

describe("live location", () => {
  it("keeps the exact position and reads the district", () => {
    expect(readPlace(answer("Uttar Pradesh", "Ghaziabad district"), 28.7, 77.5)).toEqual({ state: "Uttar Pradesh", district: "Ghaziabad", lat: 28.7, lon: 77.5 });
  });
  it("matches differently written names", () => {
    expect(readPlace(answer("Jammu and Kashmir", "Doda district"), 33.1, 75.5)).toMatchObject({ state: "Jammu & Kashmir", district: "Doda" });
    expect(readPlace(answer("National Capital Territory of Delhi", "New Delhi district"), 28.6, 77.2)?.state).toBe("Delhi");
    expect(readPlace(answer("Keralam", "Wayanad district"), 11.6, 76.1)?.state).toBe("Kerala");
    expect(readPlace(answer("Andhra Pradesh", "Nellore district"), 14.4, 79.9)?.district).toBe("Sri Potti Sriramulu Nellore");
    expect(readPlace(answer("Dadra and Nagar Haveli and Daman and Diu", "Daman district"), 20.4, 72.8)).toMatchObject({ state: "Daman & Diu", district: "Daman" });
  });
  it("falls back to the nearest district of that state", () => {
    expect(readPlace(answer("Rajasthan", "Unknown district"), 25.8, 72.2)?.district).toBe("Balotra");
  });
  it("refuses places outside India and empty answers", () => {
    expect(readPlace(answer("Bagmati", "Kathmandu", "NP"), 27.7, 85.3)).toBeNull();
    expect(readPlace({ countryCode: "IN" }, 20, 78)).toBeNull();
  });
  it("finds the nearest district without the geocoder, and nothing far from India", () => {
    expect(nearestPlace(28.67, 77.45)).toMatchObject({ state: "Uttar Pradesh", district: "Ghaziabad" });
    expect(nearestPlace(51.5, -0.1)).toBeNull();
  });
});
