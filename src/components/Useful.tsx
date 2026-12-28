import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, errorText } from "@/lib/api";
import { useApp } from "@/state/app";

/** One tap that tells whether an answer helped. After a "no" the farmer may say why. */
export function Useful({ about, subject, question }: { about: "advice" | "chat" | "scan"; subject: string; question?: string }) {
  const { t, lang } = useApp();
  const [step, setStep] = useState<"ask" | "why" | "done">("ask");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const send = async (good: boolean, words = "") => {
    setProblem("");
    try {
      await api("/api/feedback", { body: { about, subject: subject.slice(0, 200), good, text: words, lang } });
      setStep("done");
    } catch (error) { setProblem(errorText(error)); }
  };
  if (step === "done") return <p role="status" className="font-semibold text-khet">{t("Thank you. This makes Krishi Mitra better.")}</p>;
  return (
    <div className="border-t border-line pt-4">
      {step === "ask" ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-semibold">{question ?? t("Did this help?")}</p>
          <button type="button" className="btn btn-plain px-4" onClick={() => void send(true)}><ThumbsUp size={18} aria-hidden /> {t("Yes")}</button>
          <button type="button" className="btn btn-plain px-4" onClick={() => setStep("why")}><ThumbsDown size={18} aria-hidden /> {t("No")}</button>
        </div>
      ) : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event: FormEvent) => { event.preventDefault(); void send(false, text); }}>
          <label className="min-w-0 flex-1 basis-60"><span className="mb-1 block font-semibold">{t("What was wrong? (optional)")}</span><input className="field" maxLength={500} value={text} onChange={(event) => setText(event.target.value)} autoFocus /></label>
          <button className="btn btn-primary">{t("Send")}</button>
        </form>
      )}
      {problem && <p className="mt-2 font-semibold text-laal" role="alert">{t(problem)}</p>}
    </div>
  );
}
