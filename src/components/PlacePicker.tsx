import { LoaderCircle, LocateFixed } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Field } from "@/components/ui";
import { ALL_STATES, DISTRICTS, placeName } from "@/data/indiaData";
import { errorText } from "@/lib/api";
import { currentPlace, listedPlace } from "@/lib/location";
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
          {(DISTRICTS[state] ?? []).map(({ name }) => <option key={name} value={name}>{placeName(name, lang)}</option>)}
        </select>
      </Field>
    </>
  );
}

/** One tap that reads the phone's real position. */
export function LocateButton({ onPlace, className = "btn btn-sun" }: { onPlace: (place: Place) => void; className?: string }) {
  const { t } = useApp();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const find = async () => {
    setBusy(true);
    setProblem("");
    try { onPlace(await currentPlace()); } catch (error) { setProblem(errorText(error)); }
    setBusy(false);
  };
  return (
    <div>
      <button type="button" className={className} onClick={() => void find()} disabled={busy}>
        {busy ? <LoaderCircle className="animate-spin" size={22} aria-hidden /> : <LocateFixed size={22} aria-hidden />} {busy ? t("Finding your location") : t("Use my live location")}
      </button>
      <p className="mt-2 max-w-prose text-sm text-soft">{t("Your position is rounded to about 1 km and sent to BigDataCloud to find the district, and to Open-Meteo for the weather.")}</p>
      {problem && <p className="mt-2 max-w-prose font-semibold" role="alert">{t(problem)}</p>}
    </div>
  );
}

export function PlacePicker({ onDone }: { onDone?: () => void }) {
  const { t, place, setPlace } = useApp();
  const [value, setValue] = useState({ state: place?.state ?? "", district: place?.district ?? "" });
  const choose = (next: Place) => { setPlace(next); onDone?.(); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = listedPlace(value.state, value.district);
    if (next) choose(next);
  };
  return (
    <div className="space-y-5">
      <LocateButton onPlace={choose} />
      <form onSubmit={submit} className="grid gap-4 border-t border-line pt-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <PlaceFields {...value} onChange={setValue} />
        <button className="btn btn-primary" disabled={!value.district}>{t("Show my area")}</button>
      </form>
    </div>
  );
}
