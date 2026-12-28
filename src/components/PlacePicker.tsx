import { useState, type FormEvent } from "react";
import { Field } from "@/components/ui";
import { ALL_STATES, INDIA_STATES, placeName } from "@/data/indiaData";
import { errorText } from "@/lib/api";
import { findDistrict } from "@/lib/weather";
import { useApp, type Place } from "@/state/app";

export function StateSelect({ value, onChange, ...rest }: { value: string; onChange: (state: string) => void; id?: string }) {
  const { lang, t } = useApp();
  return (
    <select {...rest} className="field" value={value} onChange={(event) => onChange(event.target.value)} required>
      <option value="" disabled>{t("Choose")}</option>
      {ALL_STATES.map((state) => <option key={state} value={state}>{placeName(state, lang)}</option>)}
    </select>
  );
}

export function PlaceFields({ state, district, onChange }: { state: string; district: string; onChange: (value: { state: string; district: string }) => void }) {
  const { lang, t } = useApp();
  return (
    <>
      <Field label={t("State")}><StateSelect value={state} onChange={(next) => onChange({ state: next, district: "" })} /></Field>
      <Field label={t("District")}>
        <select className="field" value={district} disabled={!state} onChange={(event) => onChange({ state, district: event.target.value })} required>
          <option value="" disabled>{t("Choose")}</option>
          {[...new Set(INDIA_STATES[state] ?? [])].map((name) => <option key={name} value={name}>{placeName(name, lang)}</option>)}
        </select>
      </Field>
    </>
  );
}

/** Turns a district into a position. Throws an Error whose message can be shown. */
// eslint-disable-next-line react-refresh/only-export-components
export async function locate(state: string, district: string): Promise<Place> {
  const position = await findDistrict(district, state).catch(() => { throw new Error("The weather service is not answering. Please try again."); });
  if (!position) throw new Error("This district was not found. Choose a nearby one.");
  return { state, district, ...position };
}

export function PlacePicker({ onDone }: { onDone?: () => void }) {
  const { t, place, setPlace } = useApp();
  const [value, setValue] = useState({ state: place?.state ?? "", district: place?.district ?? "" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try { setPlace(await locate(value.state, value.district)); onDone?.(); } catch (error) { setProblem(errorText(error)); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <PlaceFields {...value} onChange={setValue} />
      <button className="btn btn-primary" disabled={busy || !value.district}>{busy ? t("Finding") : t("Show my area")}</button>
      {problem && <p className="font-semibold sm:col-span-3" role="alert">{t(problem)}</p>}
    </form>
  );
}
