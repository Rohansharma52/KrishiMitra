import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { Stage } from "@/components/Stage";
import { Field, Loading } from "@/components/ui";
import { api, errorText } from "@/lib/api";
import { useApp } from "@/state/app";

interface GoogleIdentity { initialize(options: object): void; renderButton(element: HTMLElement, options: object): void }

/** Google's own button. Its script is fetched only here, and only when the server has a client id. */
function GoogleButton({ clientId, lang, onToken }: { clientId: string; lang: string; onToken: (token: string) => void }) {
  const { t } = useApp();
  const place = useRef<HTMLDivElement>(null);
  const latest = useRef(onToken);
  latest.current = onToken;
  useEffect(() => {
    const show = () => {
      const identity = (window as unknown as { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id;
      if (!identity || !place.current) return;
      identity.initialize({ client_id: clientId, callback: (reply: { credential: string }) => latest.current(reply.credential) });
      identity.renderButton(place.current, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: Math.min(400, place.current.clientWidth), locale: lang });
    };
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = show;
    document.head.append(script);
    return () => script.remove();
  }, [clientId, lang]);
  return (
    <div className="mb-6">
      {/* Google's frame is a light page. In dark mode the browser puts a white box behind it unless this part is light too. */}
      <div ref={place} className="min-h-[44px] [color-scheme:light]" />
      <p className="mt-3 text-sm text-soft">{t("One tap with the Google account that is already on your phone. No code needed.")}</p>
      <p className="mt-5 border-t border-line pt-5 font-semibold">{t("Or get a code")}</p>
    </div>
  );
}

export default function SignIn() {
  const { t, lang, config, user, ready, refreshUser } = useApp();
  const [to, setTo] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem("");
    try { await work(); } catch (error) { setProblem(errorText(error)); }
    setBusy(false);
  };
  const sendCode = () => run(async () => {
    const result = await api<{ devCode?: string }>("/api/auth/send-code", { body: { to } });
    setDevCode(result.devCode ?? "");
    setCode("");
    setSent(true);
  });
  const withGoogle = (credential: string) => run(async () => {
    await api("/api/auth/google", { body: { credential } });
    await refreshUser();
  });
  const verify = () => run(async () => {
    await api("/api/auth/verify-code", { body: { to, code } });
    await refreshUser();
  });

  if (!ready) return <Loading />;
  if (user) return <Navigate to={user.profile ? "/" : "/register"} replace />;
  const both = config.sms && config.email;
  const label = both ? "Mobile number or email" : config.sms ? "Mobile number" : "Email address";
  return (
    <Stage scene="field" input={{ hour: 6.6 }} title={sent ? t("Enter the code") : t("Sign in")} lead={sent ? t("We sent a 6-digit code to {to}. It works for 5 minutes.", { to }) : t("Sign in to keep your farm, questions and crop checks on any phone.")}>
      <div className="mt-7 max-w-md rounded-lg bg-surface p-6 text-ink">
      {config.google && !sent && <GoogleButton clientId={config.google} lang={lang} onToken={(token) => void withGoogle(token)} />}
      {!config.sms && !config.email ? <p>{t("Sign-in is not available right now. Everything else works without an account.")}</p> : (
        <form className="space-y-5" onSubmit={(event: FormEvent) => { event.preventDefault(); void (sent ? verify() : sendCode()); }}>
          {sent ? <Field label={t("6-digit code")}><input className="field font-display text-xl font-bold tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} /></Field>
            : <Field label={t(label)}><input className="field" type={config.sms && !both ? "tel" : config.email && !both ? "email" : "text"} autoComplete={both ? "username" : config.sms ? "tel" : "email"} required value={to} onChange={(event) => setTo(event.target.value)} /></Field>}
          {devCode && <p className="rounded bg-sunk p-3">Development server, nothing was sent. Code: <strong>{devCode}</strong></p>}
          {problem && <p className="font-semibold text-laal" role="alert">{t(problem)}</p>}
          <div className="flex flex-wrap items-center gap-3"><button className="btn btn-primary" disabled={busy || (sent && code.length !== 6)}>{busy ? t("Please wait") : sent ? t("Sign in") : t("Send code")}</button>{sent && <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => { setSent(false); setProblem(""); }}>{t("Change or resend")}</button>}</div>
        </form>
      )}
      <p className="mt-6"><Link className="link" to="/">{t("Continue without an account")}</Link></p>
      </div>
    </Stage>
  );
}
