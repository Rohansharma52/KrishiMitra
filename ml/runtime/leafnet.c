// A small WebAssembly runtime for the Krishi Mitra leaf model (EfficientNet-Lite0).
//
// General runtimes ship every operator and add 14 MB to the site. This model
// needs four, so this file is the whole engine: about 5 KB once compiled.
// Tensors are float32, height x width x channel. Weights arrive as int8 with
// one scale per output channel and are expanded once at load.
//
// File: "KMLF", then int32 {version, input side, classes, ops}, then per op
// int32 {type, in, out, kernel, stride, pad, relu6, skip}, float scale[out],
// float bias[out], int8 weight[out][n], padded to 4 bytes.
#include <stddef.h>
#include <stdint.h>
#include <wasm_simd128.h>

#define EXPORT(name) __attribute__((export_name(#name)))
#define PAGE 65536
enum { CONV, DEPTHWISE, POINTWISE, DENSE };
enum { SKIP_START = 1, SKIP_ADD = 2 };
typedef struct { int type, in, out, kernel, stride, pad, relu, skip; float *w, *bias; } Op;

extern unsigned char __heap_base;
static uintptr_t top;
static Op ops[80];
static int op_count, side, classes;
static float *input, *a, *b, *kept, *padded, *result;

static void *take(size_t bytes) {
  if (!top) top = (uintptr_t)&__heap_base;
  uintptr_t at = (top + 15) & ~(uintptr_t)15;
  top = at + bytes;
  size_t have = __builtin_wasm_memory_size(0) * (size_t)PAGE;
  if (top > have && __builtin_wasm_memory_grow(0, (top - have + PAGE - 1) / PAGE) == (size_t)-1) __builtin_trap();
  return (void *)at;
}
static inline v128_t clip(v128_t x, int relu) {
  return relu ? wasm_f32x4_min(wasm_f32x4_max(x, wasm_f32x4_splat(0)), wasm_f32x4_splat(6)) : x;
}
static inline int round8(int n) { return (n + 7) & ~7; }

EXPORT(alloc) void *alloc(int bytes) { return take(bytes); }

// Weights are packed in panels of eight outputs so that eight results are
// built up in two registers without being written back to memory.
EXPORT(load) int load(const uint8_t *file) {
  const int32_t *p = (const int32_t *)file;
  if (p[0] != 0x464C4D4B || p[1] != 1 || p[4] > 80) return 0;
  side = p[2]; classes = p[3]; op_count = p[4]; p += 5;
  int largest = side * side * 3, height = side;
  for (int i = 0; i < op_count; i++) {
    Op *op = &ops[i];
    op->type = p[0]; op->in = p[1]; op->out = p[2]; op->kernel = p[3]; op->stride = p[4]; op->pad = p[5]; op->relu = p[6]; op->skip = p[7]; p += 8;
    const float *scale = (const float *)p, *bias = scale + op->out;
    const int8_t *q = (const int8_t *)(bias + op->out);
    int per = op->type == DEPTHWISE ? op->kernel * op->kernel : op->type == CONV ? op->in * op->kernel * op->kernel : op->in;
    int width = round8(op->out);
    op->w = take(sizeof(float) * width * per); op->bias = take(sizeof(float) * width);
    for (int o = 0; o < width; o++) {
      op->bias[o] = o < op->out ? bias[o] : 0;
      for (int n = 0; n < per; n++) op->w[(o / 8) * 8 * per + n * 8 + o % 8] = o < op->out ? q[o * per + n] * scale[o] : 0;
    }
    p = (const int32_t *)(q + ((op->out * per + 3) & ~3));
    if (op->type != DENSE) height = (height + op->stride - 1) / op->stride;
    int size = height * height * width;
    if (size > largest) largest = size;
  }
  size_t bytes = sizeof(float) * largest;
  input = take(sizeof(float) * side * side * 3);
  a = take(bytes); b = take(bytes); kept = take(bytes);
  padded = take(bytes * 2 + (1 << 20)); result = take(sizeof(float) * round8(classes));
  return side;
}

// out[pixel][o] = bias[o] + sum over n of in[pixel][n] * w[o][n]
static void multiply(const float *in, float *out, int pixels, int n, const Op *op) {
  int width = round8(op->out);
  for (int panel = 0; panel < width; panel += 8) {
    const float *w = op->w + panel * n;
    v128_t b0 = wasm_v128_load(op->bias + panel), b1 = wasm_v128_load(op->bias + panel + 4);
    int p = 0;
    for (; p + 4 <= pixels; p += 4) {
      const float *x = in + p * n, *v = w;
      v128_t r0 = b0, r1 = b1, s0 = b0, s1 = b1, t0 = b0, t1 = b1, u0 = b0, u1 = b1;
      for (int i = 0; i < n; i++, v += 8, x++) {
        v128_t v0 = wasm_v128_load(v), v1 = wasm_v128_load(v + 4), k;
        k = wasm_v128_load32_splat(x);         r0 = wasm_f32x4_add(r0, wasm_f32x4_mul(k, v0)); r1 = wasm_f32x4_add(r1, wasm_f32x4_mul(k, v1));
        k = wasm_v128_load32_splat(x + n);     s0 = wasm_f32x4_add(s0, wasm_f32x4_mul(k, v0)); s1 = wasm_f32x4_add(s1, wasm_f32x4_mul(k, v1));
        k = wasm_v128_load32_splat(x + 2 * n); t0 = wasm_f32x4_add(t0, wasm_f32x4_mul(k, v0)); t1 = wasm_f32x4_add(t1, wasm_f32x4_mul(k, v1));
        k = wasm_v128_load32_splat(x + 3 * n); u0 = wasm_f32x4_add(u0, wasm_f32x4_mul(k, v0)); u1 = wasm_f32x4_add(u1, wasm_f32x4_mul(k, v1));
      }
      float *y = out + p * width + panel;
      wasm_v128_store(y, clip(r0, op->relu)); wasm_v128_store(y + 4, clip(r1, op->relu)); y += width;
      wasm_v128_store(y, clip(s0, op->relu)); wasm_v128_store(y + 4, clip(s1, op->relu)); y += width;
      wasm_v128_store(y, clip(t0, op->relu)); wasm_v128_store(y + 4, clip(t1, op->relu)); y += width;
      wasm_v128_store(y, clip(u0, op->relu)); wasm_v128_store(y + 4, clip(u1, op->relu));
    }
    for (; p < pixels; p++) {
      const float *x = in + p * n, *v = w;
      v128_t r0 = b0, r1 = b1;
      for (int i = 0; i < n; i++, v += 8, x++) {
        v128_t k = wasm_v128_load32_splat(x);
        r0 = wasm_f32x4_add(r0, wasm_f32x4_mul(k, wasm_v128_load(v))); r1 = wasm_f32x4_add(r1, wasm_f32x4_mul(k, wasm_v128_load(v + 4)));
      }
      wasm_v128_store(out + p * width + panel, clip(r0, op->relu)); wasm_v128_store(out + p * width + panel + 4, clip(r1, op->relu));
    }
  }
}

static const float *surround(const float *in, int size, int channels, int pad, int wide) {
  __builtin_memset(padded, 0, sizeof(float) * wide * wide * channels);
  for (int y = 0; y < size; y++) __builtin_memcpy(padded + ((y + pad) * wide + pad) * channels, in + y * size * channels, sizeof(float) * size * channels);
  return padded;
}

static void depthwise(const float *in, float *out, int size, int next, const Op *op) {
  int c = op->in, k = op->kernel, wide = size + k;
  const float *x = surround(in, size, c, op->pad, wide);
  for (int y = 0; y < next; y++) for (int z = 0; z < next; z++) {
    const float *from = x + (y * wide + z) * op->stride * c;
    float *to = out + (y * next + z) * c;
    for (int panel = 0; panel < c; panel += 8) {
      const float *w = op->w + panel * k * k;
      v128_t r0 = wasm_v128_load(op->bias + panel), r1 = wasm_v128_load(op->bias + panel + 4);
      for (int i = 0; i < k; i++) for (int j = 0; j < k; j++, w += 8) {
        const float *v = from + (i * wide + j) * c + panel;
        r0 = wasm_f32x4_add(r0, wasm_f32x4_mul(wasm_v128_load(v), wasm_v128_load(w))); r1 = wasm_f32x4_add(r1, wasm_f32x4_mul(wasm_v128_load(v + 4), wasm_v128_load(w + 4)));
      }
      wasm_v128_store(to + panel, clip(r0, op->relu)); wasm_v128_store(to + panel + 4, clip(r1, op->relu));
    }
  }
}

// Gathers each window into one row, which turns the first layer into multiply().
static void convolve(const float *in, float *out, int size, int next, const Op *op) {
  int c = op->in, k = op->kernel, wide = size + k, n = c * k * k;
  const float *x = surround(in, size, c, op->pad, wide);
  float *row = padded + wide * wide * c;
  for (int y = 0; y < next; y++) {
    float *to = row;
    for (int z = 0; z < next; z++) for (int i = 0; i < k; i++) {
      __builtin_memcpy(to, x + ((y * op->stride + i) * wide + z * op->stride) * c, sizeof(float) * k * c); to += k * c;
    }
    multiply(row, out + y * next * op->out, next, n, op);
  }
}

EXPORT(input_at) float *input_at(void) { return input; }

EXPORT(run) const float *run(void) {
  int size = side, channels = 3;
  float *now = a, *then = b;
  __builtin_memcpy(now, input, sizeof(float) * side * side * 3);
  for (int i = 0; i < op_count; i++) {
    const Op *op = &ops[i];
    if (op->skip & SKIP_START) __builtin_memcpy(kept, now, sizeof(float) * size * size * channels);
    if (op->type == DENSE) {
      for (int c = 0; c < channels; c++) { float sum = 0; for (int p = 0; p < size * size; p++) sum += now[p * channels + c]; then[c] = sum / (size * size); }
      multiply(then, result, 1, channels, op);
      return result;
    }
    int next = (size + op->stride - 1) / op->stride;
    if (op->type == POINTWISE) multiply(now, then, size * size, op->in, op);
    else if (op->type == DEPTHWISE) depthwise(now, then, size, next, op);
    else convolve(now, then, size, next, op);
    size = next; channels = op->out;
    if (op->skip & SKIP_ADD) for (int n = 0; n < size * size * channels; n += 4) wasm_v128_store(then + n, wasm_f32x4_add(wasm_v128_load(then + n), wasm_v128_load(kept + n)));
    float *swap = now; now = then; then = swap;
  }
  return 0;
}
