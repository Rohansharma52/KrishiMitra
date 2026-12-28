"""Writes the phone's model file, its settings, and photos that the tests compare with PyTorch.

Run from the data folder: python finish.py APP_FOLDER
"""

import json, os, sys
import numpy as np, torch
from PIL import Image

APP = sys.argv[1]
sys.path[:0] = [os.getcwd(), f"{APP}/ml"]
import export  # noqa: E402
from net import make  # noqa: E402

classes = json.load(open("classes.json"))
report = json.load(open(f"{APP}/ml/results.json"))
net = make(len(classes)).eval()
net.load_state_dict(torch.load("ema2.pt", weights_only=True))
export.write(net, f"{APP}/public/models/leaf-v2.bin")
T = report["temperature"]
json.dump(
    {"file": "/models/leaf-v2.bin", "classes": classes, "temperature": T, "sure": report["sure"], "ownCrop": 0.3, "tests": {}},
    open(f"{APP}/src/data/leafModel.json", "w"),
    indent=1,
)
Z, X = np.load("table.npz"), np.load("all_x.npy", mmap_mode="r")
rng = np.random.default_rng(4)
fixtures = []
for n, source in enumerate(("plantdoc", "wheat", "cotton")):
    i = rng.choice(np.flatnonzero((Z["src"] == source) & (Z["split"] == "test") & Z["ok"]))
    image = np.asarray(Image.fromarray(X[i][8:248, 8:248]).resize((224, 224), Image.BILINEAR))
    image.tofile(f"{APP}/tests/fixtures/leaf-{n + 1}.rgb")
    x = torch.from_numpy(image.astype("f4") / 127.5 - 1).permute(2, 0, 1)[None]
    with torch.inference_mode():
        p = ((net(x) + net(x.flip(3))) / 2 / T).softmax(1)[0]
    fixtures.append({"file": f"leaf-{n + 1}.rgb", "probabilities": [round(float(v), 4) for v in p]})
json.dump(fixtures, open(f"{APP}/tests/fixtures/leaves.json", "w"), indent=1)
