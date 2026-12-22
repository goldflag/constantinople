// The wall of Constantine about 1000: overgrown remains of the line that the Theodosian wall made useless in 413, and its old gate
// (Exokionion, later Isa Kapi). World coordinates.
//
// Sources: C. Mango, Le développement urbain de Constantinople (1985); R. Janin, Constantinople byzantine (1964) 26-31, 351 f.;
// J. Bardill, Brickstamps of Constantinople (2004) 122 f.; A. Berger, Patria (1988) 352-358. The course of the wall is only roughly known.
// Known: sections still stood in the ninth century (Theophanes on the earthquake of 740, the Patria), the Old Golden Gate stood until the
// earthquake of 1509. Conjecture: which stretches stand, their height and make (nothing survives), and the triple form of the gate.
import { M } from '../kit/materials.js'
import { PI, cos, floor, lerp, max, min, random, sin, smooth } from '../kit/geom.js'
import { Run } from './walls/path.js'
import { geo, ground, heading } from './walls/place.js'
import { bandRows, face, weather } from './walls/masonry.js'
import { plants } from './walls/parts.js'
import { boulder } from './walls/shore.js'

const LEN = 11, T = 2.7, GATE_S = 386
const hash = (i, k = 0) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - floor(s) }
const n1 = (x, k) => { const i = floor(x), t = x - i, u = t * t * (3 - 2 * t); return lerp(hash(i, k), hash(i + 1, k), u) }
const n2 = (x, y, k) => { const j = floor(y), t = y - j, u = t * t * (3 - 2 * t); return lerp(n1(x, k + j * 17), n1(x, k + j * 17 + 17), u) }

/**
 * One broken piece of wall along x, centred on z = 0. The wall breaks along its courses: columns of masonry with stepped tops, the
 * facing still in place low down, above it the rough core where the blocks were carted off.
 */
function ruin(g, L, { len = LEN, h = 6, low = 0.45, t = T, seed = 1, facing = 0.5, foot = -2.4 }) {
  const X = len / 2, r = random(seed), c = [0.5, 1, 2.6][L], xs = [-X]
  while (xs.at(-1) < X - 0.01) { const w = L ? [0, 1.4, 2.9][L] : r.range(0.42, 0.95); xs.push(X - xs.at(-1) - w < w * 0.6 ? X : xs.at(-1) + w) }
  const n = xs.length - 1, tops = Array.from({ length: n }, (_, i) => {
    const x = (xs[i] + xs[i + 1]) / 2, k = 0.7 * n1(x * 0.24 + 9, seed) + 0.3 * n1(x * 0.8, seed + 3)
    return max(0.3, Math.round((h * lerp(low, 1, smooth(0.25, 0.72, k))) / 0.5) * 0.5 + (L ? 0 : 0.16 * (hash(i, seed) - 0.5)))
  })
  const faced = (i, y, f) => { const x = (xs[i] + xs[i + 1]) / 2; return y < h * (facing + 1.1 * (n1(x * 0.33 + f * 31, seed + 8) - 0.5) + 0.16 * (hash(i + floor(y / c) * 13, seed + f) - 0.5)) }
  const depth = (x, y, on) => (on ? 0.02 * n1(y * 3, 4) : 0.3 + (L > 1 ? 0 : 0.3 * (n2(x * 1.3, y * 1.3, seed) - 0.5) + 0.2 * (n2(x * 4.3, y * 4.3, seed + 2) - 0.5)))
  const core = () => g.use(M.rubble, 0xd8ccb6, 0.92)
  for (const f of [1, -1]) {
    const P = (x, y, on) => [x, y, f * (t / 2 - depth(x, y, on))], put = (q) => g.quad(...(f > 0 ? q : q.reverse()))
    for (let i = 0; i < n; i++) for (let y = foot; y < tops[i] - 0.02; y += c) {
      const a = xs[i], b = xs[i + 1], e = min(y + c, tops[i]), on = faced(i, y, f), shade = lerp(0.78, 1, smooth(-0.3, 1.4, y)) * lerp(0.86, 1.06, n2(a * 0.6, y * 0.7, seed + 40))
      on ? g.use(M.ashlar, 0xdccfba, shade) : g.use(M.rubble, 0xd8ccb6, shade)
      put([P(a, y, on), P(b, y, on), P(b, e, on), P(a, e, on)])
      if (L > 1) continue
      if (e < tops[i] - 0.02 && faced(i, y + c, f) !== on) put(on ? [P(a, e, true), P(b, e, true), P(b, e, false), P(a, e, false)] : [P(a, e, false), P(b, e, false), P(b, e, true), P(a, e, true)])
      if (i + 1 < n && tops[i + 1] > y + 0.02) { const next = faced(i + 1, y, f), m = min(e, tops[i + 1]); if (next !== on) put(on ? [P(b, y, true), P(b, y, false), P(b, m, false), P(b, m, true)] : [P(b, y, false), P(b, y, true), P(b, m, true), P(b, m, false)]) }
    }
  }
  const Z = (x, y, i, f) => f * (t / 2 - depth(x, y, faced(i, y - 0.05, f)))
  for (let i = 0; i < n; i++) {
    const a = xs[i], b = xs[i + 1], y = tops[i], grown = hash(i, seed + 21) < 0.7, k = L ? 0 : 0.1 + 0.14 * hash(i, seed + 5)
    grown ? g.use(M.drygrass, 0xddd4ac, 0.92) : core()
    g.quad([a, y, Z(a, y, i, 1)], [b, y, Z(b, y, i, 1)], [b, y + k, 0], [a, y + k, 0]).quad([a, y + k, 0], [b, y + k, 0], [b, y, Z(b, y, i, -1)], [a, y, Z(a, y, i, -1)])
    if (i + 1 === n) continue
    const up = tops[i + 1], lo = min(y, up), hi = max(y, up), j = up > y ? i + 1 : i, rows = L ? 1 : max(1, Math.round((hi - lo) / 0.5))
    core()
    for (let q = 0; q < rows; q++) { const u = lerp(lo, hi, q / rows), v = lerp(lo, hi, (q + 1) / rows), w = [[b, u, Z(b, u, j, 1)], [b, u, Z(b, u, j, -1)], [b, v, Z(b, v, j, -1)], [b, v, Z(b, v, j, 1)]]; g.quad(...(up > y ? w.reverse() : w)) }
  }
  core()
  for (const [e, i] of [[-1, 0], [1, n - 1]]) for (let y = foot; y < tops[i] - 0.02; y += c) {
    const x = e * X, u = min(y + c, tops[i]), o = (v) => x + e * (L ? 0 : 0.45 * n1(v * 1.6, seed + 70)), A = [x, y, Z(x, y, i, 1)], B = [x, y, Z(x, y, i, -1)], C = [x, u, Z(x, u, i, -1)], D = [x, u, Z(x, u, i, 1)], p = [o(y), y, 0], q = [o(u), u, 0]
    const s = [A, p, q, D], w = [p, B, C, q]
    g.quad(...(e > 0 ? s : s.reverse())).quad(...(e > 0 ? w : w.reverse()))
  }
}
/** Fallen core and facing blocks: a low mound 7 m long, 4 m deep. */
function heap(g, L, seed) {
  const r = random(seed), n = [20, 9, 4][L]
  g.use(M.soil, 0xb7a988, 0.95).surf([20, 10, 6][L], [6, 3, 2][L], (u, v) => { const a = u * 2 * PI, k = v * (1 + 0.2 * sin(a * 3 + seed)); return [cos(a) * 3.6 * k, 0.75 * (1 - v * v) ** 1.3 - 0.35 * v ** 4 + (v < 1 ? 0.12 * n1(u * 20, seed) * v : 0), sin(a) * 2.1 * k] })
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()), s = r.range(0.2, 0.52) * (L ? 1.35 : 1), x = cos(a) * 3.1 * d, z = sin(a) * 1.8 * d, y = 0.7 * (1 - d * d)
    if (r() < 0.4) g.use(M.ashlar, r.pick([0xd9cdb8, 0xcabfa9]), 0.92).at(x, y - 0.12, z, r() * 6, () => g.box(0, 0, 0, s * 1.8, s, s * 1.1, { bevel: L ? 0 : 0.04 }), { pitch: r.range(-0.4, 0.4), roll: r.range(-0.4, 0.4) })
    else g.use(M.cliff, r.pick([0xe0d6c4, 0xcdc2ad]), 0.92).at(x, y, z, r() * 6, () => boulder(g, L, seed + i, [s * 1.1, s * 0.75, s]))
  }
}

export default function build(m) {
  const w = geo().walls.constantinian, run = new Run(w.line ?? w), H = ground(), rnd = random(330)
  plants(m, { far: 70 })
  const FAR = [70, 280, 1500], proto = (name, build) => m.proto(name, FAR.map((far, L) => ({ far, build: (g) => build(g, L) })), { shadow: 1 })
  const TALL = [{ h: 7.4, low: 0.55, facing: 0.5, seed: 11 }, { h: 6, low: 0.35, facing: 0.42, seed: 23 }, { h: 8.2, low: 0.4, facing: 0.6, seed: 37 }, { h: 5, low: 0.5, facing: 0.3, seed: 51 }]
  const LOW = [{ h: 2.2, low: 0.25, facing: 0.35, seed: 63 }, { h: 1.5, low: 0.3, facing: 0.3, seed: 71 }]
  TALL.forEach((o, i) => proto('cw-tall' + i, (g, L) => ruin(g, L, o)))
  LOW.forEach((o, i) => proto('cw-low' + i, (g, L) => ruin(g, L, o)))
  // Tower stub: three broken sides of a rectangular tower, open to the wall behind.
  const stub = (g, L, h, seed) => { g.at(0, 0, 6.2, 0, () => ruin(g, L, { len: 8, h, low: 0.4, t: 1.5, seed })); for (const s of [-1, 1]) g.at(s * 3.3, 0, 3.2, PI / 2, () => ruin(g, L, { len: 5.2, h: h * 0.85, low: 0.45, t: 1.4, seed: seed + 7 + s })) }
  proto('cw-stub0', (g, L) => stub(g, L, 6.4, 83))
  proto('cw-stub1', (g, L) => stub(g, L, 3.4, 97))
  for (let i = 0; i < 2; i++) proto('cw-heap' + i, (g, L) => heap(g, L, 7 + i * 6))

  // What stands: nothing near the streets that cross the line.
  const cross = [[GATE_S - 21, GATE_S + 21]]
  for (const t of geo().streets) for (let i = 1; i < t.points.length; i++) {
    const a = run.project(t.points[i - 1]), b = run.project(t.points[i]), e = (t.width ?? 8) / 2 + 3
    if (a.r < 60 && b.r < 60 && min(a.d, b.d) < 9 && max(a.d, b.d) > -9) cross.push([min(a.s, b.s) - e, max(a.s, b.s) + e])
  }
  const free = (a, b) => cross.every(([u, v]) => b < u || a > v), tints = [0xffffff, 0xf4ecdd, 0xe9dfcd], cells = floor(run.length / LEN), solids = []
  const keep = (i) => 0.46 * n1(i * 0.21, 5) + 0.54 * n1(i * 0.55, 8)
  for (let i = 0; i < cells; i++) {
    const s0 = i * LEN, s1 = s0 + LEN, sm = s0 + LEN / 2
    if (!free(s0, s1)) continue
    const k = keep(i), a = run.point(s0), b = run.point(s1), ya = H(...a), yb = H(...b), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = (ya + yb) / 2
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, sx = l / LEN, slope = (yb - ya) / LEN, flip = rnd.chance(0.5) ? -1 : 1
    // x along the wall sheared with the ground; z = x × y keeps the frame right-handed
    const place = (name) => m.protos.get(name).instances.push({ m: [flip * dx * sx, 0, -flip * dz, x, flip * slope, 1, 0, y, flip * dz * sx, 0, flip * dx, z], tint: rnd.pick(tints) })
    const n = run.normal(sm)
    if (k > 0.52) { const q = rnd.int(4); place('cw-tall' + q); solids.push([a, b, ya, yb, TALL[q].h * 0.8, T]) }
    else if (k > 0.38) { const q = rnd.int(2); place('cw-low' + q); solids.push([a, b, ya, yb, LOW[q].h * 0.8, T]) }
    const spot = (t, d) => { const p = [a[0] + (b[0] - a[0]) * t + n[0] * d, a[1] + (b[1] - a[1]) * t + n[1] * d]; return [p[0], H(...p), p[1]] }
    if (k > 0.3 && k < 0.62) for (const d of rnd.chance(0.5) ? [2.6] : [-2.4, 2.9]) if (rnd.chance(0.75)) { const p = spot(rnd(), d); m.instance('cw-heap' + rnd.int(2), p[0], p[1] - 0.08, p[2], run.yaw(sm) + rnd.range(-0.5, 0.5), { scale: rnd.range(0.7, 1.2) }) }
    if (k > 0.52 && i % 6 === 0 && free(s0 - 3, s1 + 3)) { const p = run.point(sm, 1), h = min(H(...p), H(...run.point(sm, 7))) + 0.1; m.instance('cw-stub' + rnd.int(2), p[0], h, p[1], run.yaw(sm)); solids.push([run.point(sm - 4, 7.2), run.point(sm + 4, 7.2), h, h, 3, 1.5]) }
    if (k < 0.3) continue
    for (let j = 0; j < 14; j++) { const p = spot(rnd(), (rnd.chance(0.5) ? 1 : -1) * rnd.range(1.35, 3.6)); m.instance(rnd.chance(0.6) ? 'tuft-dry' : 'tuft-green', p[0], p[1] - 0.02, p[2], rnd() * 6, { scale: rnd.range(0.7, 1.5) }) }
    for (let j = 0; j < 3; j++) if (rnd.chance(0.55)) { const p = spot(rnd(), (rnd.chance(0.5) ? 1 : -1) * rnd.range(1.5, 2.6)); m.instance('shrub', p[0], p[1] + 0.1, p[2], rnd() * 6, { scale: rnd.range(1.4, 3.2) }) }
    if (k > 0.52) for (const f of [1, -1]) if (rnd.chance(0.6)) { const p = spot(rnd.range(0.15, 0.85), f * (T / 2 + 0.03)); m.instance('ivy', p[0], p[1] - 0.1, p[2], run.yaw(sm) + (f > 0 ? 0 : PI), { scale: rnd.range(1, 1.7) }) }
  }
  m.collide((g) => solids.forEach(([a, b, ya, yb, h, t]) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * (t / 2), nz = ((b[0] - a[0]) / l) * (t / 2), v = (p, s, y) => [p[0] + s * nx, y, p[1] + s * nz]
    for (const s of [1, -1]) g.quad(v(a, s, ya - 1), v(b, s, yb - 1), v(b, s, yb + h), v(a, s, ya + h))
    g.quad(v(a, 1, ya + h), v(b, 1, yb + h), v(b, -1, yb + h), v(a, -1, ya + h))
    for (const [p, y] of [[a, ya], [b, yb]]) g.quad(v(p, 1, y - 1), v(p, -1, y - 1), v(p, -1, y + h), v(p, 1, y + h))
  }))
  oldGate(m, H)
  // Seen from the fields outside, 18 m off, where a long stretch stands and no houses are in the way.
  const eye = run.point(2212, 18), at = run.point(2228, 0)
  m.stop('constantinian-wall', { title: 'Remains of the Wall of Constantine', x: eye[0], y: H(...eye) + 0.02, z: eye[1], yaw: heading(eye, at), pitch: 0.04, note: 'Constantine drew this wall in 324 to 330. After the Theodosian wall was finished in 413 it had no purpose; parts were still visible in the ninth century. No trace of it is left today, and its course is only approximately known.' })
}

/** Old Golden Gate: triple arch across the Mese, weathered but standing. */
function oldGate(m, H) {
  const X = -3655, Z = 420, yaw = -0.92, y = H(X, Z), W = 11.6, t = 3.6, top = 11.6
  const arches = [{ x: -7.3, w: 3.2, s: 3.6 }, { x: 0, w: 5.8, s: 5.2 }, { x: 7.3, w: 3.2, s: 3.6 }]
  const build = (L) => (g) => g.at(X, y, Z, yaw, () => {
    const seg = [18, 10, 5][L], rows = bandRows(-1.5, top, { top, first: 2.6, courses: 4, tint: 0xe0d5c2 }), bev = (v) => (L ? 0 : v)
    for (const f of [1, -1]) g.at(-f * W, 0, (f * t) / 2, f > 0 ? 0 : PI, () => {
      const holes = arches.map((a) => ({ x: W + f * a.x, y: -1.5, w: a.w, h: a.s + 1.5, arch: 1 }))
      const P = (x0, x1, y0, y1, o) => ({ x0, x1, y0, y1, ...o }), rub = { mat: M.rubble, tint: 0xd8ccb8 }, br = { mat: M.brick, tint: 0xd6c2b0 }
      face(g, { x0: 0, x1: 2 * W, rows, holes, cols: L ? 40 : 2.6, ledge: !L, arcs: seg, patches: L > 1 ? [] : f > 0 ? [P(0.6, 2.2, 7.2, 9.1, rub), P(15.6, 18.8, 10, 11, br)] : [P(3, 6.2, 7.4, 9, rub), P(20.9, 22.4, 2.6, 5.2, rub)], tone: L < 2 ? weather({ foot: 0, top, seed: 14 + f, damp: 1.6 }) : null })
      if (L > 1) return
      // Marble frame of the older façade: archivolts, pilasters, a cornice with gaps
      for (const a of arches) { const x = W + f * a.x; g.use(M.marble, 0xe0d8c8, 0.95).arch(x, a.s, 0.04, a.w / 2, 0.62, 0.16, { seg }); for (const s of [-1, 1]) g.box(x + s * (a.w / 2 + 0.36), a.s - 0.34, 0.08, 0.9, 0.34, 0.3, { bevel: bev(0.03) }) }
      for (const x of [0.9, W - 4.35, W + 4.35, 2 * W - 0.9]) g.use(M.proconnesian, 0xdcd6ca, 0.95).box(x, 0, 0.1, 0.95, 0.5, 0.42, { bevel: bev(0.04) }).box(x, 0.5, 0.06, 0.72, 8.1, 0.24, { bevel: bev(0.03) }).box(x, 8.6, 0.12, 0.98, 0.62, 0.42, { bevel: bev(0.05) })
      const n = 17, r = random(5 + f)
      for (let i = 0; i < n; i++) if (r() > 0.16) g.use(M.marble, 0xdcd4c4, 0.88 + r() * 0.12).box(((i + 0.5) * 2 * W) / n, 9.25, 0.16, (2 * W) / n - 0.02, 0.5, 0.55, { bevel: bev(0.05) })
    })
    for (const a of arches) {
      g.use(M.ashlar, 0xd4c9b6, 0.8, 0.6).barrel(a.x, a.s, 0, a.w / 2, t, { seg })
      for (const s of [-1, 1]) { const x = a.x + (s * a.w) / 2, q = [[x, -1.5, t / 2], [x, -1.5, -t / 2], [x, a.s, -t / 2], [x, a.s, t / 2]]; g.quad(...(s < 0 ? q : q.reverse())) }
    }
    for (const s of [-1, 1]) g.at(s * W, 0, (s * t) / 2, (s * PI) / 2, () => face(g, { x0: 0, x1: t, rows, cols: L ? 40 : 2.6, ledge: !L }))
    // Worn top: blocks of the lost attic and grass
    g.use(M.drygrass, 0xe2dab2, 0.95).quad([-W, top, t / 2], [W, top, t / 2], [W, top, -t / 2], [-W, top, -t / 2])
    const r = random(31), n = L > 1 ? 5 : 15
    for (let i = 0; i < n; i++) g.use(M.ashlar, r.pick([0xe0d5c2, 0xcfc3ae]), 0.95).box(-W + ((i + 0.5) * 2 * W) / n, top, (r() - 0.5) * 0.7, (2 * W) / n - 0.06, 0.3 + 0.9 * n1((i * 12) / n, 77), 1.7 + r() * 0.9, { bevel: bev(0.06) })
  })
  m.part('old-gate-near', { far: 80 }, build(0))
  m.part('old-gate-mid', { near: 80, far: 380 }, build(1))
  m.part('old-gate-far', { near: 380 }, build(2))
  m.collide((g) => g.at(X, y, Z, yaw, () => {
    const e = [-W, ...arches.flatMap((a) => [a.x - a.w / 2, a.x + a.w / 2]), W]
    for (let i = 0; i < e.length; i += 2) g.box((e[i] + e[i + 1]) / 2, -1, 0, e[i + 1] - e[i], top + 1, t)
    g.box(0, 8.2, 0, 2 * W, top - 8.2, t)
  }))
  const w = (x, z) => [X + x * cos(yaw) + z * sin(yaw), Z - x * sin(yaw) + z * cos(yaw)], rnd = random(3)
  for (let i = 0; i < 26; i++) { const p = w(rnd.range(-W + 0.4, W - 0.4), rnd.range(-1.5, 1.5)); m.instance(rnd.chance(0.7) ? 'tuft-dry' : 'tuft-green', p[0], y + top, p[1], rnd() * 6, { scale: rnd.range(0.8, 1.6) }) }
  for (const [x, z, h, k] of [[-9.8, 1, 9.2, 1.8], [4.6, -1, 11.4, 2], [10.2, 1, 11.5, 2.2]]) { const p = w(x, z * (t / 2 + 0.05)); m.instance('ivy', p[0], y + h - 2.6 * k, p[1], yaw + (z > 0 ? 0 : PI), { scale: k }) }
  m.zone('Old Golden Gate', [w(-16, -12), w(16, -12), w(16, 16), w(-16, 16)])
  const eye = w(2, 24)
  m.stop('old-golden-gate', { title: 'Old Golden Gate (Exokionion)', x: eye[0], y: H(...eye) + 0.02, z: eye[1], yaw: heading(eye, [X, Z]), pitch: 0.08, note: 'The main gate of the city of Constantine, on the way of the triumphal processions. It outlived its wall and fell in the earthquake of 1509. Its form here, with three arches, is an assumption.' })
}
