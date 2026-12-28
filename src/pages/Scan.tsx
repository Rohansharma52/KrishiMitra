import { useMutation } from "@tanstack/react-query";
import { Camera, ImageUp } from "lucide-react";
import { useEffect, useState, type ChangeEvent } from "react";
import { Diagnosis, type DiagnosisResult } from "@/components/Diagnosis";
import { PageTitle, Problem } from "@/components/ui";
import { cropById } from "@/data/crops";
import { api } from "@/lib/api";
import { useApp } from "@/state/app";

const MAX_SIDE = 1280;

/** Shrinks the photo on the phone, which saves mobile data and removes its location. */
async function prepare(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) throw new Error("The photo could not be read");
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function Scan() {
  const { t, lang, farm } = useApp();
  const [photo, setPhoto] = useState("");
  const [readError, setReadError] = useState<unknown>(null);
  const check = useMutation({
    mutationFn: (image: string) => api<DiagnosisResult>("/api/ai/diagnose", { body: { lang, crop: farm ? cropById(farm.crop)?.name : "", image: image.split(",")[1] } }),
  });
  const { reset } = check;
  useEffect(() => reset, [reset]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setReadError(null);
    reset();
    try {
      const image = await prepare(file);
      setPhoto(image);
      check.mutate(image);
    } catch (error) { setReadError(error); }
  };
  const picker = (label: string, Icon: typeof Camera, camera: boolean) => (
    <label className={`btn ${camera ? "btn-primary" : "btn-plain"} ${check.isPending ? "pointer-events-none opacity-50" : ""} has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neel`}>
      <Icon size={22} aria-hidden /> {t(label)}
      <input type="file" accept="image/*" capture={camera ? "environment" : undefined} className="sr-only" onChange={choose} disabled={check.isPending} />
    </label>
  );

  return (
    <>
      <PageTitle title={t("Check a sick plant")}>{t("Hold the phone close to one affected leaf, in daylight, and keep it steady.")}</PageTitle>
      <div className="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
        <div className="space-y-4">
          {photo ? <img src={photo} alt={t("Your photo")} className="max-h-96 w-full rounded border border-line object-cover" /> : (
            <div className="grid aspect-[4/3] place-items-center rounded border-2 border-dashed border-soft text-soft"><Camera size={56} strokeWidth={1.3} aria-hidden /></div>
          )}
          <div className="flex flex-wrap gap-3">{picker("Take a photo", Camera, true)}{picker("Choose from phone", ImageUp, false)}</div>
        </div>
        <div aria-live="polite">
          {readError ? <Problem error={readError} /> : check.isPending ? <p role="status" className="py-6 text-lg">{t("Looking at your photo. This takes a few seconds.")}</p> : check.isError ? <Problem error={check.error} retry={() => check.mutate(photo)} /> : check.data ? <Diagnosis result={check.data} /> : (
            <p className="max-w-prose text-soft">{t("The photo goes to Google's AI for checking. Krishi Mitra does not store it.")}</p>
          )}
        </div>
      </div>
    </>
  );
}
