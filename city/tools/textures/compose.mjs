// Constructions assembled from scans: masonry, roofs, metals, worn plaster.
import { load, repeat, flatten, grade, rough, relief, fbm, addHeight, map, mean, meanRgb, clamp, mix, smooth, mod, rng, tex, tileCrop, quilt, resizeTex, blur, occlusion, multiplyAO, over, clone, lum, sdRect, quantiles, stats, cracks } from './lib.mjs'

const W = 2048

/** Positions (pixels) in a skin where a w × h rectangle holds no joint. `bad(i)` marks joint pixels. */
export function clean(skin, w, h, bad, { max = 0.01, step = 6, want = 60, seed = 1 } = {}) {
  const S = new Int32Array((skin.w * 2 + 1) * (skin.h * 2 + 1)), Q = skin.w * 2 + 1
  for (let y = 0; y < skin.h * 2; y++) { let r = 0; for (let x = 0; x < skin.w * 2; x++) { r += bad((y % skin.h) * skin.w + (x % skin.w)) ? 1 : 0; S[(y + 1) * Q + x + 1] = S[y * Q + x + 1] + r } }
  const c = []
  for (let y = 0; y < skin.h; y += step) for (let x = 0; x < skin.w; x += step) c.push([(S[(y + h) * Q + x + w] - S[y * Q + x + w] - S[(y + h) * Q + x] + S[y * Q + x]) / (w * h), x, y])
  c.sort((a, b) => a[0] - b[0])
  const out = []
  for (const [e, x, y] of c) {
    if (out.length >= want || (e > max && out.length >= 8)) break
    if (out.every((o) => Math.max(Math.abs(o.x - x) / w, Math.abs(o.y - y) / h) > 0.45)) out.push({ x, y, e })
  }
  return out
}

/**
 * Lay blocks in mortar on a torus. Lengths in metres, y down the image.
 * block: { x, y, hw, hh, skin, u, v (skin pixel at the block's centre), flip, lift, tx, ty (tilt), tint, dr, round, wear, chip }
 * mortar: Tex of the full tile. bed: { level, bulge, noise } height of the mortar relative to the block faces.
 */
export function masonry(size, blocks, mortar, { bed, warp = 0.003, wobble = 0.0015, margin = 0.04, grime = 0.35, seed = 1, sharp = 1 } = {}) {
  const N = W * W, ppm = W / size, t = tex(W, W, ppm), D = new Float32Array(N).fill(-1), ID = new Int32Array(N).fill(-1)
  const cells = Math.round(size * 2.5)
  const wx = fbm(W, W, cells, { oct: 3, seed: seed + 1 }), wy = fbm(W, W, cells, { oct: 3, seed: seed + 2 })
  const e1 = fbm(W, W, Math.round(size * 34), { oct: 4, seed: seed + 3, gain: 0.7 }), chip = fbm(W, W, Math.round(size * 13), { oct: 5, seed: seed + 4, gain: 0.6 })
  const X = new Float32Array(N), Y = new Float32Array(N)
  blocks.forEach((b, k) => {
    const mx = b.hw + margin, my = b.hh + margin
    for (let y = Math.floor((b.y - my) * ppm); y <= (b.y + my) * ppm; y++) for (let x = Math.floor((b.x - mx) * ppm); x <= (b.x + mx) * ppm; x++) {
      const i = mod(y, W) * W + mod(x, W), px = (x + 0.5) / ppm - b.x + wx[i] * warp, py = (y + 0.5) / ppm - b.y + wy[i] * warp
      let d = (b.sd ? b.sd(px, py) : sdRect(px, py, b.hw, b.hh, b.round ?? 0.006)) + e1[i] * wobble
      const c = chip[i] - (b.chip ?? 1.5)
      if (c > 0) d -= c * 0.012
      if (d > D[i]) { D[i] = d; ID[i] = k; X[i] = px; Y[i] = py }
    }
  })
  const macro = new Float32Array(N), pw = (0.75 / ppm) * sharp
  const mn = fbm(W, W, Math.round(size * 9), { oct: 6, seed: seed + 5, gain: 0.62 })
  for (let i = 0; i < N; i++) {
    const d = D[i], b = blocks[ID[i]]
    // Mortar: full in the middle of the bed, washed out towards the brick, uneven where the trowel pressed it.
    const out = Math.min(margin, Math.max(0, -d))
    const zm = bed.level + bed.bulge * (1 - Math.exp(-out / 0.007)) + mn[i] * bed.noise - Math.max(0, d) * 0.35
    let w = 0, zb = 0
    if (d > -2 * pw && b) {
      zb = (b.lift ?? 0) + X[i] * (b.tx ?? 0) + Y[i] * (b.ty ?? 0) - (b.drop ?? 0.004) * Math.exp(-Math.max(0, d) / (b.wear ?? 0.004))
      w = smooth(-pw, pw, d) * (d < 0.012 ? smooth(-0.0005, 0.0005, zb - zm) : 1)
    }
    const M = mortar
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = M.a[i * 3 + c]
    t.r[i] = M.r[i]; t.sx[i] = M.sx[i]; t.sy[i] = M.sy[i]; t.o[i] = M.o[i]; t.z[i] = M.z[i]
    if (w > 0) {
      const s = b.skin, sx = Math.round(b.u + (b.flip ? -1 : 1) * X[i] * s.ppm), sy = Math.round(b.v + Y[i] * s.ppm), j = mod(sy, s.h) * s.w + mod(sx, s.w), q = b.tint
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], s.a[j * 3 + c] * (q ? q[c] : 1), w)
      t.r[i] = mix(t.r[i], clamp(s.r[j] + (b.dr ?? 0)), w); t.sx[i] = mix(t.sx[i], b.flip ? -s.sx[j] : s.sx[j], w); t.sy[i] = mix(t.sy[i], s.sy[j], w); t.o[i] = mix(t.o[i], s.o[j], w); t.z[i] = mix(t.z[i], s.z[j], w)
    }
    macro[i] = mix(zm, zb, w)
    if (grime) { const g = 1 - grime * Math.exp(-((d / 0.0028) ** 2)); for (let c = 0; c < 3; c++) t.a[i * 3 + c] *= g }
  }
  const soft = blur(macro, W, W, 0.7)
  addHeight(t, soft)
  multiplyAO(t, occlusion(t.z, W, W, ppm))
  return Object.assign(t, { D, ID, macro })
}

// ---- brick ------------------------------------------------------------------------------------------------------------
/** Skins of weathered brick at `ppm`, enlarged so that a 22 cm modern brick covers a 37 cm Byzantine one. */
async function brickSkins(ppm, len, high) {
  const out = []
  for (const [name, scale, to] of [['castle_brick_02_red', 1.75, [0.335, 0.152, 0.088]], ['large_red_bricks', 0.98, [0.37, 0.175, 0.1]]]) {
    const s0 = await load(name), s = resizeTex(s0, Math.round((s0.w / s0.ppm) * scale * ppm))
    s.ppm = ppm
    relief(s, 0.75)
    const cut = quantiles(s.z, [0.33])[0], z = blur(s.z, s.w, s.h, 2)
    const a = blur(s.a, s.w, s.h, 2, 3)
    const bad = (i) => z[i] < cut || a[i * 3] / a[i * 3 + 1] < 1.45
    const spots = clean(s, Math.round(len * ppm), Math.round(high * ppm), bad, { max: 0.015, want: 90 })
    grade(s, to, { contrast: 0.85, sat: 0.85 })
    rough(s, 0.86, 0.6)
    out.push({ s, spots })
  }
  return out
}

/** Lime mortar with crushed brick and river sand: pale, faintly pink, coarse. */
export async function mortarBed(ppm, seed = 1, to = [0.48, 0.388, 0.3]) {
  const s = await load('medieval_wall_01', { ppm }), t = quilt(s, W, W, { patch: 0.6, overlap: 0.2, seed, tries: 30 })
  flatten(t, 0.06, 0.75)
  relief(t, 0.55)
  grade(t, to, { contrast: 0.75, sat: 0.55 })
  // Aggregate: brick crumbs, grey and white grit.
  const R = rng(seed + 77), n = Math.round(((W / ppm) ** 2) * 5200), z = new Float32Array(W * W)
  const kinds = [[0.36, 0.15, 0.09], [0.4, 0.2, 0.12], [0.22, 0.2, 0.18], [0.62, 0.58, 0.5], [0.13, 0.115, 0.1]]
  for (let k = 0; k < n; k++) {
    const r = (0.0008 + 0.0034 * R() ** 4) * ppm, x = R() * W, y = R() * W, c = kinds[Math.min(4, Math.floor(R() ** 1.4 * 5))], a = R() * 6.28, e = R.range(0.55, 1), hide = R.range(0.3, 0.9), ca = Math.cos(a), sa = Math.sin(a)
    if (r < 0.45) continue
    for (let v = -Math.ceil(r); v <= r; v++) for (let u = -Math.ceil(r); u <= r; u++) {
      const p = u * ca + v * sa, q = (-u * sa + v * ca) / e, d = 1 - Math.max(Math.hypot(p, q), Math.abs(p) * 0.8 + Math.abs(q) * 0.55) / r
      if (d <= 0) continue
      const i = mod(Math.round(y + v), W) * W + mod(Math.round(x + u), W), m = Math.min(1, d * 3 * Math.min(1, r)) * hide
      for (let c3 = 0; c3 < 3; c3++) t.a[i * 3 + c3] = mix(t.a[i * 3 + c3], c[c3], m)
      z[i] = Math.max(z[i], (r / ppm) * 0.35 * Math.min(1, d * 2.5))
    }
  }
  addHeight(t, blur(z, W, W, 0.6))
  return rough(t, 0.93, 0.5)
}

/** Rows of bricks for a wall `size` wide; y0..y1 in metres. */
function courses(size, y0, y1, count, skins, R, { len = 0.355, lift = 0 } = {}) {
  const out = [], pitch = (y1 - y0) / count
  for (let c = 0; c < count; c++) {
    const joint = R.range(0.022, 0.034), lens = []
    let sum = 0
    while (sum < size - len * 0.5) { const l = R() < 0.2 ? R.range(0.15, 0.24) : R.range(len - 0.035, len + 0.022); lens.push(l); sum += l + joint }
    const k = (size - lens.length * joint) / (sum - lens.length * joint) // stretch the row to close it
    let x = R() * size
    for (const l0 of lens) {
      const l = l0 * k, th = R.range(0.0385, 0.0465), q = R.pick(R() < 0.62 ? [skins[0]] : [skins[1]]), s = R.pick(q.spots)
      const f = R(), v = 0.8 + 0.42 * R(), tint = f < 0.12 ? [v * 0.62, v * 0.52, v * 0.55] : f < 0.3 ? [v * 1.18, v * 1.42, v * 1.5] : f < 0.45 ? [v * 1.12, v * 1.12, v * 1.02] : [v, v * R.range(0.92, 1.12), v * R.range(0.9, 1.15)]
      const back = R() < 0.14 ? -R.range(0.004, 0.012) : -R.range(0, 0.0035) // some bricks have weathered back
      out.push({ x: x + l / 2, y: y0 + (c + 0.5) * pitch + R.gauss() * 0.0018, hw: l / 2, hh: th / 2, skin: q.s, u: s.x + (l / 2) * q.s.ppm + R.range(0, Math.max(0, 0.37 - l)) * q.s.ppm, v: s.y + 0.0245 * q.s.ppm, flip: R() < 0.5, lift: lift + back, tx: R.gauss() * 0.006, ty: R.gauss() * 0.02, tint, round: R.range(0.004, 0.009), wear: R.range(0.0025, 0.006), drop: R.range(0.002, 0.006), chip: R.range(1.1, 2) })
      x += l + joint
    }
  }
  return out
}
const flipFix = (b) => { for (const k of b) if (k.flip) k.u = k.u } // blocks are cut around their centre, so mirroring needs no shift

export async function brickwork(size, count, seed) {
  const ppm = W / size, skins = await brickSkins(ppm, 0.37, 0.047), R = rng(seed)
  const b = courses(size, 0, size, count, skins, R)
  flipFix(b)
  return masonry(size, b, await mortarBed(ppm, seed), { bed: { level: -0.0045, bulge: 0.0058, noise: 0.0011 }, seed, warp: 0.0028, wobble: 0.0011, grime: 0.32 })
}
export const brick = (m) => brickwork(m.size, 21, 11)

// ---- ashlar -----------------------------------------------------------------------------------------------------------
/** Block faces in medieval_blocks_03, as fractions of the scan: x, y, width, height. */
const FACES = [[150, 12, 320, 190], [494, 12, 296, 190], [803, 10, 340, 194], [52, 217, 228, 190], [298, 217, 372, 190], [692, 217, 162, 190], [875, 217, 178, 190], [27, 424, 352, 194], [394, 424, 184, 194], [598, 424, 434, 196], [984, 636, 326, 190], [325, 636, 436, 190], [778, 636, 186, 190], [198, 841, 324, 176], [666, 841, 364, 178], [12, 841, 166, 176], [537, 841, 114, 176]].map((f) => f.map((v) => v / 1024))
/** The same for large_sandstone_blocks_01 (3 m, spotted with lichen) and sandstone_blocks_08 (3 m, smooth). */
const LICHEN = [[174, 50, 196, 148], [380, 50, 190, 148], [140, 206, 180, 158], [332, 206, 206, 158], [290, 376, 298, 148], [96, 536, 232, 124]].map((f) => f.map((v) => v / 640))
const SMOOTH = [[130, 8, 176, 114], [320, 8, 176, 114], [34, 134, 176, 116], [224, 134, 176, 116], [414, 134, 250, 116], [176, 262, 180, 118], [370, 262, 178, 118], [304, 392, 152, 114], [472, 392, 234, 114], [194, 518, 176, 114], [384, 518, 280, 114]].map((f) => f.map((v) => v / 640))
/** Dressed limestone. `pick(R, w, h)` returns the skin pixel at the centre of a joint-free w × h m area. */
async function stoneSkin(ppm, k = 1.22, name = 'medieval_blocks_03', faces = FACES, look = { to: [0.45, 0.395, 0.3], contrast: 0.85, sat: 0.75, relief: 0.72 }) {
  const s0 = await load(name), s = resizeTex(s0, Math.round((s0.w / s0.ppm) * k * ppm)), S = s.w / ppm, wide = [...faces].sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, 4)
  s.ppm = ppm
  flatten(s, 0.3, 0.35)
  grade(s, look.to, look)
  rough(s, 0.85, 0.7)
  if (look.relief) relief(s, look.relief)
  // Some scans are dark all over in their occlusion, which turned single stones black: the open face counts as open
  const open = Float32Array.from(s.o).sort()[Math.floor(s.o.length * 0.7)]
  if (open < 0.95) for (let i = 0; i < s.o.length; i++) s.o[i] = clamp(s.o[i] / open)
  s.pick = (R, w, h) => {
    const fit = faces.filter((f) => f[2] * S >= w && f[3] * S >= h), f = R.pick(fit.length ? fit : wide), at = (o, len, need) => (o + len / 2) * S + (R() - 0.5) * Math.max(0, len * S - need)
    return [Math.round(at(f[0], f[2], w) * ppm), Math.round(at(f[1], f[3], h) * ppm)]
  }
  return s
}
function stones(size, rows, skins, R, { min = 0.5, max = 0.95, joint = 0.01 }) {
  const out = []
  let y = 0
  for (const h of rows) {
    const lens = []
    let sum = 0
    while (sum < size - min * 0.6) { const l = R.range(min, max); lens.push(l); sum += l }
    const k = size / sum
    let x = R() * size
    for (const l0 of lens) {
      const l = l0 * k, j = joint * R.range(0.7, 1.5), v = R.range(0.86, 1.13), w = R.gauss() * 0.8, skin = skins[1] && R() < 0.34 ? skins[1] : skins[0], [u, vv] = skin.pick(R, l - j, h)
      out.push({ x: x + l / 2, y: y + h / 2, hw: (l - j) / 2, hh: (h - joint * R.range(0.8, 1.3)) / 2, skin, u, v: vv, flip: R() < 0.5, lift: R.gauss() * 0.0022, tx: R.gauss() * 0.004, ty: R.gauss() * 0.006, tint: [v * (1 + 0.03 * w), v, v * (1 - 0.06 * w)], dr: R.range(-0.05, 0.05), round: R.range(0.006, 0.018), wear: R.range(0.004, 0.012), drop: R.range(0.004, 0.011), chip: R.range(1, 1.9) })
      x += l
    }
    y += h
  }
  return out
}
export async function ashlar(m) {
  const ppm = W / m.size, R = rng(5), skin = [await stoneSkin(ppm), await stoneSkin(ppm, 1.05, 'large_sandstone_blocks_01', LICHEN, { to: [0.445, 0.394, 0.305], contrast: 0.62, sat: 0.36 })]
  const b = stones(m.size, [0.38, 0.42, 0.34, 0.4, 0.36, 0.41, 0.33, 0.36], skin, R, { min: 0.5, max: 0.95, joint: 0.009 })
  return masonry(m.size, b, await mortarBed(ppm, 3, [0.4, 0.355, 0.28]), { bed: { level: -0.008, bulge: 0.0015, noise: 0.0014 }, seed: 23, warp: 0.004, wobble: 0.0016, grime: 0.3, margin: 0.02 })
}
export async function bands(m) {
  const ppm = W / m.size, R = rng(9), skins = await brickSkins(ppm, 0.37, 0.047), st = [await stoneSkin(ppm, 0.98)]
  const band = 0.485, half = m.size / 2, a = half - band, out = []
  const put = (list, y) => out.push(...list.map((b) => ({ ...b, y: b.y + y })))
  put(courses(m.size, 0, band, 5, skins, R), 0)
  put(stones(m.size, [0.285, 0.265, 0.29, 0.275].map((h) => (h * a) / 1.115), st, R, { min: 0.3, max: 0.62, joint: 0.022 }), band)
  put(courses(m.size, 0, band, 5, skins, R), half)
  put(stones(m.size, [0.38, 0.35, 0.385].map((h) => (h * a) / 1.115), st, R, { min: 0.34, max: 0.68, joint: 0.022 }), half + band)
  return masonry(m.size, out, await mortarBed(ppm, 6), { bed: { level: -0.0055, bulge: 0.0055, noise: 0.0013 }, seed: 33, warp: 0.004, wobble: 0.0016, grime: 0.32 })
}

// ---- plaster ----------------------------------------------------------------------------------------------------------
/** Lime plaster on an outside wall: floated by hand, washed by rain, here and there a flake of the finish gone. */
export async function plaster(m, { flakes = 1, seed = 41 } = {}) {
  const ppm = W / m.size, t = quilt(await load('plastered_wall_03', { ppm }), W, W, { patch: 1.5, overlap: 0.6, seed: 3, tries: 60, apart: 0.6 }), old = repeat(await load('Plaster007', { size: m.size, ppm }), W)
  flatten(t, 0.35, 0.55)
  grade(t, [0.675, 0.632, 0.55], { contrast: 0.95, sat: 0.55 })
  relief(t, 1.1)
  const broad = fbm(W, W, 4, { oct: 3, seed }), hand = fbm(W, W, 22, { oct: 4, seed: seed + 1, gain: 0.6 }), rain = fbm(W, W, 26, { cellsY: 2, oct: 6, seed: seed + 2, gain: 0.62 }), n = fbm(W, W, 5, { oct: 8, seed: seed + 3, gain: 0.62 }), crack = cracks(W, W, 4, { seed: seed + 4, width: 1.5, open: 0.5 }), z = new Float32Array(W * W)
  for (let i = 0; i < W * W; i++) {
    const f = smooth(2.2, 2.34, n[i]) * flakes, c = crack[i], wash = 0.055 * rain[i] + 0.035 * n[(i + 700000) % n.length]
    for (let k = 0; k < 3; k++) t.a[i * 3 + k] = clamp(mix(t.a[i * 3 + k] * (1 + wash * [0.9, 1, 1.2][k]), [0.53, 0.465, 0.37][k] * (1 + 0.1 * hand[i]), f) * (1 - 0.4 * c), 0.05, 0.84)
    // The older coat below lends its pitted surface to the flaked spots.
    t.sx[i] = mix(t.sx[i] + old.sx[i] * 0.25, old.sx[i] * 1.2, f); t.sy[i] = mix(t.sy[i] + old.sy[i] * 0.25, old.sy[i] * 1.2, f)
    z[i] = broad[i] * 0.0028 + hand[i] * 0.00045 - 0.0024 * f - 0.0011 * c
  }
  addHeight(t, blur(z, W, W, 0.7))
  multiplyAO(t, occlusion(z, W, W, ppm, { radii: [0.004, 0.012], strength: 0.9 }))
  return rough(t, 0.9, 0.5)
}
export async function plasterWorn(m) {
  const ppm = W / m.size, wall = await brickwork(m.size, 31, 71), p = await plaster(m, { flakes: 0.6, seed: 61 })
  grade(p, [0.62, 0.565, 0.47], { contrast: 1.2 })
  const big = fbm(W, W, 3, { oct: 8, seed: 77, gain: 0.47 }), fine = fbm(W, W, 60, { oct: 4, seed: 78 })
  const f = new Float32Array(W * W), macro = new Float32Array(W * W)
  for (let i = 0; i < f.length; i++) f[i] = big[i] + fine[i] * 0.05 + 0.62 // > 0 keeps its plaster
  // Two coats: the finish has flaked further back than the rough coat under it.
  const g = blur(f, W, W, 1), slope = 0.055
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    const gx = g[y * W + ((x + 2) % W)] - g[y * W + mod(x - 2, W)], gy = g[((y + 2) % W) * W + x] - g[mod(y - 2, W) * W + x]
    const d = g[i] / Math.max(0.004, Math.hypot(gx, gy) / 4) / ppm // rough distance from the break, metres
    const coat = smooth(-0.0008, 0.0008, d), top = smooth(-0.0008, 0.0008, d - 0.012 - 0.01 * fine[(i + 5000) % f.length])
    const dust = 0.35 * smooth(0.12, 0, -d) * (d < 0 ? 1 : 0) // lime left on the bricks
    for (let c = 0; c < 3; c++) {
      const k = i * 3 + c, under = mix(wall.a[k], [0.5, 0.45, 0.37][c], dust), base = p.a[k] * [0.8, 0.77, 0.72][c]
      wall.a[k] = mix(under, mix(base, p.a[k], top), coat) * (1 - 0.14 * Math.exp(-((d / 0.004) ** 2)))
    }
    wall.r[i] = mix(wall.r[i], p.r[i], coat); wall.sx[i] = mix(wall.sx[i], p.sx[i] * mix(1.8, 1, top), coat); wall.sy[i] = mix(wall.sy[i], p.sy[i] * mix(1.8, 1, top), coat); wall.o[i] = mix(wall.o[i], p.o[i], coat)
    const zp = 0.013 + 0.004 * top + 0.002 * big[(i + 90000) % f.length] * coat
    macro[i] = zp * coat
    wall.z[i] *= 1 - coat
  }
  addHeight(wall, blur(macro, W, W, 0.7))
  multiplyAO(wall, occlusion(macro, W, W, ppm, { radii: [0.004, 0.012, 0.03], strength: 1 }))
  return wall
}
export async function fresco(m) {
  const ppm = W / m.size, t = await plaster(m, { flakes: 0.35, seed: 85 })
  grade(t, [0.63, 0.59, 0.51], { contrast: 0.9 })
  relief(t, 0.7)
  const wash = await load('red_plaster_weathered', { size: m.size, ppm })
  flatten(wash, 0.6, 0.4)
  const wm = meanRgb(wash), n1 = fbm(W, W, 3, { oct: 6, seed: 81, gain: 0.6 }), n2 = fbm(W, W, 9, { oct: 7, seed: 82, gain: 0.72 }), crack = cracks(W, W, 5, { seed: 83, width: 1.5, open: 0.2 }), z = new Float32Array(W * W)
  for (let i = 0; i < n1.length; i++) {
    // Pigment layer: thin, brushed, abraded to the lime in patches. Kept pale and neutral, the vertex tint gives the colour.
    const w = lum(wash.a[i * 3] / wm[0], wash.a[i * 3 + 1] / wm[1], wash.a[i * 3 + 2] / wm[2]), loss = smooth(1.15, 1.6, n2[i] + 0.35 * n1[i]), fade = 0.8 + 0.09 * n1[i], c = crack[i]
    for (let k = 0; k < 3; k++) t.a[i * 3 + k] = mix(t.a[i * 3 + k] * fade * mix(1, w, 0.55) * [1, 0.965, 0.9][k], [0.71, 0.67, 0.59][k], loss * 0.85) * (1 - 0.45 * c)
    t.r[i] = mix(0.74, 0.9, loss)
    z[i] = -0.0007 * loss - 0.0012 * c + 0.0012 * n1[i]
  }
  addHeight(t, blur(z, W, W, 0.8))
  return t
}

// ---- floors -----------------------------------------------------------------------------------------------------------
/** Street slabs: rows that wander, joints that lean, edges rounded by hooves and wheels, earth in the gaps. */
export async function paving(m) {
  const S = m.size, ppm = W / S, R = rng(131), tau = 2 * Math.PI
  const smoothStone = await stoneSkin(ppm, 1.55, 'sandstone_blocks_08', SMOOTH, { to: [0.35, 0.318, 0.258], contrast: 1.7, sat: 0.5 })
  const grey = await load('plastered_wall_03', { ppm }), worn = await load('Rock054', { ppm }), marble = await load('Marble012', { ppm, flat: true })
  grade(flatten(grey, 0.5, 0.3), [0.31, 0.29, 0.252], { contrast: 1.6, sat: 0.5 }); relief(grey, 1.6)
  grade(flatten(worn, 0.3, 0.4), [0.36, 0.325, 0.262], { contrast: 1.6, sat: 0.35 }); relief(worn, 0.8)
  grade(marble, [0.47, 0.455, 0.42], { contrast: 0.9, sat: 0.4 })
  const heights = [0.78, 0.62, 0.92, 0.68], blocks = []
  const line = () => { const p = [4, 8, 12, 20].map((k) => [k, R.gauss() * 0.011 / (k / 4) ** 0.6, R() * tau]); /* repeats every quarter, so that the shader may slide courses by quarters */  return (x) => p.reduce((s, [k, a, o]) => s + a * Math.sin((x / S) * k * tau + o), 0) }
  const edges = heights.map(line)
  let y = 0
  heights.forEach((h, r) => {
    const top = edges[r], bot = edges[(r + 1) % heights.length], y0 = y, lens = []
    let sum = 0
    while (sum < S - 0.45) { const l = R.range(0.62, 1.38); lens.push(l); sum += l }
    const cuts = lens.map(() => R.gauss() * 0.11) // lean of each upright joint
    let x = R() * S
    lens.forEach((l0, k) => {
      const l = (l0 * S) / sum, bx = x + l / 2, by = y0 + h / 2, sl = cuts[k], sr = cuts[(k + 1) % lens.length], f = R(), skin = f < 0.42 ? smoothStone : f < 0.72 ? grey : f < 0.9 ? worn : marble, v = R.range(0.8, 1.16), w = R.gauss() * 0.03
      const gap = R.range(0.005, 0.011), rnd = R.range(0.03, 0.07)
      const one = (lo, hi) => {
        const [u, vv] = skin.pick ? skin.pick(R, l, h) : [R.int(9999), R.int(9999)]
        blocks.push({ x: bx, y: by, hw: l / 2 + 0.16, hh: h / 2 + 0.08, skin, u, v: vv, flip: R() < 0.5, lift: R.gauss() * 0.0035, tx: R.gauss() * 0.006, ty: R.gauss() * 0.006, tint: [v * (1 + w), v, v * (1 - w)], dr: -0.36 + R.gauss() * 0.05, wear: R.range(0.012, 0.026), drop: R.range(0.009, 0.017), chip: R.range(1, 1.7),
          sd: (px, py) => {
            const a = [py + h / 2 - top(px + bx), h / 2 - py + bot(px + bx), px + l / 2 - sl * (py / h), l / 2 - px + sr * (py / h)]
            if (lo !== null) a.push(py - lo - 0.1 * px * lo); if (hi !== null) a.push(hi + 0.1 * px * hi - py)
            // rounded corners: soft minimum of the edge distances
            let s = 0
            for (const d of a) s += Math.exp(-d / (rnd * 0.3))
            return -Math.log(s) * rnd * 0.3 - gap
          } })
      }
      if (h > 0.75 && l < 0.95 && R() < 0.6) { const c = R.gauss() * 0.08 || 0.01; one(null, c); one(c, null) } else one(null, null)
      x += l
    })
    y += h
  })
  const earth = quilt(await load('dirt_floor', { ppm }), W, W, { patch: 1, overlap: 0.3, seed: 5, tries: 20 })
  grade(earth, [0.17, 0.138, 0.098], { contrast: 1.2, sat: 0.8 }); relief(earth, 1.4)
  const t = masonry(S, blocks, earth, { bed: { level: -0.0145, bulge: 0.001, noise: 0.0022 }, seed: 141, warp: 0.004, wobble: 0.0022, grime: 0.25, margin: 0.03 })
  // Traffic: hollows polished, hair cracks, dust settling where nobody treads.
  const n = fbm(W, W, 4, { oct: 7, seed: 151, gain: 0.6 }), hollow = fbm(W, W, 6, { oct: 3, seed: 152 }), pit = fbm(W, W, 120, { oct: 4, seed: 153, gain: 0.75 }), crack = cracks(W, W, 4, { seed: 154, width: 2.2, open: 0 }), z = new Float32Array(W * W)
  for (let i = 0; i < W * W; i++) {
    const stone = smooth(0.002, 0.014, t.D[i]), inner = smooth(0.01, 0.12, t.D[i]), dust = smooth(0.2, 2, n[i]) * 0.5 + 0.35 * (1 - inner), c = (t.ID[i] * 5) % 7 < 3 ? crack[i] * stone : 0, p = smooth(1.5, 2.6, pit[i] + 0.4 * n[i]) * stone
    for (let k = 0; k < 3; k++) t.a[i * 3 + k] = clamp(mix(t.a[i * 3 + k], [0.235, 0.198, 0.146][k], dust * 0.5) * (1 - 0.45 * c) * (1 - 0.3 * p), 0.02, 0.7)
    t.r[i] = clamp(mix(0.93, t.r[i] + 0.3 * dust + 0.2 * p - 0.05 * inner, stone), 0.24, 0.96)
    z[i] = stone * (hollow[i] * 0.0025 - inner * 0.003) - c * 0.002 - p * 0.0009
  }
  return addHeight(t, blur(z, W, W, 0.7))
}

// ---- roofs ------------------------------------------------------------------------------------------------------------
export async function rooftile(m) {
  // The published width gives covers 11 cm across; real ones are about twice that, so the scan is read as 5 m wide.
  const s = await load('clay_roof_tiles_02', { size: 4.8, ppm: W / m.size })
  const t = tileCrop(s, W, W, { overlap: 0.4, tries: 300, seed: 3, heightWeight: 1.5 })
  flatten(t, 0.8, 0.4)
  return rough(grade(t, [0.3, 0.145, 0.082], { contrast: 0.9, sat: 0.72 }), 0.86, 0.6)
}
export async function lead(m) {
  const ppm = W / m.size, t = repeat(await load('Metal014', { size: m.size, ppm }), W)
  flatten(t, 0.4, 0.4)
  grade(t, [0.3, 0.305, 0.3], { contrast: 1.1, sat: 0.35 })
  relief(t, 0.6)
  rough(t, 0.62, 0.8, 0.35)
  const n = fbm(W, W, 5, { oct: 4, seed: 91 }), dents = fbm(W, W, 11, { oct: 3, seed: 92 }), streak = fbm(W, W, 40, { cellsY: 2, oct: 5, seed: 93, gain: 0.6 }), z = new Float32Array(W * W), dark = new Float32Array(W * W)
  const R = rng(94), sheets = 4, w = m.size / sheets, laps = Array.from({ length: sheets }, () => { const a = R() * m.size; return [a, a + m.size / 2 + R.range(-0.08, 0.08)] }), jog = Array.from({ length: sheets }, () => R.range(-0.006, 0.006))
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, X = (x + 0.5) / ppm + n[i] * 0.0025, Y = (y + 0.5) / ppm + n[(i + 777) % n.length] * 0.004
    const s = Math.round(X / w), dx = X - s * w - jog[mod(s, sheets)] // distance to the nearest roll
    const r = 0.021 * (1 + 0.06 * n[(i + 40000) % n.length]), roll = Math.abs(dx) < r ? Math.sqrt(1 - (dx / r) ** 2) : 0
    const skirt = Math.exp(-Math.max(0, Math.abs(dx) - r) / 0.012)
    z[i] = 0.024 * roll ** 0.8 + 0.0035 * skirt + dents[i] * 0.0016 * (1 - skirt)
    const cell = mod(Math.floor(X / w), sheets)
    for (const l of laps[cell]) { let d = mod(Y - l + m.size / 2, m.size) - m.size / 2; if (roll) d = 9; z[i] += 0.0035 * smooth(0.0012, -0.0012, d) * smooth(-0.25, -0.02, d); dark[i] += 0.5 * Math.exp(-((d / 0.004) ** 2)) + 0.16 * smooth(0.18, 0, d) * smooth(-0.002, 0.002, d) }
    dark[i] += 0.55 * Math.exp(-(((Math.abs(dx) - r) / 0.005) ** 2))
    const st = 1 + 0.1 * streak[i] - Math.min(0.6, dark[i])
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(t.a[i * 3 + c] * st * (1 + [0.015, 0, -0.02][c] * streak[i]) * (1 + 0.25 * roll ** 3), 0.05, 0.6)
    t.r[i] = clamp(t.r[i] + 0.05 * streak[i] - 0.12 * roll ** 4, 0.35, 0.9)
  }
  addHeight(t, blur(z, W, W, 0.8))
  return multiplyAO(t, occlusion(z, W, W, ppm, { radii: [0.008, 0.02, 0.05], strength: 0.8 }))
}

// ---- metals and clay ----------------------------------------------------------------------------------------------------
export async function bronze(m) {
  const t = repeat(await load('Metal022', { size: m.size, ppm: W / m.size }), W), n = fbm(W, W, 5, { oct: 6, seed: 101 })
  // The scan is steel with rust islands. The islands become verdigris, the steel becomes brown bronze.
  const redness = new Float32Array(W * W)
  for (let i = 0; i < n.length; i++) redness[i] = t.a[i * 3] / (t.a[i * 3 + 2] + 0.02)
  const [a, b] = quantiles(redness, [0.74, 0.97]), lm = lum(...meanRgb(t))
  const z = new Float32Array(W * W)
  for (let i = 0; i < n.length; i++) {
    const l = clamp(lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]) / lm, 0.35, 2), k = smooth(a, b, redness[i] + n[i] * 0.25 * (b - a)) * 0.55, film = smooth(0, 2.2, n[i]) * 0.3
    const metal = [0.4, 0.262, 0.128], patina = [0.13, 0.15, 0.1]
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(metal[c] * l ** 0.7, patina[c] * l ** 0.8, Math.max(k, film)), 0.01, 0.8)
    t.r[i] = mix(0.33 + (t.r[i] - 0.5) * 0.3, 0.72, Math.max(k, film * 0.6))
    z[i] = k * 0.00025
  }
  flatten(t, 0.2, 0.4)
  return addHeight(t, blur(z, W, W, 1))
}
export async function gilt(m) {
  const t = repeat(await load('Metal007', { size: m.size, ppm: W / m.size }), W), n = fbm(W, W, 6, { oct: 7, seed: 111, gain: 0.65 }), dents = fbm(W, W, 14, { oct: 4, seed: 112 }), fine = fbm(W, W, 90, { oct: 4, seed: 113, gain: 0.75 }), lm = lum(...meanRgb(t)), z = new Float32Array(W * W)
  const seam = (x) => Math.abs(mod(x, W / 12) - W / 24) / 3 // leaf was laid in squares of about 8 cm
  for (let i = 0; i < n.length; i++) {
    const l = clamp(lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]) / lm, 0.4, 1.6), worn = smooth(2.35, 3.0, n[i] + fine[i] * 0.32) * 0.75, leafEdge = 1 - 0.06 * Math.exp(-((seam(i % W) * seam(Math.floor(i / W) + 90)) ** 2)), dull = smooth(-0.5, 1.5, n[(i + 123456) % n.length])
    const leaf = [0.9, 0.58, 0.215], bole = [0.24, 0.085, 0.04]
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(leaf[c] * (0.55 + 0.45 * l) * (1 - 0.18 * dull) * leafEdge, bole[c], worn * 0.85), 0.02, 0.95)
    t.r[i] = clamp(mix(0.27 + 0.16 * dull + (t.r[i] - mean0) * 0.5, 0.62, worn), 0.16, 0.8)
    z[i] = dents[i] * 0.00035 - worn * 0.00012
  }
  return addHeight(t, blur(z, W, W, 0.8))
}
const mean0 = 0.2
/** Beaten plate: small hammer dents, fine scratches, a brownish film where nobody polishes. */
export async function silver(m) {
  const t = repeat(await load('Metal007', { size: m.size, ppm: W / m.size }), W), film = fbm(W, W, 5, { oct: 6, seed: 131, gain: 0.55 }), dents = fbm(W, W, 26, { oct: 2, seed: 132 }), z = new Float32Array(W * W), lm = lum(...meanRgb(t))
  for (let i = 0; i < z.length; i++) {
    const l = clamp(lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]) / lm, 0.6, 1.3), hollow = smooth(0.2, -1.6, dents[i]), dull = clamp(smooth(-0.6, 3.2, film[i]) * 0.45 + hollow * 0.2)
    const clean = [0.86, 0.855, 0.84], tarnish = [0.56, 0.53, 0.49]
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(clean[c], tarnish[c], dull) * (0.75 + 0.25 * l), 0.02, 0.95)
    t.r[i] = clamp(0.24 + 0.2 * dull + (t.r[i] - mean0) * 0.5, 0.14, 0.7)
    z[i] = dents[i] * 0.00028
  }
  return addHeight(t, blur(z, W, W, 1))
}
export async function terracotta(m) {
  const t = repeat(await load('red_plaster_weathered', { size: m.size, ppm: W / m.size }), W)
  flatten(t, 0.09, 0.6)
  relief(t, 0.55)
  grade(t, [0.37, 0.185, 0.105], { contrast: 0.8, sat: 0.8 })
  const wheel = fbm(W, W, 2, { cellsY: 30, oct: 2, seed: 121 })
  addHeight(t, wheel, 0.00009) // throwing rings
  return rough(t, 0.84, 0.5)
}
