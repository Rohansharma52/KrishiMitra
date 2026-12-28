"""Finds test photos whose leaves were also cut out for training, so that they can be left out."""
import os, glob, urllib.parse, hashlib, numpy as np, re
from PIL import Image, ImageOps

n = lambda p: re.sub(r"[^a-z0-9]", "", urllib.parse.unquote(os.path.basename(p)).lower().rsplit(".", 1)[0])
T = [p for d in glob.glob("plantdoc/test/*") for p in glob.glob(glob.escape(d) + "/*")] + glob.glob("ext/fpdr/data/Field-PlantVillage/*/*")
O = [p for p in glob.glob("ext/od/TRAIN/*") if p.lower().endswith(("jpg", "jpeg", "png"))]


def g(p):
    try:
        i = ImageOps.exif_transpose(Image.open(p)).convert("L").resize((24, 24), Image.BOX)
        a = np.asarray(i, np.float32)
        return ((a - a.mean()) / (a.std() + 1e-6)).ravel() / 24
    except Exception:
        return None


to = [(p, g(p)) for p in O]
to = [t for t in to if t[1] is not None]
G = np.stack([t[1] for t in to])
names = {n(p) for p in O}
hit = {}
for p in T:
    q = g(p)
    if q is None:
        continue
    c = G @ q
    j = int(c.argmax())
    if c[j] > 0.93 or n(p) in names:
        hit[p] = (to[j][0], round(float(c[j]), 3))
print(
    "test-side whole photos that are also in the box set:",
    sum("plantdoc" in k for k in hit),
    "plantdoc,",
    sum("Field" in k for k in hit),
    "fieldpv of",
    len(T),
)

import json

json.dump(sorted(hit), open("leaked_test.json", "w"))
