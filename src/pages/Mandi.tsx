import { Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { StateSelect } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Field, Loading, Problem } from "@/components/ui";
import { commodityHindi } from "@/data/commodities";
import { CROPS, MSP_SEASONS, type Crop } from "@/data/crops";
import { placeName } from "@/data/indiaData";
import { formatDay, today } from "@/lib/dates";
import { mspIsOld } from "@/lib/facts";
import { groupByCommodity, profit, sameDistrict, useMandi, type CommodityGroup, type MandiRecord } from "@/lib/mandi";
import { rupees } from "@/lib/format";
import { useApp } from "@/state/app";

function Profit({ crop, price }: { crop: Crop; price: number }) {
  const { t, farm } = useApp();
  const msp = crop.msp!;
  const [values, setValues] = useState({ price, cost: msp.cost, yieldPerAcre: msp.yieldPerAcre, acres: farm?.crop === crop.id ? farm.acres : 1 });
  const result = profit(values);
  const input = (key: keyof typeof values, label: string, hint?: string) => (
    <Field label={t(label)} hint={hint && t(hint)}><input className="field" type="number" inputMode="decimal" min={0} step="any" value={values[key]} onChange={(event) => setValues({ ...values, [key]: Math.max(0, event.target.valueAsNumber || 0) })} /></Field>
  );
  return (
    <div className="mt-5 border-t border-line pt-5">
      <h3>{t("Work out your profit")}</h3>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {input("price", "Price per quintal")}
        {input("cost", "Your cost per quintal", "Starts with the government's cost estimate")}
        {input("yieldPerAcre", "Quintals per acre", "Starts with a rough all-India average")}
        {input("acres", "Acres")}
      </div>
      <p className="mt-4 text-lg">{t("Income {i}, cost {c}", { i: rupees(result.income), c: rupees(result.spend) })}<strong className={`ml-3 font-display text-xl ${result.profit >= 0 ? "text-khet" : "text-laal"}`}>{t(result.profit >= 0 ? "Profit {p}" : "Loss {p}", { p: rupees(Math.abs(result.profit)) })}</strong></p>
    </div>
  );
}

function Rates({ records, showState }: { records: MandiRecord[]; showState?: boolean }) {
  const { t, lang, place } = useApp();
  const [all, setAll] = useState(false);
  const rows = all ? records : records.slice(0, 8);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left tabular-nums">
          <thead className="border-b-2 border-ink/70"><tr>{["Mandi", "Usual", "Lowest", "Highest", "Date"].map((head, i) => <th key={head} className={`py-2 pr-3 font-semibold ${i && i < 4 ? "text-right" : ""} ${i === 4 ? "hidden sm:table-cell" : ""}`}>{t(head)}</th>)}</tr></thead>
          <tbody>
            {rows.map((record, index) => (
              <tr key={index} className={`border-b border-line ${place && sameDistrict(record.district, place.district) ? "bg-sarson/20" : ""}`}>
                <td className="py-2 pr-3">{record.market.replace(/\s*APMC$/i, "")}<span className="block text-sm text-soft">{placeName(record.district, lang)}{showState && `, ${placeName(record.state, lang)}`}{record.variety && record.variety !== "Other" && `, ${record.variety}`}</span></td>
                <td className="pr-3 text-right font-bold">{rupees(record.modal)}</td><td className="pr-3 text-right">{rupees(record.min)}</td><td className="pr-3 text-right">{rupees(record.max)}</td>
                <td className="hidden whitespace-nowrap sm:table-cell">{record.date && formatDay(record.date, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {records.length > 8 && <button className="link mt-2 block min-h-[44px]" onClick={() => setAll(!all)}>{all ? t("Show fewer") : t("Show all {n}", { n: records.length })}</button>}
    </>
  );
}

function Commodity({ group }: { group: CommodityGroup }) {
  const { t, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [india, setIndia] = useState(false);
  const name = group.crop ? t(group.crop.name) : lang === "hi" ? (commodityHindi(group.commodity) ?? group.commodity) : t(group.commodity);
  const national = useMandi({ commodity: india ? group.commodity : undefined });
  const msp = group.crop?.msp;
  const gap = msp ? group.average - msp.price : 0;
  const best = useMemo(() => [...(national.data?.records ?? [])].sort((a, b) => b.modal - a.modal), [national.data]);
  return (
    <li className="border-b border-line">
      <button className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 rounded px-2 py-4 text-left hover:bg-sunk sm:grid-cols-[1.4fr_1fr_1fr]" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span><strong className="font-display text-lg">{name}</strong><span className="block text-sm text-soft">{name !== group.commodity ? `${group.commodity}, ` : ""}{t("{n} reports", { n: group.records.length })}</span></span>
        <span className="text-right sm:text-left"><strong className="font-display text-xl tabular-nums">{rupees(group.average)}</strong>{group.low !== group.high && <span className="block text-sm text-soft">{rupees(group.low)}–{rupees(group.high)}</span>}</span>
        {msp && <span className={`col-span-2 text-sm font-semibold sm:col-span-1 ${gap >= 0 ? "text-khet" : "text-laal"}`}>{t(gap >= 0 ? "{r} above the support price" : "{r} below the support price", { r: rupees(Math.abs(gap)) })}</span>}
      </button>
      {open && (
        <div className="px-1 pb-6 pt-2">
          <Rates records={group.records} />
          {india ? national.isPending ? <Loading /> : national.isError ? <Problem error={national.error} retry={() => national.refetch()} /> : <div className="mt-5"><h3 className="mb-2">{t("Best prices in India today")}</h3><Rates records={best} showState /></div>
            : <button className="btn btn-plain mt-3" onClick={() => setIndia(true)}>{t("Compare with all of India")}</button>}
          {group.crop?.msp && <Profit crop={group.crop} price={group.average} />}
        </div>
      )}
    </li>
  );
}

function SupportPrices() {
  const { t } = useApp();
  return (
    <details className="panel mt-8 p-5">
      <summary className="font-display text-lg font-bold">{t("Government support prices (MSP)")}</summary>
      <div className="overflow-x-auto"><table className="mt-4 w-full min-w-[26rem] text-left tabular-nums">
        <thead className="border-b-2 border-ink/70"><tr>{["Crop", "Season", "Support price", "Government's cost estimate"].map((head, i) => <th key={head} className={`py-2 pr-4 font-semibold ${i > 1 ? "text-right" : ""}`}>{t(head)}</th>)}</tr></thead>
        <tbody>{CROPS.filter((crop) => crop.msp).map((crop) => <tr key={crop.id} className="border-b border-line"><td className="py-2 pr-4 font-semibold">{t(crop.name)}</td><td className="pr-4">{t({ kharif: "Kharif", rabi: "Rabi", annual: "Sugar season" }[crop.msp!.season])} {MSP_SEASONS[crop.msp!.season]}</td><td className="pr-4 text-right font-bold">{rupees(crop.msp!.price)}</td><td className="pr-4 text-right">{rupees(crop.msp!.cost)}</td></tr>)}</tbody>
      </table></div>
      <p className="mt-3 max-w-prose text-sm text-soft">{t("Rupees per quintal, as approved by the Cabinet Committee on Economic Affairs in May and September 2026. Sugarcane shows the fair and remunerative price.")}</p>
      {(["kharif", "rabi", "annual"] as const).some((season) => mspIsOld(season, today())) && <p className="mt-3 max-w-prose font-semibold">{t("The government may have announced newer support prices. Confirm before you sell.")}</p>}
    </details>
  );
}

export default function Mandi() {
  const { t, lang, place } = useApp();
  const [state, setState] = useState(place?.state ?? "");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(25);
  const query = useDeferredValue(search.trim().toLowerCase());
  const feed = useMandi({ state });
  const groups = useMemo(() => groupByCommodity(feed.data?.records ?? []), [feed.data]);
  const shown = groups.filter((group) => !query || [group.commodity, commodityHindi(group.commodity), group.crop?.name, group.crop?.hi, ...group.records.map((record) => `${record.market} ${record.district} ${placeName(record.district, "hi")}`)].some((name) => name?.toLowerCase().includes(query)));
  const latest = groups.reduce((date, group) => (group.latest > date ? group.latest : date), "");
  return (
    <>
      <Stage scene="heap" title={t("Mandi prices")} lead={latest ? t("Reported by mandis up to {date}. Rupees per quintal, from data.gov.in.", { date: formatDay(latest, lang, { day: "numeric", month: "long" }) }) : t("Daily prices from data.gov.in, in rupees per quintal.")} />
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <Field label={t("State")}><StateSelect value={state} onChange={(next) => { setState(next); setLimit(25); }} /></Field>
        <Field label={t("Crop, mandi or district")}><input className="field" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Search")} /></Field>
      </div>
      {!state ? <p className="py-6">{t("Choose a state to see its prices.")}</p> : feed.isPending ? <Loading label={t("Getting today's prices")} /> : feed.isError ? <Problem error={feed.error} retry={() => feed.refetch()} /> : shown.length === 0 ? (
        <p className="flex items-center gap-3 py-6"><Search aria-hidden /> {query ? t("Nothing matches your search.") : t("No mandi in {state} has reported prices today. They usually report from late morning.", { state: placeName(state, lang) })}</p>
      ) : (
        <>
          <ul className="border-t border-line">{shown.slice(0, limit).map((group) => <Commodity key={`${state}-${group.commodity}`} group={group} />)}</ul>
          {shown.length > limit && <button className="btn btn-plain mt-4" onClick={() => setLimit(limit + 50)}>{t("Show more")}</button>}
        </>
      )}
      <SupportPrices />
    </>
  );
}
