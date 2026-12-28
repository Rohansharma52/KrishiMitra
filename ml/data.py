"""Collects every photo set into one table with splits that keep copies of a leaf together."""

import csv, glob, hashlib, json, os, random, re
import urllib.parse
from collections import Counter, defaultdict
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageOps

random.seed(11)
S = 256
src = open("prep.py").read()
PV = eval(re.search(r"^PV=(\{.*\})$", src, re.M).group(1))
PD = eval(re.search(r"^PD=(\{.*\})$", src, re.M).group(1))
OLD = json.load(open("classes_v1.json"))
WHEAT = {
    "yellow_rust": "wheat_yellow_rust",
    "brown_rust": "wheat_brown_rust",
    "black_rust": "wheat_black_rust",
    "mildew": "wheat_powdery_mildew",
    "septoria": "wheat_septoria",
    "leaf_blight": "wheat_leaf_blight",
    "smut": "wheat_loose_smut",
    "healthy": "wheat_healthy",
}
COTTON = {
    "Bacterial Blight": "cotton_bacterial_blight",
    "Curl Virus": "cotton_leaf_curl",
    "Leaf Hopper Jassids": "cotton_jassid",
    "Leaf Redding": "cotton_reddening",
    "Healthy Leaf": "cotton_healthy",
}
RICE = {"Bacterialblight": "rice_bacterial_blight", "Blast": "rice_blast", "Brownspot": "rice_brown_spot", "Tungro": "rice_tungro"}
CL = OLD[:27] + list(WHEAT.values()) + list(COTTON.values()) + list(RICE.values()) + ["other_plant"]
ID = {c: i for i, c in enumerate(CL)}
OTHER = ID["other_plant"]
old = lambda c: OTHER if c == 27 else c
bucket = lambda s: int(hashlib.md5(s.encode()).hexdigest(), 16) % 100
img = lambda d: sorted(p for p in glob.glob(glob.escape(d) + "/*") if p.lower().endswith((".jpg", ".jpeg", ".png")))
R = []  # path, box, class, source, split


def pv_group(d, f, look):
    key = re.sub(r"\.(jpe?g|png)$", "", f.split("___")[-1], flags=re.I).lower().strip()
    key = re.sub(r"( copy| \d+deg.*|_\w*flip.*)$", "", key)
    g = look.get((d, key))
    if g is None:
        n = re.search(r"(\d+)(?:\.\d+)?(?:\s*copy.*|_.*|\s*flip.*|\s*final.*)?$", key)
        pre = re.sub(r"\d.*", "", key)
        g = d + pre + (str(int(n.group(1)) // 20) if n else key)
    return g


look = {}
for k, v in json.load(open("pv/leaf_grouping/leaf-map.json")).items():
    for e in v:
        look[(e.split(":::")[0], k.lower().strip())] = e
for root, name, cap in (("pv/raw/color", "lab", 500), ("ext/fpdr/data/Syn-PlantVillage", "syn", 500)):
    for d in sorted(os.listdir(root)):
        c = old(PV.get(d, 27))
        A, B = [], []
        for p in img(f"{root}/{d}"):
            (B if bucket(pv_group(d, os.path.basename(p), look)) < 18 else A).append(p)
        random.shuffle(A)
        random.shuffle(B)
        few = c == OTHER
        R += [(p, None, c, name, "train") for p in A[: 60 if few else cap]]
        if name == "lab":
            R += [(p, None, c, name, "test") for p in B[: 15 if few else 60]]
for sp in ("test", "train"):
    for d in sorted(os.listdir(f"plantdoc/{sp}")):
        R += [(p, None, old(PD.get(d, 27)), "plantdoc", sp) for p in img(f"plantdoc/{sp}/{d}")]
for d in sorted(glob.glob("ext/fpdr/data/Field-PlantVillage/*")):
    n = os.path.basename(d)
    num = int(n[:2])
    fix = {30: 18, 32: 19, 35: 22}
    c = fix.get(num, old(PV.get(n[2:], 27)))
    ps = img(d)
    random.shuffle(ps)
    k = round(len(ps) * 0.45)
    R += [(p, None, c, "fieldpv", "test" if i < k else "train") for i, p in enumerate(ps)]
W = glob.glob("ext/wheat/*/dataset")[0]
for sp in ("train", "val", "test"):
    for d, c in WHEAT.items():
        for dd in (d, d + "_test"):
            R += [(p, None, ID[c], "wheat", sp) for p in img(f"{W}/{sp}/{dd}")]
for d, c in COTTON.items():  # neighbours in the folder are often the same leaf, so whole runs go to one side
    ps = img(f"ext/cotton/dataset/{d}")
    for i, p in enumerate(ps):
        b = i // 25
        s = ("test", "train", "train", "train", "val", "train", "train")[(b + len(d)) % 7]
        if s != "train" and i % 25 in (0, 1, 23, 24):
            continue
        R.append((p, None, ID[c], "cotton", s))
for d, c in RICE.items():  # the same photo appears turned round up to nine times
    by = defaultdict(list)
    for p in img(f"ext/konda/Rice Leaf Disease Images/{d}"):
        by[int(re.search(r"(\d+)\.jpe?g$", p, re.I).group(1))].append(p)
    for i, (n, ps) in enumerate(sorted(by.items())):
        b = i // 20
        s = ("train", "test", "train", "val", "train", "train")[b % 6]
        if s != "train" and i % 20 in (0, 1, 18, 19):
            continue
        random.shuffle(ps)
        R += [(p, None, ID[c], "rice", s) for p in ps[: 3 if s == "train" else 1]]
boxes = defaultdict(list)
OD = {k.lower().replace("_", " "): v for k, v in PD.items()}
for r in csv.DictReader(open("ext/od/train_labels.csv")):
    boxes[r["filename"]].append(r)
miss = Counter()
for f, bs in boxes.items():
    p = next((q for q in (f"ext/od/TRAIN/{f}", f"ext/od/TRAIN/{urllib.parse.unquote(f)}") if os.path.exists(q)), None)
    if not p:
        miss["file"] += 1
        continue
    bs = sorted(bs, key=lambda r: -(int(r["xmax"]) - int(r["xmin"])) * (int(r["ymax"]) - int(r["ymin"])))[:4]
    for r in bs:
        x0, y0, x1, y1 = (int(r[k]) for k in ("xmin", "ymin", "xmax", "ymax"))
        if min(x1 - x0, y1 - y0) < 90:
            continue
        name = r["class"].lower().replace("_", " ")
        c = old(OD.get(name, 27))
        miss[(name, c)] += c == OTHER
        m = 0.12 * max(x1 - x0, y1 - y0)
        R.append((p, (x0 - m, y0 - m, x1 + m, y1 + m), c, "leafbox", "train"))


def load(r):
    try:
        im = ImageOps.exif_transpose(Image.open(r[0])).convert("RGB")
        if r[1]:
            im = im.crop((max(0, r[1][0]), max(0, r[1][1]), min(im.width, r[1][2]), min(im.height, r[1][3])))
        w, h = im.size
        s = S / min(w, h)
        im = im.resize((max(S, round(w * s)), max(S, round(h * s))), Image.BOX if s < 0.5 else Image.BILINEAR)
        w, h = im.size
        x = im.crop(((w - S) // 2, (h - S) // 2, (w - S) // 2 + S, (h - S) // 2 + S))
        g = np.asarray(x.convert("L").resize((9, 9), Image.BOX), int)
        return np.asarray(x, np.uint8), g
    except Exception as e:
        return None


bits = lambda g: np.packbits((g[:8, 1:] > g[:8, :8]).ravel()).view(">u8")[0]
turns = lambda g: [bits(np.rot90(q, k)) for q in (g, g[:, ::-1]) for k in range(4)]
if __name__ == "__main__":
    print({k: v for k, v in miss.items() if v})
    print(len(R))
    json.dump(CL, open("classes.json", "w"))
    X = np.lib.format.open_memmap("all_x.npy", "w+", np.uint8, (len(R), S, S, 3))
    G = np.zeros((len(R), 9, 9), int)
    ok = np.zeros(len(R), bool)
    with ProcessPoolExecutor(2) as ex:
        for b in range(0, len(R), 500):
            for i, q in enumerate(ex.map(load, R[b : b + 500], chunksize=50)):
                if q is not None:
                    X[b + i], G[b + i] = q
                    ok[b + i] = True
            X.flush()
    split = np.array([r[4] for r in R])
    cl = np.array([r[2] for r in R])
    so = np.array([r[3] for r in R])
    H = np.array([bits(g) for g in G], dtype=np.uint64)
    pop = lambda a: np.unpackbits(a.view(np.uint8).reshape(-1, 8), axis=1).sum(1)
    gone = Counter()
    seen = []
    for sp in ("test", "val"):  # nothing in training may look like a test photo, in any of eight positions
        for i in np.flatnonzero((split == sp) & ok):
            T = turns(G[i])
            for t in T:
                near = pop(H ^ np.uint64(t)) <= 5
                near[i] = False
                for j in np.flatnonzero(near & ok):
                    if split[j] == "train" or (split[j] == "val" and sp == "test") or (split[j] == sp and j > i):
                        ok[j] = False
                        gone[(so[j], split[j], "like", so[i], sp)] += 1
    print("removed as copies", dict(gone))
    np.savez("table.npz", split=split, y=cl, src=so, ok=ok)
    for sp in ("train", "val", "test"):
        print(sp, Counter(so[(split == sp) & ok]))
    for c in range(len(CL)):
        print(CL[c], *(f"{sp}:{((split == sp) & ok & (cl == c)).sum()}" for sp in ("train", "val", "test")))
