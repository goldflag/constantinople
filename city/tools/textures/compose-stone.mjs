// Coloured marbles and the floors laid with them.
import { load, repeat, flatten, grade, rough, relief, fbm, addHeight, map, mean, meanRgb, clamp, mix, smooth, mod, rng, tex, tileCrop, quilt, resizeTex, blur, occlusion, multiplyAO, turn, clone, lum, sdPoly, quantiles, stats, lerpPx, cracks } from './lib.mjs'
import { masonry } from './compose.mjs'

const W = 2048
const scan = async (name, size, n = 1) => repeat(await load(name, { size: size / n, ppm: W / size, flat: true }), W)

/** Banded scan squeezed across the bands `n` (2, 4) times: straighter, closer beds, as in sawn Proconnesian. */
async function banded(name, size, n) {
  const t = resizeTex(await load(name, { size, flat: true }), W, Math.round(W / n))
  t.ppm = W / size
  return repeat(t, W)
}

/** Old polish: smooth, with duller worn patches, faint waviness and pin-sharp pits. */
function polish(t, r, seed, { spread = 0.06, wave = 0.0004, pits = 0.4 } = {}) {
  const n = fbm(W, W, 5, { oct: 7, seed, gain: 0.62 }), w = fbm(W, W, 4, { oct: 3, seed: seed + 1 }), p = fbm(W, W, 170, { oct: 3, seed: seed + 2, gain: 0.8 })
  const z = new Float32Array(W * W)
  for (let i = 0; i < n.length; i++) {
    const pit = smooth(2.3, 3.2, p[i] + n[i] * 0.45) * pits
    t.r[i] = clamp(r + n[i] * spread + pit * 0.3, 0.08, 0.95)
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= 1 - pit * 0.35
    z[i] = w[i] * wave - pit * 0.0004
    t.o[i] *= 1 - pit * 0.3
  }
  return addHeight(t, blur(z, W, W, 0.6))
}

export async function marble(m) {
  const t = await scan('Marble021', m.size), g = await scan('Marble012', m.size), gm = lum(...meanRgb(g)), n = fbm(W, W, 3, { oct: 5, seed: 201 })
  flatten(t, 0.5, 0.5); flatten(g, 0.6, 0.5)
  grade(t, [0.72, 0.705, 0.665], { contrast: 1.15, sat: 0.6 })
  for (let i = 0; i < n.length; i++) { // soft grey clouding from the heavier-veined scan
    const q = clamp(lum(g.a[i * 3], g.a[i * 3 + 1], g.a[i * 3 + 2]) / gm, 0.2, 1.25), k = 0.42 + 0.14 * n[i]
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(t.a[i * 3 + c] * mix(1, q, k) * (1 + [0.012, 0, -0.03][c] * n[(i + 90000) % n.length]), 0.03, 0.86)
  }
  grade(t, [0.69, 0.672, 0.628])
  return polish(t, 0.36, 211)
}
export async function proconnesian(m) {
  const t = await banded('Onyx015', m.size, 2), f = await banded('Onyx015', m.size, 4), g = await scan('Marble021', m.size), gm = lum(...meanRgb(g)), fm = lum(...meanRgb(f)), n = fbm(W, W, 3, { oct: 4, seed: 222 })
  flatten(t, 0.6, 0.4)
  grade(t, [0.62, 0.614, 0.592], { contrast: 1.05, sat: 0.35 })
  for (let i = 0; i < W * W; i++) { // a second, finer set of bands, stronger in some beds than in others
    const j = mod(Math.floor(i / W) + 611, W) * W + ((i + 377) % W), q = clamp(lum(f.a[j * 3], f.a[j * 3 + 1], f.a[j * 3 + 2]) / fm, 0.4, 1.4) ** (0.75 + 0.35 * n[i])
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= q
  }
  grade(t, [0.62, 0.614, 0.592])
  for (let i = 0; i < W * W; i++) { const q = clamp(lum(g.a[i * 3], g.a[i * 3 + 1], g.a[i * 3 + 2]) / gm, 0.3, 1.2); for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(t.a[i * 3 + c] * q ** 0.7, 0.04, 0.86) }
  return polish(t, 0.36, 221)
}
export async function giallo(m) {
  const t = await scan('Marble008', m.size), b = await scan('Marble026', m.size), lt = lum(...meanRgb(t)), n = fbm(W, W, 4, { oct: 6, seed: 231, gain: 0.6 })
  flatten(t, 0.5, 0.5); flatten(b, 0.5, 0.5)
  for (let i = 0; i < W * W; i++) {
    // Yellow ground, the scan's veins in wine red and brown, a few paler lenses.
    const l = clamp(lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]) / lt, 0.15, 2.6), base = lum(b.a[i * 3], b.a[i * 3 + 1], b.a[i * 3 + 2]) / 0.6
    const dark = smooth(0.85, 0.35, l), pale = smooth(1.3, 2.3, l), h = 1 + 0.09 * n[i]
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(mix([0.6, 0.385, 0.145][c] * h * (c ? 1 : 1.01), [0.23, 0.095, 0.05][c], dark * 0.85), [0.74, 0.62, 0.4][c], pale * 0.8) * mix(1, base, 0.35), 0.02, 0.85)
  }
  return polish(t, 0.33, 233)
}
export async function rosso(m) {
  const t = await banded('Onyx010', m.size, 2), g = await scan('Marble012', m.size), gm = lum(...meanRgb(g))
  flatten(t, 0.6, 0.3)
  grade(t, [0.33, 0.178, 0.172], { contrast: 0.72, sat: 0.75 })
  for (let i = 0; i < W * W; i++) { const q = clamp(lum(g.a[i * 3], g.a[i * 3 + 1], g.a[i * 3 + 2]) / gm, 0.3, 1.2); for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(t.a[i * 3 + c] * q ** 0.8, 0.02, 0.8) }
  return polish(t, 0.33, 241)
}
export async function black(m) {
  const t = await scan('Marble016', m.size)
  flatten(t, 0.5, 0.5)
  grade(t, [0.034, 0.034, 0.036], { contrast: 1.05, sat: 0.4, floor: 0.012 })
  return polish(t, 0.27, 251)
}

/** Thessalian breccia: angular lumps of white marble, black serpentine and paler green in a deep green ground. */
export async function verde(m) {
  const ppm = W / m.size, t = await scan('Marble009', m.size), white = await scan('Marble012', m.size), dark = await scan('Marble016', m.size)
  flatten(t, 0.4, 0.6); flatten(white, 0.4, 0.7); flatten(dark, 0.4, 0.7)
  grade(t, [0.058, 0.094, 0.06], { contrast: 0.72, sat: 0.42 })
  const k1 = clone(white)
  grade(white, [0.52, 0.56, 0.47], { contrast: 1.5, sat: 0.4 })
  grade(k1, [0.105, 0.165, 0.108], { contrast: 3.2, sat: 0.4 })
  grade(dark, [0.021, 0.034, 0.026], { contrast: 0.7, sat: 0.3, floor: 0.008 })
  const mid = clone(t)
  grade(mid, [0.085, 0.138, 0.088], { contrast: 1.2 })
  const skins = [white, k1, dark, mid], R = rng(301)
  const wx = fbm(W, W, 14, { oct: 5, seed: 302, gain: 0.6 }), wy = fbm(W, W, 14, { oct: 5, seed: 303, gain: 0.6 }), fine = fbm(W, W, 90, { oct: 4, seed: 304, gain: 0.7 })
  const taken = new Uint8Array(W * W)
  // Fine rubble of the ground mass first in the list of sizes last: big lumps claim their place, small ones fill the gaps.
  const list = []
  const area = m.size * m.size
  for (const [r0, r1, n] of [[0.055, 0.085, 9], [0.03, 0.055, 60], [0.018, 0.03, 260], [0.01, 0.018, 700], [0.005, 0.012, 1500], [0.002, 0.005, 4200]]) for (let k = 0; k < n * area; k++) list.push(R.range(r0, r1))
  for (const r of list) {
    const cx = R() * W, cy = R() * W
    if (taken[Math.floor(cy) * W + Math.floor(cx)]) continue
    const f = R(), big = r > 0.02, kind = f < (big ? 0.13 : r > 0.008 ? 0.2 : 0.12) ? 0 : f < 0.42 ? 1 : f < 0.8 ? 2 : 3, s = skins[kind]
    const e = R.range(0.32, 0.85), a = R.gauss() * 0.7 + 0.5, ca = Math.cos(a), sa = Math.sin(a), n = 5 + R.int(4), pts = []
    for (let q = 0; q < n; q++) { const t0 = ((q + R.range(-0.36, 0.36)) / n) * 6.2832, l = r * ppm * R.range(0.78, 1.12), x = Math.cos(t0) * l, y = Math.sin(t0) * l * e; pts.push([x * ca - y * sa, x * sa + y * ca]) }
    const b = Math.ceil(r * ppm * 1.25) + 3, ox = R.int(W), oy = R.int(W), v = R.range(0.72, 1.25), warp = Math.min(5, r * ppm * 0.09), edge = Math.max(0.9, Math.min(3.2, r * ppm * 0.05)) * R.range(0.7, 1.5), gap = R.range(-0.5, 2.2)
    const X0 = Math.round(cx), Y0 = Math.round(cy)
    for (let y = -b; y <= b; y++) for (let x = -b; x <= b; x++) {
      const i = mod(Y0 + y, W) * W + mod(X0 + x, W)
      if (taken[i]) continue
      const d = sdPoly(pts, x + wx[i] * warp, y + wy[i] * warp) + fine[i] * 0.5 - gap
      if (d < -edge) continue
      const w = smooth(-edge, edge, d) * (kind === 3 ? 0.7 : 0.94), j = mod(Y0 + y + oy, W) * W + mod(X0 + x + ox, W)
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], s.a[j * 3 + c] * v, w)
      if (d > edge * 0.6) taken[i] = 1
    }
  }
  // Calcite threads through everything.
  const v = fbm(W, W, 5, { oct: 6, seed: 305, ridged: true, gain: 0.55 }), gate = fbm(W, W, 3, { oct: 3, seed: 306 })
  for (let i = 0; i < v.length; i++) { const k = smooth(1.55, 2.3, v[i] + gate[i] * 0.3) * 0.5; for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(t.a[i * 3 + c], [0.42, 0.48, 0.38][c], k), 0.008, 0.8) }
  return polish(t, 0.29, 311)
}

/** Imperial porphyry: plum-red ground crowded with small pale feldspar crystals, a few black specks. */
export async function porphyry(m) {
  const ppm = W / m.size, g = await scan('Granite006A', m.size), gm = lum(...meanRgb(g)), n = fbm(W, W, 5, { oct: 6, seed: 321, gain: 0.6 }), t = tex(W, W, ppm)
  for (let i = 0; i < W * W; i++) { const q = clamp(lum(g.a[i * 3], g.a[i * 3 + 1], g.a[i * 3 + 2]) / gm, 0.3, 2) ** 0.35 * (1 + 0.1 * n[i]); for (let c = 0; c < 3; c++) t.a[i * 3 + c] = [0.108, 0.026, 0.033][c] * q }
  const R = rng(322), crowd = fbm(W, W, 7, { oct: 4, seed: 323 }), N = Math.round(m.size * m.size * 56000)
  for (let k = 0; k < N; k++) {
    const x = R() * W, y = R() * W, i0 = Math.floor(y) * W + Math.floor(x)
    if (R() > 0.8 + 0.09 * crowd[i0]) continue
    const f = R(), black = f < 0.1, len = (0.0006 + 0.0023 * R() ** 2.2 + (R() < 0.03 ? 0.0018 : 0)) * ppm, wd = len * R.range(0.38, 0.85), a = R() * 6.283, ca = Math.cos(a), sa = Math.sin(a), b = Math.ceil(len) + 2, cut = R.range(0.55, 1)
    const col = black ? [0.02, 0.012, 0.014] : f < 0.72 ? [0.47, 0.32, 0.29] : [0.34, 0.16, 0.15], v = R.range(0.7, 1.2), op = R.range(0.55, 0.97)
    for (let dy = -b; dy <= b; dy++) for (let dx = -b; dx <= b; dx++) {
      const p = Math.abs(dx * ca + dy * sa + (x % 1) - 0.5), q = Math.abs(-dx * sa + dy * ca), d = Math.min(len - p, wd - q, (len + wd) * (0.62 + 0.38 * cut) - p - q)
      const w = clamp(d + 0.5) * op
      if (w <= 0) continue
      const i = mod(Math.floor(y) + dy, W) * W + mod(Math.floor(x) + dx, W), zone = 1 + 0.12 * Math.sin(d * 2.2)
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], col[c] * v * zone, w)
    }
  }
  return polish(t, 0.27, 331, { pits: 0.25 })
}

// ---- opus sectile -------------------------------------------------------------------------------------------------------
/** Distance (pixels) from every pixel to the nearest border between ids, up to R, on the torus. */
export function borders(id, w, h, R) {
  const f = new Uint8Array(w * h).fill(R + 1)
  for (let y = 0; y < h; y++) {
    const r = y * w, u = ((y + 1) % h) * w
    let d = R + 1
    const hit = (x) => id[r + x] !== id[r + ((x + 1) % w)] || id[r + x] !== id[u + x]
    for (let x = -R; x < w; x++) { const q = x < 0 ? x + w : x; d = hit(q) ? 0 : Math.min(R + 1, d + 1); if (x >= 0) f[r + x] = d }
    d = R + 1
    for (let x = w + R; x >= 0; x--) { const q = x % w; d = hit(q) ? 0 : Math.min(R + 1, d + 1); if (x < w && d < f[r + x]) f[r + x] = d }
  }
  const o = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let b = (R + 1) ** 2
    for (let k = -R; k <= R; k++) { const v = f[mod(y + k, h) * w + x]; const s = v * v + k * k; if (s < b) b = s }
    o[y * w + x] = Math.sqrt(b)
  }
  return o
}

/**
 * Lay a pattern of cut stone. `piece(x, y)` in metres → [key, skin index]; same key = same piece.
 * Drawn at twice the resolution so that thin joints stay clean.
 */
export function inlay(size, piece, skins, { joint = 0.0016, seed = 1, wander = 0.0008, lift = 0.0004, tone = 0.12, r = 0.33, mortar = [0.36, 0.33, 0.28] } = {}) {
  const Q = 2 * W, q = Q / size, id = new Int32Array(Q * Q), keys = new Map(), info = [], R = rng(seed), ppm = W / size
  const wx = fbm(W, W, 24, { oct: 3, seed: seed + 1 }), wy = fbm(W, W, 24, { oct: 3, seed: seed + 2 })
  for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
    const j = (y >> 1) * W + (x >> 1), [key, skin] = piece((x + 0.5) / q + wx[j] * wander, (y + 0.5) / q + wy[j] * wander)
    let k = keys.get(key)
    if (k === undefined) { k = info.length; keys.set(key, k); info.push({ skin: skins[skin], u: R.int(1e6), v: R.int(1e6), tone: 1 + R.gauss() * tone, warm: R.gauss() * 0.03, z: R.gauss() * lift, tx: R.gauss() * 0.0025, ty: R.gauss() * 0.0025, dr: R.gauss() * 0.045, x: (x + 0.5) / q, y: (y + 0.5) / q }) }
    id[y * Q + x] = k
  }
  const d = borders(id, Q, Q, 9), t = tex(W, W, ppm), macro = new Float32Array(W * W), chips = fbm(W, W, Math.round(size * 60), { oct: 4, seed: seed + 3, gain: 0.7 }), dirt = fbm(W, W, 6, { oct: 7, seed: seed + 4, gain: 0.65 })
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, s4 = [2 * y * Q + 2 * x, 2 * y * Q + 2 * x + 1, (2 * y + 1) * Q + 2 * x, (2 * y + 1) * Q + 2 * x + 1]
    let r0 = 0, a0 = 0, a1 = 0, a2 = 0, z = 0
    for (const s of s4) {
      const p = info[id[s]], k = p.skin, j = mod(y + p.v, k.h) * k.w + mod(x + p.u, k.w)
      const e = d[s] / q, half = joint * (0.5 + 0.1 * chips[i] + 0.9 * smooth(1.6, 2.6, chips[i])), w = smooth(half - 0.3 / q, half + 0.7 / q, e)
      const dx = mod(x / ppm - p.x + size / 2, size) - size / 2, dy = mod(y / ppm - p.y + size / 2, size) - size / 2
      a0 += mix(mortar[0], k.a[j * 3] * p.tone * (1 + p.warm), w); a1 += mix(mortar[1], k.a[j * 3 + 1] * p.tone, w); a2 += mix(mortar[2], k.a[j * 3 + 2] * p.tone * (1 - p.warm), w)
      r0 += mix(0.85, clamp(r + p.dr, 0.15, 0.8), w)
      z += mix(-0.0009, p.z + dx * p.tx + dy * p.ty - 0.0004 * Math.exp(-(e - half) / 0.0009), w)
    }
    const g = clamp(1 - 0.05 * dirt[i] - 0.18 * smooth(1.2, 2.4, dirt[i]), 0.6, 1.1)
    t.a[i * 3] = clamp((a0 / 4) * g, 0.01, 0.85); t.a[i * 3 + 1] = clamp((a1 / 4) * g * 0.995, 0.01, 0.85); t.a[i * 3 + 2] = clamp((a2 / 4) * g * 0.985, 0.01, 0.85)
    t.r[i] = clamp(r0 / 4 + 0.05 * dirt[i], 0.12, 0.92); macro[i] = z / 4
  }
  addHeight(t, macro)
  multiplyAO(t, occlusion(macro, W, W, ppm, { radii: [0.0015, 0.004], strength: 1.4 }))
  return t
}

export async function opus(m) {
  const S = m.size, at = (t) => resizeTex(t, Math.round((t.w * (W / S)) / t.ppm))
  const [wh, po, ve, gi, gr, ro] = [await marble({ size: 2.4 }), await porphyry({ size: 1.2 }), await verde({ size: 2 }), await giallo({ size: 2 }), await proconnesian({ size: 2.4 }), await rosso({ size: 2 })].map(at)
  const WHITE = 0, PORPHYRY = 1, VERDE = 2, GIALLO = 3, GREY = 4, ROSSO = 5
  const tau = 2 * Math.PI, cell = S / 24
  // Tangent rotae on a square lattice: large ones at the centre and corners, small ones between, triangles in the gaps.
  const piece = (x, y) => {
    x = mod(x, S); y = mod(y, S)
    const near = (cx, cy) => { const dx = mod(x - cx + S / 2, S) - S / 2, dy = mod(y - cy + S / 2, S) - S / 2; return [Math.hypot(dx, dy), mod(Math.atan2(dy, dx), tau)] }
    for (const [n, cx, cy] of [[0, 0, 0], [1, S / 2, S / 2]]) {
      const [r, a] = near(cx, cy)
      if (r > 0.66) continue
      const seg = (k, off = 0) => Math.floor(mod(a / tau + off / k, 1) * k), fr = (k, off = 0) => mod((a / tau) * k + off, 1)
      if (r > 0.588) return [`A${n}b${seg(14, 0.5 * n)}`, GREY]
      if (r > 0.505) { const u = (r - 0.505) / 0.083, f = Math.abs(fr(30) - 0.5) * 2; return f < 1 - u ? [`A${n}t${seg(30)}`, n ? GIALLO : PORPHYRY] : [`A${n}u${seg(30, 0.5)}`, n ? VERDE : WHITE] }
      if (r > 0.482) return [`A${n}f${seg(18)}`, WHITE]
      if (r > 0.318) { const f = fr(12), bar = 0.012 / (tau * r / 12); return f < bar || f > 1 - bar ? [`A${n}r${seg(12, 0.5)}`, WHITE] : [`A${n}p${seg(12)}`, seg(12) % 2 ? (n ? PORPHYRY : VERDE) : (n ? WHITE : GIALLO)] }
      if (r > 0.296) return [`A${n}g${seg(10)}`, WHITE]
      return [`A${n}`, n ? VERDE : PORPHYRY]
    }
    for (const [n, cx, cy] of [[0, S / 2, 0], [1, 0, S / 2]]) {
      const [r, a] = near(cx, cy)
      if (r > 0.34) continue
      const seg = (k) => Math.floor((a / tau) * k)
      if (r > 0.275) return [`B${n}b${seg(8)}`, WHITE]
      if (r > 0.25) return [`B${n}f${seg(12)}`, n ? PORPHYRY : VERDE]
      return [`B${n}`, n ? GIALLO : ROSSO]
    }
    const i = Math.floor(x / cell), j = Math.floor(y / cell), u = x / cell - i, v = y / cell - j, up = (i + j) % 2 ? u + v < 1 : u > v
    return [`T${i},${j},${up}`, up ? WHITE : [VERDE, PORPHYRY, VERDE, GIALLO][(i + 2 * j) % 4]]
  }
  return inlay(S, piece, [wh, po, ve, gi, gr, ro], { seed: 401, r: 0.32 })
}

/** Big Proconnesian slabs, sawn from the same blocks so that neighbours mirror each other, worn by centuries of feet. */
export async function marblefloor(m) {
  const S = m.size, ppm = W / S, R = rng(411), at = (t) => resizeTex(t, Math.round((t.w * ppm) / t.ppm))
  const grey = at(await proconnesian({ size: 2.4 })), greyT = turn(grey), white = at(await marble({ size: 2.4 })), blocks = [], heights = [0.96, 1.12, 0.86, 1.06]
  for (const s of [grey, greyT, white]) s.ppm = ppm
  let y = 0
  for (const h of heights) {
    const lens = []
    let sum = 0
    while (sum < S - 0.6) { const l = R.range(1.05, 1.95); lens.push(l); sum += l }
    let x = R() * S, u = R.int(9999), v = R.int(9999), flip = false, skin = grey
    for (const l0 of lens) {
      const l = (l0 * S) / sum, f = R(), tone = R.range(0.84, 1.08), warm = R.gauss() * 0.02
      if (R() < 0.55) { skin = R() < 0.62 ? greyT : R() < 0.6 ? white : grey; u = R.int(9999); v = R.int(9999) } // otherwise the next slice of the same block, mirrored
      flip = !flip
      blocks.push({ x: x + l / 2, y: y + h / 2, hw: l / 2 - 0.0016, hh: h / 2 - 0.0016, skin, u, v, flip, lift: R.gauss() * 0.0011, tx: R.gauss() * 0.0012, ty: R.gauss() * 0.0012, tint: [tone * (1 + warm), tone, tone * (1 - warm)], dr: R.gauss() * 0.03, round: 0.003, wear: 0.003, drop: 0.0014, chip: R.range(1.5, 2.4) })
      x += l
    }
    y += h
  }
  const mortar = tex(W, W, ppm, { a: [0.17, 0.145, 0.11], r: 0.92 })
  const t = masonry(S, blocks, mortar, { bed: { level: -0.0028, bulge: 0, noise: 0.0003 }, seed: 421, warp: 0.0012, wobble: 0.0006, grime: 0.35, margin: 0.01 })
  const dirt = fbm(W, W, 4, { oct: 8, seed: 431, gain: 0.62 }), path = fbm(W, W, 2, { oct: 4, seed: 432 }), crack = cracks(W, W, 4, { seed: 433, width: 1.5, open: -0.2 }), z = new Float32Array(W * W)
  for (let i = 0; i < dirt.length; i++) {
    const b = blocks[t.ID[i]], cracked = b && (t.ID[i] * 7) % 5 === 1 ? crack[i] : 0, stain = smooth(0.4, 2.2, dirt[i])
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(t.a[i * 3 + c] * (1 - stain * [0.2, 0.24, 0.31][c]) * (1 - 0.5 * cracked) * (0.93 + 0.04 * path[i]), 0.03, 0.82)
    t.r[i] = clamp(t.r[i] - 0.1 - 0.05 * path[i] + 0.16 * stain + 0.3 * cracked, 0.14, 0.95)
    z[i] = path[i] * 0.0012 - cracked * 0.0009
  }
  return addHeight(t, blur(z, W, W, 0.6))
}
