// Surfaces of people: public/tex/figures/<id>_a.webp and _n.webp, ids 0–31 (kit/figures/people-materials.js).
//   node people-textures.mjs [name …] [--sheet dir]
// Cloth, hair, leather, metal, wicker, wood and clay are computed here. The five skins are laid out anew from the skins of MakeHuman (CC0 1.0).
// Row 0 of a file is v = 0. The rows of a `tex` run from the top (v = 1) down.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'
import { people } from '../../kit/figures/people-materials.js'
import { tex, fbm, rng, blur, mix, clamp, smooth, mod, addHeight, occlusion, multiplyAO, pack, map, toLin, lum, hex, meanRgb, mean } from '../textures/lib.mjs'
const W = 1024, OUT = new URL('../../public/tex/figures', import.meta.url).pathname, SRC = process.env.FIGURE_SRC ?? new URL('../../.cache/figures', import.meta.url).pathname
const { sin, cos, PI, abs, floor, sqrt, max, min, hypot, exp } = Math, TAU = 2 * PI
const px = (f) => { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) f(y * W + x, x, y, (x + 0.5) / W, 1 - (y + 0.5) / W) } // f(index, x, y, u, v)
const grey = (t, i, k) => { t.a[i * 3] = k; t.a[i * 3 + 1] = k; t.a[i * 3 + 2] = k }

/** Woven cloth. nu, nv: threads per tile; over(i, j) = true where the warp lies on top. */
function weave({ size, nu, nv, over, depth, fuzz, uneven, seed, base = 0.7, fade = 0.09, rough = 0.86, slub = 0 }) {
  const t = tex(W, W, W / size, { r: rough }), z = new Float32Array(W * W), R = rng(seed), warp = [...Array(nu)].map(() => R.gauss()), weft = [...Array(nv)].map(() => R.gauss())
  const wob = fbm(W, W, 9, { oct: 3, seed }), wob2 = fbm(W, W, 9, { oct: 3, seed: seed + 1 }), thickU = fbm(W, W, nu, { oct: 1, cellsY: 14, seed: seed + 2 }), thickV = fbm(W, W, 14, { oct: 1, cellsY: nv, seed: seed + 3 })
  const fine = fbm(W, W, 200, { oct: 3, gain: 0.7, seed: seed + 4 }), low = fbm(W, W, 3, { oct: 4, seed: seed + 5 }), fib = fbm(W, W, 130, { oct: 2, cellsY: 60, seed: seed + 6 })
  px((i, x, y, u, v) => {
    const a = u * nu + wob[i] * uneven, b = v * nv + wob2[i] * uneven, p = mod(floor(a), nu), q = mod(floor(b), nv), fa = a - floor(a) - 0.5, fb = b - floor(b) - 0.5, o = over(p, q)
    const wa = 1 + 0.28 * thickU[i] * slub + warp[p] * 0.1 * slub, wb = 1 + 0.28 * thickV[i] * slub + weft[q] * 0.1 * slub, ha = sqrt(max(0, 1 - (fa * 2 / wa) ** 2)), hb = sqrt(max(0, 1 - (fb * 2 / wb) ** 2))
    const h = o ? max(ha * (1 - 0.35 * (2 * fb) ** 2), hb * 0.45) : max(hb * (1 - 0.35 * (2 * fa) ** 2), ha * 0.45)
    z[i] = (h + fine[i] * fuzz) * depth
    const c = base * (0.83 + 0.2 * h) * (1 + (o ? warp[p] : weft[q]) * 0.045 * (1 + slub)) * (1 + low[i] * fade * 0.5) * (1 + fine[i] * 0.05 * (1 + fuzz) + fib[i] * 0.03)
    grey(t, i, c); t.r[i] = clamp(rough + fine[i] * 0.02 - h * 0.03)
  })
  addHeight(t, z); multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.0006, 0.0014, 0.003], strength: 1.2 }))
  return t
}
/** For the layers of folds: the relief z (metres), how deep each place lies in it (ao), and as colour three masks around 0.5: large faded blotches, streaks along v, fine specks. */
function masks(t, z, seed) {
  const a = fbm(W, W, 3, { oct: 6, gain: 0.55, seed }), b = fbm(W, W, 24, { oct: 4, cellsY: 4, seed: seed + 1 }), c = fbm(W, W, 60, { oct: 3, gain: 0.7, seed: seed + 2 }), m = [a, b, c]
  for (let i = 0; i < W * W; i++) for (let k = 0; k < 3; k++) t.a[i * 3 + k] = clamp(0.5 + m[k][i] * 0.2)
  addHeight(t, z)
  return multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.008, 0.02, 0.045], strength: 1.6 }))
}
/** Turns part of a neutral cloth into a lighter figure on a darker ground (one-colour figured silk). m(u, v) 0…1. */
function figured(t, m, { ground, figure, edge = 0.00018 }) {
  const f = new Float32Array(W * W); px((i, x, y, u, v) => (f[i] = m(u, v))); const s = blur(f, W, W, 0.8), z = map(s.slice(), (v) => v * edge); addHeight(t, z)
  for (let i = 0; i < W * W; i++) { const k = s[i]; for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= mix(ground[c], figure[c], k); t.r[i] = clamp(t.r[i] + mix(0.06, -0.09, k)) }
  return t
}
const sd = { ring: (x, y, r, w) => abs(hypot(x, y) - r) - w, disc: (x, y, r) => hypot(x, y) - r, leaf: (x, y, l, w) => { const q = clamp(y / l), r = w * sin(PI * q ** 0.8); return y < 0 || y > l ? 1 : abs(x) - r } }
const on = (d, e = 0.0012) => 1 - smooth(-e, e, d)

/** Fine strands along v. waves: sideways wander in tiles. */
function strands(t, { across, seed, wave = 0.02, waves = 3, base = 0.62, contrast = 0.35, depth = 0.0006 }) {
  const a = fbm(W, W, across, { oct: 3, gain: 0.6, cellsY: 3, seed }), b = fbm(W, W, Math.round(across / 7), { oct: 2, cellsY: 2, seed: seed + 1 }), w = fbm(W, W, 5, { oct: 2, cellsY: waves, seed: seed + 2 }), z = new Float32Array(W * W)
  px((i, x, y) => { const X = mod(Math.round(x + w[i] * wave * W), W), j = y * W + X, s = a[j] * 0.7 + b[j] * 0.6; z[i] = s * depth; grey(t, i, base * (1 + clamp(s, -1.8, 2) * contrast * 0.5)); t.r[i] = clamp(0.5 - s * 0.05, 0.3, 0.8) })
  addHeight(t, z); multiplyAO(t, map(b.slice(), (v, i) => clamp(0.86 + 0.14 * v, 0.45, 1)))
  return t
}

const make = {
  // Nothing larger than a thread here: folds, wear and dirt of everybody are his own and come from drape and crumple
  wool: (m) => weave({ size: m.size, nu: 200, nv: 200, over: (i, j) => (i + j) % 4 < 2, depth: 0.0002, fuzz: 0.5, uneven: 0.35, seed: 71, slub: 0.6, rough: 0.94, fade: 0.05 }),
  linen: (m) => weave({ size: m.size, nu: 220, nv: 220, over: (i, j) => (i + j) % 2 === 0, depth: 0.00014, fuzz: 0.12, uneven: 0.3, seed: 81, slub: 1, base: 0.76, rough: 0.88, fade: 0.04 }),
  homespun: (m) => {
    const t = weave({ size: m.size, nu: 260, nv: 220, over: (i, j) => (i + j) % 2 === 0, depth: 0.0003, fuzz: 0.4, uneven: 0.6, seed: 91, slub: 1.5, base: 0.66, rough: 0.95, fade: 0.08 })
    // A few old stains and pilling
    const s = fbm(W, W, 4, { oct: 5, seed: 93 }), p = fbm(W, W, 120, { oct: 2, seed: 94 }), z = new Float32Array(W * W)
    for (let i = 0; i < W * W; i++) { const d = smooth(0.9, 2.6, s[i]), k = smooth(1.7, 2.8, p[i]); t.a[i * 3] *= 1 - 0.1 * d; t.a[i * 3 + 1] *= 1 - 0.12 * d; t.a[i * 3 + 2] *= 1 - 0.15 * d; for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= 1 + 0.08 * k; z[i] = k * 0.00012 }
    return addHeight(t, z)
  },
  drape: (m) => {
    // Folds of cloth that hangs: they run down (along v), wander, run together and part again. Round ridges, narrow valleys: |noise|. Colour: three masks for wear, see `cloth` in crowd-draw.js
    const t = tex(W, W, W / m.size, { r: 0.9 }), wx = fbm(W, W, 3, { oct: 2, cellsY: 1, seed: 301 }), wide = fbm(W, W, 8, { oct: 1, cellsY: 1, seed: 302 }), mid = fbm(W, W, 15, { oct: 1, cellsY: 2, seed: 303 }), slim = fbm(W, W, 34, { oct: 1, cellsY: 4, seed: 304 }), calm = fbm(W, W, 4, { oct: 2, cellsY: 3, seed: 305 }), z = new Float32Array(W * W)
    const at = (p, x, y) => { const X = mod(x, W), i = Math.floor(X), f = X - i; return p[y * W + i] * (1 - f) + p[y * W + ((i + 1) % W)] * f }, round = (n, e) => sqrt(n * n + e)
    px((i, x, y) => { const X = x + wx[i] * 20, k = smooth(-1.4, 1.2, calm[i]); z[i] = 0.0085 * round(at(wide, X, y), 0.16) + 0.0032 * (0.2 + k) * round(at(mid, X, y), 0.18) + 0.0005 * k * round(at(slim, X, y), 0.1) })
    return masks(t, blur(z, W, W, 2.4), 311)
  },
  crumple: (m) => {
    // Folds of cloth that rests on shoulders, back and arms. It is pulled at few places and calm between them: each fold is a stroke of its own that starts narrow where the cloth is
    // held, falls almost straight down (towards v = 0), grows broad and shallow and runs out. One flank is steeper than the other. Folds that meet join, they do not cross.
    const t = tex(W, W, W / m.size, { r: 0.9 }), R = rng(327), slow = fbm(W, W, 4, { oct: 1, cellsY: 2, seed: 321 }), z = map(new Float32Array(W * W), (v, i) => slow[i] * 0.0011), folds = []
    const fold = (x, y, long, wide, high) => folds.push({ x, y, long, wide, high, lean: R.range(-0.2, 0.2), bow: R.range(-0.05, 0.05), side: R() < 0.5 ? -1 : 1 })
    for (let k = 0; k < 8; k++) fold((k + R.range(0.15, 0.85)) / 8, R(), R.range(0.45, 0.75), R.range(0.016, 0.026), R.range(0.0045, 0.0072)) // broad ones, one in every 12 cm
    for (let k = 0; k < 9; k++) fold(R(), R(), R.range(0.18, 0.36), R.range(0.007, 0.011), R.range(0.0011, 0.002)) // slight pulls
    for (const q of folds) for (let j = 0; j < q.long * W; j++) {
      const s = j / (q.long * W), w = q.wide * W * mix(0.45, 1.5, smooth(0, 0.8, s)), top = q.high * smooth(0, 0.22, s) * smooth(1, 0.45, s), cx = (q.x + q.lean * q.long * s + q.bow * sin(PI * s)) * W, y = mod(Math.round(q.y * W + j), W)
      for (let d = -Math.ceil(w * 3.4); d <= w * 3.4; d++) { const x = mod(Math.round(cx + d), W), e = d / (w * (d * q.side > 0 ? 0.72 : 1.35)), h = top * exp(-e * e), i = y * W + x; z[i] = max(z[i], h + slow[i] * 0.0011 * (1 - h / q.high)) }
    }
    return masks(t, blur(z, W, W, 5), 331)
  },
  silkRoundels: (m) => {
    const t = weave({ size: m.size, nu: 340, nv: 340, over: (i, j) => (i + j * 2) % 6 < 3, depth: 0.00005, fuzz: 0.05, uneven: 0.1, seed: 101, base: 0.78, rough: 0.52, fade: 0.05 })
    // Roundels 25 cm across with a pearl border, a pair of birds beside a tree inside, four-petalled flowers between; two by two in a tile, every other row shifted.
    const S = m.size, P = S / 2, bird = (x, y) => { let d = hypot(x * 1.0, (y + 0.004) * 1.5) - 0.030; d = min(d, hypot(x - 0.026, y - 0.030) - 0.0105); d = min(d, max(abs(x - 0.020) - 0.0075, abs(y - 0.016) - 0.018)); d = min(d, sd.leaf(-(x + 0.012) * 0.8 + y * 0.35, -(x + 0.016) * 0.6 - y * 0.25, 0.045, 0.011)); d = min(d, max(abs(x - 0.004) - 0.0022, abs(y + 0.034) - 0.014)); d = min(d, max(abs(x + 0.008) - 0.0022, abs(y + 0.034) - 0.014)); const wing = abs(hypot(x + 0.006, (y + 0.002) * 1.5) - 0.019) - 0.0016; return max(d, -wing) }
    return figured(t, (u, v) => {
      const row = floor((v * S) / P), X = mod(u * S + (row % 2) * P * 0, P) - P / 2, Y = mod(v * S, P) - P / 2, r = hypot(X, Y), a = Math.atan2(Y, X)
      let k = max(on(sd.ring(X, Y, 0.116, 0.002)), on(sd.ring(X, Y, 0.094, 0.0018)))
      const n = 28, b = mod(a, TAU / n) - PI / n; k = max(k, on(hypot(0.105 * sin(b), r - 0.105 * cos(b)) - 0.0062))
      if (r < 0.092) { k = max(k, on(bird(abs(X) - 0.036, Y + 0.004))); k = max(k, on(max(abs(X) - 0.0022, abs(Y) - 0.066))); for (let q = 0; q < 5; q++) { const y0 = -0.03 + q * 0.021, l = 0.026 - q * 0.003, x = abs(X); k = max(k, on(sd.leaf((x * 0.6 - (Y - y0) * 0.8), x * 0.8 + (Y - y0) * 0.6, l * 0.6, 0.0055))) } }
      const cx = mod(X + P / 2 + P / 2, P) - P / 2, cy = mod(Y + P / 2 + P / 2, P) - P / 2, cr = hypot(cx, cy), ca = Math.atan2(cy, cx)
      k = max(k, on(cr - 0.026 * (0.55 + 0.45 * abs(cos(2 * ca))))); k = max(k, on(sd.ring(cx, cy, 0.033, 0.0012)) * (r > 0.12 ? 1 : 0))
      return k
    }, { ground: [0.52, 0.5, 0.5], figure: [1.18, 1.08, 0.82] })
  },
  silkLeaves: (m) => {
    const t = weave({ size: m.size, nu: 300, nv: 300, over: (i, j) => (i + j * 2) % 6 < 3, depth: 0.00005, fuzz: 0.05, uneven: 0.1, seed: 111, base: 0.78, rough: 0.54, fade: 0.05 }), S = m.size, P = S / 4
    return figured(t, (u, v) => {
      const X0 = u * S, Y0 = v * S; let k = 0
      const a = mod(X0 + Y0, P) - P / 2, b = mod(X0 - Y0, P) - P / 2; k = max(on(P / 2 - abs(a) - 0.0014), on(P / 2 - abs(b) - 0.0014))
      const q = floor((X0 + Y0) / P), w = floor((X0 - Y0) / P), cx = ((q + w + 1) * P) / 2, cy = ((q - w) * P) / 2, x = X0 - cx, y = Y0 - cy
      k = max(k, on(sd.leaf(x, y + 0.014, 0.034, 0.008))); k = max(k, on(sd.leaf(abs(x) * 0.75 - (y + 0.008) * 0.66, abs(x) * 0.66 + (y + 0.008) * 0.75, 0.018, 0.005))); return k
    }, { ground: [0.6, 0.6, 0.6], figure: [1.14, 1.06, 0.86] })
  },
  braid: (m) => {
    // Three bands of 4 cm in one tile, all alike: gold brocade with lozenges between two red edges.
    const t = weave({ size: m.size, nu: 150, nv: 120, over: (i, j) => (i + j) % 2 === 0, depth: 0.0002, fuzz: 0.08, uneven: 0.12, seed: 121, base: 0.8, rough: 0.55, fade: 0.05, slub: 0.4 }), g = hex('#c8983e'), red = hex('#7c2320'), dark = hex('#33261c'), z = new Float32Array(W * W)
    px((i, x, y, u, v) => {
      const Y = (v * 3) % 1, X = (u * 6) % 1, e = min(Y, 1 - Y), lz = abs(X - 0.5) * 0.75 + abs(Y - 0.5), k = lz < 0.13 ? 2 : lz < 0.2 ? 0 : lz < 0.27 ? 1 : lz < 0.34 ? 0 : abs(((u * 12) % 1) - 0.5) + abs(Y - 0.5) * 2 > 1.05 && e > 0.16 ? 2 : 0
      const c = e < 0.05 ? dark : e < 0.14 ? red : k === 0 ? g : k === 1 ? red : dark; for (let q = 0; q < 3; q++) t.a[i * 3 + q] *= c[q] * 1.35; if (c === g) { t.r[i] = 0.38; z[i] = 0.0003 }
    })
    addHeight(t, blur(z, W, W, 1)); return t
  },
  leather: (m) => {
    const t = tex(W, W, W / m.size, { r: 0.6 }), a = fbm(W, W, 5, { oct: 6, seed: 131 }), p = fbm(W, W, 190, { oct: 2, seed: 132 }), c = fbm(W, W, 46, { oct: 3, seed: 133, ridged: true }), z = new Float32Array(W * W)
    for (let i = 0; i < W * W; i++) { const k = smooth(0.6, 1.9, c[i]), w = smooth(0.4, 1.8, a[i]); grey(t, i, 0.62 * (1 + a[i] * 0.09) * (1 - 0.09 * k) * (1 + 0.2 * w)); t.r[i] = clamp(0.58 - 0.08 * a[i] + 0.12 * w + 0.03 * p[i], 0.3, 0.9); z[i] = p[i] * 0.00005 - k * 0.00008 + a[i] * 0.0003 }
    addHeight(t, z); return multiplyAO(t, map(c, (v) => 1 - 0.1 * smooth(0.6, 1.9, v)))
  },
  quilt: (m) => {
    const t = weave({ size: m.size, nu: 200, nv: 200, over: (i, j) => (i + j) % 2 === 0, depth: 0.0002, fuzz: 0.2, uneven: 0.4, seed: 141, slub: 1, base: 0.72, rough: 0.86, fade: 0.12 }), z = new Float32Array(W * W), n = 9, wob = fbm(W, W, 4, { oct: 3, seed: 142 }), lump = fbm(W, W, 20, { oct: 2, seed: 143 }), pull = fbm(W, W, 18, { oct: 1, cellsY: 60, seed: 144 })
    px((i, x, y, u, v) => { const a = u * n + wob[i] * 0.05, f = abs(a - floor(a) - 0.5) * 2, h = sqrt(max(0, 1 - f ** 2.6)); z[i] = h * 0.0075 + lump[i] * 0.0005 * h + pull[i] * 0.0006 * smooth(0.5, 1, f); const s = smooth(0.94, 0.985, f), st = (v * 48) % 1 < 0.6 ? 1 : 0; for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= (1 - 0.35 * s) * (1 + 0.5 * s * st) * (0.8 + 0.2 * h) })
    addHeight(t, z, 0.8); return multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.003, 0.008], strength: 0.9 }))
  },
  lamellar: (m) => {
    // Upright plates 2.4 × 4.8 cm, each row laps over the one below, laced with leather.
    const t = tex(W, W, W / m.size, { a: hex('#8d8a85'), r: 0.42 }), nx = 10, ny = 5, z = new Float32Array(W * W), R = rng(151), tone = [...Array(nx * ny * 2)].map(() => R.gauss()), sc = fbm(W, W, 60, { oct: 4, seed: 152 }), rust = fbm(W, W, 7, { oct: 5, seed: 153 }), lace = hex('#4a3020')
    px((i, x, y, u, v) => {
      const b = v * ny, r = floor(b), fy = b - r, a = u * nx + (r % 2) * 0.5, q = mod(floor(a), nx), fx = a - floor(a), k = tone[r * nx + q], bow = cos((fx - 0.42) * PI * 0.9), end = fy < 0.1 ? sqrt(max(0, 1 - ((fy - 0.1) / 0.1) ** 2)) : 1
      z[i] = bow * 0.0016 - fx * 0.0022 - fy * 0.004 + end * 0.0022
      const gap = smooth(0.035, 0.0, fx) + smooth(0.05, 0.0, fy), l = [0.3, 0.66].some((c) => abs(fx - 0.5) < 0.17 && abs(fy - c) < 0.032 + 0.012 * cos((fx - 0.5) * 20)) || (abs(fx - 0.04) < 0.05 && abs(fy - 0.9) < 0.05)
      const w = smooth(0.5, 1.8, rust[i]); for (let c = 0; c < 3; c++) t.a[i * 3 + c] = l ? lace[c] * (0.8 + sc[i] * 0.1) : t.a[i * 3 + c] * (1 + k * 0.1 + sc[i] * 0.05) * (1 - 0.75 * min(1, gap)) * [1 - 0.1 * w, 1 - 0.28 * w, 1 - 0.42 * w][c]
      t.r[i] = l ? 0.8 : clamp(0.38 + 0.05 * sc[i] + 0.3 * w + 0.2 * min(1, gap), 0.2, 0.95); if (l) z[i] += 0.0012
    })
    addHeight(t, blur(z, W, W, 0.8), 0.8); return multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.002, 0.005], strength: 0.8 }))
  },
  steel: (m) => {
    const t = tex(W, W, W / m.size, { a: hex('#a09c96'), r: 0.36 }), a = fbm(W, W, 12, { oct: 5, seed: 161 }), s = fbm(W, W, 200, { oct: 2, cellsY: 8, seed: 162 }), h = fbm(W, W, 20, { oct: 2, seed: 163 }), z = new Float32Array(W * W)
    for (let i = 0; i < W * W; i++) { const w = smooth(0.7, 2, a[i]); for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= (1 + 0.05 * s[i]) * [1 - 0.15 * w, 1 - 0.36 * w, 1 - 0.52 * w][c]; t.r[i] = clamp(0.34 + 0.05 * s[i] + 0.34 * w, 0.15, 0.95); z[i] = h[i] * 0.00009 + a[i] * 0.00003 }
    addHeight(t, z); return t
  },
  gold: (m) => {
    const t = tex(W, W, W / m.size, { a: hex('#e0b35c'), r: 0.34 }), a = fbm(W, W, 12, { oct: 5, seed: 171 }), z = new Float32Array(W * W)
    for (let i = 0; i < W * W; i++) { const w = smooth(0.5, 2, a[i]); for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= [1 - 0.22 * w, 1 - 0.36 * w, 1 - 0.45 * w][c]; t.r[i] = clamp(0.32 + 0.05 * a[i] + 0.2 * w, 0.15, 0.9); z[i] = a[i] * 0.00005 }
    addHeight(t, z); return t
  },
  wicker: (m) => {
    // Willow rods woven round upright stakes, in pairs.
    const t = tex(W, W, W / m.size, { a: hex('#a5824f'), r: 0.7 }), nu = 10, nv = 34, z = new Float32Array(W * W), R = rng(181), tone = [...Array(nv * 40)].map(() => R.gauss()), f = fbm(W, W, 12, { oct: 4, cellsY: 160, seed: 182 }), wob = fbm(W, W, 6, { oct: 2, seed: 183 }), g = fbm(W, W, 5, { oct: 4, seed: 184 })
    px((i, x, y, u, v) => {
      const b = v * nv + wob[i] * 0.16, r = floor(b), q = mod(r, nv), fy = b - r - 0.5, a = u * nu, s = floor(a), fx = a - s, up = (s + q) % 2 === 0 ? 1 : -1, bend = up * cos((fx - 0.5) * PI), rod = sqrt(max(0, 1 - (fy * 2.05) ** 2)), stake = max(0, 1 - ((fx - 0.5) * 7) ** 2)
      const under = bend < -0.15 && stake > 0.1; z[i] = under ? sqrt(stake) * 0.0022 - 0.0008 : rod * 0.003 + bend * 0.0022
      const k = under ? 0.8 : (0.45 + 0.6 * rod) * (0.86 + 0.14 * bend), c = 1 + 0.11 * tone[q * 9 + floor((s + q) / 2)] + 0.07 * f[i] + 0.09 * g[i]; for (let p = 0; p < 3; p++) t.a[i * 3 + p] *= k * c * (p === 2 ? 0.95 : 1)
    })
    addHeight(t, z, 0.7); return multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.0015, 0.004], strength: 1 }))
  },
  wood: (m) => {
    const t = tex(W, W, W / m.size, { a: hex('#93765a'), r: 0.66 }), a = fbm(W, W, 40, { oct: 4, cellsY: 2, seed: 191 }), b = fbm(W, W, 7, { oct: 3, cellsY: 1, seed: 192 }), c = fbm(W, W, 180, { oct: 2, cellsY: 9, seed: 193 }), w = fbm(W, W, 3, { oct: 4, seed: 194 }), z = new Float32Array(W * W)
    for (let i = 0; i < W * W; i++) { const s = a[i] * 0.5 + 0.7 * sin(b[i] * 5 + a[i] * 0.6), k = smooth(0.9, 2.2, c[i]); for (let q = 0; q < 3; q++) t.a[i * 3 + q] *= (1 + 0.12 * s + 0.1 * w[i]) * (1 - 0.35 * k); t.r[i] = clamp(0.62 + 0.05 * s - 0.08 * w[i], 0.35, 0.9); z[i] = s * 0.00012 - k * 0.0004 }
    addHeight(t, z); return t
  },
  clay: (m) => {
    const t = tex(W, W, W / m.size, { a: hex('#c08a63'), r: 0.82 }), rings = fbm(W, W, 2, { oct: 3, cellsY: 50, seed: 201 }), g = fbm(W, W, 220, { oct: 2, seed: 202 }), s = fbm(W, W, 4, { oct: 5, seed: 203 }), z = new Float32Array(W * W)
    for (let i = 0; i < W * W; i++) { const l = smooth(0.6, 1.9, s[i]), d = smooth(1.6, 2.8, g[i]); for (let q = 0; q < 3; q++) t.a[i * 3 + q] = mix(t.a[i * 3 + q] * (1 + 0.05 * rings[i] + 0.04 * g[i] - 0.25 * d), [0.62, 0.55, 0.44][q], l * 0.42); t.r[i] = clamp(0.8 + 0.06 * l); z[i] = rings[i] * 0.0003 + g[i] * 0.00006 - d * 0.0003 }
    addHeight(t, z); return t
  },
  fleece: (m) => {
    const t = tex(W, W, W / m.size, { r: 0.95 }), z = new Float32Array(W * W), R = rng(211), n = 34, pts = [...Array(n * n)].map((_, i) => [(i % n) + 0.5 + R.gauss() * 0.24, floor(i / n) + 0.5 + R.gauss() * 0.24, R() * TAU, R.gauss()]), f = fbm(W, W, 160, { oct: 2, seed: 212 }), low = fbm(W, W, 4, { oct: 3, seed: 213 })
    px((i, x, y, u, v) => { const X = u * n, Y = v * n; let d1 = 9, id = 0, ax = 0, ay = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const cx = floor(X) + a, cy = floor(Y) + b, k = mod(cy, n) * n + mod(cx, n), p = pts[k], dx = X - (p[0] + cx - mod(cx, n)), dy = Y - (p[1] + cy - mod(cy, n)), d = hypot(dx, dy); if (d < d1) { d1 = d; id = k; ax = dx; ay = dy } } const p = pts[id], swirl = sin(Math.atan2(ay, ax) * 1 + d1 * 13 + p[2]), h = max(0, 1 - d1 * 1.15); z[i] = (sqrt(h) * 1.4 + swirl * 0.25 * h + f[i] * 0.06) * 0.004; grey(t, i, 0.72 * (0.55 + 0.5 * sqrt(h) + 0.07 * swirl) * (1 + p[3] * 0.05 + low[i] * 0.06 + f[i] * 0.05)) })
    addHeight(t, z, 0.6); return multiplyAO(t, occlusion(z, W, W, t.ppm, { radii: [0.002, 0.006], strength: 0.9 }))
  },
  straw: (m) => {
    const t = tex(W, W, W / m.size, { a: hex('#b99b5e'), r: 0.75 }), R = rng(221), z = new Float32Array(W * W).fill(0), c = new Float32Array(W * W).fill(0)
    for (let k = 0; k < 150; k++) { const x0 = R() * W, lean = R.gauss() * 40, w = R.range(2.5, 6), tone = 1 + R.gauss() * 0.16, h = R.range(0.45, 1), y0 = R() * W, l = R.range(0.55, 1.05) * W; for (let s = 0; s < l; s++) { const y = mod(floor(y0 + s), W), xc = x0 + lean * sin((TAU * s) / W / 2) + 8 * sin((TAU * y) / W + k); for (let d = -w; d <= w; d++) { const X = mod(Math.round(xc + d), W), q = sqrt(max(0, 1 - (d / w) ** 2)), i = y * W + X, H = h * 0.7 + 0.3 * q; if (H > z[i]) { z[i] = H; c[i] = tone * (0.62 + 0.38 * q) } } } }
    for (let i = 0; i < W * W; i++) for (let q = 0; q < 3; q++) t.a[i * 3 + q] *= max(0.35, c[i])
    const s = blur(z, W, W, 0.7); addHeight(t, s, 0.0035); t.z = z; t.zRange = [0, 1]; return t
  },
  plain: (m) => { const t = tex(W, W, W / m.size, { a: [0.82, 0.82, 0.82], r: 0.62 }), a = fbm(W, W, 8, { oct: 5, seed: 231 }), z = map(a.slice(), (v) => v * 0.00025); for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= 1 + a[i] * 0.05; addHeight(t, z); return t },
  fuzz: (m) => { const t = strands(tex(W, W, W / m.size, { r: 0.68 }), { base: 0.85, across: 170, seed: 241, wave: 0.006, waves: 3, depth: 0.0004 }); map(t.r, (v) => clamp(v + 0.26, 0.6, 0.9)); return t },
  hair: () => {
    // Eight locks side by side: four long and wavy (hair), four short and curly (beard). v = 1 is the root, the ends are ragged. Height = cover.
    const t = tex(W, W, 1024 / 0.12, { r: 0.5 }), R = rng(251), z = new Float32Array(W * W), c = new Float32Array(W * W).fill(0.4), cover = new Float32Array(W * W), L = W / 8
    for (let k = 0; k < 8; k++) {
      const curly = k >= 4, n = curly ? 84 : 104
      for (let s = 0; s < n; s++) {
        const x0 = clamp(0.5 + R.gauss() * 0.19, 0.06, 0.94), from = (curly ? 0.012 : 0.02) * W + R() ** 1.7 * (curly ? 0.2 : 0.3) * W, tipX = 0.5 + (x0 - 0.5) * R.range(0.55, 1.05), long = R.range(curly ? 0.3 : 0.35, 1) ** 0.85, ph = R() * TAU, amp = curly ? R.range(0.05, 0.13) : R.range(0.01, 0.045), fr = curly ? R.range(2.2, 3.6) : R.range(0.7, 1.6), w = R.range(0.7, 1.6), tone = clamp(0.6 + R.gauss() * 0.17, 0.2, 1), h = R.range(0.5, 1), end = long * W * 0.985
        for (let y = Math.floor(from); y < end; y++) {
          const q = y / end, f = y / W, xc = (mix(x0, tipX, f ** 1.3) + amp * smooth(0, 0.25, f) * sin(TAU * fr * f + ph) + (curly ? 0.02 * sin(TAU * 7 * f + ph * 3) : 0)) * L, ww = w * (1 - 0.75 * q ** 3) * (0.35 + 0.65 * smooth(0, 0.07 * W, y - from))
          for (let d = -Math.ceil(ww); d <= Math.ceil(ww); d++) { const X = Math.round(xc + d); if (X < 1 || X >= L - 1) continue; const e = 1 - (abs(X - xc) / (ww + 0.5)) ** 2; if (e <= 0) continue; const i = y * W + k * L + X, H = h * (0.6 + 0.4 * e); cover[i] = max(cover[i], clamp(e * 1.6)); if (H > z[i]) { z[i] = H; c[i] = tone * (0.7 + 0.36 * e) * (0.5 + 0.42 * smooth(0, 0.35, f) + 0.12 * f) } }
        }
      }
    }
    for (let i = 0; i < W * W; i++) { grey(t, i, min(1, c[i] * 1.45)); t.r[i] = 0.6 + (1 - z[i]) * 0.2 }
    addHeight(t, blur(z, W, W, 0.7), 0.0011); const deep = blur(z, W, W, 5); for (let i = 0; i < W * W; i++) t.o[i] = clamp(0.45 + 0.6 * z[i] / max(0.3, deep[i] * 1.3)); t.z = cover; t.zRange = [0, 1]
    // Under the holes the colour goes on, so that small sizes keep no pale rims.
    return t
  },
}

// ---------------------------------------------------------------- skins
const ATLAS = [ // see ATLAS in people_heads.py: source x0 y0 x1 y1 → place
  [[0.641, 0.149, 0.994, 0.818], [0.006, 0.006, 0.536, 0.994]], [[0.361, 0.012, 0.554, 0.197], [0.548, 0.77, 0.768, 0.99]], [[0.57, 0.011, 0.763, 0.196], [0.774, 0.77, 0.994, 0.99]],
  [[0.023, 0.01, 0.191, 0.169], [0.548, 0.545, 0.768, 0.764]], [[0.198, 0.01, 0.366, 0.169], [0.774, 0.545, 0.994, 0.764]], [[0.009, 0.138, 0.752, 0.974], [0.548, 0.15, 0.894, 0.539]], [[0.758, 0.012, 0.924, 0.136], [0.9, 0.47, 0.994, 0.539]],
], EYE = [0.548, 0.006, 0.688, 0.146]
/** Middle line of the eyebrow in the layout, from the nose outwards: u, distance of v from 0.5, and what one millimetre upwards on the skin is in u and in that distance. */
const BROW = {
  man: [[0.2767, 0.0182, -0.00126, -0.00029], [0.2743, 0.0288, -0.0013, -0.00032], [0.2730, 0.0397, -0.00117, -0.00025], [0.2729, 0.0506, -0.00106, -0.00013], [0.2747, 0.0621, -0.00108, 0.00005], [0.2790, 0.0748, -0.0012, 0.0001], [0.2843, 0.0920, -0.00135, 0]],
  woman: [[0.2786, 0.0172, -0.00095, -0.00013], [0.2759, 0.0286, -0.00094, -0.00021], [0.2745, 0.0402, -0.00102, -0.00025], [0.2745, 0.0510, -0.00104, -0.00009], [0.2766, 0.0610, -0.00117, 0.00009], [0.2807, 0.0720, -0.00125, 0.0003], [0.285, 0.0918, -0.0014, 0.0002]],
  child: [[0.2773, 0.0177, -0.00121, -0.00026], [0.2749, 0.0283, -0.00129, -0.00035], [0.2731, 0.0385, -0.00112, -0.00022], [0.2725, 0.0486, -0.00105, -0.00016], [0.2738, 0.0592, -0.00109, -0.00007], [0.2773, 0.0708, -0.00122, 0.00004], [0.2819, 0.0862, -0.0014, -0.0001]],
}
/** Eyebrows hair by hair: near the nose they stand up, further out they lie along the ridge; dense in the middle, single hairs at the edges and at both ends. wide in millimetres. */
function brows(t, { n = 420, wide = 8, cover = 0.4, colours = ['#40302a', '#2f221c', '#57432f'], seed = 271, line = 'man' }) {
  const L = BROW[line], R = rng(seed), C = colours.map(hex), at = (s, up) => { const f = clamp(s, 0, 0.9999) * 6, j = Math.floor(f), q = f - j, b = [0, 1, 2, 3].map((k) => mix(L[j][k], L[j + 1][k], q)); return [b[0] + b[2] * up, b[1] + b[3] * up] }
  const dab = (side, [u, dv], r, k, c) => { const x = u * W - 0.5, y = (1 - (0.5 + side * dv)) * W - 0.5, m = Math.ceil(r * 1.8) + 1; for (let Y = Math.floor(y) - m; Y <= Math.floor(y) + m; Y++) for (let X = Math.floor(x) - m; X <= Math.floor(x) + m; X++) { const e = k * Math.exp(-(((X - x) ** 2 + (Y - y) ** 2) / (r * r + 0.2))); if (e < 0.004) continue; const j = Y * W + X; for (let q = 0; q < 3; q++) t.a[j * 3 + q] = mix(t.a[j * 3 + q], c[q], e) } }
  const width = (s) => wide * mix(0.5, 1, smooth(-0.02, 0.3, s)) * mix(1, 0.42, smooth(0.42, 1, s)), dense = (s) => smooth(-0.06, 0.26, s) * mix(1, 0.4, smooth(0.62, 1, s))
  for (const side of [-1, 1]) {
    for (let i = 0; i < 260; i++) { const s = R.range(0.02, 0.96), o = clamp(R.gauss() * 0.22, -0.42, 0.42); dab(side, at(s, o * width(s)), 2.6, 0.075 * cover * 2 * dense(s), C[0]) } // skin seen through the hairs
    for (let h = 0; h < n; h++) {
      const s0 = R.range(-0.02, 0.97), o = clamp(R.gauss() * 0.25, -0.62, 0.62), w = width(s0), l = R.range(4.5, 9) * mix(1, 0.7, smooth(0.6, 1, s0)), an = mix(1.2, 0.1, smooth(-0.02, 0.4, s0)) * (o < 0.1 ? 1 : 0.55) - 0.45 * o * smooth(0.12, 0.45, s0) + R.gauss() * 0.13, c = C[Math.floor(R() * C.length)], a = cover * R.range(0.5, 1.15) * dense(s0) * (1 - 0.55 * smooth(0.2, 0.6, abs(o)))
      for (let i = 0; i <= 22; i++) { const q = i / 22, d = l * q; dab(side, at(s0 + (d * Math.cos(an)) / 46, o * w - 0.18 * l + d * sin(an) * (1 - 0.35 * q)), 0.62 * (1 - 0.55 * q), a * 0.5 * (1 - 0.6 * q), c) }
    }
  }
}
/** The skin pictures have dark, painted looking hollows between brow and lid: half of that goes, so that the light makes the hollow. */
function hollows(t, much = 0.6) {
  const g = new Float32Array(W * W); for (let i = 0; i < W * W; i++) g[i] = lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2])
  const near = blur(g, W, W, 5), cheek = [0, 0, 0]; let c = 0
  for (let y = 0; y < 30; y++) for (const side of [-1, 1]) for (let x = 0; x < 30; x++) { const X = Math.round(0.345 * W) + x, Y = Math.round((0.5 + side * 0.062) * W) + y - 15; cheek[0] += g[Y * W + X]; c++ }
  const want = (cheek[0] / c) * 0.86
  px((i, x, y, u, v) => { const dv = abs(v - 0.5), m = smooth(0.012, 0.024, dv) * smooth(0.108, 0.085, dv) * smooth(0.262, 0.274, u) * smooth(0.303, 0.293, u); if (m <= 0) return; const k = clamp(want / max(0.01, near[i]), 1, 3) ** (much * m); for (let q = 0; q < 3; q++) t.a[i * 3 + q] = min(0.9, t.a[i * 3 + q] * k) })
}
async function skin(file, { grade = [1, 1, 1], sat = 1, bump = 1, iris = '#4a2f1c', rough = 0.5, brow = {}, hollow = 0.6 }) {
  const t = tex(W, W, 1024 / 0.36, { r: rough }), src = sharp(`${SRC}/system/skins/${file}`).removeAlpha(), { width: w0 } = await src.metadata(), z = new Float32Array(W * W), R = rng(261)
  const flat = await src.clone().resize(1, 1).raw().toBuffer(); for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) t.a[i * 3 + c] = toLin(flat[c] / 255)
  const pad = 6 / W
  for (const [s, d] of ATLAS) {
    const kx = (s[2] - s[0]) / (d[2] - d[0]), ky = (s[3] - s[1]) / (d[3] - d[1]), e = [d[0] - pad, d[1] - pad, d[2] + pad, d[3] + pad], q = [s[0] - pad * kx, s[1] - pad * ky, s[2] + pad * kx, s[3] + pad * ky].map((v) => clamp(v))
    const L = Math.round(q[0] * w0), T = Math.round((1 - q[3]) * w0), ww = Math.round((q[2] - q[0]) * w0), hh = Math.round((q[3] - q[1]) * w0), X = max(0, Math.round(e[0] * W)), Y = max(0, Math.round((1 - e[3]) * W)), w1 = min(W - X, Math.round((e[2] - e[0]) * W)), h1 = min(W - Y, Math.round((e[3] - e[1]) * W))
    const b = await sharp(`${SRC}/system/skins/${file}`).removeAlpha().extract({ left: L, top: T, width: min(ww, w0 - L), height: min(hh, w0 - T) }).resize(w1, h1, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer()
    for (let y = 0; y < h1; y++) for (let x = 0; x < w1; x++) { const i = (y + Y) * W + x + X, j = (y * w1 + x) * 3, c = [0, 1, 2].map((k) => toLin(b[j + k] / 255)), g = lum(...c); for (let k = 0; k < 3; k++) t.a[i * 3 + k] = clamp(mix(g, c[k], sat) * grade[k]) }
  }
  // Pores and wrinkles from the picture itself, oil on the raised parts of the face.
  const g = new Float32Array(W * W); for (let i = 0; i < W * W; i++) g[i] = Math.log(0.03 + lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]))
  const a = blur(g, W, W, 2.2), b = blur(g, W, W, 9), pores = fbm(W, W, 300, { oct: 2, seed: 262 })
  for (let i = 0; i < W * W; i++) { z[i] = clamp(g[i] - a[i], -0.4, 0.3) * 0.0009 * bump + clamp(a[i] - b[i], -0.35, 0.2) * 0.0022 * bump + pores[i] * 0.000025; t.r[i] = clamp(rough + 0.05 * pores[i] * 0.5 - 0.35 * clamp(g[i] - b[i], -0.3, 0.2), 0.32, 0.75) }
  addHeight(t, z); multiplyAO(t, map(a, (v, i) => clamp(1 + 0.9 * min(0, v - b[i]), 0.55, 1))); hollows(t, hollow); brows(t, brow)
  // Eye: white with veins towards the edge, iris, pupil, wet surface
  const ir = hex(iris), n = fbm(W, W, 60, { oct: 3, seed: 263 })
  px((i, x, y, u, v) => {
    const X = (u - EYE[0]) / (EYE[2] - EYE[0]) - 0.5, Y = (v - EYE[1]) / (EYE[3] - EYE[1]) - 0.5; if (abs(X) > 0.52 || abs(Y) > 0.52) return
    const r = hypot(X, Y) * 2 * 82, an = Math.atan2(Y, X), I = smooth(26.5, 24.5, r), P = smooth(9.5, 8, r), ray = 0.75 + 0.25 * sin(an * 37 + 3 * sin(an * 11)) + 0.12 * n[i], ring = smooth(20, 26, r), vein = smooth(1.1, 2.2, abs(n[i])) * smooth(25, 70, r)
    const white = [0.62 - 0.05 * vein, 0.55 - 0.2 * vein - 0.1 * smooth(35, 75, r), 0.5 - 0.2 * vein - 0.12 * smooth(35, 75, r)]
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(white[c] * (1 - 0.35 * smooth(24, 34, 58 - r) * 0), ir[c] * ray * (1.5 - 1.15 * ring) * (1 - P), I)
    t.r[i] = r < 30 ? 0.06 : 0.16; t.sx[i] = t.sy[i] = 0; t.o[i] = 1
  })
  return t
}
Object.assign(make, {
  skinMan: () => skin('middleage_caucasian_male/middleage_lightskinned_male_diffuse.png', { grade: [0.98, 0.95, 0.9], bump: 1.2, brow: { cover: 0.35 } }),
  skinOld: () => skin('old_caucasian_male/old_lightskinned_male_diffuse.png', { grade: [0.96, 0.96, 0.96], sat: 0.92, bump: 1.9, rough: 0.54, iris: '#4d3a28', brow: { n: 330, wide: 10, cover: 0.42, colours: ['#a0948a', '#7a6c60', '#c4bab0'], seed: 272 } }),
  skinWoman: () => skin('young_caucasian_female2/young_lightskinned_female_diffuse2.png', { grade: [0.98, 0.95, 0.9], bump: 0.7, iris: '#40281a', hollow: 0.42, brow: { n: 260, wide: 5.6, cover: 0.3, seed: 273, line: 'woman' } }),
  skinOldWoman: () => skin('old_caucasian_female/old_lightskinned_female_diffuse.png', { grade: [1, 0.96, 0.92], bump: 1.7, rough: 0.54, brow: { n: 170, wide: 6, cover: 0.34, colours: ['#8d8074', '#665950'], seed: 274, line: 'woman' } }),
  skinChild: () => skin('young_caucasian_male2/young_lightskinned_male_diffuse2.png', { grade: [1.02, 0.97, 0.92], bump: 0.35, iris: '#3d2415', brow: { n: 200, wide: 5.4, cover: 0.24, colours: ['#4a382c', '#5c4636'], seed: 275, line: 'child' } }),
})

const flip = (b) => { const o = Buffer.alloc(b.length), r = W * 4; for (let y = 0; y < W; y++) b.copy(o, (W - 1 - y) * r, y * r, (y + 1) * r); return o }
async function save(m, dir) {
  const t0 = Date.now(), t = await make[m.name](m), id = people.indexOf(m), p = pack(t, { zRange: t.zRange }), f = `${OUT}/${String(id).padStart(2, '0')}`
  const raw = { raw: { width: W, height: W, channels: 4 } }, a = await sharp(flip(p.A), raw).webp({ exact: true, quality: m.kind === 'skin' ? 90 : 84, alphaQuality: 70, smartSubsample: true, effort: 5 }).toFile(`${f}_a.webp`), n = await sharp(flip(p.N), raw).webp({ exact: true, quality: m.kind === 'skin' ? 88 : 82, alphaQuality: m.cut ? 92 : 50, smartSubsample: true, effort: 5 }).toFile(`${f}_n.webp`)
  console.log(`${String(id).padStart(2)} ${m.name.padEnd(13)} ${(a.size / 1024).toFixed(0)} + ${(n.size / 1024).toFixed(0)} KB  mean ${meanRgb(t).map((v) => v.toFixed(2)).join(' ')}  rough ${mean(t.r).toFixed(2)}  ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  if (dir) { const s = Buffer.alloc(W * W * 3); for (let i = 0; i < W * W; i++) { const nx = p.N[i * 4] / 127.5 - 1, ny = p.N[i * 4 + 1] / 127.5 - 1, nz = sqrt(max(0, 1 - nx * nx - ny * ny)), d = max(0, -0.6 * nx + 0.5 * ny + 0.62 * nz), k = d * 1.35 + 0.35 * p.N[i * 4 + 2] / 255, h = m.cut && p.N[i * 4 + 3] / 255 < m.cut; for (let c = 0; c < 3; c++) s[i * 3 + c] = h ? [60, 90, 160][c] : min(255, p.A[i * 4 + c] * sqrt(k)) } await sharp(s, { raw: { width: W, height: W, channels: 3 } }).jpeg({ quality: 88 }).toFile(`${dir}/${String(id).padStart(2, '0')}-${m.name}.jpg`) }
}
const args = process.argv.slice(2), s = args.indexOf('--sheet'), dir = s < 0 ? null : args.splice(s, 2)[1]
await mkdir(OUT, { recursive: true }); if (dir) await mkdir(dir, { recursive: true })
for (const m of people) if (make[m.name] && (!args.length || args.includes(m.name))) await save(m, dir)
