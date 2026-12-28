"""Writes the phone's model file, its numbers, and three photos that the tests compare with PyTorch."""

import json, sys
import numpy as np, torch
from PIL import Image

DATA, APP = sys.argv[1], sys.argv[2]
sys.path.insert(0, DATA)
import export  # noqa: E402
from net import make  # noqa: E402

classes = json.load(open(f"{DATA}/classes.json"))
report = json.load(open(f"{APP}/ml/results.json"))
net = make(len(classes)).eval()
net.load_state_dict(torch.load(f"{DATA}/ema.pt", weights_only=True))
export.write(net, f"{APP}/public/models/leaf-v1.bin")
T = report["temperature"]
json.dump(
    {
        "file": "/models/leaf-v1.bin",
        "classes": classes,
        "temperature": T,
        "sure": report["sure"],
        "ownCrop": 0.3,
        "tests": {"field_sure": 0},  # filled in by browser_check.py
    },
    open(f"{APP}/src/data/leafModel.json", "w"),
    indent=1,
)
X, Y = np.load(f"{DATA}/test_x.npy", mmap_mode="r"), np.load(f"{DATA}/test_y.npy")
rng = np.random.default_rng(1)
field = np.flatnonzero(Y[:, 1] == 1)
fixtures = []
for n, i in enumerate(rng.choice(field, 3, replace=False)):
    image = np.asarray(Image.fromarray(X[i][8:248, 8:248]).resize((224, 224), Image.BILINEAR))
    image.tofile(f"{APP}/tests/fixtures/leaf-{n + 1}.rgb")
    x = torch.from_numpy(image.astype("f4") / 127.5 - 1).permute(2, 0, 1)[None]
    with torch.inference_mode():
        p = ((net(x) + net(x.flip(3))) / 2 / T).softmax(1)[0]
    fixtures.append({"file": f"leaf-{n + 1}.rgb", "probabilities": [round(float(v), 4) for v in p]})
json.dump(fixtures, open(f"{APP}/tests/fixtures/leaves.json", "w"), indent=1)
