import { useState } from "react";
import { Stage } from "@/components/Stage";
import { Choices } from "@/components/ui";
import { CROPS } from "@/data/crops";
import { formatDay, today } from "@/lib/dates";
import { useApp } from "@/state/app";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

export default function Calendar() {
  const { t, lang, farm } = useApp();
  const [show, setShow] = useState<"all" | "sow" | "harvest">("all");
  const now = Number(today().slice(5, 7));
  const name = (month: number, style: "short" | "long" | "narrow") => formatDay(`2026-${String(month).padStart(2, "0")}-15`, lang, { month: style });
  const crops = CROPS.filter((crop) => crop.sow && (show === "all" || crop[show]?.includes(now)));
  return (
    <>
      <Stage scene="wheel" title={t("Crop calendar")} lead={t("Usual months for irrigated land in north and central India. Your local dates can differ by a few weeks.")} />
      <Choices label={t("Show")} value={show} onChange={setShow} options={[["all", t("All crops")], ["sow", t("Sow in {m}", { m: name(now, "long") })], ["harvest", t("Harvest in {m}", { m: name(now, "long") })]]} />
      <p className="mb-2 mt-5 flex gap-5"><span className="flex items-center gap-2"><i className="h-4 w-6 rounded-sm bg-khet" />{t("Sowing")}</span><span className="flex items-center gap-2"><i className="h-4 w-6 rounded-sm bg-sarson" />{t("Harvest")}</span></p>
      {crops.length === 0 ? <p className="py-6">{t("No crop on this list this month.")}</p> : (
        <div className="panel relative overflow-hidden">
          <table className="w-full table-fixed text-left">
            <thead><tr className="border-b-2 border-ink/70"><th className="w-24 p-2 font-semibold sm:w-36 sm:p-3">{t("Crop")}</th>{MONTHS.map((month) => <th key={month} className={`py-3 text-center text-sm font-semibold ${month === now ? "bg-neel text-on-neel" : ""}`} aria-current={month === now ? "date" : undefined}><span className="sm:hidden" aria-hidden>{name(month, "narrow")}</span><span className="sr-only sm:not-sr-only">{name(month, "short")}</span></th>)}</tr></thead>
            <tbody>{crops.map((crop) => (
              <tr key={crop.id} className="border-b border-line last:border-b-0">
                <th className="break-words p-2 font-semibold sm:p-3">{t(crop.name)}{farm?.crop === crop.id && <span className="block text-sm font-normal text-soft">{t("Your crop")}</span>}</th>
                {MONTHS.map((month) => { const sow = crop.sow!.includes(month); const harvest = crop.harvest!.includes(month); return <td key={month} className={`px-0.5 ${month === now ? "bg-neel/10" : ""}`}>{(sow || harvest) && <span className={`relative block h-7 rounded-sm ${sow ? "bg-khet" : "bg-sarson"}`}><span className="sr-only">{sow ? t("Sowing") : t("Harvest")}</span></span>}</td>; })}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
