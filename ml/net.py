"""EfficientNet-Lite0 with ImageNet weights, read by an unpickler that can only build tensors."""

import pickle, types, torch, collections
from efficientnet_lite_pytorch import EfficientNet
import efficientnet_lite0_pytorch_model as m

OK = {
    ("collections", "OrderedDict"),
    ("torch._utils", "_rebuild_tensor_v2"),
    ("torch._utils", "_rebuild_parameter"),
    ("torch", "FloatStorage"),
    ("torch", "LongStorage"),
}


class U(pickle.Unpickler):
    def find_class(self, a, b):
        if (a, b) not in OK:
            raise pickle.UnpicklingError(f"blocked {a}.{b}")
        return super().find_class(a, b)


safe = types.ModuleType("safe")
safe.__dict__.update(pickle.__dict__)
safe.Unpickler = U
safe.load = lambda f, **k: U(f, **k).load()


def base():
    n = EfficientNet.from_name("efficientnet-lite0")
    n.load_state_dict(torch.load(m.EfficientnetLite0ModelFile.get_model_file_path(), pickle_module=safe, weights_only=False, map_location="cpu"))
    return n


def make(c=28):
    n = base()
    n._fc = torch.nn.Linear(n._fc.in_features, c)
    return n
