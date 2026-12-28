import { LoaderCircle, Square, Volume2 } from "lucide-react";
import { useEffect, useId, useState, type ReactElement, cloneElement } from "react";
import { toast } from "sonner";
import { errorText } from "@/lib/api";
import { speak, stopSpeaking } from "@/lib/speech";
import { useApp } from "@/state/app";

export function Loading({ label }: { label?: string }) {
  const { t } = useApp();
  return (
    <p className="flex items-center gap-3 py-8 text-soft" role="status">
      <LoaderCircle className="animate-spin" size={22} aria-hidden /> {label ?? t("Loading")}
    </p>
  );
}

export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useApp();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded border-2 border-laal bg-surface p-4" role="alert">
      <p>{t(errorText(error))}</p>
      {retry && <button className="link" onClick={retry}>{t("Try again")}</button>}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactElement<{ id?: string; "aria-describedby"?: string }> }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">{label}</label>
      {cloneElement(children, { id, "aria-describedby": hint ? `${id}-hint` : undefined })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-soft">{hint}</p>}
    </div>
  );
}

export function Choices<T extends string>({ label, value, options, onChange, required, hint }: { label: string; required?: boolean; hint?: string; value: T | "" | null; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      {hint && <p className="-mt-1 mb-2 text-sm text-soft">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map(([key, text]) => (
          <label key={key} className="choice relative flex min-h-[48px] items-center rounded-full border-2 border-line bg-surface px-5 transition-colors duration-200 hover:border-soft has-[:checked]:border-neel has-[:checked]:bg-neel has-[:checked]:text-on-neel has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neel">
            <input type="radio" className="sr-only" name={name} required={required} checked={value === key} onChange={() => onChange(key)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Listen({ text, className = "btn btn-quiet" }: { text: string; className?: string }) {
  const { lang, t } = useApp();
  const [playing, setPlaying] = useState(false);
  useEffect(() => stopSpeaking, []);
  const toggle = () => {
    if (playing) { stopSpeaking(); setPlaying(false); return; }
    if (speak(text, lang, () => setPlaying(false))) setPlaying(true);
    else toast.error(t("This phone has no voice for this language."));
  };
  return (
    <button type="button" className={className} onClick={toggle}>
      {playing ? <Square size={18} aria-hidden /> : <Volume2 size={20} aria-hidden />} {playing ? t("Stop") : t("Listen")}
    </button>
  );
}
