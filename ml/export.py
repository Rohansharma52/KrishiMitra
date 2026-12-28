"""Folds batch norm into the convolutions, quantises weights to int8 and writes the browser file."""

import copy, struct, sys
import numpy as np, torch

CONV, DEPTHWISE, POINTWISE, DENSE = range(4)
SKIP_START, SKIP_ADD = 1, 2


def fold(conv, bn):
    scale = bn.weight / torch.sqrt(bn.running_var + bn.eps)
    return (conv.weight * scale[:, None, None, None]).detach(), (bn.bias - bn.running_mean * scale).detach()


def layers(net):
    def layer(kind, conv, bn, relu, skip=0):
        w, bias = fold(conv, bn)
        pad = conv.static_padding.padding[0] if hasattr(conv.static_padding, "padding") else 0
        return dict(
            kind=kind,
            inp=conv.in_channels,
            out=conv.out_channels,
            k=conv.kernel_size[0],
            s=conv.stride[0],
            pad=pad,
            relu=relu,
            skip=skip,
            w=w,
            bias=bias,
        )

    out = [layer(CONV, net._conv_stem, net._bn0, 1)]
    for block in net._blocks:
        args = block._block_args
        stride = block._depthwise_conv.stride[0]
        parts = []
        if args.expand_ratio != 1:
            parts.append(layer(POINTWISE, block._expand_conv, block._bn0, 1))
        parts.append(layer(DEPTHWISE, block._depthwise_conv, block._bn1, 1))
        parts.append(layer(POINTWISE, block._project_conv, block._bn2, 0))
        if args.id_skip and stride == 1 and args.input_filters == args.output_filters:
            parts[0]["skip"] |= SKIP_START
            parts[-1]["skip"] |= SKIP_ADD
        out += parts
    out.append(layer(POINTWISE, net._conv_head, net._bn1, 1))
    fc = net._fc
    out.append(
        dict(kind=DENSE, inp=fc.in_features, out=fc.out_features, k=1, s=1, pad=0, relu=0, skip=0, w=fc.weight.detach(), bias=fc.bias.detach())
    )
    return out


def write(net, path, side=224):
    ops = layers(copy.deepcopy(net).eval())
    data = b"KMLF" + struct.pack("<4i", 1, side, ops[-1]["out"], len(ops))
    for op in ops:
        w = op["w"].reshape(op["out"], -1)
        if op["kind"] == CONV:  # channel last, to match the runtime
            w = op["w"].permute(0, 2, 3, 1).reshape(op["out"], -1)
        w = w.numpy()
        scale = np.maximum(np.abs(w).max(1), 1e-9) / 127
        q = np.clip(np.round(w / scale[:, None]), -127, 127).astype(np.int8).tobytes()
        data += struct.pack("<8i", *(op[key] for key in ("kind", "inp", "out", "k", "s", "pad", "relu", "skip")))
        data += scale.astype("<f4").tobytes() + op["bias"].numpy().astype("<f4").tobytes() + q + b"\0" * (-len(q) % 4)
    open(path, "wb").write(data)
    print(path, len(data), "bytes")
