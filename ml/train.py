"""Fine-tunes EfficientNet-Lite0 on field and laboratory leaf photos. Runs on two CPU cores in about 70 minutes."""
import numpy as np, torch, time, math, json, copy, os, torch.nn.functional as F
from net import make

torch.set_num_threads(2)
torch.manual_seed(3)
rng = np.random.default_rng(3)
X = np.load("train_x.npy", mmap_mode="r")
Y = np.load("train_y.npy")
y = Y[:, 0]
fld = Y[:, 1] == 1
idx = rng.permutation(len(y))
fi = idx[fld[idx]]
pi = idx[~fld[idx]]
val = np.concatenate([fi[:260], pi[:600]])
fi = fi[260:]
# whole leaves stay together: lab validation is only used for calibration, never reported
pi = pi[600:]
C = 28
R = 192
B = 32
E = 10
by = [pi[y[pi] == c] for c in range(C)]
n = make(C).to(memory_format=torch.channels_last)
head = [p for k, p in n.named_parameters() if k.startswith("_fc")]
body = [p for k, p in n.named_parameters() if not k.startswith("_fc")]
dec = lambda ps: [{"params": [p for p in ps if p.ndim > 1], "weight_decay": 2e-2}, {"params": [p for p in ps if p.ndim <= 1], "weight_decay": 0}]
opt = torch.optim.AdamW([dict(g, lr=1.0) for g in dec(body)] + [dict(g, lr=1.0) for g in dec(head)])
base = [6e-4] * 2 + [3e-3] * 2


def epoch():
    lab = np.concatenate([rng.choice(b, min(len(b), 200), replace=False) for b in by])
    return rng.permutation(np.concatenate([fi, fi, lab]))


def aug(x):
    b = len(x)
    a = torch.rand(b) * 2 * math.pi * (torch.rand(b) < 0.6)
    s = 0.45 + 0.6 * torch.rand(b)
    ar = torch.exp((torch.rand(b) - 0.5) * 0.5)
    fx = (torch.rand(b) < 0.5) * 2.0 - 1
    t = (1 - s).clamp(min=0)[:, None] * (torch.rand(b, 2) * 2 - 1)
    c, d = torch.cos(a), torch.sin(a)
    M = torch.stack([torch.stack([c * s * ar * fx, -d * s, t[:, 0]], 1), torch.stack([d * s * fx, c * s / ar, t[:, 1]], 1)], 1)
    x = F.grid_sample(x, F.affine_grid(M, (b, 3, R, R), align_corners=False), mode="bilinear", padding_mode="reflection", align_corners=False)
    k = lambda z: 1 + (torch.rand(b, 1, 1, 1) - 0.5) * z
    x = x * k(0.7)
    m = x.mean((1, 2, 3), True)
    x = (x - m) * k(0.7) + m
    g = x.mean(1, True)
    x = (x - g) * k(0.8) + g
    x = x * (1 + (torch.rand(b, 3, 1, 1) - 0.5) * 0.16)
    if torch.rand(1) < 0.25:
        x = F.interpolate(F.interpolate(x, scale_factor=0.4 + 0.4 * torch.rand(1).item(), mode="bilinear"), size=(R, R), mode="bilinear")
    return x.clamp(0, 1)


steps = len(epoch()) // B * E
ema = copy.deepcopy(n).eval()
st = 0
t0 = time.time()


def predict(net, X, ix, r=224):
    o = []
    with torch.inference_mode():
        for i in range(0, len(ix), 64):
            x = torch.from_numpy(X[np.sort(ix[i : i + 64])]).permute(0, 3, 1, 2).float() / 255
            x = F.interpolate(x[:, :, 8:248, 8:248], size=(r, r), mode="bilinear", antialias=True)
            o.append(net((x - 0.5) / 0.5))
    return torch.cat(o)


def acc(ix, r):
    ix = np.sort(ix)
    return round((predict(ema, X, ix, r).argmax(1).numpy() == y[ix]).mean() * 100, 1)


for e in range(E):
    n.train()
    ep = epoch()
    tot = 0
    k = 0
    for i in range(0, len(ep) - B + 1, B):
        w = min(1, st / 150)
        f = w * (0.5 * (1 + math.cos(math.pi * st / steps)) * 0.98 + 0.02)
        for g, l in zip(opt.param_groups, base):
            g["lr"] = l * f
        ix = np.sort(ep[i : i + B])
        x = aug(torch.from_numpy(X[ix]).permute(0, 3, 1, 2).float() / 255)
        t = torch.from_numpy(y[ix])
        p = torch.randperm(B)
        lam = 1.0
        if torch.rand(1) < 0.4:
            lam = float(np.random.beta(1, 1))
            s = int(R * math.sqrt(1 - lam))
            cx, cy = np.random.randint(0, R - s + 1, 2)
            x[:, :, cy : cy + s, cx : cx + s] = x[p][:, :, cy : cy + s, cx : cx + s].clone()
            lam = 1 - s * s / R / R
        o = n(((x - 0.5) / 0.5).to(memory_format=torch.channels_last))
        L = lam * F.cross_entropy(o, t, label_smoothing=0.1) + (1 - lam) * F.cross_entropy(o, t[p], label_smoothing=0.1)
        opt.zero_grad(set_to_none=True)
        L.backward()
        torch.nn.utils.clip_grad_norm_(n.parameters(), 2.0)
        opt.step()
        st += 1
        tot += L.item()
        k += 1
        d = min(0.998, (1 + st) / (10 + st))
        with torch.no_grad():
            for a, b in zip(ema.state_dict().values(), n.state_dict().values()):
                a.lerp_(b, 1 - d) if a.dtype.is_floating_point else a.copy_(b)
        if st % 100 == 0:
            print(f"  step {st}/{steps} loss {tot / k:.3f} {time.time() - t0:.0f}s", flush=True)
    print(f"epoch {e + 1} loss {tot / k:.3f} val field {acc(val[:260], 224)} lab {acc(val[260:], 224)} {time.time() - t0:.0f}s", flush=True)
    torch.save(ema.state_dict(), "ema.pt")
np.save("val_ix.npy", val)
print("DONE", flush=True)
