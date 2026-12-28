import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { hi } from "@/lib/hi";
import { load, save } from "@/lib/storage";

export const LANGUAGES = [
  ["hi", "हिंदी"], ["en", "English"], ["mr", "मराठी"], ["pa", "ਪੰਜਾਬੀ"],
  ["bn", "বাংলা"], ["te", "తెలుగు"], ["ta", "தமிழ்"], ["kn", "ಕನ್ನಡ"],
] as const;
export type Lang = (typeof LANGUAGES)[number][0];
export type Translate = (text: string, values?: Record<string, string | number>) => string;

const fill = (text: string, values?: Record<string, string | number>) =>
  values ? text.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all)) : text;

/**
 * Hindi ships complete. Six more languages ship with the main words, loaded when
 * chosen. Anything left is translated once by the server's AI and kept on the device.
 */
const BATCH = 40;
const caches: Partial<Record<Lang, Record<string, string>>> = {};
const waiting = new Set<string>();
const failed = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

const shipped: Partial<Record<Lang, Record<string, string>>> = {};
const loading = new Set<Lang>();
async function loadCore(lang: Lang) {
  if (loading.has(lang)) return;
  loading.add(lang);
  try {
    const { core, CORE_LANGUAGES } = await import("@/lib/core");
    const column = (CORE_LANGUAGES as readonly string[]).indexOf(lang);
    shipped[lang] = Object.fromEntries(Object.entries(core).map(([text, words]) => [text, words[column]]));
  } catch (error) {
    console.warn("Language file did not load", error);
    shipped[lang] = {};
  }
  listeners.forEach((notify) => notify());
}

function cacheFor(lang: Lang) {
  return (caches[lang] ??= load<Record<string, string>>(`i18n.${lang}`, {}));
}

async function translateWaiting(lang: Lang) {
  const texts = [...waiting].slice(0, BATCH);
  texts.forEach((text) => waiting.delete(text));
  try {
    const result = await api<{ texts: string[] }>("/api/ai/translate", { body: { lang, texts } });
    const cache = cacheFor(lang);
    texts.forEach((text, index) => { cache[text] = result.texts[index]; });
    save(`i18n.${lang}`, cache);
    listeners.forEach((notify) => notify());
  } catch (error) {
    texts.forEach((text) => failed.add(`${lang}:${text}`));
    console.warn("Translation unavailable, showing English", error);
  }
  if (waiting.size) void translateWaiting(lang);
}

export function useTranslator(lang: Lang): Translate {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const notify = () => setVersion((value) => value + 1);
    listeners.add(notify);
    return () => { listeners.delete(notify); waiting.clear(); };
  }, [lang]);

  return useCallback(
    (text, values) => {
      if (lang === "en") return fill(text, values);
      if (lang === "hi") return fill(hi[text] ?? text, values);
      const words = shipped[lang];
      if (!words) { void loadCore(lang); return fill(cacheFor(lang)[text] ?? text, values); }
      const translated = words[text] ?? cacheFor(lang)[text];
      if (!translated && !failed.has(`${lang}:${text}`)) {
        waiting.add(text);
        clearTimeout(timer);
        timer = setTimeout(() => void translateWaiting(lang), 250);
      }
      return fill(translated ?? text, values);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version changes when new translations arrive
    [lang, version],
  );
}
