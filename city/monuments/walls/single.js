// Single walls (sea walls, Blachernae): straight spans between towers and gates, as they were built. Every span is a row of
// instanced wall segments that shear with the slope, so many kilometres stay small and no joint opens at a bend.
import { M } from '../../kit/materials.js'
import { noise2 } from './path.js'
import { PI, abs, ceil, clamp, cos, floor, hypot, lerp, max, min, random, sin, smooth } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { BRICKS, RING, STONE, bandRows, face, outline, reveal, weather } from './masonry.js'
import { merlon } from './towers.js'
import { letters, slab, textWidth } from './parts.js'
import { doorcase, leaves } from './gates.js'

const PAR = 0.98, PT = 0.6, KERB = 0.5, LEN = 11, HALF = 3.7
/** Weathering that is the same at both ends of a segment, so neighbours join without a step in tone. */
const seamless = (fn) => (x, y) => fn(x * (1 - smooth(LEN / 2 - 2.8, LEN / 2 - 0.1, abs(x))), y)

/**
 * Registers the segments `prefix0…n` and `prefix-open` (no kerb on the city side, for stairs).
 * h: walk above the ground, t: half thickness. looks: [{ patches, extra(g, L), stone, courses }].
 */
export function segments(m, prefix, { h = 8.6, t = 1.5, deep = 2.4, rows = {}, looks = [{}], far = [60, 230, 850], deck = [M.paving, 0xddd3c2], tint = STONE, sky = 0xd9c9b4, deepIn = deep, plinth = false, back = true, batter = 0, shadow = 1 } = {}) {
  const set = { prefix, h, t, count: looks.length, deep }
  const make = (o, i) => (L) => (g) => {
    const X = o.short ? LEN / 4 : LEN / 2, rnd = random(i * 77 + 5), foot = -h - deep, foot2 = -h - deepIn, R = bandRows(foot, PAR, { tint, ...rows, ...o.rows }), B = bandRows(foot2, 0, { tint, ...rows })
    if (L === 3) {
      g.use(M.ashlar, sky).quad([-X, foot, t], [X, foot, t], [X, PAR + 0.55, t], [-X, PAR + 0.55, t])
      if (back) g.quad([X, foot2, -t], [-X, foot2, -t], [-X, KERB, -t], [X, KERB, -t])
      g.use(M.paving, 0xddd3c2).quad([-X, KERB, -t], [-X, PAR + 0.55, t], [X, PAR + 0.55, t], [X, KERB, -t])
      return
    }
    const cols = [2.75, 11, 99][L], tone = (q) => (L < 2 ? seamless(weather({ foot: -h, seed: i * 7 + q, top: PAR })) : null)
    g.at(0, 0, t, 0, () => { face(g, { x0: -X, x1: X, rows: R, patches: L < 2 ? o.patches ?? [] : [], cols, ledge: !L, u0: i * 4.3, tone: tone(1), map: (x, y, q) => [x, y, q - batter * y] }); o.extra?.(g, L, rnd) })
    if (back) g.at(0, 0, -t, PI, () => face(g, { x0: -X, x1: X, rows: B, patches: L < 2 ? o.back ?? [] : [], cols, ledge: !L, u0: i * 2.9, tone: tone(2) }))
    if (plinth && L < 2) {
      g.at(0, -h, t, 0, () => face(g, { x0: -X, x1: X, rows: [{ a: -1.2, b: 0.55, mat: M.ashlar, tint: 0xe2d9c9, out: 0.2, uv: [0, 0.75, 0.3, 0.9] }], cols, ledge: false, tone: L ? null : seamless(weather({ foot: 0.1, top: 9, seed: i + 8 })) }))
      g.use(M.limestone, 0xcfc6b5).quad([-X, -h + 0.55, t + 0.2], [X, -h + 0.55, t + 0.2], [X, -h + 0.63, t], [-X, -h + 0.63, t])
    }
    g.use(...deck).quad([-X, 0, t - PT], [X, 0, t - PT], [X, 0, -t + 0.4], [-X, 0, -t + 0.4])
    g.use(M.rubble, 0xeae1d2).quad([X, 0, t - PT], [-X, 0, t - PT], [-X, PAR, t - PT], [X, PAR, t - PT])
    g.use(M.limestone, 0xddd4c4).quad([-X, PAR, t], [X, PAR, t], [X, PAR, t - PT], [-X, PAR, t - PT])
    if (o.open || !back) g.use(...deck).quad([-X, 0, -t + 0.4], [X, 0, -t + 0.4], [X, 0, -t], [-X, 0, -t])
    // Kerb on the city side; in the `open` piece it leaves 3 m in the middle for a landing.
    if (o.open) for (const e of [-1, 1]) g.use(M.ashlar, tint).box(e * (X / 2 + 0.76), 0, -t + 0.2, X - 1.52, KERB, 0.4, { skip: 'bottom' })
    else if (back) g.use(M.ashlar, tint).box(0, 0, -t + 0.2, 2 * X, KERB, 0.4, { skip: 'bottomleftright' })
    const nm = o.short ? 2 : 5, dm = (2 * X) / nm
    for (let k = 0; k < nm; k++) merlon(g, (k - (nm - 1) / 2) * dm, PAR - 0.02, t - PT / 2, o.short ? 1.75 : 1.42, 0.95 + rnd() * 0.08, PT, L, rnd, { tint })
    if (L) return
    // Scaffolding holes
    g.use(M.limestone, 0x0b0a09, 1, 0.05)
    const lean = (y) => t - 0.018 - batter * y
    R.forEach((r, j) => {
      if (r.brick || r.a < -h + 0.6 || r.b - r.a < 0.8 || j % 4 > 1) return
      for (let k = 0; k < nm; k++) if (rnd() > 0.25) { const x = (k - (nm - 1) / 2) * dm + rnd.range(-0.3, 0.3), e = 0.055; g.quad([x - e, r.a + 0.08, lean(r.a) + 0.03], [x + e, r.a + 0.08, lean(r.a) + 0.03], [x + e, r.a + 0.2, lean(r.a) + 0.03], [x - e, r.a + 0.2, lean(r.a) + 0.03]) }
    })
  }
  looks.concat([{ ...looks[0], open: true }, { short: true, rows: looks[0].rows }]).forEach((o, i) => {
    const b = make(o, i)
    m.proto(o.open ? prefix + '-open' : o.short ? prefix + '-short' : prefix + i, [...far.map((f, L) => ({ far: f, build: b(L) })), { build: b(3) }], { shadow })
  })
  return set
}
/** Spolia in the lower courses: column drums laid through the wall, reused marble blocks. */
export const spolia = (h, seed = 1) => (g, L) => {
  if (L > 1) return
  const rnd = random(seed), seg = L ? 8 : 20
  for (let k = 0; k < 9; k++) {
    const x = (k - 4) * 1.18 + rnd.range(-0.12, 0.12), y = -h + 1.25 + rnd.range(-0.06, 0.06), r = rnd.range(0.3, 0.44)
    if (rnd.chance(0.72)) {
      // End of a column shaft laid as a header.
      g.use(rnd.pick([M.marble, M.limestone, M.limestone]), rnd.pick([0xc9bfae, 0xbfb6a6, 0xd6ccba]), 0.9)
      const c = Array.from({ length: seg }, (_, i) => [x + r * cos((2 * PI * i) / seg), y + r * sin((2 * PI * i) / seg)])
      g.shape(c, [], (a, b) => [a, b, 0.05])
      if (!L) g.with(M.limestone, 0x2b261f, () => g.quad([x - 0.045, y - 0.045, 0.054], [x + 0.045, y - 0.045, 0.054], [x + 0.045, y + 0.045, 0.054], [x - 0.045, y + 0.045, 0.054]))
      for (let i = 0; i < seg; i++) { const p = c[i], q = c[(i + 1) % seg]; g.quad([p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], 0.05], [p[0], p[1], 0.05]) }
    } else g.use(M.marble, 0xcdc4b4, 0.92).box(x, y - 0.3, -0.02, rnd.range(0.8, 1.1), 0.55, 0.12, { bevel: L ? 0 : 0.015, skip: 'back' })
  }
  for (let k = 0; k < 4; k++) g.use(M.marble, rnd.pick([0xcbc2b2, 0xbdb4a4, 0xd8cfbf]), 0.9).box((k - 1.5) * 2.7 + rnd.range(-0.4, 0.4), -h + 0.05, -0.03, rnd.range(1.5, 2.4), 0.62, 0.16, { bevel: L ? 0 : 0.02, skip: 'back' })
}
/** Large blind arches of brick, as in the parts rebuilt by Theophilos. */
export const blindArches = (h) => (g, L) => {
  if (L > 1) return
  for (const x of [-2.75, 2.75]) {
    g.use(M.brick, 0xf3dccb).arch(x, -h + 3.1, 0.022, 1.7, 0.5, 0.05, { seg: L ? 7 : 18, soffit: !L })
    g.use(M.rubble, 0xe9dfcf, 0.93, 0.9).shape(outline({ x, y: -h + 0.4, w: 3.4, h: 2.7, arch: 1 }, L ? 6 : 14), [], (a, b) => [a, b, 0.012])
  }
}
/** Marble band with a building inscription. */
export const inscription = (h, text) => (g, L) => {
  if (L > 1) return
  g.use(M.marble, 0xefe8db).box(0, -h + 5.1, 0.02, 10.4, 0.62, 0.12, { bevel: L ? 0 : 0.02, skip: 'back' })
  if (!L) g.at(0, -h + 5.24, 0.082, () => letters(g, text, 0.34, { tint: 0x3a3128 }), {})
}

/** Gate in a single wall: arched doorway with door-case, vaulted passage, cross over the arch. Origin on the walk above it. */
export function wallGate(m, name, { h = 8.6, t = 1.5, deep = 2.4, w = 3.2, dh = 3.3, rows = {}, tint = STONE, lines = null, cross = true, far = [60, 230, 850], outer = 5, inner = 5, dip = 0.85, road = true } = {}) {
  const wi = w + 0.9, hi = dh + 0.25, zi = t - 0.75
  const make = (L) => (g) => {
    if (L === 3) {
      g.use(M.ashlar, 0xd9c9b4).quad([-HALF, -h - deep, t], [HALF, -h - deep, t], [HALF, PAR + 0.55, t], [-HALF, PAR + 0.55, t]).quad([HALF, -h - deep, -t], [-HALF, -h - deep, -t], [-HALF, KERB, -t], [HALF, KERB, -t])
      g.use(M.paving, 0xddd3c2).quad([-HALF, KERB, -t], [-HALF, PAR + 0.55, t], [HALF, PAR + 0.55, t], [HALF, KERB, -t])
      g.use(M.limestone, 0x2a241d, 1, 0.2)
      for (const [z, f] of [[t + 0.05, 1], [-t - 0.05, -1]]) g.quad([-f * w / 2, -h, z], [f * w / 2, -h, z], [f * w / 2, -h + dh + 1, z], [-f * w / 2, -h + dh + 1, z])
      return
    }
    const foot = -h - deep, cols = L ? 40 : 2.4, tone = (s) => (L < 2 ? weather({ foot: -h, top: PAR, seed: s }) : null), arcs = L ? 6 : 16
    const F = { x: 0, y: foot, w: w + 0.9, h: deep + dh, arch: 1 }, B = { x: 0, y: foot, w: wi, h: deep + hi, arch: 1 }
    g.at(0, 0, t, 0, () => face(g, { x0: -HALF, x1: HALF, rows: bandRows(foot, PAR, { tint, ...rows }), holes: [F], cols, ledge: !L, arcs, tone: tone(3) }))
    g.at(0, 0, -t, PI, () => face(g, { x0: -HALF, x1: HALF, rows: bandRows(foot, 0, { tint, ...rows }), holes: [B], cols, ledge: !L, arcs, tone: tone(4) }))
    // Foundation of the threshold. The opening goes down to the foot of the wall, and the ground may fall away in front of it.
    g.use(M.ashlar, tint, 0.92).box(0, foot, 0, w + 1.36, deep, 2 * t + 1.6, { skip: 'bottom', bevel: L ? 0 : 0.02 })
    g.at(0, -h, t, 0, () => {
      doorcase(g, w, dh, { L, arch: true, depth: 0.85 })
      if (L < 2) g.use(M.brick, 0xf3dccb).arch(0, dh, RING, w / 2 + 0.55, 0.42, 0.045, { seg: L ? 8 : 22 })
    })
    if (L < 2) {
      g.at(0, -h, -t, PI, () => g.use(M.brick, 0xf3dccb).arch(0, hi, RING, wi / 2, 0.42, 0.045, { seg: L ? 8 : 22 }))
      g.use(M.brick, 0xe6d4c4, 1, 0.5).barrel(0, -h + hi, (zi - t) / 2, wi / 2, zi + t, { seg: L ? 8 : 18 })
      for (const s of [-1, 1]) g.at((s * wi) / 2, 0, s < 0 ? zi : -t, s < 0 ? PI / 2 : -PI / 2, () => face(g, { x0: 0, x1: zi + t, rows: bandRows(-h - 0.8, -h + hi, { top: -h + hi, first: 0.6, stone: 1.3, courses: 4 }), cols, ledge: false, tone: () => [0.95, 0.95, 0.95, 0.55] }))
      const arc = (r, y) => Array.from({ length: arcs + 1 }, (_, k) => [r * cos((PI * k) / arcs), y + r * sin((PI * k) / arcs)])
      g.use(M.ashlar, STONE, 0.95, 0.5).shape([...arc(wi / 2, -h + hi), [-wi / 2, -h - 0.8], [wi / 2, -h - 0.8]], [[...arc(w / 2, -h + dh), [-w / 2, -h - 0.8], [w / 2, -h - 0.8]]], (a, b) => [a, b, zi], true)
      g.at(0, -h, zi - 0.12, 0, () => leaves(g, w + 0.36, dh + 1.0, { L }))
    } else g.use(M.limestone, 0x2a241d, 1, 0.2).quad([-w / 2, -h, 0], [w / 2, -h, 0], [w / 2, -h + dh + w / 2, 0], [-w / 2, -h + dh + w / 2, 0])
    // Walk, parapet, kerb, merlons
    g.use(M.paving, 0xddd3c2).quad([-HALF, 0, t - PT], [HALF, 0, t - PT], [HALF, 0, -t + 0.4], [-HALF, 0, -t + 0.4])
    g.use(M.rubble, 0xeae1d2).quad([HALF, 0, t - PT], [-HALF, 0, t - PT], [-HALF, PAR, t - PT], [HALF, PAR, t - PT])
    g.use(M.limestone, 0xddd4c4).quad([-HALF, PAR, t], [HALF, PAR, t], [HALF, PAR, t - PT], [-HALF, PAR, t - PT])
    g.use(M.ashlar, tint).box(0, 0, -t + 0.2, 2 * HALF, KERB, 0.4, { skip: 'bottomleftright' })
    const rnd = random(4)
    for (const k of [-1, 0, 1]) merlon(g, k * 2.2, PAR - 0.02, t - PT / 2, 1.42, 1, PT, L, rnd, { tint })
    if (L < 2 && cross) g.at(0, -h + dh + w / 2 + 1.35, t + 0.02, () => { g.use(M.marble, 0xf1ebdf).box(0, -0.12, 0, 1.0, 1.24, 0.1, { bevel: L ? 0 : 0.02 }); g.at(0, 0, 0.07, () => P.cross(g, 1.0, { mat: M.marble, tint: 0xd8cfbf, t: 0.05 })) })
    if (!L && lines) g.at(0, -h + dh + w / 2 + 2.9, t, () => slab(g, lines, { h: 0.24 }))
    // Road through the gate, sloping into the ground on both sides.
    const zs = [-t - inner, -t - 0.8, zi, t + 0.8, t + outer], ys = [-dip, 0.02, 0.02, 0.02, -dip]
    for (let i = road ? 0 : 1; i < (road ? 4 : 3); i++) {
      if (i === 0 || i === 3) for (const s of [-1, 1]) { const x = s * (w / 2 + 0.7), q = [[x, -h - dip - 0.4, zs[i]], [x, -h - dip - 0.4, zs[i + 1]], [x, -h + ys[i + 1], zs[i + 1]], [x, -h + ys[i], zs[i]]]; g.use(M.rubble, 0xe4dccd, 0.95).quad(...(s < 0 ? q : q.reverse())) }
      const a = i === 0 || i === 3 ? w / 2 + 0.7 : wi / 2; g.use(M.paving, 0xe4dccd, 0.95).quad([-a, -h + ys[i], zs[i]], [-a, -h + ys[i + 1], zs[i + 1]], [a, -h + ys[i + 1], zs[i + 1]], [a, -h + ys[i], zs[i]]) }
  }
  m.proto(name, [...far.map((f, L) => ({ far: f, build: make(L) })), { build: make(3) }], { shadow: 1 })
  return {
    h, t, half: HALF,
    collide: (g) => {
      const box = (x0, x1, y0, y1, z0, z1) => g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0)
      for (const s of [-1, 1]) {
        const b = (x0, x1, ...r) => (s > 0 ? box(x0, x1, ...r) : box(-x1, -x0, ...r))
        b(wi / 2, HALF, -h - 1, 0, -t, t)
        b(w / 2, wi / 2, -h - 1, 0, zi, t)
        b(w / 2 - 0.02, wi / 2, -h - 1, -h + 4, zi - w / 2 - 0.4, zi)
      }
      box(-wi / 2, wi / 2, -h + hi + wi / 2, 0, -t, t)
      box(-HALF, HALF, 0, 2, t - PT, t)
      box(-HALF, HALF, 0, 1.15, -t, -t + 0.4)
      if (road) g.quad([-wi / 2, -h - dip, -t - inner], [wi / 2, -h - dip, -t - inner], [wi / 2, -h + 0.02, -t - 0.8], [-wi / 2, -h + 0.02, -t - 0.8])
      g.quad([-wi / 2, -h + 0.02, -t - 0.8], [wi / 2, -h + 0.02, -t - 0.8], [wi / 2, -h + 0.02, t + 0.8], [-wi / 2, -h + 0.02, t + 0.8])
      if (road) g.quad([-wi / 2, -h + 0.02, t + 0.8], [wi / 2, -h + 0.02, t + 0.8], [wi / 2, -h - dip, t + outer], [-wi / 2, -h - dip, t + outer])
    },
  }
}
/**
 * Paved ramps on both sides of the gates laid by lay(): they start on the threshold and settle on the ground H(x, z).
 * out, back: reach in metres. fall: steepest slope of the built ramp where the ground drops away.
 */
export function gateRoads(m, id, gates, H, { out = 11, back = 9, half = 2.5, fall = 0.17, t = 1.5, only = () => true } = {}) {
  const sides = gates.filter(only).flatMap((q) => [1, -1].map((e) => {
    const c = cos(q.yaw), n = sin(q.yaw), at = (x, z) => [q.x + x * c + z * n, q.z - x * n + z * c], len = e > 0 ? (typeof out === 'function' ? out(q) : out) : back, N = ceil(len / 1.6), rows = []
    let last = q.ground + 0.02
    // Steeper where the ground drops away, so that the ramp always lands.
    const land = max(-0.6, H(...at(0, e * (t + 0.8 + len)))), f = max(fall, min(0.4, (last - land) / len + 0.02))
    for (let i = 0; i <= N; i++) {
      const z = t + 0.8 + (len * i) / N, w = half + 0.5 * smooth(3, len, z), low = max(...[-w, 0, w].map((x) => H(...at(x, e * z))))
      const y = i ? max(low + 0.07, last - (f * len) / N) : last
      last = y
      // Towards its end the paving takes up the cross slope of the ground.
      const k = smooth(0.3, 1, i / N)
      rows.push([-w, 0, w].map((x) => { const [a, b] = at(x * e, e * z); return [a, lerp(y, min(y, H(a, b) + 0.06), k) - (x ? 0.03 : 0), b] }))
    }
    return rows
  }))
  const strips = (g, skirts) => {
    for (const rows of sides) for (let i = 1; i < rows.length; i++) {
      const [p, r] = [rows[i - 1], rows[i]]
      if (skirts) g.use(M.paving, 0xe0d7c7, 0.92 + 0.1 * sin(i * 2.3 + p[1][0]))
      for (const k of [0, 1]) g.quad(r[k], r[k + 1], p[k + 1], p[k])
      if (!skirts) continue
      g.use(M.rubble, 0xe0d7c7, 0.9)
      const d = (v, y) => [v[0], v[1] - y, v[2]]
      g.quad(d(r[0], 2.2), r[0], p[0], d(p[0], 2.2)).quad(d(p[2], 2.2), p[2], r[2], d(r[2], 2.2))
    }
  }
  m.part(id, { far: 900 }, (g) => strips(g, true))
  m.collide((g) => strips(g, false))
}
/**
 * Cuts a stretch into cells [from, to, kind]: '' about one segment long, '-short' half of that. Around every centre in `mid` lies an
 * '-open' cell of exactly one segment.
 */
export function cells(a, b, mid = []) {
  const out = [], fill = (p, q) => {
    if (q - p < 0.05) return
    const u = max(1, Math.round((q - p) / (LEN / 2))), w = (q - p) / u, odd = u % 2 ? 2 * floor(u / 4) : -1
    for (let i = 0; i < u; i += i === odd ? 1 : 2) out.push([p + i * w, p + (i + (i === odd ? 1 : 2)) * w, i === odd ? '-short' : ''])
  }
  let at = a
  for (const c of mid.filter((c) => c > a && c < b).sort((p, q) => p - q)) {
    const p = max(at, c - LEN / 2), q = min(b, c + LEN / 2)
    fill(at, p)
    out.push([p, q, '-open'])
    at = q
  }
  fill(at, b)
  return out
}
/** Row of segments along a Run at offset d and height y. bend: half thickness, so that neighbours still touch on the outside of a curve. */
export function chain(m, run, sa, sb, { prefix, count, d = () => 0, y, mid = [], seed = 1, bend = 1.4 }) {
  const list = cells(sa, sb, mid).map(([s0, s1, kind]) => {
    const p = run.point(s0, d(s0)), r = run.point(s1, d(s1)), l = hypot(r[0] - p[0], r[1] - p[1])
    return { s0, s1, kind, p, r, l, x: (p[0] - r[0]) / l, z: (p[1] - r[1]) / l }
  })
  const joint = (a, b) => (a && b ? bend * Math.tan(min(1.2, abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z))) / 2) : 0)
  list.forEach((c, i) => {
    const { s0, s1, p, r, l, x, z } = c, q = random(Math.round(s0 * 7) * 13 + seed * 101), n = run.normal((s0 + s1) / 2), f = -z * n[0] + x * n[1] < 0 ? -1 : 1
    const e0 = joint(list[i - 1], c), e1 = joint(c, list[i + 1]), kind = m.protos.has(prefix + c.kind) ? c.kind : '', k = (l + e0 + e1) / (kind === '-short' ? LEN / 2 : LEN), off = (e0 - e1) / 2
    m.protos.get(prefix + (kind || q.int(count))).instances.push({ m: [x * k, 0, -f * z, (p[0] + r[0]) / 2 + x * off, (y(s0) - y(s1)) / (kind === '-short' ? LEN / 2 : LEN), 1, 0, (y(s0) + y(s1)) / 2, z * k, 0, f * x, (p[1] + r[1]) / 2 + z * off], tint: drift(s0, 0) })
    c.n = [-f * z, f * x]
  })
  // Where the row really ends, with the direction its last segment faces
  const a = list[0], b = list[list.length - 1]
  return a ? [{ s: a.s0, c: a.p, n: a.n }, { s: b.s1, c: b.r, n: b.n }] : []
}
/**
 * Masonry between a straight gate block and the end of a wall that follows the curve: the two turn and shift against each other, and one would
 * see through the open joint. A, B: { c: [x, z] on the middle line, n: outward normal, y: walk level } of gate and wall. side 1: the wall lies
 * towards larger stations, −1 towards smaller ones. rows are measured from the walk.
 */
export function joint(g, A, B, side, { t, rows, back = rows, pt = PT, par = PAR, kerb = KERB }) {
  const at = (q, d) => [q.c[0] + q.n[0] * d, q.c[1] + q.n[1] * d]
  // Seen from outside larger stations lie on the left, from the city on the right.
  const strip = (d, out, rr) => {
    const [P, Q] = (side > 0) === out ? [B, A] : [A, B], p = at(P, d), q = at(Q, d), l = hypot(q[0] - p[0], q[1] - p[1])
    if (l < 3e-3) return
    const N = [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l]
    face(g, { x0: 0, x1: l, rows: rr, map: (x, y, o) => [lerp(p[0], q[0], x / l) + N[0] * o, y + lerp(P.y, Q.y, x / l), lerp(p[1], q[1], x / l) + N[2] * o], nor: () => N, u0: p[0] + p[1] })
  }
  const lid = (d0, d1, h, mat, tint) => {
    const q = [at(A, d0), at(B, d0), at(B, d1), at(A, d1)], k = [A, B, B, A].map((o, i) => [q[i][0], o.y + h, q[i][1]])
    if (side < 0) k.reverse()
    let area = 0
    q.forEach(([x, z], i) => { const [u, v] = q[(i + 1) % 4]; area += x * v - u * z })
    // Where the two overlap there is no joint to cover.
    if ((side > 0 ? area : -area) > 1e-3) g.use(mat, tint).quad(...k)
  }
  strip(t, true, rows), strip(-t, false, back)
  strip(t - pt, false, [{ a: 0, b: par, mat: M.rubble, tint: 0xeae1d2, out: 0 }]), strip(-t + 0.42, true, [{ a: 0, b: kerb, mat: M.rubble, tint: 0xe6ddcd, out: 0 }])
  lid(-t, t - pt, 0, M.paving, 0xddd3c2), lid(t - pt, t, par, M.limestone, 0xddd4c4), lid(-t, -t + 0.42, kerb, M.limestone, 0xd8cfbe)
}
/** Tone of a piece at x, z. It drifts slowly along the wall: a jump from one piece to the next would show as a vertical line. */
const drift = (x, z) => { const t = clamp(0.5 + 1.5 * (0.7 * noise2(x / 95, z / 95, 6) + 0.3 * noise2(x / 38, z / 38, 7) - 0.5), 0, 1), c = (a, b) => Math.round(lerp(a, b, t)); return (c(0xea, 0xff) << 16) | (c(0xe1, 0xfb) << 8) | c(0xd2, 0xf2) }
/**
 * Lays a wall through nodes [{ x, z, y (walk), tower?: { name, T, scale, tint }, gate?: true }…], walked with the outside on the left.
 * A span whose first node has `gate` = { name, G } carries a gate in its middle. stairs: [{ i, at, flight }] on span i, metres from its start.
 * skip(i) leaves a span open. pick(i, k, rnd) chooses the segment look.
 */
export function lay(m, set, nodes, { stairs = [], skip = () => false, pick = null, seed = 1, closed = false } = {}) {
  const { t, h, deep } = set, rnd = random(seed * 613 + 7), out = { gates: [], spans: [], stairs: [] }, N = nodes.length
  const spans = nodes.slice(0, closed ? N : N - 1).map((a, i) => {
    const b = nodes[(i + 1) % N], L = hypot(b.x - a.x, b.z - a.z), dir = [(b.x - a.x) / L, (b.z - a.z) / L]
    // outside = left of the walking direction; local +X runs against it.
    const nor = [dir[1], -dir[0]], yaw = Math.atan2(nor[0], nor[1])
    const at = (s, d = 0) => [a.x + dir[0] * s + nor[0] * d, a.z + dir[1] * s + nor[1] * d], y = (s) => lerp(a.y, b.y, s / L)
    return { a, b, L, dir, nor, yaw, at, y, slope: (b.y - a.y) / L, i }
  })
  const put = (name, S, s0, s1, tint, len) => {
    const c = S.at((s0 + s1) / 2), k = (s1 - s0) / len, [dx, dz] = S.dir
    m.protos.get(name).instances.push({ m: [-dx * k, 0, S.nor[0], c[0], -S.slope * (s1 - s0) / len, 1, 0, S.y((s0 + s1) / 2), -dz * k, 0, S.nor[1], c[1]], tint })
  }
  // At bends both spans run on until their faces meet, in front or behind the tower.
  const reach = (A, B) => (A && B ? t * Math.tan(min(1.4, abs(Math.atan2(A.dir[0] * B.dir[1] - A.dir[1] * B.dir[0], A.dir[0] * B.dir[0] + A.dir[1] * B.dir[1]))) / 2) : 0)
  spans.forEach((S, i) => {
    if (skip(S.i)) return
    const holes = [], here = stairs.filter((q) => q.i === S.i), g0 = S.a.gate
    const prev = spans[i - 1] ?? (closed ? spans[N - 1] : null), next = spans[i + 1] ?? (closed ? spans[0] : null), open0 = !prev || skip(prev.i), open1 = !next || skip(next.i)
    // A free end runs on behind its tower and is closed by a rough end wall.
    const free = (node) => (node.tower ? (node.tower.T?.w ?? 8) * 0.5 - 0.35 : 0.2)
    const e0 = open0 ? free(S.a) : reach(prev, S), e1 = open1 ? free(S.b) : reach(S, next)
    for (const [is, s, e] of [[open0, -e0, -1], [open1, S.L + e1, 1]]) {
      if (!is) continue
      const q = [[t, -h - deep], [-t, -h - deep], [-t, KERB], [t, PAR]].map(([d, y]) => { const [x, z] = S.at(s, d); return [x, S.y(s) + y, z] })
      m.part(`${set.prefix}-end-${seed}-${i}${e}`, { far: 1500 }, (g) => { g.use(M.rubble, 0xe0d6c6, 0.92); e > 0 ? g.quad(...q.reverse()) : g.quad(...q) })
      m.collide((g) => g.quad(...q))
    }
    let ranges = [[-e0, S.L + e1]]
    if (g0) {
      const c = S.L / 2, [x, z] = S.at(c), y = S.y(c)
      put(g0.name, S, c - HALF, c + HALF, 0xffffff, 2 * HALF)
      m.collide((g) => g.at(x, y, z, S.yaw, () => g0.G.collide(g)))
      out.gates.push({ ...g0, span: S, x, z, y, yaw: S.yaw, ground: y - g0.G.h })
      ranges = [[-e0, c - HALF], [c + HALF, S.L + e1]]
      holes.push([c - HALF, c + HALF])
    }
    for (const [a, b] of ranges) {
      cells(a, b, here.map((q) => q.at + q.flight.land / 2)).forEach(([s0, s1, kind], k) => put(set.prefix + (kind || (pick ? pick(S.i, k, rnd) : rnd.int(set.count))), S, s0, s1, (rnd(), drift(...S.at(s0))), kind === '-short' ? LEN / 2 : LEN))
    }
    for (const q of here) {
      const f = q.flight, s = f.s > 0 ? q.at + f.land : q.at, [x, z] = S.at(s, -t), y = S.y(s)
      m.instance(f.name, x, y, z, S.yaw)
      m.collide((g) => g.at(x, y, z, S.yaw, () => f.collide(g)))
      out.stairs.push({ span: S, at: s, foot: s + (f.s > 0 ? f.len : -f.len), x, z, y })
    }
    // Colliders of the plain stretches: faces, walk, parapet, kerb.
    m.collide((g) => {
      const sheet = (s0, s1, d, lo, hi) => { const [p, q] = [S.at(s0, d), S.at(s1, d)]; g.quad([p[0], S.y(s0) + lo, p[1]], [q[0], S.y(s1) + lo, q[1]], [q[0], S.y(s1) + hi, q[1]], [p[0], S.y(s0) + hi, p[1]]) }
      for (const [a, b] of ranges) {
        sheet(a, b, t, -h - deep, 2)
        sheet(a, b, t - PT, 0, 2)
        sheet(a, b, -t, -h - deep, -0.02)
        const [p, q, r, u] = [S.at(a, -t), S.at(b, -t), S.at(b, t), S.at(a, t)]
        g.quad([p[0], S.y(a), p[1]], [q[0], S.y(b), q[1]], [r[0], S.y(b), r[1]], [u[0], S.y(a), u[1]])
        let at = a
        for (const q of here.map((q) => [q.at + 0.1, q.at + q.flight.land - 0.1]).filter(([u, v]) => v > a && u < b).sort((u, v) => u[0] - v[0]).concat([[b, b]])) {
          if (q[0] > at) sheet(at, q[0], -t + 0.4, 0, 1.15)
          at = q[1]
        }
      }
    })
    out.spans.push(S)
  })
  // Towers stand on the nodes and look between the directions of their two spans.
  nodes.forEach((q, i) => {
    if (!q.tower) return
    const A = spans[i - 1] ?? (closed ? spans[N - 1] : null), B = spans[i], n = [(A?.nor[0] ?? 0) + (B?.nor[0] ?? 0), (A?.nor[1] ?? 0) + (B?.nor[1] ?? 0)]
    const yaw = q.tower.yaw ?? Math.atan2(n[0], n[1]), { name, T, scale = 1, tint = 0xffffff, back = 0 } = q.tower, d = t - back
    const x = q.x + sin(yaw) * d, z = q.z + cos(yaw) * d
    m.instance(name, x, q.y, z, yaw, { scale, tint })
    if (T) m.collide((g) => g.at(x, q.y, z, yaw, () => T.collide(g), { scale }))
    q.at = [x, z, yaw]
  })
  return out
}
export { HALF as GATE_HALF, BRICKS, RING, reveal, textWidth, ceil, floor, min }

export { LEN, PAR, PT, seamless }
