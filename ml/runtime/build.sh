#!/bin/sh
# Needs a clang that targets WebAssembly. `pip install ziglang` brings one.
set -e
cd "$(dirname "$0")"
python3 -m ziglang cc --target=wasm32-freestanding -mcpu=generic+simd128+bulk_memory -O3 -ffast-math -nostdlib \
  -Wl,--no-entry -Wl,--strip-all -o ../../public/models/leafnet.wasm leafnet.c
ls -l ../../public/models/leafnet.wasm
