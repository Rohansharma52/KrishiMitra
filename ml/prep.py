"""Builds the training and test sets from PlantVillage and PlantDoc.

Photos of the same leaf always land on the same side of the split. Without that,
PlantVillage results look far better than they are. PlantDoc keeps its own test split.
"""

import json, os, re, random, hashlib, numpy as np
from PIL import Image, ImageOps
from concurrent.futures import ProcessPoolExecutor

random.seed(7)
S = 256
CL = [
    "apple_scab",
    "apple_black_rot",
    "apple_rust",
    "apple_healthy",
    "grape_black_rot",
    "grape_esca",
    "grape_leaf_blight",
    "grape_healthy",
    "maize_gray_leaf_spot",
    "maize_rust",
    "maize_leaf_blight",
    "maize_healthy",
    "pepper_bacterial_spot",
    "pepper_healthy",
    "potato_early_blight",
    "potato_late_blight",
    "potato_healthy",
    "tomato_bacterial_spot",
    "tomato_early_blight",
    "tomato_late_blight",
    "tomato_leaf_mold",
    "tomato_septoria",
    "tomato_spider_mites",
    "tomato_target_spot",
    "tomato_yellow_curl",
    "tomato_mosaic",
    "tomato_healthy",
    "other_plant",
]
PV = {
    "Apple___Apple_scab": 0,
    "Apple___Black_rot": 1,
    "Apple___Cedar_apple_rust": 2,
    "Apple___healthy": 3,
    "Grape___Black_rot": 4,
    "Grape___Esca_(Black_Measles)": 5,
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)": 6,
    "Grape___healthy": 7,
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot": 8,
    "Corn_(maize)___Common_rust_": 9,
    "Corn_(maize)___Northern_Leaf_Blight": 10,
    "Corn_(maize)___healthy": 11,
    "Pepper,_bell___Bacterial_spot": 12,
    "Pepper,_bell___healthy": 13,
    "Potato___Early_blight": 14,
    "Potato___Late_blight": 15,
    "Potato___healthy": 16,
    "Tomato___Bacterial_spot": 17,
    "Tomato___Early_blight": 18,
    "Tomato___Late_blight": 19,
    "Tomato___Leaf_Mold": 20,
    "Tomato___Septoria_leaf_spot": 21,
    "Tomato___Spider_mites Two-spotted_spider_mite": 22,
    "Tomato___Target_Spot": 23,
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": 24,
    "Tomato___Tomato_mosaic_virus": 25,
    "Tomato___healthy": 26,
}
PD = {
    "Apple Scab Leaf": 0,
    "Apple leaf": 3,
    "Apple rust leaf": 2,
    "grape leaf black rot": 4,
    "grape leaf": 7,
    "Corn Gray leaf spot": 8,
    "Corn leaf blight": 10,
    "Corn rust leaf": 9,
    "Bell_pepper leaf": 13,
    "Bell_pepper leaf spot": 12,
    "Potato leaf early blight": 14,
    "Potato leaf late blight": 15,
    "Tomato Early blight leaf": 18,
    "Tomato Septoria leaf spot": 21,
    "Tomato leaf": 26,
    "Tomato leaf bacterial spot": 17,
    "Tomato leaf late blight": 19,
    "Tomato leaf mosaic virus": 25,
    "Tomato leaf yellow virus": 24,
    "Tomato mold leaf": 20,
    "Tomato two spotted spider mites leaf": 22,
}
lm = json.load(open("pv/leaf_grouping/leaf-map.json"))
look = {}
for k, v in lm.items():
    for e in v:
        look[(e.split(":::")[0], k.lower().strip())] = e
tr = []
te = []
un = 0


def bucket(s):
    return int(hashlib.md5(s.encode()).hexdigest(), 16) % 100


for d in sorted(os.listdir("pv/raw/color")):
    c = PV.get(d, 27)
    other = c == 27
    files = sorted(os.listdir(f"pv/raw/color/{d}"))
    A = []
    B = []
    for f in files:
        key = re.sub(r"\.(jpe?g|png)$", "", f.split("___")[-1], flags=re.I).lower().strip()
        key = re.sub(r"( copy| \d+deg.*|_\w*flip.*)$", "", key)
        g = look.get((d, key))
        if g is None:
            un += 1
            n = re.search(r"(\d+)(?:\.\d+)?(?:\s*copy.*|_.*|\s*flip.*|\s*final.*)?$", key)
            pre = re.sub(r"\d.*", "", key)
            g = d + pre + (str(int(n.group(1)) // 20) if n else key)
        (B if bucket(g) < 18 else A).append(f"pv/raw/color/{d}/{f}")
    random.shuffle(A)
    random.shuffle(B)
    tr += [(p, c, 0) for p in A[: 90 if other else 700]]
    te += [(p, c, 0) for p in B[: 15 if other else 80]]
print("PV train", len(tr), "test", len(te), "ungrouped", un)


def h(p):
    return hashlib.md5(open(p, "rb").read()).hexdigest()


seen = set()
ptr = []
pte = []
for sp, out in (("test", pte), ("train", ptr)):
    for d in sorted(os.listdir(f"plantdoc/{sp}")):
        for f in sorted(os.listdir(f"plantdoc/{sp}/{d}")):
            p = f"plantdoc/{sp}/{d}/{f}"
            x = h(p)
            if x in seen:
                continue
            seen.add(x)
            out.append((p, PD.get(d, 27), 1))
print("field train", len(ptr), "test", len(pte))


def load(p):
    try:
        im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
        w, hh = im.size
        s = S / min(w, hh)
        im = im.resize((max(S, round(w * s)), max(S, round(hh * s))), Image.BILINEAR)
        w, hh = im.size
        return np.asarray(im.crop(((w - S) // 2, (hh - S) // 2, (w - S) // 2 + S, (hh - S) // 2 + S)), np.uint8)
    except Exception as e:
        return None


if __name__ == "__main__":
    for name, l in (("train", tr + ptr), ("test", te + pte)):
        X = np.lib.format.open_memmap(f"{name}_x.npy", "w+", np.uint8, (len(l), S, S, 3))
        Y = []
        n = 0
        with ProcessPoolExecutor(2) as ex:
            for b in range(0, len(l), 500):
                for a, x in zip(l[b : b + 500], ex.map(load, [a[0] for a in l[b : b + 500]], chunksize=50)):
                    if x is not None:
                        X[n] = x
                        Y.append(a[1:])
                        n += 1
                X.flush()
        np.save(f"{name}_y.npy", np.array(Y))
        print(name, n, "of", len(l), flush=True)
    json.dump(CL, open("classes.json", "w"))
