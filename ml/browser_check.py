"""Measures what the farmer really gets: PlantDoc test files through the app's own code in Chrome.

Usage: start `npx vite --port 5199`, then run browser_check.py DATA_FOLDER http://127.0.0.1:5199
Adds the result to results.json, which is the number shown in the app.
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright

DATA, APP = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
folders = {}
exec(re.search(r"^PD = \{.*?^\}", open(f"{HERE}/prep.py").read(), re.M | re.S).group(0), folders)
CLASSES = json.load(open(f"{DATA}/classes.json"))
TEST = f"{DATA}/plantdoc/test"
JOBS = [(f"{TEST}/{d}/{f}", CLASSES[c]) for d, c in folders["PD"].items() if os.path.isdir(f"{TEST}/{d}") for f in sorted(os.listdir(f"{TEST}/{d}"))]
SCRIPT = """async (crops) => {
  const { checkLeaf } = await import('/src/lib/leafModel.ts');
  const { decide } = await import('/src/lib/leafDecision.ts');
  const out = [];
  for (let i = 0; i < crops.length; i++) {
    const photo = await createImageBitmap(await (await fetch('/photo/' + i)).blob(), { imageOrientation: 'from-image' });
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
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME"), args=["--no-sandbox"])
    page = browser.new_page()
    page.route("**/photo/*", lambda route: route.fulfill(path=JOBS[int(route.request.url.split("/")[-1])][0]))
    page.goto(f"{APP}/scan")
    answers = page.evaluate(SCRIPT, [truth.split("_")[0] for _, truth in JOBS])
    browser.close()
right = [answer == truth for (answer, _), (_, truth) in zip(answers, JOBS)]
sure = [ok for ok, (_, was_sure) in zip(right, answers) if was_sure]
result = {"photos": len(JOBS), "right": round(100 * sum(right) / len(right), 1), "sure_photos": len(sure), "sure_right": round(100 * sum(sure) / len(sure), 1)}
print(result)
report = json.load(open(f"{HERE}/results.json"))
report["browser_field_known"] = result
json.dump(report, open(f"{HERE}/results.json", "w"), indent=1)
card = f"{HERE}/../src/data/leafModel.json"
model = json.load(open(card))
model["tests"] = {"field_sure": round(result["sure_right"])}
json.dump(model, open(card, "w"), indent=1)
