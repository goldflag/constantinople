// The repeated pieces of the nave: niche with a peacock, straight bay, carved pier, parapet, coffer, inlaid column, vaults of the aisles.
import { PI, TAU, abs, cos, hypot, lerp, max, min, pow, random, sin, sqrt } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import { curve } from '../churches/paint.js'
import { B, CX, G, HL, IN, INNER, N, ND, R, RISE, RO, RT, SPR, STONE, bend } from './dims.js'
const { M, P } = L

export const ARC = (R * PI) / 3 // width of one bay of an exedra
export const NICHE = { r: 1.4, h: 3.4, d: 0.98 } // half width, height of the springing, depth of the shell
export const DOOR = { r: 1.05, h: 3.4 } // openings between the exedrae
const TOP = HL - 0.45, MARBLE = 0xf2ebdd
// What five centuries have left of the paint.
const PAINT = { ground: 0x7f9fb8, band: 0x6f93b4, barb: [0xa9c4ae, 0xc3d2b4], ring: 0xe9d49a, eye: 0x31557e, pupil: 0x1f3a34, leaf: 0xbfd0ae, grape: 0x9a7ea0, body: 0xe2e6dc }

const arcTop = (r, h, n, k = 1) => Array.from({ length: n + 1 }, (_, i) => [-r * cos((i / n) * PI) * k, h + r * sin((i / n) * PI)])
/** Flat front of a bay with an arched opening down to the floor. */
const plate = (g, w, r, h, top, z, n, back = false, square = false) => {
  const l = square ? [[-r, h], [r, h]] : arcTop(r, h, n)
  g.shape([[-w / 2, 0], [-r, 0], ...l, [r, 0], [w / 2, 0], [w / 2, top], [-w / 2, top]], [], (a, b) => [a, b, z], back)
}
/** Raised mouldings and the painted band for the poem round an arch, with its level ends over the piers. */
function archivolt(g, w, r, h, fine) {
  const n = fine ? 28 : 12, ring = (a, b, z, id, tint) => g.use(id, tint).surf(n, fine ? 2 : 1, (u, v) => { const q = a + (b - a) * v, t = (1 - u) * PI; return [q * cos(t), h + q * sin(t), fine ? z * pow(sin(PI * max(0.02, min(0.98, v))), 0.5) + 0.004 : z] })
  ring(r + 0.07, r + 0.33, 0.006, M.marble, PAINT.band)
  ring(r - 0.005, r + 0.075, 0.07, M.marble, MARBLE)
  ring(r + 0.32, r + 0.4, 0.08, M.marble, MARBLE)
  const x0 = r + 0.33
  if (w / 2 - x0 < 0.05) return
  for (const s of [-1, 1]) {
    const a = s < 0 ? -w / 2 : x0, b = s < 0 ? -x0 : w / 2
    g.use(M.marble, PAINT.band).quad([a, h - 0.12, 0.012], [b, h - 0.12, 0.012], [b, h + 0.16, 0.012], [a, h + 0.16, 0.012])
    g.use(M.marble, MARBLE)
    for (const y of [h - 0.17, h + 0.15]) L.fillet(g, a, b, y, 0.05, 0, 0.05)
  }
}
/** Vine climbing from the pier into the corner above the arch: stem, five-lobed leaves, bunches of grapes. */
function vine(g, w, r, h, seed, fine) {
  const rr = random(seed), W = w / 2, k = (W - r - 0.4) // free width beside the arch
  for (const q of [-1, 1]) {
    const pts = [[W - 0.12, h + 0.3], [W - 0.12 - min(0.3, k), h + 0.62], [W - 0.12, h + 0.95], [W - 0.42, h + 1.22], [W - 0.2, h + 1.52], [W - 0.62, h + 1.6], [W - 0.95, h + 1.52], [W - 1.28, h + 1.66]].filter(([x, y]) => hypot(x, y - h) > r + 0.46 && y < TOP - 0.04)
    if (pts.length < 2) continue
    const stem = curve(pts, 5)
    g.use(M.marble, 0xdfe2cc).tube(stem.map(([x, y]) => [q * x, y, 0.02]), 0.03, { seg: fine ? 6 : 4, end: 0.012, caps: false })
    for (let i = 0; i < stem.length; i += fine ? 1 : 3) for (const e of [-1, 1]) {
      const [x, y] = stem[i], X = x + e * (0.1 + rr() * 0.05), Y = y + (rr() - 0.5) * 0.1
      if (hypot(X, Y - h) < r + 0.46 || Y > TOP - 0.05 || X > W - 0.03 || X < 0.1) continue
      if (fine && rr() < 0.2) { g.use(M.marble, PAINT.grape); for (const [a, b] of [[0, 0], [0.036, 0.008], [-0.036, 0.008], [0.018, -0.036], [-0.018, -0.036], [0, -0.07]]) g.ball(q * X + a, Y + b, 0.02, 0.023, { seg: 6 }); continue }
      const a0 = rr() * TAU, f = 0.1 + rr() * 0.035
      g.use(M.marble, rr() < 0.6 ? PAINT.leaf : MARBLE).surf(fine ? 15 : 5, fine ? 2 : 1, (u, v) => { const b = a0 + u * TAU, l = f * (1 - v) * (0.72 + 0.28 * cos(5 * b)); return [q * X + cos(b) * l, Y + sin(b) * l, 0.008 + 0.045 * sin(PI * min(1, 0.12 + v) * 0.8)] })
    }
  }
}
/** The bird: body in high relief standing on a leaf at the foot of the shell, the tail spread over the whole shell. */
function peacock(g, fine, headless) {
  const { r, h: H, d } = NICHE
  const on = (X, Y, l) => { const q = min(0.995, hypot(X, Y)), k = q / (hypot(X, Y) || 1), z = sqrt(1 - q * q); return [X * k * (r - l), H + Y * k * (r - l), -z * (d - l)] }
  g.use(M.marble, PAINT.ground).surf(fine ? 26 : 12, fine ? 10 : 5, (u, v) => { const a = PI * (1 - u), e = (v * PI) / 2; return on(cos(a) * cos(e), sin(a) * cos(e), 0) }, { flip: true })
  const rows = fine ? [[0.9, 17, 1], [0.7, 14, 0.92], [0.5, 11, 0.8]] : [[0.88, 11, 1.3], [0.58, 8, 1.1]]
  // Barbed shafts, longest row first, each row covering the ends of the next.
  rows.forEach(([q1, n, f], j) => {
    for (let k = 0; k < n; k++) {
      const a = PI * (0.03 + (0.94 * k) / (n - 1)), c = cos(a), s = sin(a), wd = (q) => (0.03 + (1.42 * q) / n)
      g.use(M.marble, PAINT.barb[(k + j) % 2]).surf(fine ? 4 : 2, fine ? 9 : 3, (u, v) => { const q = lerp(0.14, q1, v), e = (0.5 - u) * 2 * wd(q) * (1 - 0.45 * pow(v, 7)); return on(q * c - e * s, q * s + e * c, 0.012 + 0.018 * j + (0.022 + (fine ? 0.007 * sin(v * 46) : 0)) * sin(PI * u)) })
      const X = q1 * 0.965 * c, Y = q1 * 0.965 * s, R1 = 0.074 * f, eye = (e0, e1, l0, l1, tint, m) => g.use(M.marble, tint).surf(fine ? 14 : 7, m, (u, v) => { const b = u * TAU, e = lerp(e0, e1, v) * R1, ex = cos(b) * e * 1.2, ey = sin(b) * e * 0.9; return on(X + ex * c - ey * s, Y + ex * s + ey * c, lerp(l0, l1, v) + 0.018 * j + (m > 1 ? 0.02 * sin(PI * v) : 0)) })
      eye(1, 0.62, 0.035, 0.05, PAINT.ring, fine ? 2 : 1)
      eye(0.64, 0.02, 0.05, 0.052, PAINT.eye, 1)
      if (fine) eye(0.3, 0.02, 0.056, 0.064, PAINT.pupil, 1)
    }
  })
  // Bracket: half-round ledge on a spread leaf. The bird stands on it.
  g.at(0, H, -d * 0.4, 0, () => {
    const seg = fine ? 22 : 8, BLUE = 0x5f8fb6, NECK = 0x4a7ba6, z0 = -0.14
    g.use(M.marble, MARBLE).surf(seg, fine ? 6 : 2, (u, v) => { const a = (u - 0.5) * TAU, e = lerp(0.1, 0.33, pow(v, 0.55)) * (1 + 0.07 * cos(a * 7) * (1 - v)); return [e * sin(a), lerp(-0.2, 0, v), e * cos(a) * 0.95 + z0] })
    g.use(M.marble, 0xe6decf).lathe([[0.35, -0.03], [0.36, 0], [0.35, 0.03], [0, 0.031]], { seg, z: z0 })
    if (fine) for (const a of [-0.9, -0.3, 0.3, 0.9]) g.at(0.2 * sin(a), -0.2, z0 + 0.2 * cos(a), a, () => P.acanthus(g.use(M.marble, MARBLE), 0.16, 0.2, 0.3, 1), { pitch: 0.35 })
    // Egg-shaped body, breast forward.
    const pr = [[0.02, 0.17, -0.02], [0.105, 0.2, 0], [0.168, 0.28, 0.02], [0.19, 0.38, 0.045], [0.176, 0.48, 0.06], [0.135, 0.57, 0.062], [0.092, 0.65, 0.055], [0.066, 0.73, 0.045]]
    const q = (v) => { const t = max(0, min(1, v)) * (pr.length - 1), k = min(pr.length - 2, t | 0), f = t - k; return [0, 1, 2].map((c) => lerp(pr[k][c], pr[k + 1][c], f)) }
    const skin = (a, v, l = 0) => { const [e, y, f] = q(v); return [(e + l) * sin(a), y, (e * 1.02 + l) * cos(a) + z0 + f] }
    g.use(M.marble, BLUE).surf(seg, fine ? 14 : 6, (u, v) => skin(u * TAU, v))
    if (fine) for (let k = 0; k < 9; k++) for (let j = 0; j < 8; j++) { const v = 0.16 + k * 0.088, a = -1.15 + ((j + (k % 2) / 2) * 2.3) / 7.5; g.use(M.marble, [0x7db0b4, 0x9cc4bb, 0x4f86ae][(j + k * 2) % 3]).surf(6, 1, (u, w) => { const b = PI + u * PI; return skin(a + cos(b) * 0.165 * (1 - w), v + sin(b) * 0.06 * (1 - w), 0.003 + 0.013 * (w < 0.5 ? 1 : 0)) }) }
    for (const e of [-1, 1]) {
      // Drooping wing: three rows of quills, set a little off the body.
      g.use(M.marble, 0xd8c39a).surf(fine ? 16 : 4, fine ? 10 : 3, (u, v) => { const x = e * lerp(0.13, 0.3, u) * (1 - 0.25 * v), y = lerp(0.6, 0.1 + 0.16 * u * u, v), k = fine ? 0.012 * abs(sin(u * PI * 5)) * v : 0; return [x, y, z0 + 0.06 + 0.1 * (1 - u) * cos(v * 1.3) - 0.1 * u + 0.05 * sin(PI * v) + k] }, { flip: e > 0 })
      if (!fine) continue
      g.use(M.marble, 0xa3bfae).surf(12, 5, (u, v) => { const x = e * lerp(0.12, 0.27, u), y = lerp(0.62, 0.4 + 0.03 * cos(u * PI * 7), v); return [x, y, z0 + 0.085 + 0.1 * (1 - u) * cos(v) - 0.1 * u + 0.045 * sin(PI * v * 0.6)] }, { flip: e > 0 })
      // Legs with three toes.
      const x = e * 0.07
      g.use(M.marble, 0xdcc59c).tube([[x, 0.26, z0 + 0.05], [x * 1.05, 0.14, z0 + 0.03], [x * 1.1, 0.04, z0 + 0.09]], 0.017, { seg: 6 })
      for (const t of [-0.5, 0, 0.5]) g.tube([[x * 1.1, 0.045, z0 + 0.09], [x * 1.1 + 0.075 * sin(t), 0.04, z0 + 0.09 + 0.08 * cos(t)]], 0.011, { seg: 5, end: 0.006 })
    }
    const s = fine ? 12 : 6, Z = z0 + 0.045
    g.use(M.marble, NECK)
    if (headless) { g.tube([[0, 0.71, Z], [-0.01, 0.78, Z + 0.015], [0.004, 0.83, Z + 0.02]], 0.064, { seg: s, end: 0.053, caps: false }); g.use(M.rubble, 0xf6f0e4).ball(0.003, 0.826, Z + 0.02, 0.052, { seg: 7 }); return }
    const line = curve([[0, 0.71, Z], [0, 0.82, Z + 0.04], [0, 0.93, Z + 0.035], [0, 1.02, Z + 0.02], [0, 1.09, Z + 0.045]].map((p) => [p[1], p[2]]), fine ? 4 : 2).map(([y, z]) => [0, y, z])
    g.tube(line, 0.064, { seg: s, end: 0.04, caps: false })
    g.at(0, 1.105, Z + 0.07, 0, () => {
      g.use(M.marble, NECK).ball(0, 0, 0, 0.056, { seg: s })
      g.use(M.gilt, 0xe8d2a0).tube([[0, -0.004, 0.04], [0, -0.02, 0.09], [0, -0.05, 0.125]], 0.022, { seg: 6, end: 0.004 })
      if (!fine) return
      for (const e of [-1, 1]) { g.use(M.marble, 0xf0ece0).ball(e * 0.04, 0.01, 0.028, 0.02, { seg: 7 }); g.use(M.blackmarble).ball(e * 0.05, 0.011, 0.036, 0.011, { seg: 6 }) }
      for (const e of [-2, -1, 0, 1, 2]) { const a = e * 0.3, X = 0.15 * sin(a), Y = 0.05 + 0.13 * cos(a); g.use(M.marble, NECK).tube([[X * 0.2, 0.045, 0], [X, Y, -0.01]], 0.006, { seg: 4 }); g.use(M.marble, 0xe9d49a).ball(X, Y, -0.01, 0.017, { seg: 6 }) }
    })
  })
}
/** Bay of an exedra, front hollow towards +Z. variant 1 has lost the head of its bird. */
export function niche(m, variant = 0) {
  const { r, h: H, d } = NICHE, w = ARC
  return L.piece(m, `niche-${variant}`, { far: 17, plain: 44, interior: true }, (g) => draw(g))
  function draw(g) {
    const fine = !g.level, solid = g.solid
    g.solid = false
    g.warp(bend, fine ? 0.4 : 0.8, (q) => {
      const n = fine ? 28 : 12
      plate(q.use(...STONE), w, r, H, TOP, 0, n)
      // Pier: sides of the opening, its flat head behind the shell, the back towards the aisle.
      q.use(M.proconnesian, 0xe6ddcd).quad([-r, 0, 0], [-r, 0, -RT], [-r, H, -RT], [-r, H, 0]).quad([r, 0, -RT], [r, 0, 0], [r, H, 0], [r, H, -RT])
      q.use(...STONE).surf(n, 1, (u, v) => { const x = -r + 2 * r * u; return [x, H, lerp(-RT, -d * sqrt(max(0, 1 - (x / r) ** 2)), v)] })
      plate(q.use(...INNER), w, r, H, HL, -RT, 2, true, true)
      peacock(q, fine, variant === 1)
      // Rim between the front and the shell.
      q.use(...STONE).surf(n, 1, (u, v) => { const a = PI * (1 - u); return [r * cos(a), H + r * sin(a), -0.13 * v] }, { flip: true })
      // Slabs on the back of the piers.
      if (fine) for (const s of [-1, 1]) q.at(s < 0 ? -r - 0.02 : w / 2 - 0.01, 0, -RT, PI, () => L.revet(q, w / 2 - r - 0.02, 0, H + 0.1, [], { seed: 3 + s, plinth: 0.24, rows: [{ h: 1.5, w: 1, mats: [M.verde] }, { h: 0.22, w: 1, mats: [M.porphyry] }, { h: 1.54, w: 1, mats: [M.proconnesian] }] }))
      archivolt(q, w, r, H, fine)
      vine(q, w, r, H, 7 + variant, fine)
      if (fine) L.carvedCornice(q, [[-w / 2, 0], [w / 2, 0]], TOP, 0.45, { out: 0.36, caps: false, tint: MARBLE })
      else q.use(M.marble, 0xe6dccb).sweep([[0, 0], [0.1, 0.05], [0.33, 0.32], [0.36, 0.45], [0, 0.45]], [[-w / 2, 0], [w / 2, 0]], { y: TOP, caps: false })
    })
    g.solid = solid
    if (fine) g.collider(() => {
      for (const s of [-1, 1]) g.at(0, 0, R, -s * ((r + w / 2) / 2 / R), () => g.box(0, 0, -R - RT / 2, w / 2 - r + 0.04, HL, RT))
      g.box(0, H, -RT / 2, 2 * r + 0.6, HL - H, RT)
    })
  }
}
/** Bay between two exedrae: arch in a plain wall, w wide, with a cross of vines in the corners. */
export function straight(m, w) {
  const { r, h: H } = DOOR
  return L.piece(m, `straight-${w.toFixed(2)}`, { far: 20, plain: 60, interior: true }, (g) => {
    const fine = !g.level, solid = g.solid, n = fine ? 24 : 10
    g.solid = false
    plate(g.use(...STONE), w, r, H, TOP, 0, n)
    g.use(M.proconnesian, 0xe6ddcd)
    const l = [[-r, 0], ...arcTop(r, H, n), [r, 0]]
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; g.quad([a[0], a[1], 0], [a[0], a[1], -ND], [b[0], b[1], -ND], [b[0], b[1], 0]) }
    plate(g.use(...INNER), w, r, H, HL, -ND, n, true)
    if (fine) for (const s of [-1, 1]) g.at(s < 0 ? -r - 0.02 : w / 2, 0, -ND, PI, () => L.revet(g, w / 2 - r - 0.02, 0, H + 0.1, [], { seed: 9 + s, plinth: 0.24, rows: [{ h: 1.5, w: 1, mats: [M.verde] }, { h: 0.22, w: 1.2, mats: [M.porphyry] }, { h: 1.54, w: 1, mats: [M.proconnesian] }] }))
    archivolt(g, w, r, H, fine)
    vine(g, w, r, H, 23, fine)
    const path = [[-w / 2, -0.4], [-w / 2, 0], [w / 2, 0], [w / 2, -0.4]]
    if (fine) L.carvedCornice(g, path, TOP, 0.45, { out: 0.36, caps: false, tint: MARBLE })
    else g.use(M.marble, 0xe6dccb).sweep([[0, 0], [0.1, 0.05], [0.33, 0.32], [0.36, 0.45], [0, 0.45]], path, { y: TOP, caps: false })
    g.solid = solid
    if (fine) g.collider(() => { for (const s of [-1, 1]) g.box((s * (r + w / 2)) / 2, 0, -ND / 2, w / 2 - r, HL, ND); g.box(0, H + r, -ND / 2, 2 * r, HL - H - r, ND) })
  })
}
/**
 * Carved pier in front of a wall, 1 m wide and 3.23 m high, after the two pillars that stand beside San Marco in Venice:
 * 0 squares with stars and rosettes, 1 tree with pomegranates and palmettes, 2 lozenges.
 */
export function pier(m, kind) {
  return L.piece(m, `pier-${kind}`, { far: 13, plain: 50, interior: true, solid: false }, (g) => {
    const fine = !g.level, b = fine ? 0.01 : 0, t = 0.09, w = 0.94, y0 = 0.36, y1 = 2.72, H = y1 - y0
    g.use(M.marble, 0xe6ddcd).box(0, 0, t / 2, w + 0.14, 0.2, t + 0.12, { bevel: b, skip: 'bottom back' }).box(0, 0.2, t / 2, w + 0.06, 0.16, t + 0.05, { bevel: b * 2, skip: 'back' })
    g.use(M.marble, MARBLE).box(0, y0, t / 2, w, H, t, { bevel: b, skip: 'back' })
    // Capital: basket of leaves under a square block.
    g.use(M.carved, MARBLE)
    const c = [[w / 2, y1, t], [w / 2 + 0.1, y1 + 0.36, t + 0.12]]
    g.quad([-c[0][0], c[0][1], c[0][2]], [c[0][0], c[0][1], c[0][2]], [c[1][0], c[1][1], c[1][2]], [-c[1][0], c[1][1], c[1][2]])
    for (const s of [-1, 1]) s > 0 ? g.quad([c[0][0], y1, t], [c[0][0], y1, 0], [c[1][0], c[1][1], 0], [c[1][0], c[1][1], c[1][2]]) : g.quad([-c[0][0], y1, 0], [-c[0][0], y1, t], [-c[1][0], c[1][1], c[1][2]], [-c[1][0], c[1][1], 0])
    if (fine) for (let i = 0; i < 5; i++) g.at((i - 2) * 0.21, y1 + 0.01, t + 0.02, 0, () => P.acanthus(g.use(M.marble, MARBLE), 0.24, 0.36, 0.34, 1), { pitch: 0.16 })
    g.use(M.marble, 0xe6ddcd).box(0, y1 + 0.36, t / 2 + 0.03, w + 0.28, 0.15, t + 0.2, { bevel: b, skip: 'back' })
    if (!fine) return g.use(M.carved, 0xe9e1d1).quad([-w / 2 + 0.1, y0 + 0.1, t + 0.004], [w / 2 - 0.1, y0 + 0.1, t + 0.004], [w / 2 - 0.1, y1 - 0.1, t + 0.004], [-w / 2 + 0.1, y1 - 0.1, t + 0.004])
    const line = (pts, r = 0.018, tint = MARBLE) => g.use(M.marble, tint).tube(pts.map(([x, y]) => [x, y, t + 0.012]), r, { seg: 5, caps: false })
    const star = (x, y, r, n, tint, turn = 0) => g.use(M.marble, tint).surf(n * 2, 1, (u, v) => { const a = turn + u * TAU, q = r * (1 - v) * (round2(u * n * 2) % 2 ? 0.42 : 1); return [x + sin(a) * q, y + cos(a) * q, t + 0.004 + 0.045 * v] }, { flip: true })
    const palm = (x, y, s, a0 = 0) => { for (let i = -3; i <= 3; i++) { const a = a0 + i * 0.42, l = s * (1 - abs(i) * 0.1), c2 = [x + (sin(a) * l) / 2, y + (cos(a) * l) / 2]; g.use(M.marble, i % 2 ? MARBLE : 0xcfdcc4).surf(6, 1, (u, v) => { const b = u * TAU, p = cos(b) * l * 0.5 * (1 - v), q = sin(b) * s * 0.11 * (1 - v); return [c2[0] + sin(a) * p + cos(a) * q, c2[1] + cos(a) * p - sin(a) * q, t + 0.004 + 0.04 * v] }, { flip: true }) } }
    const fruit = (x, y, r) => { g.use(M.marble, 0xe9c9a8).surf(10, 4, (u, v) => { const a = u * TAU, e = (v * PI) / 2; return [x + r * cos(a) * cos(e), y + r * sin(a) * cos(e), t + r * 0.7 * sin(e)] }); star(x, y + r * 1.12, r * 0.42, 5, MARBLE) }
    const x1 = w / 2 - 0.07
    line([[-x1, y0 + 0.07], [x1, y0 + 0.07], [x1, y1 - 0.07], [-x1, y1 - 0.07], [-x1, y0 + 0.07]], 0.022)
    if (kind === 0) {
      const nx = 3, a = (2 * x1) / nx, ny = Math.round((H - 0.14) / a), h = (H - 0.14) / ny
      for (let j = 1; j < ny; j++) line([[-x1, y0 + 0.07 + j * h], [x1, y0 + 0.07 + j * h]], 0.016)
      for (let i = 1; i < nx; i++) line([[-x1 + i * a, y0 + 0.07], [-x1 + i * a, y1 - 0.07]], 0.016)
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = -x1 + (i + 0.5) * a, y = y0 + 0.07 + (j + 0.5) * h; (i + j) % 2 ? star(x, y, a * 0.42, 8, 0xd6cfe0) : (star(x, y, a * 0.44, 4, MARBLE, PI / 4), star(x, y, a * 0.24, 6, 0xe6d6a6)) }
    } else if (kind === 1) {
      line([[0, y0 + 0.1], [0, y1 - 0.5]], 0.028)
      for (let j = 0; j < 4; j++) for (const s of [-1, 1]) {
        const y = y0 + 0.22 + j * 0.46, p = curve([[0, y], [s * 0.16, y + 0.06], [s * 0.3, y + 0.2], [s * 0.28, y + 0.36], [s * 0.17, y + 0.36]], 4)
        line(p, 0.015)
        j % 2 ? palm(s * 0.17, y + 0.3, 0.19, s * 0.2) : fruit(s * 0.18, y + 0.29, 0.066)
      }
      palm(0, y1 - 0.5, 0.36)
    } else {
      const n = 5, h = (H - 0.14) / n
      for (let j = 0; j < n; j++) { const y = y0 + 0.07 + j * h, c2 = y + h / 2; line([[0, y], [x1, c2], [0, y + h], [-x1, c2], [0, y]], 0.018); star(0, c2, 0.13, 8, 0xd6cfe0); star(0, c2, 0.07, 5, 0xe6d6a6); for (const s of [-1, 1]) palm(s * (x1 - 0.03), y + (j ? 0 : 0.02), 0.13, -s * 0.8) }
    }
  })
}
const round2 = (x) => Math.round(x)
/** Marble parapet of the galleries, w wide; made once and stretched. */
export const rail = (m) => L.piece(m, 'gallery-rail', { interior: true, far: 26, plain: 80 }, (g) => (g.level ? g.use(M.marble, 0xf0e8da).box(0, 0, 0, 2.8, 1.02, 0.16) : P.parapet(g, 2.8, { h: 1.0, every: 2.8 })))
/** One coffer of the gilded ceiling, a × b, seen from below; y = 0 is the face of the beams. lost: the rosette has fallen. */
export function coffer(m, a, b, lost = false) {
  return L.piece(m, `coffer-${lost ? 1 : 0}`, { interior: true, far: 26, plain: 1e3, solid: false, shadow: false }, (g) => {
    const fine = !g.level, GILT = [M.gilt, 0xf2d79a], W = a / 2, D = b / 2, f = 0.17
    const step = (w0, d0, y0, w1, d1, y1) => { // sloping frame facing down
      g.quad([-w0, y0, -d0], [w0, y0, -d0], [w1, y1, -d1], [-w1, y1, -d1]).quad([w0, y0, d0], [-w0, y0, d0], [-w1, y1, d1], [w1, y1, d1]).quad([w0, y0, -d0], [w0, y0, d0], [w1, y1, d1], [w1, y1, -d1]).quad([-w0, y0, d0], [-w0, y0, -d0], [-w1, y1, -d1], [-w1, y1, d1])
    }
    g.use(...GILT)
    step(W, D, 0, W - f, D - f, 0)
    step(W - f, D - f, 0, W - f - 0.03, D - f - 0.03, 0.16)
    if (fine) { g.use(M.mosaic, 0x8c3b2e); step(W - f - 0.03, D - f - 0.03, 0.16, W - f - 0.1, D - f - 0.1, 0.16); g.use(...GILT) }
    const k = fine ? 0.1 : 0.03
    step(W - f - k, D - f - k, 0.16, W - f - 0.17, D - f - 0.17, 0.32)
    g.use(M.cloth, 0x35507c)
    const w = W - f - 0.17, d = D - f - 0.17
    g.quad([-w, 0.32, -d], [w, 0.32, -d], [w, 0.32, d], [-w, 0.32, d])
    if (lost) return
    g.use(...GILT)
    const n = fine ? 24 : 8
    g.surf(n, fine ? 4 : 1, (u, v) => { const t = u * TAU, q = 0.31 * (1 - v) * (0.72 + 0.28 * abs(cos(t * 4))); return [cos(t) * q, 0.3 - 0.13 * sin((v * PI) / 2) - (fine ? 0.03 * sin(v * PI * 2) : 0), sin(t) * q] })
  })
}
/** Slender column inlaid with amethyst, green glass and gold: pieces of two were found in the ruins. 2.6 m high, r 0.15. */
export function inlaid(m) {
  const H = 2.6, r = 0.15, cap = 0.34, base = 0.17, top = H - cap
  return L.need(m, 'ciborium-inlaid', (name) => m.proto(name, [0, 1, 2].map((l) => ({ far: [11, 40, 180][l], build: (g) => {
    const seg = [24, 12, 6][l]
    g.use(M.marble, 0xf2ede2).box(0, 0, 0, r * 2.7, base * 0.45, r * 2.7, { bevel: l ? 0 : 0.01 }).lathe([[r * 1.3, 0.4], [r * 1.36, 0.55], [r * 1.2, 0.7], [r * 1.22, 0.85], [r * 1.05, 1]].map(([a, b]) => [a, b * base]), { seg })
    g.use(l === 2 ? M.rosso : M.marble, l === 2 ? 0xb9a2c4 : 0xf3e6c6).lathe([[r, base * 0.9], [r * 0.97, top]], { seg })
    if (l < 2) {
      const n = 8, k = 14, h = (top - base) / k, at = (a, y, e) => { const q = lerp(r, r * 0.97, y / top) + e; return [q * sin(a), y, q * cos(a)] }
      for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) / 2) / n) * TAU, y = base + (j + 0.5) * h, w = PI / n
        const gem = (a0, y0, p, q, id, tint, lift) => { const c = [[0, -q], [p, 0], [0, q], [-p, 0]].map(([s, t]) => at(a0 + s, y0 + t, 0.002)), o = at(a0, y0, lift); for (let e = 0; e < 4; e++) g.use(id, tint).tri(c[e], c[(e + 1) % 4], o) }
        gem(a, y, w * 0.9, h * 0.94, M.gilt, 0xf4d58c, 0.004)
        gem(a, y, w * 0.72, h * 0.75, M.marble, (i + j) % 3 ? 0x6d4596 : 0x8258a8, 0.013)
        if (!l) gem(a + w, y, w * 0.24, h * 0.24, M.marble, 0x2f8a62, 0.01)
      }
    }
    for (const y of [base, top - 0.03]) g.use(M.gilt, 0xf0d9a8).lathe([[r * 1.02, 0], [r * 1.1, 0.012], [r * 1.02, 0.03]], { y, seg })
    g.at(0, top, 0, () => P.capital(g, r * 0.92, cap, 'polyeuktos', M.marble, l === 2 ? 2 : 1))
  } })), { shadow: 1, interior: true, solid: 'cylinder', solidScale: 0.85 }))
}

// ------------------------------------------------------------------ vaults of the aisles

/** Height of the vault over a bay, X and Z running from −1 to 1 between its corners. */
export const rise = (X, Z) => SPR + RISE * sqrt(max(0, 1 - (X * X + Z * Z) / 2))
const DEEP = 0.17, HALF = 0.32 // ribs: depth under the vault, half width
/** Vault over an area between the curves xa(z) and xb, z from −hz to hz, y = 0 the floor. */
export function sail(g, xa, xb, hz, mat, nx = 12, nz = 12) {
  g.use(...mat).surf(nx, nz, (u, v) => { const z = lerp(-hz, hz, v); return [lerp(xa(z), xb, u), rise(2 * u - 1, z / hz), z] }, { uv: (u, v) => [lerp(xa(0), xb, u), v * hz * 2] })
}
/** Rib along x at z between xa and xb, or along z at x (turned): soffit and both sides. */
export function rib(g, len, mat, seg = 14) {
  const y = (u) => rise(2 * u - 1, 1), X = (u) => (u - 0.5) * len
  g.use(...mat).surf(seg, 1, (u, v) => [X(u), y(u) - DEEP, lerp(-HALF, HALF, v)])
  for (const s of [-1, 1]) g.surf(seg, 1, (u, v) => [X(u), y(u) - DEEP + v * 0.6, s * HALF], { flip: s < 0 })
}
/** Inner edge of the aisle seen from the middle of a bay, kind: 'E' exedra, 'S' between two, 'A' / 'Z' the ends with one exedra at −z / +z. */
export const inner = (kind) => (z) => {
  const far = kind === 'E' ? abs(z) : kind === 'S' ? B - abs(z) : kind === 'A' ? B + z : B - z
  return max(N + ND, far < RO ? N + sqrt(RO * RO - far * far) : 0) - 0.06
}
/** Both vaults of one bay of the aisles (or galleries) with the ribs on its −z side and between the columns. */
export function aisle(m, kind, [ma, mb, mr]) {
  return L.piece(m, `aisle-${kind}`, { interior: true, far: 30, plain: 130, solid: false }, (g) => {
    const n = g.level ? 6 : 14, e = inner(kind)
    sail(g, e, CX, B / 2, ma, n, n)
    sail(g, () => CX, IN + 0.05, B / 2, mb, n, n)
    g.at(CX, 0, 0, PI / 2, () => rib(g, B, mr, n))
    const a = e(-B / 2)
    g.at((a + CX) / 2, 0, -B / 2, 0, () => rib(g, CX - a, mr, n))
    g.at((CX + IN) / 2, 0, -B / 2, 0, () => rib(g, IN - CX, mr, n))
  })
}
void G
