"""Chooses the confidence limits and measures once on clean test photos."""
import json, sys, numpy as np, torch, torch.nn.functional as F
from net import make

CL = json.load(open("classes.json"))
OLD = json.load(open("classes_v1.json"))
cr = lambda c: "paddy" if c.startswith("rice_") else c.split("_")[0]
CROP = np.array([cr(c) for c in CL])
CROPS = ["wheat", "paddy", "cotton", "apple", "grape", "maize", "pepper", "potato", "tomato"]
OWN = 0.3
Z = np.load("table.npz")
X = np.load("all_x.npy", mmap_mode="r")
y = Z["y"]
src = Z["src"]
val = np.load("val2.npy")
test = np.flatnonzero((Z["split"] == "test") & Z["ok"])
import data

bad = set(json.load(open("leaked_test.json")))
test = np.array([i for i in test if data.R[i][0] not in bad])
print("clean test", len(test))


def logits(net, ix):
    o = []
    with torch.inference_mode():
        for i in range(0, len(ix), 64):
            x = torch.from_numpy(X[ix[i : i + 64]]).permute(0, 3, 1, 2).float() / 255
            x = (F.interpolate(x[:, :, 8:248, 8:248], size=(224, 224), mode="bilinear", antialias=True) - 0.5) / 0.5
            o.append((net(x) + net(x.flip(3))) / 2)
    return torch.cat(o)


def known(p, yy):
    a = np.zeros(len(p), int)
    s = np.zeros(len(p))
    ok = np.zeros(len(p), bool)
    for i, r in enumerate(p):
        own = CROP == CROP[yy[i]]
        m = r[own].sum()
        q = np.where(own, r / max(m, 1e-9), 0)
        a[i] = q.argmax()
        s[i] = q.max()
        ok[i] = m >= OWN
    return a, s, ok


name = sys.argv[1]
net = make(len(CL)).eval()
net.load_state_dict(torch.load(name, weights_only=True))
g = np.linspace(0.4, 2.5, 43)
lt = logits(net, test)
yt = y[test]
tc = CROP[yt]
ts = src[test]
fl = np.isin(ts, ["plantdoc", "fieldpv"])
L = np.isin(tc, CROPS)
old_ = np.isin(tc, CROPS[3:]) & fl
fit = lambda l, t: float(g[int(np.argmin([F.cross_entropy(l / k, torch.from_numpy(t)).item() for k in g]))])


def limit(m, s, ok, r, n=25):
    for t in np.arange(0.5, 0.995, 0.01):
        k = m & ok & (s >= t)
        if k.sum() >= n and r[k].mean() >= 0.9:
            return round(float(t), 2)
    return None


# new crops have clean validation photos of their own
lv = logits(net, val)
vc = CROP[y[val]]
# For the older crops validation is used up, so the field test is cut in two: each half is judged by limits chosen on the other.
fold = np.random.default_rng(0).integers(0, 2, len(test))
a = np.zeros(len(test), int)
s = np.zeros(len(test))
ok = np.zeros(len(test), bool)
giv = np.zeros(len(test), bool)
lims = []


def judge(T, m):
    p = (lt / T).softmax(1).numpy()
    x = known(p[m], yt[m])
    return x


for f in (0, 1):
    c = (fold != f) & old_
    T = fit(lt[torch.from_numpy(c)], yt[c])
    A, S, O = judge(T, np.ones(len(test), bool))
    t = limit(c, S, O, A == yt)
    m = fold == f
    a[m], s[m], ok[m] = A[m], S[m], O[m]
    lims.append((T, t))
    giv[m] = (O & L & (S >= (t or 2)))[m]
T = fit(lt[torch.from_numpy(old_)], yt[old_])
A, S, O = judge(T, np.ones(len(test), bool))
one = limit(old_, S, O, A == yt)
print("folds", lims, "final", T, one)
pv = (lv / T).softmax(1).numpy()
av, sv, ov = known(pv, y[val])
sure = {c: limit(vc == c, sv, ov, av == y[val]) for c in CROPS[:3]}
sure.update({c: one for c in CROPS[3:]})
sure["paddy"] = None
for c in CROPS[:3]:
    m = tc == c
    a[m], s[m], ok[m] = A[m], S[m], O[m]
    giv[m] = (O & (S >= (sure[c] or 2)))[m]
r = a == yt
anyr = (lt / T).softmax(1).numpy().argmax(1) == yt


def row(m):
    return dict(
        photos=int(m.sum()),
        right=round(r[m].mean() * 100, 1),
        any=round(anyr[m].mean() * 100, 1),
        sure_photos=int((giv & m).sum()),
        sure_right=round(r[giv & m].mean() * 100, 1) if (giv & m).any() else None,
    )


R = {
    "temperature": round(T, 2),
    "sure": sure,
    "tests": {"lab": row((ts == "lab") & L), "plantdoc": row((ts == "plantdoc") & L), "fieldpv": row((ts == "fieldpv") & L)},
    "crops": {},
}
for c in CROPS:
    R["crops"][c] = row((tc == c) & (fl | np.isin(ts, ["wheat", "cotton", "rice"])))
print(json.dumps(R))
json.dump(R, open("results2.json", "w"), indent=1)
np.savez("/tmp/ev2.npz", a=a, y=yt, src=ts)
# the first model on the very same photos
if len(sys.argv) > 2:
    n1 = make(28).eval()
    n1.load_state_dict(torch.load("ema_v1.pt", weights_only=True))
    m = fl & L
    l1 = logits(n1, test[m]).softmax(1).numpy()
    OC = np.array([cr(c) for c in OLD])
    yy = [OLD.index(CL[k]) for k in yt[m]]
    h = np.array([np.where(OC == OC[k], q, 0).argmax() == k for q, k in zip(l1, yy)])
    for sname in ("plantdoc", "fieldpv"):
        print(
            "v1", sname, round(h[ts[m] == sname].mean() * 100, 1), {c: round(h[(tc[m] == c) & (ts[m] == sname)].mean() * 100, 1) for c in CROPS[3:]}
        )
