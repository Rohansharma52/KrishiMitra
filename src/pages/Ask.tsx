import { useQuery } from "@tanstack/react-query";
import { Mic, SendHorizontal, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Stage } from "@/components/Stage";
import { Useful } from "@/components/Useful";
import { Listen, Problem } from "@/components/ui";
import { cropById } from "@/data/crops";
import { adviceText } from "@/lib/advice";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { factsForAi } from "@/lib/facts";
import { useMandi } from "@/lib/mandi";
import { speak, useVoiceInput } from "@/lib/speech";
import { useApp } from "@/state/app";
import { useFarmPlan } from "@/state/useFarmPlan";
import { sceneInput } from "@/state/useSceneInput";

interface Message { role: "user" | "model"; text: string }
const PROBLEMS = ["Leaves are turning yellow", "Insects on the crop", "Which fertilizer, and when?", "Weeds in the field", "How to get a better yield?"];

export default function Ask() {
  const { t, lang, user } = useApp();
  const { farm, place, weather, plan } = useFarmPlan();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const end = useRef<HTMLDivElement>(null);
  const mandi = useMandi({ state: place?.state });
  const history = useQuery({ queryKey: ["history", user?.id], queryFn: () => api<{ messages: Message[] }>("/api/history"), enabled: Boolean(user) });

  useEffect(() => {
    const saved = history.data?.messages;
    if (saved?.length) setMessages((current) => (current.length ? current : saved.map(({ role, text: content }) => ({ role, text: content }))));
  }, [history.data]);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [messages, busy, error]);

  const context = useMemo(() => {
    const facts = [`Date ${today()}`];
    if (place) facts.push(`place ${place.district}, ${place.state}`);
    if (farm) facts.push(`crop ${cropById(farm.crop)?.name}, sown ${farm.sowDate}, ${farm.acres} acres, ${farm.soil} soil, ${farm.method} irrigation, last irrigated ${farm.lastIrrigated}`);
    const soil = user?.profile?.soilTest;
    if (user?.profile) facts.push(`farming type ${user.profile.farming}, total land ${user.profile.landAcres} acres`);
    if (soil && Object.values(soil).some((value) => value !== null)) facts.push(`soil test (kg/ha) pH ${soil.ph ?? "?"}, N ${soil.n ?? "?"}, P ${soil.p ?? "?"}, K ${soil.k ?? "?"}`);
    if (farm && plan) facts.push(`watering advice "${adviceText(plan, farm, (s, v) => s.replace(/\{(\w+)\}/g, (all, k) => String(v?.[k] ?? all)), "en").title}"`);
    if (weather.data) facts.push(`next days max °C ${weather.data.days.slice(0, 4).map((day) => day.max).join("/")}, rain mm ${weather.data.days.slice(0, 4).map((day) => Math.round(day.rainMm)).join("/")}`);
    return facts.join("; ").slice(0, 900);
  }, [farm, place, plan, weather.data, user?.profile]);

  const send = async (question: string, aloud = false, previous = messages) => {
    const content = question.trim().slice(0, 1000);
    if (!content || busy) return;
    const next: Message[] = [...previous, { role: "user", text: content }];
    setMessages(next);
    setText("");
    setError(null);
    setBusy(true);
    try {
      // The conversation sent to the model has to start with a question.
      const recent = next.slice(-9);
      const reply = await api<{ text: string }>("/api/ai/chat", { body: { lang, context, facts: factsForAi(today(), place, mandi.data?.records ?? []), messages: recent[0].role === "user" ? recent : recent.slice(1) } });
      setMessages([...next, { role: "model", text: reply.text }]);
      if (aloud) speak(reply.text, lang, () => undefined);
    } catch (failure) {
      setError(failure);
    }
    setBusy(false);
  };
  const retry = () => { const last = messages[messages.length - 1]; if (last?.role === "user") void send(last.text, false, messages.slice(0, -1)); };
  const voice = useVoiceInput(lang, (heard) => void send(heard, true), (message) => toast.error(t(message)));
  const crop = farm ? t(cropById(farm.crop)!.name) : null;

  return (
    <>
      <Stage scene="voice" input={{ ...sceneInput(weather.data), active: busy || voice.listening }} title={voice.listening ? t("Listening. Speak now.") : t("Ask about your farm")} lead={t("Answers come from AI and can be wrong. Check with your Krishi Vigyan Kendra before spending money.")}>
        {voice.supported && (
          <button type="button" className="btn btn-sun mt-7 min-h-[60px] px-7 text-lg" onClick={voice.listening ? voice.stop : voice.start} disabled={busy}>
            {voice.listening ? <Square size={24} aria-hidden /> : <Mic size={26} aria-hidden />} {voice.listening ? t("Stop listening") : t("Speak")}
          </button>
        )}
      </Stage>
      <div className="mx-auto flex w-full max-w-3xl flex-col">
      <div className="flex-1 space-y-4 pb-6" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="mb-3 font-semibold">{t("Tap a question or ask your own")}</p>
            <ul className="flex flex-wrap gap-2">
              {PROBLEMS.map((problem) => {
                const question = crop ? `${crop}: ${t(problem)}` : t(problem);
                return <li key={problem}><button className="btn btn-plain text-left font-normal" onClick={() => void send(question)}>{question}</button></li>;
              })}
            </ul>
          </div>
        )}
        {messages.map((message, index) => message.role === "user" ? (
          <p key={index} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-lg rounded-br-sm bg-neel px-4 py-3 text-on-neel">{message.text}</p>
        ) : (
          <div key={index} className="panel w-fit max-w-[92%] rounded-bl-sm px-4 pb-1 pt-3"><p className="whitespace-pre-wrap">{message.text}</p><Listen text={message.text} className="btn btn-quiet -ml-3" />{index === messages.length - 1 && <div className="pb-3"><Useful about="chat" subject={messages[index - 1]?.text ?? ""} /></div>}</div>
        ))}
        {busy && <p className="text-soft" role="status">{t("Thinking about your question")}…</p>}
        {error !== null && <Problem error={error} retry={retry} />}
        <div ref={end} className="scroll-mb-44" />
      </div>
      <form className={`flex gap-2 rounded-full border-2 border-line bg-surface p-2 shadow-[0_12px_40px_-16px_rgb(0_0_0/.4)] focus-within:border-neel ${messages.length > 0 ? "sticky bottom-[100px] lg:bottom-6" : ""}`} onSubmit={(event: FormEvent) => { event.preventDefault(); void send(text); }}>
        {voice.supported && (
          <button type="button" className={`btn px-3 ${voice.listening ? "bg-laal text-surface" : "bg-sarson text-on-sarson"}`} onClick={voice.listening ? voice.stop : voice.start} disabled={busy} aria-label={voice.listening ? t("Stop listening") : t("Speak")}>
            {voice.listening ? <Square size={24} /> : <Mic size={24} />}
          </button>
        )}
        <input className="min-w-0 flex-1 bg-transparent px-2 focus-visible:outline-none" value={text} maxLength={1000} onChange={(event) => setText(event.target.value)} placeholder={voice.listening ? t("Listening. Speak now.") : t("Type your question")} aria-label={t("Your question")} />
        <button className="btn btn-primary px-3" disabled={busy || !text.trim()} aria-label={t("Send")}><SendHorizontal size={24} /></button>
      </form>
      </div>
    </>
  );
}
