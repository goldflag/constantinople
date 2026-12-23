// Coats: paints the atlas of an animal texel by texel from the finished shape, lays short hair along a direction field (line integral
// convolution) and writes public/tex/figures/<id>_a.webp (sRGB colour, alpha = roughness) and _n.webp (slope along +u, slope along +v, ao, height).
// Image row 0 is v = 0. The normal's green channel points along +v, which is what bump() in src/engine/shading.js expects.
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { PI, abs, min, max, sin, cos, hypot, sqrt, clamp, mix, smooth, gradient, fbm, rng } from './animals-core.mjs'

export const TEX = new URL('../../public/tex/figures/', import.meta.url).pathname
export const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
export const hex = (s) => [1, 3, 5].map((i) => toLin(parseInt(s.slice(i, i + 2), 16) / 255))
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k]

/** Fills the empty texels from their surroundings, coarse to fine, so that no filter ever picks up a wrong colour. planes: [Float32Array, channels]. */
export function fill(planes, mask, N) {
  const down = [], ch = planes.reduce((s, [, c]) => s + c, 0)
  let cur = new Float32Array(N * N * (ch + 1))
  for (let i = 0; i < N * N; i++) if (mask[i]) { let k = 0; for (const [p, c] of planes) for (let q = 0; q < c; q++) cur[i * (ch + 1) + k++] = p[i * c + q]; cur[i * (ch + 1) + ch] = 1 }
  let n = N
  down.push(cur)
  while (n > 1) {
    const m = n >> 1, o = new Float32Array(m * m * (ch + 1))
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      let w = 0
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y * 2 + b) * n + x * 2 + a) * (ch + 1), v = cur[i + ch]; if (v) { w += v; for (let k = 0; k < ch; k++) o[(y * m + x) * (ch + 1) + k] += cur[i + k] * v } }
      if (w) { for (let k = 0; k < ch; k++) o[(y * m + x) * (ch + 1) + k] /= w; o[(y * m + x) * (ch + 1) + ch] = 1 }
    }
    down.push(o); cur = o; n = m
  }
  for (let l = down.length - 2; l >= 0; l--) {
    const a = down[l], b = down[l + 1], n = N >> l, m = n >> 1
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * (ch + 1)
      if (a[i + ch]) continue
      const fx = clamp((x + 0.5) / 2 - 0.5, 0, m - 1), fy = clamp((y + 0.5) / 2 - 0.5, 0, m - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = min(x0 + 1, m - 1), y1 = min(y0 + 1, m - 1), u = fx - x0, v = fy - y0
      for (let k = 0; k < ch; k++) a[i + k] = mix(mix(b[(y0 * m + x0) * (ch + 1) + k], b[(y0 * m + x1) * (ch + 1) + k], u), mix(b[(y1 * m + x0) * (ch + 1) + k], b[(y1 * m + x1) * (ch + 1) + k], u), v)
      a[i + ch] = 1
    }
  }
  const a = down[0]
  for (let i = 0; i < N * N; i++) if (!mask[i]) { let k = 0; for (const [p, c] of planes) for (let q = 0; q < c; q++) p[i * c + q] = a[i * (ch + 1) + k++] }
}

/** Streaks along a direction field: noise smeared by ±len texels. dir: Float32Array 2·N², mask: where there is surface. Mean 0, deviation 1. */
export function streaks(dir, mask, N, { len = 12, grain = 1, seed = 1, lenMap = null } = {}) {
  const r = rng(seed), src = new Float32Array(N * N)
  if (grain <= 1) for (let i = 0; i < N * N; i++) src[i] = r() * 2 - 1
  else { const m = Math.ceil(N / grain) + 2, g = Float32Array.from({ length: m * m }, () => r() * 2 - 1); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / grain, b = y / grain, i = a | 0, j = b | 0, u = smooth(0, 1, a - i), v = smooth(0, 1, b - j); src[y * N + x] = mix(mix(g[j * m + i], g[j * m + i + 1], u), mix(g[j * m + m + i], g[j * m + m + i + 1], u), v) } }
  const out = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i0 = y * N + x
    if (!mask[i0]) continue
    const L = max(1, Math.round(lenMap ? len * lenMap[i0] : len))
    let s = src[i0], w = 1
    for (const sg of [-1, 1]) {
      let px = x + 0.5, py = y + 0.5, dx = dir[i0 * 2] * sg, dy = dir[i0 * 2 + 1] * sg
      for (let k = 1; k <= L; k++) {
        px += dx; py += dy
        const X = px | 0, Y = py | 0
        if (px < 0 || py < 0 || X >= N || Y >= N) break
        const i = Y * N + X
        if (!mask[i]) break
        const q = 1 - k / (L + 1)
        s += src[i] * q; w += q
        let nx = dir[i * 2], ny = dir[i * 2 + 1]
        if (nx * dx + ny * dy < 0) { nx = -nx; ny = -ny }
        dx = nx; dy = ny
      }
    }
    out[i0] = s / sqrt(w)
  }
  let v = 0, n = 0, m = 0
  for (let i = 0; i < N * N; i++) if (mask[i]) { m += out[i]; n++ }
  m /= n
  for (let i = 0; i < N * N; i++) if (mask[i]) v += (out[i] - m) ** 2
  const k = 1 / sqrt(v / n || 1)
  for (let i = 0; i < N * N; i++) out[i] = mask[i] ? clamp((out[i] - m) * k, -3, 3) : 0
  return out
}

/**
 * tris: { pos, nor (3 per corner, half body), uv (2 per corner, 0–1), label (1 per triangle) }.
 * animal: { field, paint(x, f, y, label) → { c: linear rgb, rough, hair: 0–1 (length of the hair), amp (strength of the streaks), h }, flow(x, f, y, label) → [x, f, y], ao }
 */
export function bake(tris, animal, N = 1024) {
  const mask = new Uint8Array(N * N), pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), lab = new Uint16Array(N * N), T = new Float32Array(N * N * 6)
  const { pos: P, nor: M, uv: U } = tris, count = tris.label.length
  for (let t = 0; t < count; t++) {
    const u = [0, 1, 2].map((i) => [U[t * 6 + i * 2] * N, U[t * 6 + i * 2 + 1] * N]), p = [0, 1, 2].map((i) => [P[t * 9 + i * 3], P[t * 9 + i * 3 + 1], P[t * 9 + i * 3 + 2]])
    const du1 = u[1][0] - u[0][0], dv1 = u[1][1] - u[0][1], du2 = u[2][0] - u[0][0], dv2 = u[2][1] - u[0][1], det = du1 * dv2 - du2 * dv1
    if (abs(det) < 1e-9) continue
    const e1 = [0, 1, 2].map((q) => p[1][q] - p[0][q]), e2 = [0, 1, 2].map((q) => p[2][q] - p[0][q])
    const Tu = [0, 1, 2].map((q) => (e1[q] * dv2 - e2[q] * dv1) / det), Tv = [0, 1, 2].map((q) => (e2[q] * du1 - e1[q] * du2) / det) // metres per texel
    const x0 = max(0, Math.floor(min(u[0][0], u[1][0], u[2][0]) - 1)), x1 = min(N - 1, Math.ceil(max(u[0][0], u[1][0], u[2][0]) + 1)), y0 = max(0, Math.floor(min(u[0][1], u[1][1], u[2][1]) - 1)), y1 = min(N - 1, Math.ceil(max(u[0][1], u[1][1], u[2][1]) + 1))
    const slack = 0.75 * (abs(du1) + abs(dv1) + abs(du2) + abs(dv2)) / abs(det) // a little over the edge
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - u[0][0], py = y + 0.5 - u[0][1], b = (px * dv2 - py * du2) / det, c = (py * du1 - px * dv1) / det, a = 1 - b - c, low = min(a, b, c), i = y * N + x
      if (low < -slack || (low < 0 && mask[i])) continue
      mask[i] = low < 0 ? 1 : 2
      lab[i] = tris.label[t]
      for (let q = 0; q < 3; q++) {
        pos[i * 3 + q] = p[0][q] * a + p[1][q] * b + p[2][q] * c
        nor[i * 3 + q] = M[t * 9 + q] * a + M[t * 9 + 3 + q] * b + M[t * 9 + 6 + q] * c
        T[i * 6 + q] = Tu[q]; T[i * 6 + 3 + q] = Tv[q]
      }
    }
  }
  const col = new Float32Array(N * N * 3), rough = new Float32Array(N * N), ao = new Float32Array(N * N), slope = new Float32Array(N * N * 2), dir = new Float32Array(N * N * 2), len = new Float32Array(N * N), amp = new Float32Array(N * N), bumpH = new Float32Array(N * N), tone = new Float32Array(N * N)
  const field = animal.field, eps = animal.detail ?? 0.0015
  for (let i = 0; i < N * N; i++) {
    if (!mask[i]) continue
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    const nl = hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1, n0 = [nor[i * 3] / nl, nor[i * 3 + 1] / nl, nor[i * 3 + 2] / nl]
    let g = gradient(field, x, y, z, eps)
    const d = clamp(field(abs(x), -z, y), -0.02, 0.02)
    x -= g[0] * d; y -= g[1] * d; z -= g[2] * d
    x = max(x, 0)
    g = gradient(field, x, y, z, eps)
    // the true surface seen from the mesh: slope along both texture axes
    const nz = max(g[0] * n0[0] + g[1] * n0[1] + g[2] * n0[2], 0.25)
    const lu = hypot(T[i * 6], T[i * 6 + 1], T[i * 6 + 2]) || 1e-6, lv = hypot(T[i * 6 + 3], T[i * 6 + 4], T[i * 6 + 5]) || 1e-6
    const tu = [T[i * 6] / lu, T[i * 6 + 1] / lu, T[i * 6 + 2] / lu], tv = [T[i * 6 + 3] / lv, T[i * 6 + 4] / lv, T[i * 6 + 5] / lv]
    slope[i * 2] = clamp((g[0] * tu[0] + g[1] * tu[1] + g[2] * tu[2]) / nz - (n0[0] * tu[0] + n0[1] * tu[1] + n0[2] * tu[2]), -1.2, 1.2)
    slope[i * 2 + 1] = clamp((g[0] * tv[0] + g[1] * tv[1] + g[2] * tv[2]) / nz - (n0[0] * tv[0] + n0[1] * tv[1] + n0[2] * tv[2]), -1.2, 1.2)
    const label = tris.names[lab[i]], q = animal.paint(x, -z, y, label, g), fl = animal.flow(x, -z, y, label)
    col[i * 3] = q.c[0]; col[i * 3 + 1] = q.c[1]; col[i * 3 + 2] = q.c[2]
    rough[i] = q.rough ?? 0.8; len[i] = q.hair ?? 1; amp[i] = q.amp ?? 1; bumpH[i] = q.h ?? 0; tone[i] = q.tone ?? 1
    // hair direction in texels
    const v = [fl[0], fl[2], -fl[1]], k = v[0] * g[0] + v[1] * g[1] + v[2] * g[2], w = [v[0] - g[0] * k, v[1] - g[1] * k, v[2] - g[2] * k]
    let a = (w[0] * tu[0] + w[1] * tu[1] + w[2] * tu[2]) / lu, b = (w[0] * tv[0] + w[1] * tv[1] + w[2] * tv[2]) / lv
    const l = hypot(a, b) || 1
    dir[i * 2] = a / l; dir[i * 2 + 1] = b / l
    // hollows: how much nearer the surface is than it would be in the open
    let s = 0
    for (const [h, m] of animal.ao ?? [[0.01, 0.5], [0.03, 0.6], [0.09, 0.55], [0.2, 0.4]]) s += m * clamp((h - field(abs(x + g[0] * h), -(z + g[2] * h), y + g[1] * h)) / h)
    ao[i] = clamp(1 - s * 0.55, 0.15, 1)
  }
  // hair: single strands, locks of strands, and a slow change of thickness
  const { fine = 0.16, lock = 0.1, relief = 0.34, L = 11, grain = 1 } = animal.hair ?? {}
  const s1 = streaks(dir, mask, N, { len: L, grain, seed: 5, lenMap: len }), s2 = streaks(dir, mask, N, { len: L * 2.2, grain: grain * 3.4, seed: 9, lenMap: len })
  const H = new Float32Array(N * N)
  for (let i = 0; i < N * N; i++) if (mask[i]) {
    const a = amp[i], k = clamp(1 + (s1[i] * fine + s2[i] * lock) * a, 0.35, 1.9)
    col[i * 3] = clamp(col[i * 3] * k); col[i * 3 + 1] = clamp(col[i * 3 + 1] * k); col[i * 3 + 2] = clamp(col[i * 3 + 2] * (k * 0.94 + 0.06))
    H[i] = (s1[i] * 0.55 + s2[i] * 1.1) * a
    rough[i] = clamp(rough[i] - s1[i] * 0.03 * a, 0.2, 1)
  }
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x
    if (!mask[i]) continue
    const f = (A, a, b, k) => (mask[a] && mask[b] ? (A[a] - A[b]) * k : 0)
    slope[i * 2] += f(H, i - 1, i + 1, relief * 0.5); slope[i * 2 + 1] += f(H, i - N, i + N, relief * 0.5)
    const lu = hypot(T[i * 6], T[i * 6 + 1], T[i * 6 + 2]) || 1e-6, lv = hypot(T[i * 6 + 3], T[i * 6 + 4], T[i * 6 + 5]) || 1e-6
    slope[i * 2] += clamp(f(bumpH, i - 1, i + 1, 0.5 / lu), -1.5, 1.5); slope[i * 2 + 1] += clamp(f(bumpH, i - N, i + N, 0.5 / lv), -1.5, 1.5)
  }
  const m2 = mask.map((v) => (v ? 1 : 0))
  fill([[col, 3], [rough, 1], [ao, 1], [slope, 2], [H, 1]], m2, N)
  return { N, col, rough, ao, slope, height: H, mask }
}

export async function save(id, { N, col, rough, ao, slope, height }, { quality = 80, size = 1024 } = {}) {
  mkdirSync(TEX, { recursive: true })
  const a = Buffer.alloc(N * N * 4), n = Buffer.alloc(N * N * 4), b = (v) => Math.round(clamp(v) * 255)
  for (let i = 0; i < N * N; i++) {
    for (let k = 0; k < 3; k++) a[i * 4 + k] = b(toSrgb(clamp(col[i * 3 + k])))
    a[i * 4 + 3] = b(rough[i])
    const x = slope[i * 2], y = slope[i * 2 + 1], l = 1 / sqrt(1 + x * x + y * y)
    n[i * 4] = b(x * l * 0.5 + 0.5); n[i * 4 + 1] = b(y * l * 0.5 + 0.5); n[i * 4 + 2] = b(ao[i]); n[i * 4 + 3] = b(0.5 + (height?.[i] ?? 0) * 0.14)
  }
  const f = TEX + String(id).padStart(2, '0'), out = (buf) => { let s = sharp(buf, { raw: { width: N, height: N, channels: 4 } }); return N === size ? s : s.resize(size, size, { kernel: 'lanczos3' }) }
  const r = await Promise.all([out(a).webp({ quality, alphaQuality: 80, smartSubsample: true, effort: 5 }).toFile(f + '_a.webp'), out(n).webp({ quality: quality - 6, alphaQuality: 60, smartSubsample: true, effort: 5 }).toFile(f + '_n.webp')])
  return r.map((x) => x.size)
}
