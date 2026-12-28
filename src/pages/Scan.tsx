import { useMutation } from "@tanstack/react-query";
import { Camera, ImageUp } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Diagnosis } from "@/components/Diagnosis";
import { Stage } from "@/components/Stage";
import { Field, Problem } from "@/components/ui";
import { CROPS, cropById } from "@/data/crops";
import { LEAF_CROPS, type Crop } from "@/data/leafProblems";
import { api, RequestError } from "@/lib/api";
import { phoneScan, type DiagnosisResult, type SavedScan } from "@/lib/diagnosis";
import { decide, type LeafCheck } from "@/lib/leafDecision";
import { checkLeaf, loadLeafModel } from "@/lib/leafModel";
import { useApp } from "@/state/app";

const MAX_SIDE = 1024;

/** Shrinks the photo on the phone, which saves mobile data and removes its location. */
async function prepare(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) throw new Error("The photo could not be read");
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

interface Request { photo: HTMLCanvasElement; crop: string; second?: boolean }
interface Answer { scan: SavedScan; note?: string }

const isLeafCrop = (id: string): id is Crop => id in LEAF_CROPS;

export default function Scan() {
  const { t, lang, farm, user } = useApp();
  const [crop, setCrop] = useState(farm?.crop ?? "");
  const [photo, setPhoto] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [readError, setReadError] = useState<unknown>(null);
  const cropName = (id: string) => (isLeafCrop(id) ? LEAF_CROPS[id][0] : (cropById(id)?.name ?? ""));

  const askGoogle = (canvas: HTMLCanvasElement, id: string) =>
    api<DiagnosisResult>("/api/ai/diagnose", { body: { lang, crop: cropName(id), image: canvas.toDataURL("image/jpeg", 0.82).split(",")[1] } });

  const check = useMutation({
    mutationFn: async ({ photo: canvas, crop: id, second }: Request): Promise<Answer> => {
      // The phone's own model goes first. It is free, private and works offline.
      let own: LeafCheck | null = null;
      if (!id || isLeafCrop(id)) {
        try { own = decide(await checkLeaf(canvas), isLeafCrop(id) ? id : null); } catch (error) { console.warn("Leaf model unavailable", error); }
      }
      if (own?.sure && !second) {
        const scan = phoneScan(own.guesses, true);
        if (user) void api("/api/history", { body: scan }).catch((error) => console.warn("Check not saved", error));
        return { scan };
      }
      try { return { scan: await askGoogle(canvas, id) }; } catch (error) {
        // An unsure "healthy" could stop a farmer from looking further, so it is never shown.
        if (!own?.guesses.length || (!own.sure && own.guesses[0].id.endsWith("_healthy"))) throw error;
        const limited = error instanceof RequestError && error.status === 429;
        return { scan: phoneScan(own.guesses, own.sure), note: limited ? "Google's AI has reached its limit for now, so this answer is from the phone alone." : "Google's AI could not be reached, so this answer is from the phone alone." };
      }
    },
  });
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => { if (photo) results.current?.scrollIntoView({ block: "start" }); }, [photo]);
  const { reset } = check;
  useEffect(() => reset, [reset]);
  // Fetched early so that the check still works if the signal drops in the field.
  useEffect(() => { void loadLeafModel().catch(() => undefined); }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReadError(null);
    reset();
    try {
      const canvas = await prepare(file);
      setPhoto({ canvas, url: canvas.toDataURL("image/jpeg", 0.82) });
      check.mutate({ photo: canvas, crop });
    } catch (error) { setReadError(error); }
  };
  const picker = (label: string, Icon: typeof Camera, camera: boolean) => (
    <label className={`btn ${camera ? "btn-sun" : "btn-glass"} ${check.isPending ? "pointer-events-none opacity-50" : ""} has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neel`}>
      <Icon size={22} aria-hidden /> {t(label)}
      <input type="file" accept="image/*" capture={camera ? "environment" : undefined} className="sr-only" onChange={choose} disabled={check.isPending} />
    </label>
  );
  const changeCrop = (id: string) => {
    setCrop(id);
    if (photo && !check.isPending) check.mutate({ photo: photo.canvas, crop: id });
  };
  const rest = CROPS.filter((item) => !isLeafCrop(item.id));

  return (
    <>
      <Stage scene="leaf" title={t("Check a sick plant")} lead={t("Hold the phone close to one affected leaf, in daylight, and keep it steady.")}>
        <div className="mt-7 flex flex-wrap gap-3">{picker("Take a photo", Camera, true)}{picker("Choose from phone", ImageUp, false)}</div>
      </Stage>
      <div className="mb-6 max-w-sm">
        <Field label={t("Which crop is in the photo?")} hint={t("Naming the crop makes the answer more accurate.")}>
          <select className="field" value={crop} onChange={(event) => changeCrop(event.target.value)} disabled={check.isPending}>
            <option value="">{t("I am not sure")}</option>
            {(Object.keys(LEAF_CROPS) as Crop[]).map((id) => <option key={id} value={id}>{lang === "hi" ? LEAF_CROPS[id][1] : t(LEAF_CROPS[id][0])}</option>)}
            {rest.map((item) => <option key={item.id} value={item.id}>{t(item.name)}</option>)}
          </select>
        </Field>
      </div>
      <div ref={results} className={`grid scroll-mt-24 items-start gap-6 ${photo ? "lg:grid-cols-[22rem_1fr]" : ""}`}>
        {photo && <div className={`overflow-hidden rounded-lg border border-line ${check.isPending ? "scanning" : ""}`}><img src={photo.url} alt={t("Your photo")} className="max-h-96 w-full object-cover" /></div>}
        <div aria-live="polite">
          {readError ? <Problem error={readError} /> : check.isPending ? <p role="status" className="py-6 text-lg">{t("Looking at your photo. This takes a few seconds.")}</p> : check.isError ? <Problem error={check.error} retry={() => photo && check.mutate({ photo: photo.canvas, crop })} /> : check.data ? (
            <div className="result space-y-4">
              {check.data.note && <p className="rounded border-2 border-sarson bg-surface p-4">{t(check.data.note)}</p>}
              <Diagnosis scan={check.data.scan} />
              {"by" in check.data.scan && photo && <button className="btn btn-plain" onClick={() => check.mutate({ photo: photo.canvas, crop, second: true })}>{t("Ask Google's AI as well")}</button>}
            </div>
          ) : (
            <p className="max-w-prose text-soft">{t("Wheat, cotton, tomato, potato, maize, chilli, apple and grape leaves are checked on your phone. When the phone is not sure, or for other crops, the photo goes to Google's AI. Krishi Mitra does not store it.")}</p>
          )}
        </div>
      </div>
    </>
  );
}
