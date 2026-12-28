import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/i18n";

interface Recognition {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
const RecognitionClass = (): (new () => Recognition) | undefined => {
  const scope = window as unknown as Record<string, new () => Recognition>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};

export function useVoiceInput(lang: Lang, onText: (text: string) => void, onError: (message: string) => void) {
  const [listening, setListening] = useState(false);
  const active = useRef<Recognition | null>(null);
  const supported = typeof window !== "undefined" && Boolean(RecognitionClass());

  const stop = useCallback(() => { active.current?.abort(); active.current = null; setListening(false); }, []);
  useEffect(() => stop, [stop]);

  const start = () => {
    const Class = RecognitionClass();
    if (!Class) return;
    stopSpeaking();
    const recognition = new Class();
    recognition.lang = `${lang}-IN`;
    recognition.onresult = (event) => { const text = event.results[0]?.[0]?.transcript?.trim(); if (text) onText(text); };
    recognition.onerror = ({ error }) => {
      if (error === "not-allowed" || error === "service-not-allowed") onError("Microphone is blocked. Allow it in the browser settings.");
      else if (error === "no-speech") onError("Nothing was heard. Tap the microphone and speak again.");
      else if (error !== "aborted") onError("Voice did not work. Please type your question.");
    };
    recognition.onend = () => setListening(false);
    active.current = recognition;
    recognition.start();
    setListening(true);
  };
  return { supported, listening, start, stop };
}

export const stopSpeaking = () => window.speechSynthesis?.cancel();

/** Reads text aloud with the device's own voice. Returns false when it has none for the language. */
export function speak(text: string, lang: Lang, onEnd: () => void): boolean {
  const synth = window.speechSynthesis;
  if (!synth) return false;
  synth.cancel();
  const voices = synth.getVoices();
  const voice = voices.find((item) => item.lang.replace("_", "-") === `${lang}-IN`) ?? voices.find((item) => item.lang.startsWith(lang));
  if (voices.length && !voice) return false;
  // Chrome stops long utterances after about 15 seconds, so each sentence is spoken separately.
  const parts = text.match(/[^.!?।]+[.!?।]*/g) ?? [text];
  parts.forEach((part, index) => {
    const utterance = new SpeechSynthesisUtterance(part.trim());
    utterance.lang = `${lang}-IN`;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.92;
    if (index === parts.length - 1) { utterance.onend = onEnd; }
    utterance.onerror = onEnd;
    synth.speak(utterance);
  });
  return true;
}
