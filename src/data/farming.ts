import type { Method, Soil } from "@/lib/irrigation";

export const SOILS = [["loamy", "Loam"], ["clay", "Clay"], ["black", "Black soil"], ["sandy", "Sandy"]] as const satisfies readonly (readonly [Soil, string])[];
export const METHODS = [["flood", "Flood or furrow"], ["sprinkler", "Sprinkler"], ["drip", "Drip"]] as const satisfies readonly (readonly [Method, string])[];
