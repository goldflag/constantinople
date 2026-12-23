// Aqueduct of Valens, finished in 373 to carry the water of Thrace over the valley between the fourth and the third hill.
// Local axes: +X along the bridge to the east (towards the nymphaeum on the Forum Tauri), origin near its middle, y = 0 at the valley road.
// Sources: Dalman, Der Valens-Aquädukt in Konstantinopel (1933); Mango, "The Water Supply of Constantinople" (1995); Crow, Bardill & Bayliss,
// The Water Supply of Byzantine Constantinople (2008); Müller-Wiener, Bildlexikon (1977), 273–7. Length about 970 m, piers 3.7 m, spans about 4.2 m, height up to 29 m.
// Around 1000 the bridge had last been rebuilt by Constantine V in 766; the brick arches and walled-up bays stand for his repairs, their places are conjecture.
// Also seen today: large dark blocks below, smaller light ones above. Conjecture: the mended patches, the lime crusts under leaks, workshops in and beside the arches.
import { M } from '../kit/materials.js'
import { PI, atan2, max, random } from '../kit/geom.js'
import { courses, noise1, noise2, pier, ring, string, weathered } from './forums/masonry.js'
import { geo, localGround, toLocal } from './forums/geo.js'
import { flight } from './forums/stoa.js'
import { plants, tidy } from './walls/parts.js'
import { castellum, crusts, sheds, sooty } from './forums/aqueduct-life.js'

const P = 7.9, W = 3.7, R = 2.1, B = P / 2 // pitch, pier width, arch radius, half bay
const DL = 8.2, DU = 7.7 // depth of the lower and the upper order
const CL = 0.57, CU = 0.45 // course heights
const MID = 16.5, TOP = 28.29, YL = MID - 0.35 - 2 * CL - 5 * CL, YU = MID + 15 * CU // tier floor, walkway, springings
const LOW = 0xbcb8af, UP = 0xe2ddd1 // the lower order is of darker stone
// Patches of brick or small stones set in where blocks had come loose
const patch = (seed, big, list = [[M.brick, 0xe2ccba], [M.rubble, 0xd6cbb8]]) => { const kind = list[seed % list.length]; return (x, y) => (noise2(x * 0.42 + seed, y * 0.4, seed) > big ? kind : null) }

/** One of the three rows of slabs over the channel: pieces of uneven length, some cracked across, none quite level. */
function slabs(g, r, s, v) {
  const w = 2.24, z0 = s * w - w / 2, z1 = z0 + w, open = v === 2 && s === 0 ? [0, P / 6] : null, xs = [-B]
  while (xs.at(-1) < B - 1.7) xs.push(xs.at(-1) + r.range(0.75, 1.6))
  xs.push(B)
  if (open) for (const x of open) { const i = xs.findIndex((q, j) => j && j < xs.length - 1 && Math.abs(q - x) < 0.4); if (i > 0) xs[i] = x; else xs.push(x) }
  xs.sort((a, b) => a - b)
  for (let i = 0; i + 1 < xs.length; i++) {
    let a = xs[i], b = xs[i + 1]
    if (b - a < 0.05 || (open && a < open[1] - 0.05 && b > open[0] + 0.05)) continue
    const tint = r.pick([0xccc8be, 0xb7b2a7, 0xd6d2c8, 0xc4bcad]), y = [0, 0, 0, 0].map(() => TOP - r() * 0.028), gap = [0, 0, 0, 0].map(() => r.range(0.004, 0.022))
    const c = [[a + gap[0], y[0], z1 - gap[1]], [b - gap[2], y[1], z1 - gap[1]], [b - gap[2], y[2], z0 + gap[3]], [a + gap[0], y[3], z0 + gap[3]]]
    const piece = (q) => { // chamfered on all sides, down to the dirt in the joints
      const m = q.reduce((t, p) => [t[0] + p[0] / q.length, 0, t[2] + p[2] / q.length], [0, 0, 0]), low = q.map((p) => [p[0] + Math.sign(p[0] - m[0]) * 0.012, TOP - 0.09, p[2] + Math.sign(p[2] - m[2]) * 0.012])
      g.use(M.limestone, tint).poly(q)
      g.use(M.limestone, tint, 0.9, 0.7)
      q.forEach((p, k) => { const j = (k + 1) % q.length; g.quad(low[k], low[j], q[j], p) })
    }
    if (r() < 0.22 && b - a > 0.9) {
      const u = a + (b - a) * r.range(0.3, 0.7), t = a + (b - a) * r.range(0.3, 0.7), e = 0.006
      piece([c[0], [u - e, y[0], c[0][2]], [t - e, y[3] - 0.01, c[3][2]], c[3]])
      piece([[u + e, y[1] - 0.012, c[1][2]], c[1], c[2], [t + e, y[2], c[2][2]]])
    } else piece(c)
  }
  const cut = open ? [[-B, open[0]], [open[1], B]] : [[-B, B]]
  for (const [a, b] of cut) g.use(M.soil, 0x9c9078, 0.8, 0.6).quad([a, TOP - 0.07, z1], [b, TOP - 0.07, z1], [b, TOP - 0.07, z0], [a, TOP - 0.07, z0])
}

export default function build(m, site) {
  const gnd = localGround(site), line = geo.aqueduct.map((p) => toLocal(site, p))
  const at = (x) => { let i = 0; while (i < line.length - 2 && line[i + 1][0] < x) i++; const [a, b] = [line[i], line[i + 1]], t = (x - a[0]) / (b[0] - a[0]); return { x, z: a[1] + (b[1] - a[1]) * t, yaw: atan2(-(b[1] - a[1]), b[0] - a[0]) } }
  const FAR = [52, 190, 700, 1e9]
  // ---------------------------------------------------------------- pieces: x = 0 is the middle of a pier or of an arch
  const impost = (g, y, w, d, level) => { g.use(M.limestone, 0xd4cfc4).box(0, y - 0.34, 0, w + 0.14, 0.17, d + 0.14, { bevel: level ? 0 : 0.025 }).box(0, y - 0.17, 0, w + 0.34, 0.17, d + 0.34, { bevel: level ? 0 : 0.03 }) }
  const plain = (g, w, h, d, y, tint) => g.use(M.ashlar, tint).box(0, y, 0, w, h, d, { skip: 'bottom' })
  for (let v = 0; v < 3; v++) {
    m.proto('low-pier-' + v, FAR.map((far, level) => ({ far, build: (g) => weathered(g, { seed: 10 + v, top: 0, run: 1, blotch: 0.14 }, () => {
      const r = random(100 + v)
      if (level < 2) pier(g, W, DL, 0, CL, 5, { level, tint: LOW, len: [0.95, 1.7], out: 0.045, rand: r, worn: 1, mend: v === 2 ? patch(5, 0.66) : null })
      else plain(g, W - 0.08, 5 * CL, DL - 0.08, 0, LOW)
    }) })), { shadow: 2 })
    m.proto('up-pier-' + v, FAR.map((far, level) => ({ far, build: (g) => weathered(g, { seed: 20 + v, top: 15 * CU, run: 4.5, lime: 0.35, dark: 0.55 }, () => {
      const r = random(200 + v)
      if (level < 2) { pier(g, W - 0.1, DU, 0, CU, 15, { level, tint: UP, len: [0.6, 1.15], out: 0.028, rand: r, worn: 0.8, mend: v ? patch(7 + v, 0.7) : null }); impost(g, 15 * CU, W - 0.1, DU, level) } else plain(g, W - 0.16, 15 * CU, DU - 0.06, 0, UP)
    }) })), { shadow: 2 })
    m.proto('low-arch-' + v, FAR.map((far, level) => ({ far, build: (g) => weathered(g, { seed: 30 + v, top: MID, run: 5, lime: 0.6, wet: (x, y, z) => (Math.abs(x) < R - 0.02 && y < YL + 2.1 ? 0.35 : 0) }, () => {
      const r = random(300 + v), o = { level, tint: LOW, len: [0.8, 1.5], out: 0.045, tooth: 0.4, arch: { y: YL, R: R + 0.71 }, rand: r, worn: 1, mend: v === 1 ? patch(12, 0.68) : null }
      if (level < 2) {
        for (const s of [0, PI]) g.at(0, 0, 0, s, () => { courses(g, -B, B, YL, CL, 7, DL / 2, o); string(g, -B, B, MID - 0.35, 0.35, DL / 2, 0.24, { level, rand: r }) })
        ring(g, YL, R, 0.75, DL, level ? 11 : 13, { level, tint: 0xc6c1b6, rand: r, worn: 1 })
        g.use(M.ashlar, 0xb4afa4, 1, 0.9).quad([-B, MID - 0.01, DL / 2], [B, MID - 0.01, DL / 2], [B, MID - 0.01, -DL / 2], [-B, MID - 0.01, -DL / 2])
      } else g.use(M.ashlar, LOW).at(-B, 0, DL / 2, 0, () => g.wall(P, YL, MID - YL, DL, [{ x: B, y: YL, w: 2 * R, h: 0.02, arch: 1 }], { seg: level > 2 ? 6 : 10, caps: false }))
    }) })), { shadow: 2 })
  }
  for (let v = 0; v < 4; v++) {
    const brick = v === 3, high = YU + 6 * CU + 2 * CU // underside of the cornice
    m.proto('up-arch-' + v, FAR.map((far, level) => ({ far, build: (g) => weathered(g, { seed: 40 + v * 3, top: high + 0.2, run: 6.5, lime: 0.95, dark: 0.8, moss: 0.45, wet: (x, y) => (Math.abs(x) < R - 0.02 && y < YU + 2.1 ? 0.4 : 0) }, () => {
      const r = random(400 + v), o = { level, tint: UP, len: [0.6, 1.2], out: 0.028, tooth: 0.3, arch: { y: YU, R: R + 0.56 }, rand: r, worn: 0.8, mend: v === 1 ? patch(21, 0.66) : v === 3 ? patch(23, 0.62, [[M.brick, 0xe8d0bc]]) : null }
      const y1 = high + 0.35, kerb = TOP + 0.55
      if (level < 2) {
        for (const s of [0, PI]) g.at(0, 0, 0, s, () => {
          courses(g, -B, B, YU, CU, 8, DU / 2, o)
          string(g, -B, B, high, 0.35, DU / 2, 0.3, { level, rand: r })
          courses(g, -B, B, y1, (kerb - 0.22 - y1) / 3, 3, DU / 2, { ...o, arch: null, tint: 0xcec9be })
          string(g, -B, B, kerb - 0.22, 0.22, DU / 2, 0.06, { level, rand: r, deep: 0.52, tint: 0xd6d2c8, lost: 0, back: true })
          g.use(M.limestone, 0xc8c4ba).quad([B, TOP, DU / 2 - 0.5], [-B, TOP, DU / 2 - 0.5], [-B, kerb - 0.2, DU / 2 - 0.5], [B, kerb - 0.2, DU / 2 - 0.5])
        })
        if (brick) {
          g.at(0, YU, 0, 0, () => { for (const s of [0, PI]) g.at(0, 0, 0, s, () => g.use(M.brick, 0xe8d0bc).shape([...Array.from({ length: 21 }, (_, i) => [2.7 * Math.cos((i / 20) * PI), 2.7 * Math.sin((i / 20) * PI)]), ...Array.from({ length: 21 }, (_, i) => [-R * Math.cos((i / 20) * PI), R * Math.sin((i / 20) * PI)])], [], (a, b) => [a, b, DU / 2 + 0.05])) })
          g.use(M.brick, 0xd8c0ac, 0.95, 0.85).barrel(0, YU, 0, R, DU + 0.1, { seg: 20 })
        } else ring(g, YU, R, 0.6, DU, level ? 11 : 15, { level, tint: 0xe4dfd4, rand: r, worn: 1 })
        // covering slabs of the channel, one of them lost over the running water
        const n = level ? 2 : 6, w = P / n
        if (!level) for (const s of [-1, 0, 1]) slabs(g, r, s, v)
        for (let i = 0; i < n; i++) {
          if (v === 2 && !level && i === 3) { g.use(M.wetstone, 0x46524c, 1).quad([-B + i * w, TOP - 0.7, 1.1], [-B + (i + 1) * w, TOP - 0.7, 1.1], [-B + (i + 1) * w, TOP - 0.7, -1.1], [-B + i * w, TOP - 0.7, -1.1]); g.use(M.opus, 0xc8a890).quad([-B + i * w, TOP - 0.7, -1.1], [-B + (i + 1) * w, TOP - 0.7, -1.1], [-B + (i + 1) * w, TOP, -1.1], [-B + i * w, TOP, -1.1]); for (const s of [-1, 1]) g.use(M.limestone, 0xccc8be).box(-B + (i + 0.5) * w, TOP - 0.2, s * 2.2, w - 0.01, 0.2, 2.2, { bevel: 0.02 }); continue }
          if (level) g.use(M.limestone, 0xccc8be).quad([-B + i * w, TOP, DU / 2 - 0.5], [-B + (i + 1) * w, TOP, DU / 2 - 0.5], [-B + (i + 1) * w, TOP, -DU / 2 + 0.5], [-B + i * w, TOP, -DU / 2 + 0.5])
        }
      } else {
        g.use(M.ashlar, UP).at(-B, 0, DU / 2, 0, () => g.wall(P, YU, kerb - YU, DU, [{ x: B, y: YU, w: 2 * R, h: 0.02, arch: 1 }], { seg: level > 2 ? 6 : 10, caps: false }))
        if (level < 3) for (const s of [-1, 1]) g.use(M.limestone, 0xc8c4ba).box(0, high, s * (DU / 2 + 0.12), P, 0.35, 0.3, { skip: 'left right' })
      }
    }) })), { shadow: 2 })
  }
  m.proto('impost', FAR.slice(1).map((far, level) => ({ far, build: (g) => impost(g, 0, W, DL, level) })), { shadow: 1 })
  // The road from the Philadelphion to the Plateia crosses askew, so it has an arch of 9 m with a small one on either side in place of three bays (conjecture).
  const YR = YL - 3 * CL, YS = YR - 5 * CL, RR = 4.5, RS = 1.15, SX = 8.85, ROAD = 17
  m.proto('road-arch', FAR.map((far, level) => ({ far, build: (g) => weathered(g, { seed: 77, top: MID, run: 5, lime: 0.6, wet: (x, y) => (Math.abs(x) < RR - 0.02 && y < YR + RR && y > YR ? 0.35 : 0) }, () => {
    const r = random(377), o = { level, tint: LOW, len: [1.1, 1.95], out: 0.045, rand: r, worn: 1 }
    if (level < 2) {
      for (const s of [-1, 1]) {
        g.at(s * 6.1, 0, 0, 0, () => impost(g, YS, 3.2, DL, level))
        g.at(s * SX, 0, 0, 0, () => ring(g, YS, RS, 0.45, DL, 9, { level, tint: 0xc6c1b6, rand: r, worn: 1 }))
        for (const f of [0, PI]) g.at(s * SX, 0, 0, f, () => { const inner = (f ? 1 : -1) * s > 0, x0 = inner ? -RS : RS - 5.5, x1 = inner ? 5.5 - RS : RS; courses(g, x0, x1, YS, CL, 5, DL / 2, { ...o, arch: { y: YS, R: RS + 0.41 }, arris: inner ? [false, true] : [true, false] }) })
        g.at(s * RR, 0, 0, (-s * PI) / 2, () => courses(g, -DL / 2, DL / 2, YS, CL, 5, 0, { ...o, arris: [true, true] }))
        g.at(s * 6.1, 0, 0, 0, () => { for (const f of [0, PI]) g.at(0, 0, 0, f, () => string(g, -1.75, 1.75, YR - 0.3, 0.3, DL / 2, 0.16, { level, rand: r, lost: 0 })) })
      }
      for (const f of [0, PI]) g.at(0, 0, 0, f, () => {
        courses(g, -10, 10, YR, CL, 3, DL / 2, { ...o, arch: { y: YR, R: RR + 0.8 } }); courses(g, -1.5 * P, 1.5 * P, YL, CL, 7, DL / 2, { ...o, tooth: 0.4, arch: { y: YR, R: RR + 0.8 } })
        string(g, -1.5 * P, 1.5 * P, MID - 0.35, 0.35, DL / 2, 0.24, { level, rand: r })
      })
      for (const q of [-1, 1]) g.use(M.ashlar, 0xb8b2a6, 0.9, 0.8).box(q * 1.5 * P, YL, 0, 1.6, MID - YL - 0.1, DL - 0.03) // behind the joints with the next bays
      ring(g, YR, RR, 0.85, DL, level ? 17 : 25, { level, tint: 0xc6c1b6, rand: r, worn: 1 })
      g.use(M.ashlar, 0xb4afa4, 1, 0.9).quad([-1.5 * P, MID - 0.01, DL / 2], [1.5 * P, MID - 0.01, DL / 2], [1.5 * P, MID - 0.01, -DL / 2], [-1.5 * P, MID - 0.01, -DL / 2])
    } else g.use(M.ashlar, LOW).at(-10, 0, DL / 2, 0, () => {
      const y0 = YS
      g.wall(20, y0, MID - y0, DL, [{ x: 10, y: y0, w: 2 * RR, h: YR - y0, arch: 1 }, ...[-SX, SX].map((q) => ({ x: 10 + q, y: y0, w: 2 * RS - 0.02, h: 0.02, arch: 1 }))], { seg: level > 2 ? 6 : 14, caps: false })
      for (const q of [-0.925, 20.925]) g.box(q, YL, -DL / 2, 1.85, MID - YL, DL, { skip: 'bottom' })
    })
  }) })), { shadow: 2 })
  for (let v = 0; v < 2; v++) m.proto('road-pier-' + v, FAR.map((far, level) => ({ far, build: (g) => weathered(g, { seed: 60 + v, top: 0, run: 1, blotch: 0.14 }, () => {
    if (level < 2) pier(g, 3.2, DL, 0, CL, 5, { level, tint: LOW, len: [0.9, 1.6], out: 0.045, rand: random(600 + v), worn: 1 })
    else plain(g, 3.12, 5 * CL, DL - 0.08, 0, LOW)
  }) })), { shadow: 2 })
  // blocked openings
  const fill = (name, y0, h, depth, tint, mat) => m.proto(name, [60, 260, 1e9].map((far, level) => ({ far, build: (g) => weathered(g, { seed: h * 7, top: h, run: 5, lime: 0.3 }, () => {
    const D = depth - 0.8
    for (const s of [0, PI]) g.at(0, 0, 0, s, () => {
      if (level === 0 && mat === M.limestone) courses(g, -R - 0.05, R + 0.05, 0, 0.5, Math.ceil(h / 0.5), D / 2, { tint, len: [0.65, 1.25], out: 0.02, worn: 1, mend: patch(31, 0.62) })
      else g.use(mat === M.limestone ? M.ashlar : mat, tint).quad([-R - 0.05, 0, D / 2], [R + 0.05, 0, D / 2], [R + 0.05, h, D / 2], [-R - 0.05, h, D / 2])
    })
  }) })), { shadow: 2 })
  fill('up-fill', MID, YU - MID + R + 0.05, DU, 0xccc7bb, M.limestone)
  fill('up-brick', MID, YU - MID + R + 0.05, DU, 0xe0d0b8, M.bands)
  fill('low-fill', YL - 5 * CL, 5 * CL + R + 0.05, DL, 0xc2bdb1, M.limestone)
  // ---------------------------------------------------------------- set out along the line
  // Arches 17, −40 and 53 stand over the streets that pass below; the spacing between them differs by centimetres.
  const r = random(373), K0 = -63, K1 = 61, X = (k) => 140.05 + (k - 17) * (k < 17 ? 7.857 : 7.879)
  const box = (x, z, yaw, y0, y1, w, d) => m.collide((g) => g.at(x, 0, z, yaw, () => g.box(0, y0, 0, w, y1 - y0, d)))
  const repairs = new Set([-21, -20, -7, 14, 15, 33]), brick = new Set([-22, -21, -20, -19, -8, -7, 13, 14, 15, 16, 33, 34, 47])
  for (let k = K0; k <= K1 + 1; k++) { // piers
    const p = at(X(k - 0.5)), flip = r.int(2) * PI, low = Math.min(gnd(p.x, p.z - 5), gnd(p.x, p.z + 5), gnd(p.x, p.z))
    if (low < YU + 2) { m.instance('up-pier-' + r.int(3), p.x, MID, p.z, p.yaw + flip); box(p.x, p.z, p.yaw, Math.min(MID, low - 1), YU + 5, W, DU) }
    if (k === ROAD || k === ROAD + 1) continue
    if (low < YL + 4.5) {
      for (let y = YL - 5 * CL; y > low - 5 * CL; y -= 5 * CL) m.instance('low-pier-' + r.int(3), p.x, y, p.z, p.yaw + r.int(2) * PI, { tint: sooty(k) || sooty(k - 1) ? 0xcac2b8 : r.pick([0xffffff, 0xf4f0e8, 0xf8ecdc, 0xe8e8e4]) })
      if (low < YL) { m.instance('impost', p.x, YL, p.z, p.yaw) }
      box(p.x, p.z, p.yaw, low - 1, MID, W, DL)
    }
  }
  let arches = 0
  for (let k = K0; k <= K1; k++) { // arches
    const p = at(X(k)), h = gnd(p.x, p.z), flip = r.int(2) * PI
    const b = brick.has(k)
    m.instance('up-arch-' + (b ? 3 : r.int(3)), p.x, 0, p.z, p.yaw + flip)
    const open = h < 20.9 && k < 56 && !repairs.has(k)
    if (!open && h < YU + R) { m.instance(repairs.has(k) ? 'up-brick' : 'up-fill', p.x, MID, p.z, p.yaw); box(p.x, p.z, p.yaw, MID - 1, YU + 3, 2 * R + 0.2, DU - 0.8) }
    arches += open
    if (k === ROAD) {
      m.instance('road-arch', p.x, 0, p.z, p.yaw)
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.instance('road-pier-' + ((i + (s > 0 ? 1 : 0)) % 2), p.x + s * 6.1 * Math.cos(p.yaw), YS - (i + 1) * 5 * CL, p.z - s * 6.1 * Math.sin(p.yaw), p.yaw + r.int(2) * PI)
      m.collide((g) => g.at(p.x, 0, p.z, p.yaw, () => { for (const s of [-1, 1]) g.box(s * 6.1, h - 2, 0, 3.2, YS - h + 2.5, DL); g.box(0, YR + RR, 0, 20, MID - YR - RR, DL) }))
      arches += 3
    } else if (Math.abs(k - ROAD) > 1 && h < MID + 0.3) {
      m.instance('low-arch-' + r.int(3), p.x, 0, p.z, p.yaw + flip, { tint: sooty(k) ? 0xb4aaa0 : 0xffffff })
      if (h > 10.5) { m.instance('low-fill', p.x, YL - 5 * CL, p.z, p.yaw); box(p.x, p.z, p.yaw, h - 1, MID, 2 * R + 0.2, DL - 0.8) } else arches++
      box(p.x, p.z, p.yaw, YL + R + 0.2, MID, P, DL)
    }
    m.collide((g) => g.at(p.x, 0, p.z, p.yaw, () => { g.box(0, YU + R + 0.2, 0, P + 0.05, TOP - YU - R - 0.2, DU); for (const s of [-1, 1]) g.box(0, TOP, s * (DU / 2 - 0.22), P + 0.05, 0.9, 0.5) }))
  }
  // ---------------------------------------------------------------- ends: to the west a stair up to the walkway, to the east the water goes underground
  const e0 = at(X(K0 - 0.5)), e1 = at(X(K1 + 0.5)), hw = TOP - gnd(e0.x - 10, e0.z)
  m.part('end', { far: 900 }, (g) => weathered(g, { seed: 5, top: TOP, run: 6 }, () => g.at(e0.x, 0, e0.z, e0.yaw, () => g.at(-W / 4, 0, 0, 0, () => {
    const lo = gnd(e0.x, e0.z) - 1.5, n = Math.ceil((TOP - lo) / CU)
    pier(g, W / 2, DU, TOP - n * CU, CU, n, { level: 0, tint: UP, len: [0.9, 1.5], out: 0.028, worn: 0.8 })
    g.use(M.ashlar, UP, 0.9, 0.85).box(W / 4 + 0.3, lo, 0, 1.2, TOP - lo, DU - 0.03, { skip: 'bottom top' }) // behind the teeth of the first bay
    g.use(M.limestone, 0xccc8be).quad([-W / 4 - 0.03, TOP, DU / 2], [W / 4 + 0.03, TOP, DU / 2], [W / 4 + 0.03, TOP, -DU / 2], [-W / 4 - 0.03, TOP, -DU / 2])
    g.collider(() => g.box(0, lo, 0, W / 2 + 0.1, TOP - lo, DU))
    for (const k of [-1, 1]) g.collidable(() => g.use(M.limestone, 0xd4cfc4).box(0, TOP, k * (DU / 2 - 0.2), W / 2, 0.55, 0.52, { bevel: 0.03 }))
  }))))
  castellum(m, at(491.8), { ground: gnd(491.8, e1.z), MID, TOP })
  flight(m, 'stair', e0.x - W / 2 - 0.05, e0.z, e0.yaw - PI / 2, 2.6, hw, { y: TOP, mat: M.limestone, tint: 0xd4cfc4, cheeks: false })
  parapets(m, e0.x - W / 2 - 0.05, e0.z, e0.yaw - PI / 2, 2.6, hw)
  crusts(m, { at, X, K0, K1, brick, repairs, B, DU, DL, MID, YU, R, gnd, TOP })
  sheds(m, { at, X, gnd, W, P, DL })
  greenery(m, { at, X, K0, K1, gnd, line, repairs })
  tidy(m)
  m.extra('arches', arches)
  const zone = [...[e0, at(-250), at(0), at(120), at(250), e1].map((p) => [p.x, p.z - 14]), ...[e1, at(250), at(120), at(0), at(-250), e0].map((p) => [p.x, p.z + 14])]
  m.zone('Aqueduct of Valens', zone, -10, 60)
  const v = at(118), w = at(-486)
  m.stop('aqueduct', { title: 'Aqueduct of Valens', x: 120, y: gnd(120, -24) + 0.05, z: -24, yaw: 2.06, pitch: 0.17, note: 'The valley bridge of 373 brought water from the hills of Thrace; with its channels it formed one of the longest supply lines of antiquity.' })
  m.stop('channel', { title: 'On top of the aqueduct', x: w.x, y: TOP, z: w.z, yaw: PI / 2, pitch: -0.05, note: 'The covered water channel runs under these slabs, about 28 metres above the valley floor.' })
}

/** Side walls of the stair at the west end, of the same small ashlar, their coping falling with the steps. */
function parapets(m, x, z, yaw, w, h) {
  const run = (Math.round(h / 0.17)) * 0.34, foot = -h - 0.9
  m.part('parapets', { far: 900 }, (g) => g.at(x, TOP, z, yaw, () => {
    for (const s of [-1, 1]) {
      const a = s * (w / 2 + 0.02), b = a + s * 0.5, line = [[0.0, foot], [run + 0.5, foot], [run + 0.5, -h + 0.75], [run, -h + 0.75], [0.35, 0.72], [0, 0.72]]
      g.collidable(() => {
        for (const [q, f] of [[a, -s], [b, s]]) g.use(M.ashlar, UP, 0.97).shape(line, [], (u, v) => [q, v, u], f > 0)
        g.use(M.ashlar, UP, 0.9).quad(...(s > 0 ? [[a, foot, run + 0.5], [b, foot, run + 0.5], [b, -h + 0.75, run + 0.5], [a, -h + 0.75, run + 0.5]] : [[b, foot, run + 0.5], [a, foot, run + 0.5], [a, -h + 0.75, run + 0.5], [b, -h + 0.75, run + 0.5]]))
      })
      // coping stones
      const l = [[-0.02, 0.72], [0.35, 0.72], [run, -h + 0.75], [run + 0.55, -h + 0.75]], c = (a + b) / 2, r = random(4 + s)
      for (let i = 0; i < 3; i++) {
        const [p, q] = [l[i], l[i + 1]], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = max(1, Math.round(len / 1.1))
        for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; g.at(c, p[1] + (q[1] - p[1]) * u, p[0] + (q[0] - p[0]) * u, 0, () => g.use(M.limestone, r.pick([0xd4cfc4, 0xc4beb2, 0xdcd8cc])).box(0, -0.02, 0, 0.62, 0.16, len / n - 0.012, { bevel: 0.03 }), { pitch: Math.atan2(p[1] - q[1], q[0] - p[0]) }) }
      }
    }
  }))
}

/** What grows on and round the bridge: tufts on the string courses and between the slabs, capers and shrubs in the joints, weeds and fallen chips at the piers. */
function greenery(m, { at, X, K0, K1, gnd, repairs }) {
  const r = random(766)
  plants(m, { far: 70 })
  const put = (name, k, along, across, y, o = {}) => { const p = at(X(k) + along), c = Math.cos(p.yaw), s = Math.sin(p.yaw); m.instance(name, p.x + across * s, y, p.z + across * c, o.yaw === undefined ? r() * 6.28 : p.yaw + o.yaw, { scale: o.scale ?? 1, tint: o.tint ?? 0xffffff, ...(o.pitch ? { pitch: o.pitch } : {}) }) }
  for (let k = K0; k <= K1; k++) {
    const p = at(X(k)), h = gnd(p.x, p.z), busy = noise1(k * 0.31, 5)
    for (const s of [-1, 1]) {
      // ledge between the storeys and top cornice
      if (h < MID - 1) for (let i = 0; i < 2 + 4 * busy; i++) put(r.chance(0.6) ? 'tuft-dry' : 'tuft-green', k, r.range(-B, B), s * (DL / 2 + r.range(0.02, 0.14)), MID - 0.01, { scale: r.range(0.5, 1.1) })
      if (r.chance(0.35)) put('shrub', k, r.range(-1.6, 1.6), s * (DU / 2 - 0.06), r.chance(0.5) ? TOP - 0.75 : r.range(YU + 2.8, TOP - 1.2), { scale: r.range(0.8, 1.5), yaw: s > 0 ? 0 : PI, pitch: 0.95, tint: r.pick([0xffffff, 0xf0e8b8, 0xd8f0c8]) })
      if (h < 9 && r.chance(0.3)) put('shrub', k, B * r.pick([-1, 1]) + r.range(-1, 1), s * (DL / 2 - 0.08), r.range(max(h + 4, 5), 14), { scale: r.range(0.8, 1.5), yaw: s > 0 ? 0 : PI, pitch: 1 })
      // weeds along the foot of the piers
      if (h < YL) for (let i = 0; i < 7; i++) { const u = r.range(-W / 2, W / 2) + B, z = s * (DL / 2 + r.range(0.06, 0.7)), q = at(X(k) + u); put(r.chance(0.55) ? 'tuft-dry' : 'tuft-green', k, u, z, gnd(q.x + z * Math.sin(q.yaw), q.z + z * Math.cos(q.yaw)) - 0.02, { scale: r.range(0.6, 1.25) }) }
      if (h < YL && r.chance(0.7)) { const u = B + r.range(-0.8, 0.8), z = s * (DL / 2 + 0.55), q = at(X(k) + u); put('bits', k, u, z, gnd(q.x + z * Math.sin(q.yaw), q.z + z * Math.cos(q.yaw)) - 0.01, { yaw: r.pick([0, PI]) }) }
      // between the slabs and along the kerb
      for (let i = 0; i < 2 + 5 * busy; i++) put(r.chance(0.7) ? 'tuft-dry' : 'tuft-green', k, r.range(-B, B), r.chance(0.6) ? s * (DU / 2 - 0.55) : s * 1.12 + r.range(-0.03, 0.03), TOP - 0.05, { scale: r.range(0.25, 0.7) })
    }
    if (h < 12 && h > -1.6 && noise1(k * 0.9, 9) > 0.66 && !repairs.has(k)) { const s = r.pick([-1, 1]), u = B + r.range(-0.5, 0.5), q = at(X(k) + u), z = s * (DL / 2 + 0.05); put('ivy', k, u, z, gnd(q.x + z * Math.sin(q.yaw), q.z + z * Math.cos(q.yaw)) - 0.1, { yaw: s > 0 ? 0 : PI, scale: r.range(1.1, 2.1) }) }
  }
}
