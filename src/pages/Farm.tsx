import { Printer } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FieldWeek } from "@/components/FieldWeek";
import { LocateButton, PlaceFields } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Choices, Field, Listen, Loading, Problem } from "@/components/ui";
import { cropById, FARM_CROPS } from "@/data/crops";
import { placeName } from "@/data/indiaData";
import { adviceText } from "@/lib/advice";
import { errorText } from "@/lib/api";
import { addDays, formatDay, today } from "@/lib/dates";
import { listedPlace } from "@/lib/location";
import { EFFICIENCY, type Farm, type Method, type Soil } from "@/lib/irrigation";
import { useApp, type Place } from "@/state/app";
import { useFarmPlan } from "@/state/useFarmPlan";
import { sceneInput } from "@/state/useSceneInput";

const SOILS = [["loamy", "Loam"], ["clay", "Clay"], ["black", "Black soil"], ["sandy", "Sandy"]] as const satisfies readonly (readonly [Soil, string])[];
const METHODS = [["flood", "Flood or furrow"], ["sprinkler", "Sprinkler"], ["drip", "Drip"]] as const satisfies readonly (readonly [Method, string])[];

function FarmForm({ onDone }: { onDone: () => void }) {
  const { t, farm, place, saveFarm } = useApp();
  const now = today();
  const [form, setForm] = useState({
    crop: farm?.crop ?? "", soil: farm?.soil ?? ("loamy" as Soil), method: farm?.method ?? ("flood" as Method), acres: String(farm?.acres ?? ""),
    sowDate: farm?.sowDate ?? "", lastIrrigated: farm?.lastIrrigated ?? "", state: farm?.state ?? place?.state ?? "", district: farm?.district ?? place?.district ?? "",
  });
  const [spot, setSpot] = useState<Place | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const set = (change: Partial<typeof form>) => setForm((current) => ({ ...current, ...change }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      const known = [spot, farm, place].find((item) => item?.state === form.state && item.district === form.district);
      const position = known ?? listedPlace(form.state, form.district);
      if (!position) throw new Error("Choose your district from the list.");
      await saveFarm({ ...form, acres: Number(form.acres), lastIrrigated: form.lastIrrigated || form.sowDate, lat: position.lat, lon: position.lon });
      toast.success(t("Farm saved"));
      onDone();
    } catch (error) { setProblem(errorText(error)); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-6 sm:grid-cols-2">
      <Field label={t("Crop")}><select className="field" required value={form.crop} onChange={(event) => set({ crop: event.target.value })}><option value="" disabled>{t("Choose")}</option>{FARM_CROPS.map((crop) => <option key={crop.id} value={crop.id}>{t(crop.name)}</option>)}</select></Field>
      <Field label={t("Land in acres")}><input className="field" type="number" inputMode="decimal" min="0.1" max="10000" step="any" required value={form.acres} onChange={(event) => set({ acres: event.target.value })} /></Field>
      <Field label={t("Sowing date")}><input className="field" type="date" required min={addDays(now, -400)} max={addDays(now, 90)} value={form.sowDate} onChange={(event) => set({ sowDate: event.target.value })} /></Field>
      <Field label={t("Last irrigation")} hint={t("Leave empty if you have not irrigated since sowing.")}><input className="field" type="date" min={form.sowDate || undefined} max={now} value={form.lastIrrigated} onChange={(event) => set({ lastIrrigated: event.target.value })} /></Field>
      <div className="sm:col-span-2"><LocateButton className="btn btn-plain" onPlace={(found) => { setSpot(found); set({ state: found.state, district: found.district }); }} /></div>
      <PlaceFields state={form.state} district={form.district} onChange={set} />
      <div className="sm:col-span-2"><Choices label={t("Soil")} value={form.soil} options={SOILS.map(([key, name]) => [key, t(name)] as const)} onChange={(soil) => set({ soil })} /></div>
      <div className="sm:col-span-2"><Choices label={t("How do you irrigate?")} value={form.method} options={METHODS.map(([key, name]) => [key, t(name)] as const)} onChange={(method) => set({ method })} /></div>
      {problem && <p className="font-semibold text-laal sm:col-span-2" role="alert">{t(problem)}</p>}
      <div className="flex gap-3 sm:col-span-2"><button className="btn btn-primary" disabled={busy}>{busy ? t("Saving") : t("Save farm")}</button>{farm && <button type="button" className="btn btn-plain" onClick={onDone}>{t("Cancel")}</button>}</div>
    </form>
  );
}

function Report({ farm, onEdit }: { farm: Farm; onEdit: () => void }) {
  const { t, lang, saveFarm } = useApp();
  const { weather, plan } = useFarmPlan();
  const [busy, setBusy] = useState(false);
  const crop = cropById(farm.crop)!;
  const irrigated = async () => {
    setBusy(true);
    const before = farm;
    try {
      await saveFarm({ ...farm, lastIrrigated: today() });
      toast.success(t("Noted. The soil is counted as full from today."), { action: { label: t("Undo"), onClick: () => void saveFarm(before) } });
    } catch (error) { toast.error(t(errorText(error))); }
    setBusy(false);
  };
  const words = plan ? adviceText(plan, farm, t, lang) : null;
  const facts: [string, string][] = [
    ["Sown on", formatDay(farm.sowDate, lang, { day: "numeric", month: "long", year: "numeric" })],
    ["Last irrigation", formatDay(farm.lastIrrigated, lang, { day: "numeric", month: "long" })],
    ["Soil", t(SOILS.find(([key]) => key === farm.soil)![1])],
    ["Irrigation", t(METHODS.find(([key]) => key === farm.method)![1])],
  ];
  return (
    <>
      <Stage scene="soil" input={sceneInput(weather.data, plan)} title={words?.title ?? t(crop.name)} lead={words?.reason}>
        <p className="mt-4 font-semibold">{t(crop.name)}, {t("{n} acres", { n: farm.acres })}. {placeName(farm.district, lang)}, {placeName(farm.state, lang)}</p>
        <div className="no-print mt-6 flex flex-wrap gap-3">
          {plan && plan.age >= 0 && farm.lastIrrigated !== today() && <button className="btn btn-sun" onClick={() => void irrigated()} disabled={busy}>{t("I irrigated today")}</button>}
          {words && <Listen text={`${words.title}. ${words.reason}`} className="btn btn-glass" />}
          <button className="btn btn-glass" onClick={onEdit}>{t("Edit")}</button>
          <button className="btn btn-glass" onClick={() => print()}><Printer size={20} aria-hidden /> {t("Print or save PDF")}</button>
        </div>
      </Stage>
      {weather.isPending ? <Loading /> : !weather.data ? <Problem error={weather.error} retry={() => weather.refetch()} /> : <div className="rounded-lg bg-[#0a2622] print:bg-white"><FieldWeek days={weather.data.days} plan={plan} /></div>}
      <dl className="my-6 grid grid-cols-2 gap-5 border-y border-line py-5 sm:grid-cols-4">{facts.map(([label, value]) => <div key={label}><dt className="text-soft">{t(label)}</dt><dd className="font-semibold">{value}</dd></div>)}</dl>
      {plan && plan.age >= 0 && (
        <details className="panel p-5"><summary className="font-display text-lg font-bold">{t("How this advice is worked out")}</summary>
          <div className="mt-3 max-w-prose space-y-3">
            <p>{t("Every day the crop uses water. The amount depends on heat, sun and wind reported for your district, and on the age of the crop. Rain adds water back. This is the soil water balance method of the UN's Food and Agriculture Organization (FAO Paper 56).")}</p>
            <p>{t("Today your soil has lost {a} mm. This crop starts to suffer at {b} mm.", { a: Math.round(plan.depletionMm), b: Math.round(plan.limitMm) })}</p>
            <p>{t("Of the water you give, about {n}% reaches the roots with your method.", { n: EFFICIENCY[farm.method] * 100 })}</p>
            <p>{t("It is an estimate, not a soil sensor. Before irrigating, dig a hand deep: if the soil forms a ball, wait.")}</p>
          </div>
        </details>
      )}
    </>
  );
}

export default function FarmPage() {
  const { t, farm } = useApp();
  const [editing, setEditing] = useState(false);
  if (farm && !editing) return <Report farm={farm} onEdit={() => setEditing(true)} />;
  return <><Stage scene="soil" title={farm ? t("Edit farm") : t("Add my farm")} lead={t("These details decide when and how much water to give.")} /><FarmForm onDone={() => setEditing(false)} /></>;
}
