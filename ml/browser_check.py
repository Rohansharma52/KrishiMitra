"""Measures what the farmer really gets: the original test files through the app's own code in Chrome.

Run from the data folder, with `npx vite --port 5199` running: python browser_check.py APP_FOLDER http://127.0.0.1:5199
The numbers it writes are the ones the app shows.
"""

import json, os, sys
import numpy as np
from playwright.sync_api import sync_playwright

APP, URL = sys.argv[1], sys.argv[2]
sys.path.insert(0, os.getcwd())
import data  # noqa: E402

Z = np.load("table.npz")
leaked = set(json.load(open("leaked_test.json")))
crop = lambda name: "paddy" if name.startswith("rice_") else name.split("_")[0]
JOBS = [
    (data.R[i][0], data.CL[Z["y"][i]])
    for i in np.flatnonzero((Z["split"] == "test") & Z["ok"] & np.isin(Z["src"], ["plantdoc", "fieldpv", "wheat", "cotton", "rice"]))
    if data.R[i][0] not in leaked and data.CL[Z["y"][i]] != "other_plant"
]
SCRIPT = """async ([from, crops]) => {
  const { checkLeaf } = await import('/src/lib/leafModel.ts');
  const { decide } = await import('/src/lib/leafDecision.ts');
  const out = [];
  for (let i = 0; i < crops.length; i++) {
    const photo = await createImageBitmap(await (await fetch('/photo/' + (from + i))).blob(), { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1024 / Math.max(photo.width, photo.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(photo.width * scale); canvas.height = Math.round(photo.height * scale);
    const context = canvas.getContext('2d'); context.imageSmoothingQuality = 'high';
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const { sure, guesses } = decide(await checkLeaf(canvas), crops[i]);
    out.push([guesses[0]?.id, sure]);
  }
  return out;
}"""
answers = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox"])
    page = browser.new_page()
    page.route("**/photo/*", lambda route: route.fulfill(path=JOBS[int(route.request.url.split("/")[-1])][0]))
    page.goto(f"{URL}/scan")
    for at in range(0, len(JOBS), 100):
        answers += page.evaluate(SCRIPT, [at, [crop(truth) for _, truth in JOBS[at : at + 100]]])
    browser.close()
rows = [(crop(truth), answer == truth, was_sure) for (answer, was_sure), (_, truth) in zip(answers, JOBS)]


def summary(crops):
    part = [row for row in rows if row[0] in crops]
    sure = [right for _, right, was_sure in part if was_sure]
    return {
        "photos": len(part),
        "right": round(100 * sum(r[1] for r in part) / len(part), 1),
        "sure_photos": len(sure),
        "sure_right": round(100 * sum(sure) / len(sure), 1) if sure else None,
    }


OLDER = ["apple", "grape", "maize", "pepper", "potato", "tomato"]
result = {"six_older_crops": summary(OLDER), **{name: summary([name]) for name in ["wheat", "cotton", "paddy", *OLDER]}}
print(json.dumps(result, indent=1))
report = json.load(open(f"{APP}/ml/results.json"))
report["in_chrome"] = result
json.dump(report, open(f"{APP}/ml/results.json", "w"), indent=1)
card = f"{APP}/src/data/leafModel.json"
model = json.load(open(card))
# Crops with few test photos share one number, because 20 photos cannot carry one of their own.
model["tests"] = {name: round(result["six_older_crops"]["sure_right"]) for name in OLDER} | {
    name: round(result[name]["sure_right"] or 0) for name in ("wheat", "cotton", "paddy")
}
json.dump(model, open(card, "w"), indent=1)
