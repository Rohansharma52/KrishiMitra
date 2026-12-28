import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useTranslator, type Lang, type Translate } from "@/lib/i18n";
import type { FarmerProfile } from "@/lib/eligibility";
import type { Farm } from "@/lib/irrigation";
import { load, save } from "@/lib/storage";

export interface User { id: string; phone: string | null; email: string | null; name: string; state: string; district: string; village: string; lang: Lang; profile: FarmerProfile | null }
export interface Place { state: string; district: string; lat: number; lon: number }
export type Motion = "on" | "off";
export type Theme = "system" | "light" | "dark";
/** `search` is off unless the server has a Gemini plan that includes Google Search. */
interface AuthConfig { accounts: boolean; sms: boolean; email: boolean; search: boolean; google: string }

interface App {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Translate;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  motion: Motion;
  setMotion: (motion: Motion) => void;
  /** True when backgrounds must stay still. */
  still: boolean;
  user: User | null;
  /** False until the first check with the server has finished. */
  ready: boolean;
  config: AuthConfig;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  place: Place | null;
  setPlace: (place: Place) => void;
  farm: Farm | null;
  saveFarm: (farm: Farm) => Promise<void>;
}

const Context = createContext<App | null>(null);
const NO_ACCOUNTS: AuthConfig = { accounts: false, sms: false, email: false, search: false, google: "" };

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [lang, setLangState] = useState<Lang>(() => load("lang", "hi"));
  const [theme, setThemeState] = useState<Theme>(() => load("theme", "system"));
  const [motion, setMotionState] = useState<Motion>(() => load("motion", "on"));
  const [reduced, setReduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [place, setPlaceState] = useState<Place | null>(() => load("place", null));
  const [farm, setFarmState] = useState<Farm | null>(() => load("farm", null));
  const t = useTranslator(lang);

  const config = useQuery({ queryKey: ["auth-config"], queryFn: () => api<AuthConfig>("/api/auth/config"), staleTime: Infinity });
  const me = useQuery({ queryKey: ["me"], queryFn: () => api<{ user: User | null }>("/api/auth/me"), staleTime: Infinity });
  const user = me.data?.user ?? null;

  const setPlace = useCallback((next: Place) => { save("place", next); setPlaceState(next); }, []);
  const keepFarm = useCallback((next: Farm | null) => { save("farm", next); setFarmState(next); }, []);
  const setLang = useCallback((next: Lang) => { save("lang", next); setLangState(next); }, []);
  const setTheme = useCallback((next: Theme) => { save("theme", next); setThemeState(next); }, []);

  const setMotion = useCallback((next: Motion) => { save("motion", next); setMotionState(next); }, []);
  const still = reduced || motion === "off";

  // After sign-in the saved farm wins. A farm entered before signing in is uploaded.
  useEffect(() => {
    if (!user?.id) return;
    let current = true;
    api<{ farm: Farm | null }>("/api/farm")
      .then(async ({ farm: saved }) => {
        if (!current) return;
        const local = load<Farm | null>("farm", null);
        if (saved) {
          keepFarm(saved);
          setPlace({ state: saved.state, district: saved.district, lat: saved.lat, lon: saved.lon });
        } else if (local) await api("/api/farm", { method: "PUT", body: local });
      })
      .catch((error) => console.error("Could not sync the farm", error));
    return () => { current = false; };
  }, [user?.id, keepFarm, setPlace]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { document.documentElement.classList.toggle("still", still); }, [still]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  const refreshUser = useCallback(async () => { await queryClient.invalidateQueries({ queryKey: ["me"] }); }, [queryClient]);
  const signOut = useCallback(async () => {
    await api("/api/auth/logout", { body: {} });
    // A shared phone must not show the last farmer's details.
    keepFarm(null);
    save("place", null);
    setPlaceState(null);
    queryClient.removeQueries({ queryKey: ["history"] });
    queryClient.setQueryData(["me"], { user: null });
  }, [keepFarm, queryClient]);
  const saveFarm = useCallback(async (next: Farm) => {
    if (user) await api("/api/farm", { method: "PUT", body: next });
    keepFarm(next);
    setPlace({ state: next.state, district: next.district, lat: next.lat, lon: next.lon });
  }, [user, keepFarm, setPlace]);

  const value = useMemo<App>(
    () => ({ lang, setLang, t, theme, setTheme, motion, setMotion, still, user, ready: !me.isLoading, config: config.data ?? NO_ACCOUNTS, refreshUser, signOut, place, setPlace, farm, saveFarm }),
    [lang, setLang, t, theme, setTheme, motion, setMotion, still, user, me.isLoading, config.data, refreshUser, signOut, place, setPlace, farm, saveFarm],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): App {
  const app = useContext(Context);
  if (!app) throw new Error("useApp must be used inside AppProvider");
  return app;
}
