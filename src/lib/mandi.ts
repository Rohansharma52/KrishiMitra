import { useQuery } from "@tanstack/react-query";
import { cropForCommodity, type Crop } from "@/data/crops";
import { api } from "@/lib/api";

export interface MandiRecord {
  state: string; district: string; market: string; commodity: string; variety: string;
  date: string; min: number; max: number; modal: number;
}
export interface MandiFeed { records: MandiRecord[]; total: number; updatedAt: string | null }
export interface CommodityGroup {
  commodity: string; crop?: Crop; records: MandiRecord[];
  average: number; low: number; high: number; latest: string;
}

export function useMandi(filter: { state?: string; commodity?: string }) {
  return useQuery({
    queryKey: ["mandi", filter.state, filter.commodity],
    queryFn: () => api<MandiFeed>(`/api/mandi?${new URLSearchParams(Object.entries(filter).filter(([, value]) => value))}`),
    enabled: Boolean(filter.state || filter.commodity),
    staleTime: 15 * 60_000,
  });
}

const mean = (values: number[]) => Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);

export function summarise(commodity: string, records: MandiRecord[]): CommodityGroup {
  return {
    commodity,
    crop: cropForCommodity(commodity),
    records: [...records].sort((a, b) => b.modal - a.modal),
    average: mean(records.map((record) => record.modal)),
    low: Math.min(...records.map((record) => record.modal)),
    high: Math.max(...records.map((record) => record.modal)),
    latest: records.reduce((latest, record) => (record.date > latest ? record.date : latest), ""),
  };
}

/** Farm crops first, then the commodities sold in the most mandis. */
export function groupByCommodity(records: MandiRecord[]): CommodityGroup[] {
  const groups = new Map<string, MandiRecord[]>();
  for (const record of records) groups.set(record.commodity, [...(groups.get(record.commodity) ?? []), record]);
  return [...groups]
    .map(([commodity, list]) => summarise(commodity, list))
    .sort((a, b) => Number(Boolean(b.crop)) - Number(Boolean(a.crop)) || b.records.length - a.records.length || a.commodity.localeCompare(b.commodity));
}

/** The feed adds notes to some district names, such as "Jalaun (Orai)". */
export const sameDistrict = (a: string, b: string) => {
  const plain = (name: string) => name.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z]/g, "");
  return Boolean(plain(a)) && plain(a) === plain(b);
};

/** Price of a crop near the farmer: the farmer's district when it has reported, otherwise the state. */
export function localPrice(crop: Crop, records: MandiRecord[], district: string) {
  const matches = records.filter((record) => crop.feed.test(record.commodity));
  if (!matches.length) return null;
  const near = matches.filter((record) => sameDistrict(record.district, district));
  return { ...summarise(crop.name, near.length ? near : matches), inDistrict: near.length > 0 };
}

export function profit({ price, cost, yieldPerAcre, acres }: { price: number; cost: number; yieldPerAcre: number; acres: number }) {
  const income = price * yieldPerAcre * acres;
  const spend = cost * yieldPerAcre * acres;
  return { income: Math.round(income), spend: Math.round(spend), profit: Math.round(income - spend), perAcre: Math.round((price - cost) * yieldPerAcre) };
}
