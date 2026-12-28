"""Second training: field, laboratory, cut-out and pasted leaves of nine crops, starting from the first model."""
import numpy as np, torch, time, math, json, copy, torch.nn.functional as F
from net import make

torch.set_num_threads(2)
torch.manual_seed(5)
rng = np.random.default_rng(5)
Z = np.load("table.npz")
X = np.load("all_x.npy", mmap_mode="r")
y = Z["y"]
src = Z["src"]
ok = Z["ok"]
tr = (Z["split"] == "train") & ok
CL = json.load(open("classes.json"))
C = len(CL)
OLD = json.load(open("classes_v1.json"))
n = make(28)
n.load_state_dict(torch.load("ema_v1.pt", weights_only=True))
w = n._fc.weight.data
b = n._fc.bias.data
fc = torch.nn.Linear(n._fc.in_features, C)
with torch.no_grad():
    fc.weight.mul_(0.3)
    fc.bias.zero_()
    for i, c in enumerate(CL):
        if c in OLD:
            j = OLD.index(c)
            fc.weight[i] = w[j]
            fc.bias[i] = b[j]
n._fc = fc
n = n.to(memory_format=torch.channels_last)
fld = np.isin(src, ["plantdoc", "fieldpv"])
vf = np.load("v1val.npy")
vx = np.flatnonzero((Z["split"] == "val") & ok)
val = np.sort(np.concatenate([vf, vx]))
tr[vf] = False
np.save("val2.npy", val)
B = 32
E = 9
cap = {"lab": 70, "syn": 110, "leafbox": 220, "plantdoc": 9999, "fieldpv": 9999, "wheat": 350, "cotton": 190, "rice": 130}
pool = {(s, c): np.flatnonzero(tr & (src == s) & (y == c)) for s in cap for c in range(C)}


def epoch():
    o = []
    for (s, c), p in pool.items():
        if not len(p):
            continue
        k = min(len(p), cap[s])
        o += [rng.choice(p, k, replace=False)] * (2 if s in ("plantdoc", "fieldpv") and c != C - 1 else 1)
    return rng.permutation(np.concatenate(o))


head = [p for k, p in n.named_parameters() if k.startswith("_fc")]
body = [p for k, p in n.named_parameters() if not k.startswith("_fc")]
dec = lambda ps: [{"params": [p for p in ps if p.ndim > 1], "weight_decay": 3e-2}, {"params": [p for p in ps if p.ndim <= 1], "weight_decay": 0}]
opt = torch.optim.AdamW([dict(g, lr=1.0) for g in dec(body) + dec(head)])
base = [4e-4] * 2 + [2e-3] * 2


def aug(x, R):
    b = len(x)
    a = torch.rand(b) * 2 * math.pi * (torch.rand(b) < 0.6)
    s = 0.4 + 0.65 * torch.rand(b)
    ar = torch.exp((torch.rand(b) - 0.5) * 0.5)
    fx = (torch.rand(b) < 0.5) * 2.0 - 1
    t = (1 - s).clamp(min=0)[:, None] * (torch.rand(b, 2) * 2 - 1)
    c, d = torch.cos(a), torch.sin(a)
    M = torch.stack([torch.stack([c * s * ar * fx, -d * s, t[:, 0]], 1), torch.stack([d * s * fx, c * s / ar, t[:, 1]], 1)], 1)
    x = F.grid_sample(x, F.affine_grid(M, (b, 3, R, R), align_corners=False), mode="bilinear", padding_mode="reflection", align_corners=False)
    k = lambda z: 1 + (torch.rand(b, 1, 1, 1) - 0.5) * z
    x = x * k(0.8)
    m = x.mean((1, 2, 3), True)
    x = (x - m) * k(0.8) + m
    g = x.mean(1, True)
    x = (x - g) * k(0.9) + g
    x = x * (1 + (torch.rand(b, 3, 1, 1) - 0.5) * 0.2)
    if torch.rand(1) < 0.25:
        x = F.interpolate(F.interpolate(x, scale_factor=0.4 + 0.4 * torch.rand(1).item(), mode="bilinear"), size=(R, R), mode="bilinear")
    if torch.rand(1) < 0.3:
        h = R // 4 + int(torch.randint(R // 4, (1,)))
        i, j = torch.randint(R - h, (2,))
        x[: b // 2, :, i : i + h, j : j + h] = torch.rand(b // 2, 3, 1, 1)
    return x.clamp(0, 1)


L0 = len(epoch()) // B
steps = L0 * E
print("per epoch", L0 * B, flush=True)
ema = copy.deepcopy(n).eval()
st = 0
t0 = time.time()


def predict(net, ix, r=224):
    o = []
    with torch.inference_mode():
        for i in range(0, len(ix), 64):
            x = torch.from_numpy(X[ix[i : i + 64]]).permute(0, 3, 1, 2).float() / 255
            x = F.interpolate(x[:, :, 8:248, 8:248], size=(r, r), mode="bilinear", antialias=True)
            o.append(net((x - 0.5) / 0.5))
    return torch.cat(o)


def rep():
    p = predict(ema, val).argmax(1).numpy()
    h = p == y[val]
    return " ".join(f"{s}:{h[src[val] == s].mean() * 100:.1f}" for s in ("plantdoc", "wheat", "cotton", "rice"))


print("start", rep(), flush=True)
for e in range(E):
    R = 224 if e >= E - 2 else 192
    n.train()
    ep = epoch()
    tot = 0
    k = 0
    for i in range(0, L0 * B, B):
        w_ = min(1, (st + 1) / 200)
        f = w_ * (0.5 * (1 + math.cos(math.pi * st / steps)) * 0.98 + 0.02)
        for g, l in zip(opt.param_groups, base):
            g["lr"] = l * f
        ix = np.sort(ep[i : i + B])
        if len(ix) < B:
            break
        x = aug(torch.from_numpy(X[ix]).permute(0, 3, 1, 2).float() / 255, R)
        t = torch.from_numpy(y[ix])
        p = torch.randperm(B)
        lam = 1.0
        if e < E - 1 and torch.rand(1) < 0.4:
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
        d = min(0.999, (1 + st) / (10 + st))
        with torch.no_grad():
            for a, b_ in zip(ema.state_dict().values(), n.state_dict().values()):
                a.lerp_(b_, 1 - d) if a.dtype.is_floating_point else a.copy_(b_)
        if st % 100 == 0:
            print(f"  step {st}/{steps} loss {tot / k:.3f} {time.time() - t0:.0f}s", flush=True)
    print(f"epoch {e + 1} loss {tot / k:.3f} val {rep()} {time.time() - t0:.0f}s", flush=True)
    torch.save(ema.state_dict(), "ema2.pt")
print("DONE", flush=True)
