import type { ReactNode } from "react";
import { Words } from "@/components/Motion";
import type { SceneInput } from "@/scenes/kit";
import { Scene, type SceneName } from "@/scenes/Scene";
import { useApp } from "@/state/app";

/** The living picture at the top of every page, with the page's title on it. */
export function Stage({ scene, input, title, lead, tall = false, short = false, children }: { scene: SceneName; input?: Partial<SceneInput>; title: string; lead?: ReactNode; tall?: boolean; short?: boolean; children?: ReactNode }) {
  const { still } = useApp();
  return (
    <header className={`stage flex items-end ${tall ? "min-h-[94svh]" : short ? "min-h-[36svh]" : "min-h-[56svh] lg:min-h-[60svh]"}`}>
      <Scene name={scene} input={input} still={still} className="absolute inset-0 -z-20 h-full w-full" />
      <div className="stage-shade absolute inset-0 -z-10" />
      <div className="mx-auto w-full max-w-[72rem] px-4 pb-14 pt-28 lg:pt-36">
        <h1 className={`max-w-[17ch] font-extrabold tracking-[-0.015em] ${tall ? "text-3xl" : "text-[clamp(2.25rem,11vw,2.75rem)] sm:text-[clamp(2.75rem,7vw,5.5rem)] leading-none"}`}><Words text={title} /></h1>
        {lead && <p className="mt-4 max-w-[52ch] text-lg [overflow-wrap:anywhere] text-white/90">{lead}</p>}
        {children}
      </div>
    </header>
  );
}
