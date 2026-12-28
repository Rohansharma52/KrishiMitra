import { Check } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { GrowingPlant, Seeds } from "@/components/Motion";
import { LocateButton, PlaceFields } from "@/components/PlacePicker";
import { Stage } from "@/components/Stage";
import { Choices, Field, Loading } from "@/components/ui";
import { cropById, FARM_CROPS } from "@/data/crops";
import { placeName } from "@/data/indiaData";
import { api, errorText } from "@/lib/api";
import { addDays, formatDay, today } from "@/lib/dates";
import type { FarmerProfile } from "@/lib/eligibility";
import type { Method, Soil } from "@/lib/irrigation";
import { listedPlace } from "@/lib/location";
import { METHODS, SOILS } from "@/data/farming";
import { useApp, type Place, type User } from "@/state/app";

const STEPS = ["About you", "Your village", "Your land", "Your crop", "Check and save"] as const;
const GENDERS = [["female", "Woman"], ["male", "Man"], ["other", "Other"]] as const;
const CATEGORIES = [["General", "General"], ["OBC", "OBC"], ["SC", "SC"], ["ST", "ST"], ["", "Prefer not to say"]] as const;
const TENURES = [["own", "My family's own"], ["rent", "Rented or shared"], ["both", "Both"]] as const;
const FARMING = ["Crops", "Fruit and vegetables", "Dairy and livestock", "Fisheries", "Organic farming"] as const;
const SOIL_TEST = [["ph", "pH", 3, 11], ["n", "Nitrogen (N)", 0, 5000], ["p", "Phosphorus (P)", 0, 5000], ["k", "Potassium (K)", 0, 5000]] as const;

export default function Register() {
  const { user, ready } = useApp();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/sign-in" replace />;
  return <Details key={user.id} user={user} />;
}

/** Details of a signed-in farmer, asked once after sign-in and changed here later. */
function Details({ user }: { user: User }) {
  const { t, lang, farm, place, saveFarm, setPlace, refreshUser } = useApp();
  const old = user.profile;
  const now = today();
  const year = Number(now.slice(0, 4));
  const [step, setStep] = useState(0);
  const [back, setBack] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [spot, setSpot] = useState<Place | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [form, setForm] = useState({
    name: user.name, gender: old?.gender ?? ("" as FarmerProfile["gender"]), birthYear: String(old?.birthYear ?? ""), category: old ? old.category : (null as FarmerProfile["category"] | null),
    state: user.state || place?.state || "", district: user.district || place?.district || "", village: user.village,
    tenure: old?.tenure ?? ("" as FarmerProfile["tenure"] | ""), landAcres: String(old?.landAcres ?? farm?.acres ?? ""), farming: old?.farming ?? ("Crops" as FarmerProfile["farming"]), taxpayer: old?.taxpayer ?? ("" as FarmerProfile["taxpayer"]),
    planted: farm ? "yes" : old ? "no" : "", crop: farm?.crop ?? "", acres: String(farm?.acres ?? ""), sowDate: farm?.sowDate ?? "", lastIrrigated: farm?.lastIrrigated ?? "",
    soil: farm?.soil ?? ("" as Soil | ""), method: farm?.method ?? ("" as Method | ""),
    ph: String(old?.soilTest.ph ?? ""), n: String(old?.soilTest.n ?? ""), p: String(old?.soilTest.p ?? ""), k: String(old?.soilTest.k ?? ""),
    agreed: false,
  });
  const set = (change: Partial<typeof form>) => setForm((current) => ({ ...current, ...change }));
  const shownOnce = useRef(false);
  useEffect(() => {
    if (!shownOnce.current) { shownOnce.current = true; return; }
    if (done) { scrollTo({ top: 0 }); return; }
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "center" });
  }, [step, done]);

  const go = (next: number) => { setProblem(""); setBack(next < step); setStep(next); };
  const number = (value: string) => (value.trim() === "" ? null : Number(value));

  const save = async () => {
    setBusy(true);
    setProblem("");
    try {
      const known = [spot, farm, place].find((item) => item?.state === form.state && item.district === form.district);
      const position = known ?? listedPlace(form.state, form.district);
      if (!position) throw new Error("Choose your district from the list.");
      const profile: FarmerProfile = {
        gender: form.gender, birthYear: Number(form.birthYear), category: form.category ?? "", tenure: form.tenure as FarmerProfile["tenure"], landAcres: Number(form.landAcres),
        farming: form.farming, taxpayer: form.taxpayer, soilTest: { ph: number(form.ph), n: number(form.n), p: number(form.p), k: number(form.k) },
      };
      await api("/api/auth/me", { method: "PATCH", body: { name: form.name.trim(), state: form.state, district: form.district, village: form.village.trim(), lang, profile } });
      if (form.planted === "yes") await saveFarm({ crop: form.crop, soil: form.soil as Soil, method: form.method as Method, acres: Number(form.acres), sowDate: form.sowDate, lastIrrigated: form.lastIrrigated || form.sowDate, state: form.state, district: form.district, lat: position.lat, lon: position.lon });
      else setPlace({ state: form.state, district: form.district, lat: position.lat, lon: position.lon });
      await refreshUser();
      setDone(true);
    } catch (error) { setProblem(errorText(error)); }
    setBusy(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step < STEPS.length - 1) go(step + 1); else void save();
  };

  if (done) {
    return (
      <>
        <Stage scene="field" input={{ hour: 6.8 }} title={t("Registration complete")} lead={t("Namaste, {name}", { name: form.name.trim() })}>
          <div className="mt-7 flex flex-wrap gap-3"><Link to="/" viewTransition className="btn btn-sun">{t("See today's advice")}</Link><Link to="/schemes" viewTransition className="btn btn-glass">{t("Schemes for me")}</Link></div>
        </Stage>
        <Seeds />
      </>
    );
  }

  const row = (label: string, value: ReactNode, to: number) => (
    <div className="grid grid-cols-[1fr_auto] gap-x-4 border-b border-line py-3 sm:grid-cols-[14rem_1fr_auto]">
      <dt className="text-soft">{t(label)}</dt><dd className="row-start-2 min-w-0 break-words font-semibold sm:row-start-auto">{value}</dd>
      <dd className="row-span-2 self-center sm:row-span-1"><button type="button" className="link min-h-[44px]" onClick={() => go(to)} aria-label={`${t("Edit")}: ${t(label)}`}>{t("Edit")}</button></dd>
    </div>
  );
  const crop = cropById(form.crop);

  return (
    <>
      <Stage scene="field" short input={{ hour: 7 }} title={old ? t("My details") : t("Farmer registration")} lead={t("Takes about two minutes. Your answers decide which schemes, prices and advice you see.")} />
      <div className="grid items-start gap-6 lg:grid-cols-[17rem_1fr]">
        <aside className="lg:sticky lg:top-24">
          <GrowingPlant stage={step} className="mx-auto hidden h-56 lg:block" />
          <ol className="flex max-lg:min-h-[5.25rem] lg:mt-4 lg:flex-col" aria-label={t("Steps")}>
            {STEPS.map((name, index) => (
              <li key={name} className="step relative flex-1 lg:flex-none" data-state={index < step ? "done" : index === step ? "now" : "next"} aria-current={index === step ? "step" : undefined}>
                <button type="button" disabled={index >= step} onClick={() => go(index)} className="flex w-full flex-col items-center gap-1.5 rounded text-center lg:min-h-[52px] lg:flex-row lg:gap-3 lg:text-left">
                  <span className="step-dot">{index < step ? <Check size={18} aria-hidden /> : index + 1}</span>
                  <span className={`text-sm leading-tight lg:text-base ${index === step ? "font-semibold" : "text-soft max-sm:sr-only"}`}>{t(name)}</span>
                </button>
              </li>
            ))}
          </ol>
        </aside>

        <form onSubmit={submit} className="panel overflow-hidden p-5 sm:p-8">
          <GrowingPlant stage={step} className="float-right -mb-6 -mt-3 h-20 lg:hidden" />
          <div key={step} className={`step-body ${back ? "step-back" : ""}`}>
            <h2 ref={heading} tabIndex={-1} className="outline-none">{t(STEPS[step])}</h2>

            {step === 0 && (
              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                <Field label={t("Full name")}><input className="field" autoComplete="name" maxLength={80} minLength={2} required value={form.name} onChange={(event) => set({ name: event.target.value })} /></Field>
                <Field label={t("Year of birth")} hint={t("Some schemes have an age limit.")}><input className="field" type="number" inputMode="numeric" min={1920} max={year - 18} placeholder="1985" required value={form.birthYear} onChange={(event) => set({ birthYear: event.target.value })} /></Field>
                <div className="sm:col-span-2"><Choices label={t("Gender")} required value={form.gender} options={GENDERS.map(([key, name]) => [key, t(name)] as const)} onChange={(gender) => set({ gender })} /></div>
                <div className="sm:col-span-2"><Choices label={t("Category")} hint={t("Used only to find schemes meant for you.")} required value={form.category} options={CATEGORIES.map(([key, name]) => [key, t(name)] as const)} onChange={(category) => set({ category })} /></div>
              </div>
            )}

            {step === 1 && (
              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2"><LocateButton className="btn btn-plain" onPlace={(found) => { setSpot(found); set({ state: found.state, district: found.district }); }} /></div>
                <PlaceFields state={form.state} district={form.district} onChange={set} />
                <Field label={t("Village or town")}><input className="field" maxLength={80} minLength={2} required value={form.village} onChange={(event) => set({ village: event.target.value })} /></Field>
              </div>
            )}

            {step === 2 && (
              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                <Field label={t("Total land in acres")} hint={t("All your fields together. 1 hectare is about 2.5 acres.")}><input className="field" type="number" inputMode="decimal" min="0.1" max="10000" step="any" required value={form.landAcres} onChange={(event) => set({ landAcres: event.target.value })} /></Field>
                <Field label={t("Type of farming")}><select className="field" value={form.farming} onChange={(event) => set({ farming: event.target.value as FarmerProfile["farming"] })}>{FARMING.map((name) => <option key={name} value={name}>{t(name)}</option>)}</select></Field>
                <div className="sm:col-span-2"><Choices label={t("Whose land is it?")} required value={form.tenure} options={TENURES.map(([key, name]) => [key, t(name)] as const)} onChange={(tenure) => set({ tenure })} /></div>
                <div className="sm:col-span-2"><Choices label={t("Does anyone in your family pay income tax?")} hint={t("PM-KISAN depends on this.")} value={form.taxpayer} options={[["no", t("No")], ["yes", t("Yes")]]} onChange={(taxpayer) => set({ taxpayer })} /></div>
              </div>
            )}

            {step === 3 && (
              <div className="mt-5 grid gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2"><Choices label={t("Is a crop growing in your field now?")} required value={form.planted} options={[["yes", t("Yes")], ["no", t("No")]]} onChange={(planted) => set({ planted })} /></div>
                {form.planted === "yes" && <>
                  <Field label={t("Crop")}><select className="field" required value={form.crop} onChange={(event) => set({ crop: event.target.value })}><option value="" disabled>{t("Choose")}</option>{FARM_CROPS.map((item) => <option key={item.id} value={item.id}>{t(item.name)}</option>)}</select></Field>
                  <Field label={t("Acres under this crop")}><input className="field" type="number" inputMode="decimal" min="0.1" max={form.landAcres || 10000} step="any" required value={form.acres} onChange={(event) => set({ acres: event.target.value })} /></Field>
                  <Field label={t("Sowing date")}><input className="field" type="date" required min={addDays(now, -400)} max={addDays(now, 90)} value={form.sowDate} onChange={(event) => set({ sowDate: event.target.value })} /></Field>
                  <Field label={t("Last irrigation")} hint={t("Leave empty if you have not irrigated since sowing.")}><input className="field" type="date" min={form.sowDate || undefined} max={now} value={form.lastIrrigated} onChange={(event) => set({ lastIrrigated: event.target.value })} /></Field>
                  <div className="sm:col-span-2"><Choices label={t("Soil")} required value={form.soil} options={SOILS.map(([key, name]) => [key, t(name)] as const)} onChange={(soil) => set({ soil })} /></div>
                  <div className="sm:col-span-2"><Choices label={t("How do you irrigate?")} required value={form.method} options={METHODS.map(([key, name]) => [key, t(name)] as const)} onChange={(method) => set({ method })} /></div>
                </>}
                <details className="rounded border-2 border-line px-4 sm:col-span-2">
                  <summary className="min-h-[52px] py-3 font-semibold">{t("I have a Soil Health Card (optional)")}</summary>
                  <div className="grid grid-cols-2 gap-4 pb-5 pt-2 sm:grid-cols-4">{SOIL_TEST.map(([key, name, min, max]) => <Field key={key} label={t(name)}><input className="field" type="number" inputMode="decimal" min={min} max={max} step="any" value={form[key]} onChange={(event) => set({ [key]: event.target.value })} /></Field>)}</div>
                  <p className="pb-4 text-sm text-soft">{t("Copy the numbers from the card. N, P and K are in kg per hectare. They make fertilizer answers fit your field.")}</p>
                </details>
              </div>
            )}

            {step === 4 && (
              <>
                <dl className="mt-3 border-t border-line">
                  {row("Full name", form.name, 0)}
                  {row("Year of birth", form.birthYear, 0)}
                  {row("Village or town", `${form.village}, ${placeName(form.district, lang)}, ${placeName(form.state, lang)}`, 1)}
                  {row("Total land in acres", `${form.landAcres}, ${t(TENURES.find(([key]) => key === form.tenure)?.[1] ?? "")}`, 2)}
                  {row("Type of farming", t(form.farming), 2)}
                  {row("Crop", form.planted === "yes" && crop ? `${t(crop.name)}, ${t("{n} acres", { n: form.acres })}, ${formatDay(form.sowDate, lang, { day: "numeric", month: "long", year: "numeric" })}` : t("No crop in the field now"), 3)}
                </dl>
                <label className="mt-6 flex items-start gap-3"><input type="checkbox" required checked={form.agreed} onChange={(event) => set({ agreed: event.target.checked })} className="mt-1 h-6 w-6 shrink-0 accent-[rgb(var(--neel))]" /><span className="max-w-prose">{t("These details are correct. Krishi Mitra may keep them to give me advice and find schemes. I can change or delete them at any time.")}</span></label>
                <p className="mt-4 max-w-prose rounded bg-sunk p-4">{t("Krishi Mitra never asks for your Aadhaar, bank account or PIN. It is not a government site, and this is not an application for a scheme.")}</p>
              </>
            )}
          </div>

          {problem && <p className="mt-5 font-semibold text-laal" role="alert">{t(problem)}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {step > 0 ? <button type="button" className="btn btn-plain" onClick={() => go(step - 1)} disabled={busy}>{t("Back")}</button> : <Link className="link" to="/">{t("Do this later")}</Link>}
            <button className="btn btn-primary ml-auto" disabled={busy}>{busy ? t("Saving") : step === STEPS.length - 1 ? t("Save my details") : t("Next")}</button>
          </div>
        </form>
      </div>
    </>
  );
}
