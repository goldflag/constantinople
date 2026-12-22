// Image kit for the texture build. Everything is a Float32 plane on a torus, so whatever is made here tiles.
//
// A Tex is { w, h, ppm, a, r, sx, sy, o, z }:
//   ppm  pixels per metre
//   a    linear RGB base colour (3 floats a pixel)      r  roughness
//   sx,sy surface slopes: nx/nz and ny/nz of the OpenGL normal, x to the right, y up the image. Slopes add, normals do not
//   o    ambient occlusion                              z  height in metres
import sharp from 'sharp'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { polyhaven, ambientcg } from './sources.mjs'

export const SRC = process.env.TEX_SRC || new URL('../../.cache/tex/src', import.meta.url).pathname
sharp.concurrency(2)
sharp.cache(false)

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mod = (a, n) => ((a % n) + n) % n
export const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
export const hex = (s) => [1, 3, 5].map((i) => toLin(parseInt(s.slice(i, i + 2), 16) / 255))
export const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const LIN = Float32Array.from({ length: 256 }, (_, i) => toLin(i / 255))

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.range = (a, b) => a + (b - a) * f()
  f.int = (n) => Math.floor(f() * n)
  f.pick = (arr) => arr[Math.floor(f() * arr.length)]
  f.gauss = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(6.283185307 * f())
  return f
}

// ---- planes ---------------------------------------------------------------------------------------------------------
export function tex(w, h, ppm, { a = [0.5, 0.5, 0.5], r = 0.7 } = {}) {
  const n = w * h, t = { w, h, ppm, a: new Float32Array(n * 3), r: new Float32Array(n).fill(r), sx: new Float32Array(n), sy: new Float32Array(n), o: new Float32Array(n).fill(1), z: new Float32Array(n) }
  for (let i = 0; i < n; i++) { t.a[i * 3] = a[0]; t.a[i * 3 + 1] = a[1]; t.a[i * 3 + 2] = a[2] }
  return t
}
export const clone = (t) => ({ ...t, a: t.a.slice(), r: t.r.slice(), sx: t.sx.slice(), sy: t.sy.slice(), o: t.o.slice(), z: t.z.slice() })
export const map = (p, f) => { for (let i = 0; i < p.length; i++) p[i] = f(p[i], i); return p }
export function mean(p, stride = 1, k = 0) { let s = 0, n = 0; for (let i = k; i < p.length; i += stride) { s += p[i]; n++ } return s / n }
export const meanRgb = (t) => [0, 1, 2].map((k) => mean(t.a, 3, k))
export function stats(p) { const m = mean(p); let v = 0; for (const x of p) v += (x - m) ** 2; return { mean: m, sd: Math.sqrt(v / p.length) } }
export function quantiles(p, qs) { const s = []; const step = Math.max(1, Math.floor(p.length / 200000)); for (let i = 0; i < p.length; i += step) s.push(p[i]); s.sort((a, b) => a - b); return qs.map((q) => s[Math.min(s.length - 1, Math.floor(q * s.length))]) }

// Separable wrapping resize (Lanczos-3, widened when shrinking).
export function resize(src, w, h, ch, W, H) {
  const pass = (s, w, h, W) => { // horizontal, returns the transpose so that a second call does the other axis
    const out = new Float32Array(W * h * ch), sc = w / W, f = Math.max(1, sc), sup = 3 * f
    const ker = (x) => { x = Math.abs(x) / f; if (x < 1e-6) return 1; if (x >= 3) return 0; const p = Math.PI * x; return (3 * Math.sin(p) * Math.sin(p / 3)) / (p * p) }
    for (let X = 0; X < W; X++) {
      const c = (X + 0.5) * sc - 0.5, a = Math.ceil(c - sup), b = Math.floor(c + sup), idx = [], wt = []
      let sum = 0
      for (let i = a; i <= b; i++) { const k = ker(i - c); if (k) { idx.push(mod(i, w) * ch); wt.push(k); sum += k } }
      for (let y = 0; y < h; y++) for (let k = 0; k < ch; k++) {
        let v = 0
        const row = y * w * ch + k
        for (let i = 0; i < idx.length; i++) v += s[row + idx[i]] * wt[i]
        out[(X * h + y) * ch + k] = v / sum
      }
    }
    return out
  }
  if (w === W && h === H) return src.slice()
  return pass(pass(src, w, h, W), h, W, H)
}

export function resizeTex(t, W, H = Math.round((t.h * W) / t.w)) {
  const f = (p, ch = 1) => resize(p, t.w, t.h, ch, W, H)
  const o = { w: W, h: H, ppm: (t.ppm * W) / t.w, a: map(f(t.a, 3), (x) => clamp(x, 0.0005, 1)), r: map(f(t.r), (x) => clamp(x)), sx: f(t.sx), sy: f(t.sy), o: map(f(t.o), (x) => clamp(x)), z: f(t.z) }
  return o
}

// Gaussian-like blur on the torus: three box passes, any radius (sigma in pixels).
export function blur(p, w, h, sigma, ch = 1) {
  if (sigma < 0.3) return p.slice()
  if (sigma < 1.2) { // small kernel, exact
    const k = [0, 1, 2, 3, 4].map((i) => Math.exp((-i * i) / (2 * sigma * sigma))), s = k[0] + 2 * (k[1] + k[2] + k[3] + k[4])
    const one = (s0, w, h) => { const o = new Float32Array(s0.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) { let v = s0[(y * w + x) * ch + c] * k[0]; for (let i = 1; i < 5; i++) v += k[i] * (s0[(y * w + (x + i) % w) * ch + c] + s0[(y * w + (x - i + w) % w) * ch + c]); o[(x * h + y) * ch + c] = v / s } return o }
    return one(one(p, w, h), h, w)
  }
  const box = (s, w, h, r) => { // horizontal, transposed; fractional radius
    const o = new Float32Array(s.length), R = Math.floor(r), f = r - R, d = 2 * r + 1
    for (let c = 0; c < ch; c++) for (let y = 0; y < h; y++) {
      const at = (x) => s[(y * w + mod(x, w)) * ch + c]
      let v = 0
      for (let i = -R; i <= R; i++) v += at(i)
      for (let x = 0; x < w; x++) {
        o[(x * h + y) * ch + c] = (v + f * (at(x - R - 1) + at(x + R + 1))) / d
        v += at(x + R + 1) - at(x - R)
      }
    }
    return o
  }
  const r = Math.sqrt((12 * sigma * sigma) / 3 + 1) / 2 - 0.5
  let q = p
  for (let i = 0; i < 3; i++) q = box(q, w, h, r), q = box(q, h, w, r)
  return q
}

// ---- noise ----------------------------------------------------------------------------------------------------------
// Tiling gradient noise, `cell` cells across, summed over octaves. Mean 0, rms about 1.
export function fbm(w, h, cellsX, { oct = 5, gain = 0.5, seed = 1, cellsY = Math.max(1, Math.round((cellsX * h) / w)), ridged = false } = {}) {
  const out = new Float32Array(w * h)
  let amp = 1, tot = 0
  for (let o = 0; o < oct; o++, amp *= gain, cellsX *= 2, cellsY *= 2) {
    if (cellsX > w / 2) break
    const R = rng(seed * 101 + o * 7 + 3), G = new Float32Array(cellsX * cellsY * 2)
    for (let i = 0; i < cellsX * cellsY; i++) { const t = R() * 6.283185307; G[i * 2] = Math.cos(t); G[i * 2 + 1] = Math.sin(t) }
    const X0 = new Int32Array(w), X1 = new Int32Array(w), FX = new Float32Array(w), U = new Float32Array(w)
    for (let x = 0; x < w; x++) { const p = ((x + 0.5) / w) * cellsX, i = Math.floor(p), f = p - i; X0[x] = i % cellsX; X1[x] = (i + 1) % cellsX; FX[x] = f; U[x] = f * f * f * (f * (f * 6 - 15) + 10) }
    for (let y = 0; y < h; y++) {
      const p = ((y + 0.5) / h) * cellsY, i = Math.floor(p), f = p - i, v = f * f * f * (f * (f * 6 - 15) + 10), r0 = (i % cellsY) * cellsX, r1 = ((i + 1) % cellsY) * cellsX
      for (let x = 0; x < w; x++) {
        const a = X0[x], b = X1[x], fx = FX[x], u = U[x]
        const g = (k, dx, dy) => G[k * 2] * dx + G[k * 2 + 1] * dy
        const n0 = g(r0 + a, fx, f), n1 = g(r0 + b, fx - 1, f), n2 = g(r1 + a, fx, f - 1), n3 = g(r1 + b, fx - 1, f - 1)
        let n = (n0 + (n1 - n0) * u) * (1 - v) + (n2 + (n3 - n2) * u) * v
        if (ridged) n = 0.36 - Math.abs(n) * 1.6
        out[y * w + x] += n * amp
      }
    }
    tot += amp * amp
  }
  const s = stats(out)
  return map(out, (x) => (x - s.mean) / s.sd)
}

// ---- sources --------------------------------------------------------------------------------------------------------
async function plane(file, ch) {
  const { data, info } = await sharp(file).removeAlpha().toColourspace(ch === 1 ? 'b-w' : 'srgb').raw().toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height, ch: info.channels }
}

/** Load a scan as a Tex. Opts: ppm (resample), size (override metres), maps to skip. */
export const used = new Set() // scans read since the last clear, for the credits
export async function load(name, { ppm, size, flat = false } = {}) {
  const ph = !!polyhaven[name], meta = polyhaven[name] || ambientcg[name]
  if (!meta) throw new Error('unknown source ' + name)
  used.add(name)
  size ??= meta.size
  const dir = path.join(SRC, ph ? 'ph' : 'acg', name)
  const f = (n) => ['4k', '2k', '1k'].map((r) => path.join(dir, `${n}_${r}.jpg`)).find((p) => existsSync(p))
  const col = await plane(f(ph ? 'diff' : 'Color'), 3), { w, h } = col, n = w * h
  const t = tex(w, h, w / size)
  for (let i = 0; i < n * 3; i++) t.a[i] = LIN[col.data[i]]
  // The other maps may come at a lower resolution than the colour: bring each to the same grid.
  const get = async (file, ch) => {
    if (!file) return null
    const p = await plane(file, ch), v = new Float32Array(p.w * p.h * ch)
    for (let i = 0; i < p.w * p.h; i++) for (let k = 0; k < ch; k++) v[i * ch + k] = p.data[i * p.ch + k] / 255
    return p.w === w ? v : resize(v, p.w, p.h, ch, w, h)
  }
  if (ph) {
    const arm = await get(f('arm'), 3)
    for (let i = 0; i < n; i++) { t.o[i] = clamp(arm[i * 3]); t.r[i] = clamp(arm[i * 3 + 1]) }
  } else {
    t.r = (await get(f('Roughness'), 1)) || t.r
    t.o = (await get(f('AmbientOcclusion'), 1)) || t.o
  }
  const nor = !flat && (await get(f(ph ? 'nor' : 'NormalGL'), 3))
  if (nor) {
    let mx = 0, my = 0
    for (let i = 0; i < n; i++) {
      const x = nor[i * 3] * 2 - 1, y = nor[i * 3 + 1] * 2 - 1, z = Math.max(0.12, nor[i * 3 + 2] * 2 - 1)
      t.sx[i] = x / z; t.sy[i] = y / z; mx += t.sx[i]; my += t.sy[i]
    }
    mx /= n; my /= n
    for (let i = 0; i < n; i++) { t.sx[i] -= mx; t.sy[i] -= my }
    const disp = await get(f(ph ? 'disp' : 'Displacement'), 1)
    if (disp) {
      t.z = disp
      // Displacement maps come without a scale. Fit it to the normal map: h = k·d with k minimising |k·grad d − slope|².
      const m = mean(t.z), z = blur(t.z, w, h, 2), sx = blur(t.sx, w, h, 2), sy = blur(t.sy, w, h, 2)
      let num = 0, den = 0
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
        const gx = -(z[y * w + (x + 1) % w] - z[y * w + mod(x - 1, w)]) * 0.5 * t.ppm, gy = (z[((y + 1) % h) * w + x] - z[mod(y - 1, h) * w + x]) * 0.5 * t.ppm
        num += gx * sx[y * w + x] + gy * sy[y * w + x]; den += gx * gx + gy * gy
      }
      const k = den ? clamp(num / den, 0, 0.6) : 0
      map(t.z, (v) => (v - m) * k)
      t.k = k
    }
  }
  if (ppm && Math.abs(ppm - t.ppm) > 0.01) return { ...resizeTex(t, Math.max(8, Math.round(size * ppm))), k: t.k }
  return t
}

// ---- edits ----------------------------------------------------------------------------------------------------------
/** Cut a rectangle (metres, wraps) out of a texture. The result does not tile. */
export function crop(t, x, y, wm, hm) {
  const W = Math.round(wm * t.ppm), H = Math.round(hm * t.ppm), o = tex(W, H, t.ppm)
  blit(o, t, 0, 0, W, H, Math.round(x * t.ppm), Math.round(y * t.ppm))
  return o
}
export function blit(d, s, dx, dy, W, H, sx, sy) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(d, mod(dy + y, d.h) * d.w + mod(dx + x, d.w), s, mod(sy + y, s.h) * s.w + mod(sx + x, s.w))
}
export function put(d, i, s, j) {
  d.a[i * 3] = s.a[j * 3]; d.a[i * 3 + 1] = s.a[j * 3 + 1]; d.a[i * 3 + 2] = s.a[j * 3 + 2]
  d.r[i] = s.r[j]; d.sx[i] = s.sx[j]; d.sy[i] = s.sy[j]; d.o[i] = s.o[j]; d.z[i] = s.z[j]
}
/** Quarter turn (counter-clockwise), slopes turned with it. */
export function turn(t) {
  const o = tex(t.h, t.w, t.ppm)
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const i = y * o.w + x, j = x * t.w + (t.w - 1 - y)
    put(o, i, t, j); o.sx[i] = -t.sy[j]; o.sy[i] = t.sx[j]
  }
  return o
}
export const mirror = (t) => { const o = tex(t.w, t.h, t.ppm); for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) { const i = y * t.w + x; put(o, i, t, y * t.w + t.w - 1 - x); o.sx[i] *= -1 } return o }

/** Hair cracks, 0..1: the zero line of a noise at an even width of up to `width` pixels, running out where the gate closes. */
export function cracks(w, h, cells, { seed = 1, width = 1.6, open = 0.6, gain = 0.4 } = {}) {
  const n = fbm(w, h, cells, { oct: 7, seed, gain }), g = fbm(w, h, cells, { oct: 3, seed: seed + 1 }), out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = smooth(open, open + 1.2, g[i])
    if (k <= 0) continue
    const dx = n[y * w + ((x + 1) % w)] - n[y * w + ((x + w - 1) % w)], dy = n[((y + 1) % h) * w + x] - n[((y + h - 1) % h) * w + x]
    out[i] = clamp(width * k - (2 * Math.abs(n[i])) / (Math.hypot(dx, dy) + 1e-5) + 0.6, 0, 1) * smooth(0, 0.25, k)
  }
  return out
}
/** Even out broad blotches that would give the repeat away: divide by the low-pass, partly. */
export function flatten(t, sigmaM, amount = 0.6) {
  const b = blur(t.a, t.w, t.h, sigmaM * t.ppm, 3), m = meanRgb(t)
  for (let i = 0; i < t.a.length; i++) t.a[i] = clamp(t.a[i] * (m[i % 3] / Math.max(1e-3, b[i])) ** amount, 0.0008, 1)
  const z = blur(t.z, t.w, t.h, sigmaM * t.ppm)
  for (let i = 0; i < t.z.length; i++) t.z[i] -= z[i] * amount
  return t
}
/** Move the mean colour to `to` (linear RGB), scaling contrast and saturation about it. */
export function grade(t, to, { contrast = 1, sat = 1, floor = 0.004, ceil = 0.88 } = {}) {
  const m = meanRgb(t)
  to ??= m
  for (let i = 0; i < t.a.length; i += 3) {
    const q = [0, 1, 2].map((k) => (Math.max(1e-4, t.a[i + k]) / m[k]) ** contrast), g = lum(q[0], q[1], q[2])
    for (let k = 0; k < 3; k++) t.a[i + k] = Math.max(0, to[k] * (g + (q[k] - g) * sat))
  }
  const m2 = meanRgb(t)
  for (let i = 0; i < t.a.length; i++) t.a[i] = clamp((t.a[i] * to[i % 3]) / m2[i % 3], floor, ceil)
  return t
}
export function rough(t, target, spread = 1, lo = 0.05, hi = 1) { const m = mean(t.r); map(t.r, (v) => clamp(target + (v - m) * spread, lo, hi)); return t }
export function relief(t, k) { map(t.sx, (v) => v * k); map(t.sy, (v) => v * k); map(t.z, (v) => v * k); return t }
/** Add a height field (metres) to z and its slopes to the normal. */
export function addHeight(t, z, k = 1) {
  const { w, h } = t, g = (0.5 * t.ppm) * k
  for (let y = 0; y < h; y++) {
    const u = mod(y - 1, h) * w, d = ((y + 1) % h) * w, r = y * w
    for (let x = 0; x < w; x++) { const i = r + x; t.sx[i] -= (z[r + (x + 1) % w] - z[r + (x || w) - 1]) * g; t.sy[i] += (z[d + x] - z[u + x]) * g; t.z[i] += z[i] * k }
  }
  return t
}
/** Ambient occlusion of a height field: how far each point lies below its surroundings at several radii. */
export function occlusion(z, w, h, ppm, { radii = [0.003, 0.008, 0.02, 0.05], strength = 1 } = {}) {
  const o = new Float32Array(w * h).fill(1)
  for (const r of radii) {
    const s = r * ppm
    if (s < 0.6) continue
    const b = blur(z, w, h, s)
    for (let i = 0; i < o.length; i++) { const d = (b[i] - z[i]) / r; if (d > 0) o[i] *= 1 / (1 + strength * 1.3 * d) }
  }
  return o
}
export function multiplyAO(t, o) { for (let i = 0; i < o.length; i++) t.o[i] *= o[i]; return t }

/** Repeat a tiling texture so that it fills W × H pixels exactly (the pixel sizes must divide). */
export function repeat(t, W, H = W) { const o = tex(W, H, t.ppm); blit(o, t, 0, 0, W, H, 0, 0); return o }

/**
 * Fill a torus of W × H pixels from a scan that tiles at another size: patches at good random offsets, joined along
 * minimum-error cuts. `patch` and `overlap` in metres. `lock` keeps offsets on a lattice {x, y} (metres) for patterned scans.
 */
export function quilt(src, W, H = W, { patch = 0.8, overlap = 0.25, tries = 40, seed = 1, feather = 2, heightWeight = 0.5, lock, apart = 0 } = {}) {
  const R = rng(seed), ppm = src.ppm, nx = Math.max(1, Math.round(W / (patch * ppm))), ny = Math.max(1, Math.round(H / (patch * ppm)))
  const ov = Math.round(overlap * ppm), out = tex(W, H, ppm), zs = stats(src.z).sd || 1, as = stats(src.a).sd || 1
  const feat = (t, i, k) => (k < 3 ? t.a[i * 3 + k] / as : (t.z[i] / zs) * heightWeight * 2)
  const cost = (i, j) => { let s = 0; for (let k = 0; k < 4; k++) { const d = feat(out, i, k) - feat(src, j, k); s += d * d } return s }
  const used = [] // [gx, gy, shift] of the patches laid so far
  const X = (i) => Math.round((i * W) / nx), Y = (j) => Math.round((j * H) / ny)
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const x0 = X(gx), y0 = Y(gy), pw = X(gx + 1) - x0 + ov, ph = Y(gy + 1) - y0 + ov // patch extends right/down into the neighbours
    const L = gx > 0, T = gy > 0, Rr = gx === nx - 1, B = gy === ny - 1 // edges where something is already there
    const di = (x, y) => mod(y0 + y, H) * W + mod(x0 + x, W)
    let best = null
    for (let k = 0; k < (L || T || Rr || B ? tries : 1); k++) {
      let ox = R.int(src.w), oy = R.int(src.h)
      if (lock) { ox = mod(Math.round((x0 / ppm + (lock.x ? Math.round((ox / ppm) / lock.x) * lock.x : ox / ppm)) * ppm), src.w); oy = mod(Math.round((y0 / ppm + (lock.y ? Math.round((oy / ppm) / lock.y) * lock.y : oy / ppm)) * ppm), src.h) }
      const sj = (x, y) => mod(oy + y, src.h) * src.w + mod(ox + x, src.w)
      // The same feature must not turn up again right beside itself.
      const near = (a, b, n) => Math.min(mod(a - b, n), mod(b - a, n))
      if (apart && used.some(([ux, uy, q, r]) => near(ux, gx, nx) < 2 && near(uy, gy, ny) < 2 && Math.hypot(near(q, ox - x0, src.w), near(r, oy - y0, src.h)) < apart * ppm)) { if (k < tries * 10) { k -= 0.9 } continue }
      let s = 0, n = 0
      const test = (xa, xb, ya, yb) => { for (let y = ya; y < yb; y += 5) for (let x = xa; x < xb; x += 5) { s += cost(di(x, y), sj(x, y)); n++ } }
      if (nx * ny > 1) { if (L) test(0, ov, 0, ph); if (T) test(0, pw, 0, ov); if (Rr && nx > 1) test(pw - ov, pw, 0, ph); if (B && ny > 1) test(0, pw, ph - ov, ph) }
      const e = n ? s / n : 0
      if (!best || e < best.e) best = { e, ox, oy }
    }
    best ??= { ox: R.int(src.w), oy: R.int(src.h) }
    used.push([gx, gy, mod(best.ox - x0, src.w), mod(best.oy - y0, src.h)])
    const sj = (x, y) => mod(best.oy + y, src.h) * src.w + mod(best.ox + x, src.w)
    // Minimum-error cut through an overlap band: returns for each position along the band the offset across it.
    const cut = (len, at) => {
      const E = new Float32Array(len * ov), P = new Int8Array(len * ov)
      for (let t = 0; t < len; t++) for (let c = 0; c < ov; c++) {
        let b = 0, bi = 0
        if (t) { b = 1e30; for (let d = -1; d <= 1; d++) { const q = c + d; if (q < 0 || q >= ov) continue; const v = E[(t - 1) * ov + q]; if (v < b) { b = v; bi = d } } }
        const edge = Math.max(0, 4 - Math.min(c, ov - 1 - c)) * 0.5
        E[t * ov + c] = at(t, c) + edge + b; P[t * ov + c] = bi
      }
      const o = new Int32Array(len)
      let c = 0
      for (let q = 1; q < ov; q++) if (E[(len - 1) * ov + q] < E[(len - 1) * ov + c]) c = q
      for (let t = len - 1; t >= 0; t--) { o[t] = c; c += P[t * ov + c] }
      return o
    }
    const c = (x, y) => cost(di(x, y), sj(x, y))
    const cl = L && cut(ph, (t, q) => c(q, t)), ct = T && cut(pw, (t, q) => c(t, q)), cr = Rr && nx > 0 && cut(ph, (t, q) => c(pw - ov + q, t)), cb = B && cut(pw, (t, q) => c(t, ph - ov + q))
    const wide = nx === 1 && ny === 1
    let m = new Float32Array(pw * ph)
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      let k = 1
      if (cl && x < cl[y]) k = 0
      if (ct && y < ct[x]) k = 0
      if (cr && (gx > 0 || wide || nx === 1) && x > pw - ov + cr[y]) k = 0
      if (cb && (gy > 0 || wide || ny === 1) && y > ph - ov + cb[x]) k = 0
      m[y * pw + x] = k
    }
    if (feather) { // soften, but keep the outer frame hard zero where the band ends
      const b = new Float32Array(m.length), f = feather
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { let s = 0, n = 0; for (let v = -f; v <= f; v++) for (let u = -f; u <= f; u++) { const X = clamp(x + u, 0, pw - 1), Y = clamp(y + v, 0, ph - 1); s += m[Y * pw + X]; n++ } b[y * pw + x] = s / n }
      m = b
    }
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const k = m[y * pw + x]; if (k > 0) lerpPx(out, di(x, y), src, sj(x, y), k) }
  }
  return out
}
/** Cut W × H pixels out of a scan and close the edges along minimum-error cuts. Best of `tries` positions. */
export function tileCrop(src, W, H = W, { overlap = 0.25, tries = 60, seed = 1, heightWeight = 1, at, fixY = false } = {}) {
  const ov = Math.round(overlap * src.ppm), R = rng(seed), zs = stats(src.z).sd || 1, as = stats(src.a).sd || 1
  const J = (x, y) => mod(y, src.h) * src.w + mod(x, src.w)
  const diff = (i, j) => { let s = 0; for (let k = 0; k < 3; k++) s += ((src.a[i * 3 + k] - src.a[j * 3 + k]) / as) ** 2; return s + heightWeight * 3 * ((src.z[i] - src.z[j]) / zs) ** 2 }
  let best = at && { ox: Math.round(at[0] * src.ppm), oy: Math.round(at[1] * src.ppm) }
  if (!best) for (let k = 0; k < tries; k++) {
    const ox = R.int(src.w), oy = fixY ? 0 : R.int(src.h)
    let e = 0
    for (let q = 0; q < ov; q += 3) { for (let y = 0; y < H; y += 7) e += diff(J(ox + q, oy + y), J(ox + W + q, oy + y)) / H; if (!fixY) for (let x = 0; x < W; x += 7) e += diff(J(ox + x, oy + q), J(ox + x, oy + H + q)) / W }
    if (!best || e < best.e) best = { e, ox, oy }
  }
  const path = (len, at) => { // closed: starts and ends at the same offset
    const run = (c0) => {
      const E = new Float32Array(len * ov).fill(1e9), P = new Int8Array(len * ov)
      for (let c = 0; c < ov; c++) if (c0 < 0 || c === c0) E[c] = at(0, c)
      for (let t = 1; t < len; t++) for (let c = 0; c < ov; c++) {
        let b = 1e9, bi = 0
        for (let d = -1; d <= 1; d++) { const q = c + d; if (q >= 0 && q < ov && E[(t - 1) * ov + q] < b) { b = E[(t - 1) * ov + q]; bi = d } }
        E[t * ov + c] = Math.min(1e9, b + at(t, c) + (c < 3 || c > ov - 4 ? 2 : 0)); P[t * ov + c] = bi
      }
      let c = Math.max(0, c0)
      if (c0 < 0) for (let q = 1; q < ov; q++) if (E[(len - 1) * ov + q] < E[(len - 1) * ov + c]) c = q
      const o = new Int32Array(len)
      for (let t = len - 1; t >= 0; t--) { o[t] = c; c += P[t * ov + c] }
      return o
    }
    return run(run(-1)[Math.floor(len / 2)] && run(-1)[len - 1])
  }
  const { ox, oy } = best, F = 1.6, A = tex(W, H + ov, src.ppm), out = tex(W, H, src.ppm)
  const cx = path(H + ov, (y, q) => diff(J(ox + q, oy + y), J(ox + W + q, oy + y)))
  for (let y = 0; y < H + ov; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    put(A, i, src, J(ox + x, oy + y))
    if (x < ov) { const k = smooth(F, -F, x - cx[y]); if (k > 0) lerpPx(A, i, src, J(ox + W + x, oy + y), k) }
  }
  const D = (i, j) => { let s = 0; for (let k = 0; k < 3; k++) s += ((A.a[i * 3 + k] - A.a[j * 3 + k]) / as) ** 2; return s + heightWeight * 3 * ((A.z[i] - A.z[j]) / zs) ** 2 }
  const cy = path(W, (x, q) => D(q * W + x, (H + q) * W + x))
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    put(out, i, A, i)
    if (y < ov) { const k = smooth(F, -F, y - cy[x]); if (k > 0) lerpPx(out, i, A, (H + y) * W + x, k) }
  }
  return out
}
export function lerpPx(d, i, s, j, k) {
  for (let c = 0; c < 3; c++) d.a[i * 3 + c] += (s.a[j * 3 + c] - d.a[i * 3 + c]) * k
  d.r[i] += (s.r[j] - d.r[i]) * k; d.sx[i] += (s.sx[j] - d.sx[i]) * k; d.sy[i] += (s.sy[j] - d.sy[i]) * k; d.o[i] += (s.o[j] - d.o[i]) * k; d.z[i] += (s.z[j] - d.z[i]) * k
}
/** Blend whole textures of one size by a mask plane. */
export function over(d, s, m) { for (let i = 0; i < m.length; i++) if (m[i] > 0) lerpPx(d, i, s, i, m[i]); return d }

/** Bilinear sample at pixel coordinates (wraps). Writes [r,g,b,rough,sx,sy,ao,z] to out. */
export function sample(t, x, y, out) {
  x -= 0.5; y -= 0.5
  const xf = Math.floor(x), yf = Math.floor(y), u = x - xf, v = y - yf, x0 = mod(xf, t.w), x1 = x0 + 1 === t.w ? 0 : x0 + 1, y0 = mod(yf, t.h) * t.w, y1 = mod(yf + 1, t.h) * t.w
  const a = y0 + x0, b = y0 + x1, c = y1 + x0, d = y1 + x1, wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd = u * v
  for (let k = 0; k < 3; k++) out[k] = t.a[a * 3 + k] * wa + t.a[b * 3 + k] * wb + t.a[c * 3 + k] * wc + t.a[d * 3 + k] * wd
  const f = (p) => p[a] * wa + p[b] * wb + p[c] * wc + p[d] * wd
  out[3] = f(t.r); out[4] = f(t.sx); out[5] = f(t.sy); out[6] = f(t.o); out[7] = f(t.z)
  return out
}

// ---- shapes ---------------------------------------------------------------------------------------------------------
// Signed distances, positive inside.
export const sdRect = (x, y, hw, hh, r) => { const dx = Math.abs(x) - hw + r, dy = Math.abs(y) - hh + r; return r - Math.min(Math.max(dx, dy), 0) - Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) }
export function sdPoly(pts, x, y) {
  let d = Infinity, inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))
    d = Math.min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2)
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  }
  return Math.sqrt(d) * (inside ? 1 : -1)
}

// ---- output ---------------------------------------------------------------------------------------------------------
/** Shrink by two for the 1k set. Slopes lost to averaging go into roughness. */
export function half(t) {
  const o = resizeTex(t, t.w / 2, t.h / 2), w = o.w
  for (let y = 0; y < o.h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = 2 * y * t.w + 2 * x, q = [j, j + 1, j + t.w, j + t.w + 1]
    let mx = 0, my = 0, v = 0
    for (const k of q) { mx += t.sx[k] / 4; my += t.sy[k] / 4 }
    for (const k of q) v += ((t.sx[k] - mx) ** 2 + (t.sy[k] - my) ** 2) / 4
    o.r[i] = clamp((o.r[i] ** 4 + Math.min(0.1, v * 0.5)) ** 0.25, 0, 1)
  }
  return o
}

/** 8-bit RGBA buffers for the two maps. Height is stretched between its 0.2 % and 99.8 % quantiles unless a range is given. */
export function pack(t, { zRange, seed = 5 } = {}) {
  const n = t.w * t.h, A = Buffer.alloc(n * 4), N = Buffer.alloc(n * 4), R = rng(seed)
  const [lo, hi] = zRange || (([a, b]) => [a - (b - a) * 0.04, b + (b - a) * 0.04])(quantiles(t.z, [0.002, 0.998]))
  const span = hi - lo
  const q = (v) => clamp(Math.floor(v * 255 + R()), 0, 255) // dithered rounding
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) A[i * 4 + k] = q(toSrgb(clamp(t.a[i * 3 + k])))
    A[i * 4 + 3] = clamp(Math.round(clamp(t.r[i]) * 255), 1, 255)
    const x = t.sx[i], y = t.sy[i], l = 1 / Math.sqrt(1 + x * x + y * y)
    N[i * 4] = clamp(Math.round((x * l * 0.5 + 0.5) * 255), 0, 255)
    N[i * 4 + 1] = clamp(Math.round((y * l * 0.5 + 0.5) * 255), 0, 255)
    N[i * 4 + 2] = clamp(Math.round(clamp(t.o[i]) * 255), 0, 255)
    N[i * 4 + 3] = clamp(Math.round((span > 1e-7 ? clamp((t.z[i] - lo) / span) : 1) * 255), 8, 255) // near-lossless WebP rounds to steps of 8: less would become 0
  }
  return { A, N, w: t.w, h: t.h, span: span > 1e-7 ? span : 0 }
}
