"""Chooses temperature and confidence limits on validation photos, then measures once on the test photos.

Two test sets are kept apart on purpose: laboratory photos (one leaf on a plain
background) flatter every plant disease model, field photos show what a farmer gets.
"""

import json, sys
import numpy as np, torch, torch.nn.functional as F

DATA, OUT = sys.argv[1], sys.argv[2]
sys.path.insert(0, DATA)
from net import make  # noqa: E402

CLASSES = json.load(open(f"{DATA}/classes.json"))
CROP = np.array([c.split("_")[0] for c in CLASSES])
CROPS = ["apple", "grape", "maize", "pepper", "potato", "tomato"]
OWN_CROP = 0.3


def logits(net, X, ix):
    """Same steps as the phone: middle 15/16 of the photo, 224 pixels, photo and mirror image averaged."""
    out = []
    with torch.inference_mode():
        for i in range(0, len(ix), 64):
            x = torch.from_numpy(X[ix[i : i + 64]]).permute(0, 3, 1, 2).float() / 255
            x = (F.interpolate(x[:, :, 8:248, 8:248], size=(224, 224), mode="bilinear", antialias=True) - 0.5) / 0.5
            out.append((net(x) + net(x.flip(3))) / 2)
    return torch.cat(out)


def decide(p, y, known):
    """Returns the answer, its share, and whether it may be given (before the confidence limit)."""
    answers, share, allowed = np.zeros(len(p), int), np.zeros(len(p)), np.zeros(len(p), bool)
    for i, row in enumerate(p):
        if known and CROP[y[i]] in CROPS:
            own = CROP == CROP[y[i]]
            mass = row[own].sum()
            row = np.where(own, row / max(mass, 1e-9), 0)
            allowed[i] = mass >= OWN_CROP
        else:
            allowed[i] = True
        answers[i] = row.argmax()
        share[i] = row.max()
        allowed[i] &= CLASSES[answers[i]] != "other_plant"
    return answers, share, allowed


def main():
    net = make(len(CLASSES)).eval()
    net.load_state_dict(torch.load(f"{DATA}/ema.pt", weights_only=True))
    X, Y = np.load(f"{DATA}/train_x.npy", mmap_mode="r"), np.load(f"{DATA}/train_y.npy")
    val = np.sort(np.load(f"{DATA}/val_ix.npy"))
    lv, yv, fv = logits(net, X, val), Y[val, 0], Y[val, 1] == 1
    # Calibrated on field photos only, because that is where the numbers are shown.
    grid = np.linspace(0.4, 3, 53)
    nll = [F.cross_entropy(lv[fv] / t, torch.from_numpy(yv[fv]).long()).item() for t in grid]
    T = float(grid[int(np.argmin(nll))])
    pv = (lv / T).softmax(1).numpy()

    def limit(known, target=0.90):
        a, s, ok = decide(pv[fv], yv[fv], known)
        listed = np.isin(CROP[yv[fv]], CROPS) if known else np.ones(fv.sum(), bool)
        for t in np.arange(0.5, 0.99, 0.01):
            m = ok & listed & (s >= t)
            if m.sum() >= 25 and (a[m] == yv[fv][m]).mean() >= target:
                return round(float(t), 2)
        return None  # never reached: the phone must not answer alone

    sure = {"any": limit(False), "known": limit(True)}
    XT, YT = np.load(f"{DATA}/test_x.npy", mmap_mode="r"), np.load(f"{DATA}/test_y.npy")
    lt, yt, ft = logits(net, XT, np.arange(len(YT))), YT[:, 0], YT[:, 1] == 1
    pt = (lt / T).softmax(1).numpy()
    report = {"temperature": round(T, 2), "sure": sure, "tests": {}}
    for name, m in (("lab", ~ft), ("field", ft)):
        for known in (False, True):
            a, s, ok = decide(pt[m], yt[m], known)
            listed = np.isin(CROP[yt[m]], CROPS)
            use = listed if known else np.ones(m.sum(), bool)
            right = a == yt[m]
            least = sure["known" if known else "any"]
            given = ok & use & (s >= (least or 2))
            top3 = np.array([y in np.argsort(-(np.where(CROP == CROP[y], r, 0) if known else r))[:3] for r, y in zip(pt[m], yt[m])])
            report["tests"][f"{name}_{'known' if known else 'any'}"] = {
                "photos": int(use.sum()),
                "right": round(right[use].mean() * 100, 1),
                "top3": round(top3[use].mean() * 100, 1),
                "answered": round(given.sum() / use.sum() * 100, 1),
                "sure_photos": int(given.sum()),
                "sure_right": round(right[given].mean() * 100, 1) if given.any() else None,
            }
            if known:
                report["tests"][f"{name}_crops"] = {
                    c: [int((CROP[yt[m]] == c).sum()), round(right[CROP[yt[m]] == c].mean() * 100, 1)] for c in CROPS if (CROP[yt[m]] == c).any()
                }
    print(json.dumps(report, indent=1))
    json.dump(report, open(OUT, "w"), indent=1)
    np.savez("/tmp/eval.npz", pt=pt, yt=yt, ft=ft)


main()
