// Hagia Irene after the earthquake of 740: Justinian's ground floor, rebuilt above as a cross-domed church with a second, shallow dome to the west.
import { PI, TAU, abs, atan2, cos, hypot, lerp, max, min, sin, sqrt } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'
import * as Fit from './churches/fittings.js'
import * as Mural from './churches/murals.js'
import * as Plain from './churches/aniconic.js'
import * as Yard from './churches/yard.js'
const { M, P, put } = L
const MASON = [M.bands, 0xf6ead9], BRICK = [M.brick, 0xf0dccc], INNER = [M.plaster, 0xf0e6d4], GOLD = [M.goldmosaic, 0xffffff], STONE = [M.marble, 0xe9e1d2]
// Plan, z from apse to street: apse chord, east arch, main dome, middle arch, west bay, west arch, narthex, front.
const N = 7.75, IN = 15.3, OUT = 16.6, G = 6.4, S = 12.2, TOP = 14.6
const ZC = -25, Z1 = -20.6, D = Z1 + N, Z2 = Z1 + 2 * N, Z3 = Z2 + 2.8, WB = 6.4, W = Z3 + WB, Z4 = Z3 + 2 * WB, Z5 = Z4 + 2.2, Z6 = Z5 + 1.3, Z7 = Z6 + 5, Z8 = Z7 + 1.3
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
// The wall in front of the apse opens in a splay from the radius of the conch to SPLAY.
const SPLAY = 7.22, DEEP = 1.0

export default function build(m) {
  for (const [n, shaft] of [['nave-a', M.proconnesian], ['nave-b', M.verde]]) L.column(m, n, { h: 4.7, r: 0.31, shaft, kind: 'ionic', impost: 0.34, interior: true })
  P.polykandelon(m, 'choros', { r: 1.8, n: 24, drop: 13 })
  P.polykandelon(m, 'ring', { r: 0.7, n: 12, drop: 3 })
  L.hangingLamp(m, 'glass-lamp', 2.2)
  L.candlestick(m)
  walls(m)
  vaults(m)
  arcades(m)
  apse(m)
  narthex(m)
  furniture(m)
  painting(m)
  upper(m)
  atrium(m)
  grounds(m)
  skyline(m)
  m.volume([-OUT - 1.4, -1, ZC - 10], [OUT + 1.4, S + 24, Z8 + 1.5], 0.85)
  m.zone('Hagia Irene', L.rect(-OUT, ZC - 9, OUT, Z8))
  m.zone('Atrium of Hagia Irene', L.rect(-18, Z8, 18, 58))
  m.stop('atrium', { title: 'Hagia Irene, the atrium', x: 3.5, y: 0, z: 49, yaw: -0.08, pitch: 0.14, note: 'The church of Holy Peace stood inside the same precinct as Hagia Sophia and was served by the same clergy. It was never turned into a mosque.' })
  m.stop('nave', { title: 'Hagia Irene, the nave', x: 0.5, y: 0, z: Z4 - 1, yaw: -0.02, pitch: 0.2, note: 'The earthquake of 740 brought down the upper church of Justinian. It was rebuilt with a dome 15.5 m wide and a shallow second dome to the west.' })
  m.stop('apse', { title: 'The cross in the apse', x: 2.7, y: 0, z: -13.2, yaw: -0.15, pitch: 0.36, note: 'The plain cross on a gold ground dates from the iconoclast emperors of the 8th century. It is still there, above the only synthronon left in the city.' })
  m.stop('gallery', { title: 'Hagia Irene, the gallery', x: 12.4, y: G, z: Z3 + 3, yaw: -0.95, pitch: 0.06, note: 'Great arches carry the dome on all four sides and cover the galleries.' })
}

/** Top of a side wall: level parapet with round gables where the great arches meet the wall. */
const crowns = (len, list) => {
  const l = [[0, TOP]]
  for (const [c, r] of list) { const a = Math.asin((TOP - S) / r); for (let i = 0; i <= 18; i++) { const t = PI - a - ((PI - 2 * a) * i) / 18; l.push([c + r * cos(t), S + r * sin(t)]) } }
  l.push([len, TOP])
  return l
}
const RM = N + 0.7, RW = WB + 0.7

function walls(m) {
  const z0 = ZC - 0.6, z1 = Z6, len = z1 - z0
  for (const s of ['n', 's']) L.shell(m, 'wall-' + s, {}, (g) => L.face(g, s, s === 's' ? OUT : -OUT, z0, z1, (l) => {
    const X = (z) => (s === 's' ? z1 - z : z - z0), a = X(D), b = X(W), q = (c, d) => d.map((k) => c + k)
    const low = [...q(a, [-5, 0, 5]), ...q(b, [-3.6, 0, 3.6].slice(0, 3)), X((Z2 + Z3) / 2)].filter((x) => abs(x - X(W) - 0) > 0.1 || s === 'n')
    const doors = s === 's' ? [{ x: X(W), y: 0, w: 1.6, h: 3 }] : [{ x: X(D) + 0, y: 0, w: 1.6, h: 3 }], open = low.filter((x) => doors.every((d) => abs(d.x - x) > 1.6))
    g.use(...MASON)
    L.facade(m, g, { len: l, ends: false, y: 0, h: G, t: 1.3, openings: doors, mats: { back: INNER }, bays: open.map((x) => ({ x, w: 2.7, y: 0.8, h: 3.7, windows: [win(x, 2.2, 1.35, 1.9)] })) })
    for (const d of doors) g.at(d.x, 0, 0, () => { L.doorframe(g, d.w, d.h, { depth: 1.3, f: 0.3 }); L.doorBack(g, d.w, d.h, -0.7, M.planks, 0xa07a56); if (!g.level) g.at(0, 0, -0.7, () => P.doors(g, d.w, d.h, { open: 0, mat: M.planks, tint: 0xa07a56 })) })
    const mid = [...q(a, [-5.1, -1.7, 1.7, 5.1]), ...q(b, [-3.7, 0, 3.7])]
    g.use(...MASON)
    L.facade(m, g, { len: l, ends: false, y: G, h: S - G, t: 1.3, mats: { back: INNER }, bays: mid.map((x) => ({ x, w: 2.7, y: G + 0.7, h: 2.6, windows: [win(x, G + 1.5, 1.5, 1.8)] })) })
    g.use(...MASON)
    L.facade(m, g, { len: l, ends: false, y: S, h: 0, t: 1.3, topline: crowns(l, [[a, RM], [b, RW]].sort((p, r) => p[0] - r[0])), mats: { back: INNER }, bays: [
      { x: a, w: 12.6, y: S + 0.35, h: 0.1, steps: 2, windows: [win(a, S + 0.9, 1.7, 3.4), ...[-1, 1].flatMap((k) => [win(a + k * 2.4, S + 0.9, 1.6, 2.4), win(a + k * 4.6, S + 0.9, 1.3, 0.7)])] },
      { x: b, w: 10, y: S + 0.35, h: 0.1, steps: 2, windows: [win(b, S + 0.9, 1.6, 2.3), ...[-1, 1].map((k) => win(b + k * 2.4, S + 0.9, 1.5, 1.2))] }] })
    trim(g, l, [[a, RM], [b, RW]])
  }))
  // East wall beside the apse and above it.
  L.shell(m, 'wall-e', {}, (g) => L.face(g, 'e', ZC - 0.6, -OUT, OUT, (l) => {
    const c = l / 2, r = SPLAY, side = [3.4, l - 3.4]
    g.use(...MASON)
    L.facade(m, g, { len: l, ends: false, y: 0, h: 0, t: 1.0, topline: crowns(l, [[c, RM]]), openings: [{ x: c, y: 0, w: 2 * r, h: S - 0.6, arch: 1 }], mats: { back: INNER, reveal: INNER }, bays: side.flatMap((x) => [{ x, w: 3, y: 0.8, h: 3.7, windows: [win(x, 2.2, 1.35, 1.9)] }, { x, w: 3, y: G + 0.7, h: 2.8, windows: [win(x, G + 1.5, 1.4, 1.8)] }]) })
    trim(g, l, [[c, RM]])
  }))
  // West wall between nave and narthex, and its gable.
  L.shell(m, 'wall-w', {}, (g) => L.face(g, 'w', Z6, -OUT, OUT, (l) => {
    const c = l / 2, doors = [[0, 2.6, 4.4], [-4.8, 1.8, 3.4], [4.8, 1.8, 3.4], [-11.6, 1.6, 3.1], [11.6, 1.6, 3.1]].map(([d, w, h]) => ({ x: c + d, y: 0, w, h }))
    const up = [...[-4.6, 0, 4.6].map((d) => ({ x: c + d, y: G, w: 3, h: 3.4, arch: 1 })), ...[-11.6, 11.6].map((d) => ({ x: c + d, y: G, w: 1.5, h: 2.6, arch: 1 }))]
    g.use(...INNER)
    L.facade(m, g, { len: l, ends: false, y: 0, h: G, t: 1.3, openings: doors, mats: { front: INNER, back: INNER, reveal: STONE } })
    L.facade(m, g, { len: l, ends: false, y: G, h: S - G, t: 1.3, openings: up, mats: { front: INNER, back: INNER, reveal: STONE } })
    g.use(...MASON)
    L.facade(m, g, { len: l, ends: false, y: S, h: 0, t: 1.3, topline: crowns(l, [[c, RM]]), mats: { back: INNER }, bays: [{ x: c, w: 12.6, y: S + 0.9, h: 0.1, steps: 2, windows: [win(c, S + 2, 1.7, 2.4), ...[-1, 1].map((k) => win(c + k * 2.6, S + 2, 1.5, 1.4))] }] })
    trim(g, l, [[c, RM]], true)
    if (!g.level) for (const o of doors) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: 1.3 }); g.at(0, 0, -0.7, () => P.doors(g, o.w, o.h, { open: 1.32, tint: 0xb99468 })) })
    if (!g.level) for (const d of [-4.6, 0, 4.6]) g.at(c + d, G, -0.65, () => P.parapet(g, 3, { h: 1 }))
  }))
}
function trim(g, l, list, upperOnly = false) {
  const solid = g.solid, c2 = g.level === 2
  g.solid = false
  g.use(M.marble, 0xe2d9c8)
  if (!upperOnly) { g.sweep(c2 ? [[0, 0], [0.2, 0.16], [0.2, 0.3]] : P.prof('string', 0.28), [[0, 0], [l, 0]], { y: G - 0.1, caps: false }); if (!c2) g.sweep(P.prof('base', 0.6, 0.3), [[0, 0], [l, 0]], { caps: false }) }
  for (const [c, r] of list) { const a = Math.asin((TOP - S) / r); g.use(...BRICK).arch(c, S, 0.03, r - 0.45, 0.5, 0.4, { seg: c2 ? 10 : 30, start: a, sweep: PI - 2 * a }); g.use(M.marble, 0xe2d9c8).arch(c, S, 0.16, r + 0.05, 0.14, 0.7, { seg: c2 ? 10 : 30, start: a, sweep: PI - 2 * a }) }
  const xs = [0, ...list.slice().sort((p, q) => p[0] - q[0]).flatMap(([c, r]) => { const x = r * cos(Math.asin((TOP - S) / r)); return [c - x, c + x] }), l]
  for (let i = 0; i < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.1) g.sweep(c2 ? [[0, 0], [0.3, 0.25], [0.3, 0.4]] : P.prof('cornice', 0.4, 0.32), [[xs[i], 0], [xs[i + 1], 0]], { y: TOP - 0.2, caps: false })
  g.solid = solid
}

/** Vaults inside, their lead-covered backs outside, both domes. */
function vaults(m) {
  const dome = { z: D, y: S + N, r: N, n: 20, h: 5.2, t: 1.05, w: 1.15, sillY: 1.0, wh: 3.0, sides: 20, ripple: 0.35, outer: BRICK, inner: INNER, ribs: 40, shell: 0.86, innerRise: 0.92, cross: 2, tight: true }
  const along = (g, r, y, z0, z1, flip, seg = 28) => g.surf(seg, max(1, Math.round((z1 - z0) / 3)), (u, v) => { const a = PI * u; return [r * cos(a), y + r * sin(a), lerp(z0, z1, v)] }, { flip, uv: (u, v) => [v * (z1 - z0), u * PI * r] })
  const across = (g, s, r, z, x0, x1, flip, seg = 28) => g.surf(seg, 3, (u, v) => { const a = PI * u; return [s * lerp(x0, x1, v), S + r * sin(a), z - s * r * cos(a)] }, { flip, uv: (u, v) => [v * (x1 - x0), u * PI * r] })
  const sail = (g, lift, flip, seg = 28) => g.surf(seg, seg, (u, v) => { const x = N * cos(PI * u), z = W - WB * cos(PI * v); return [x, S + lift + sqrt(max(0.01, N * N + WB * WB - x * x - z * z + 2 * z * W - W * W)), z] }, { flip })
  m.part('vaults-in', { interior: true }, (g) => {
    g.use(...INNER)
    along(g, N, S, ZC, Z1, true)
    along(g, N, S, Z2, Z3, true)
    along(g, N, S, Z4, Z5, true)
    for (const s of [-1, 1]) { across(g, s, N, D, N, IN, true); across(g, s, WB, W, N, IN, true) }
    g.at(0, 0, D, 0, () => { L.pendentives(g, S, N, 28); L.domeFoot(g, S + N, N) }) // the same points as the arches: no slits of sky between them
    sail(g, 0, true)
    L.drumDome(m, null, g, dome)
    // Low vaults over the gallery corners.
    for (const s of [-1, 1]) for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) g.quad([s * N, S - 0.1, s > 0 ? a : b], [s * IN, S - 0.1, s > 0 ? a : b], [s * IN, S - 0.1, s > 0 ? b : a], [s * N, S - 0.1, s > 0 ? b : a])
    g.collider(() => { for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) g.quad([-IN, S + N, a], [IN, S + N, a], [IN, S + N, b], [-IN, S + N, b]); for (const s of [-1, 1]) g.quad([s * N, S + 6, Z1], [s * IN, S + 6, Z1], [s * IN, S + 6, Z5], [s * N, S + 6, Z5]); g.dome(0, S + 1, W, N, { seg: 10, rows: 3 }) })
    // Painted bands instead of figures: the iconoclast scheme of borders, crosses and rosettes.
    for (const z of [ZC + 0.15, Z1 - 0.7, Z2 + 0.15, Z3 - 0.7, Z4 + 0.15, Z5 - 0.7]) Mural.arc(m, g, 0, S, z, N - 0.01, 'scroll', { h: 0.59 })
    Mural.hoop(m, g, 0, S + N + 0.12, D, N - 0.01, 'rosette', { h: 0.62 })
    const o = new A.Painter(g, { map: (u, v) => { const p = L.crownMap(N, S + N + 5.2, 0.92)(u, v); return [p[0], p[1], p[2] + D] }, edge: 0.4 })
    o.oval(0, 0, 2.3, 2.3, 0x8c2f26, { n: 60 }).oval(0, 0, 2.15, 2.15, 'gold', { n: 60 })
    o.at(0, -1.75, 3.2, () => A.steppedCross(o, { steps: false, fill: 0x2f4f78 }))
    const q = new A.Painter(g, { map: (u, v) => [-u, S + sqrt(N * N + WB * WB - u * u - v * v), W - v], edge: 0.4 })
    q.oval(0, 0, 1.9, 1.9, 0x8c2f26, { n: 50 }).oval(0, 0, 1.76, 1.76, 'gold', { n: 50 })
    q.at(0, -1.45, 2.6, () => A.steppedCross(q, { steps: false, fill: 0x2f4f78 }))
  })
  L.shell(m, 'dome', { solid: false }, (g) => {
    const r = 9.1, t = S + RM + 0.2
    g.use(...MASON)
    for (let k = 0; k < 4; k++) g.at(0, 0, D, (k * PI) / 2, () => { g.at(-r, 0, r, () => g.use(...MASON).wall(2 * r, S, t - S, 0.3, [{ x: r, y: S, w: 2 * RM - 0.06, h: 0.01, arch: 1 }], { seg: g.level === 2 ? 8 : 24, caps: false })); g.use(M.lead).quad([-r - 0.2, t + 0.2, r + 0.2], [r + 0.2, t + 0.2, r + 0.2], [6.5, t + 0.7, 6.5], [-6.5, t + 0.7, 6.5]) })
    if (g.level !== 2) g.at(0, 0, D, () => L.eaves(m, g, L.ring(L.rect(-r, -r, r, r)), t - 0.1, { rows: 1, closed: true }))
    L.drumDome(m, g, null, dome)
  })
  L.shell(m, 'roofs', { solid: false }, (g) => {
    const seg = g.level === 2 ? 8 : 26, cut = 0.28
    const back = (fn) => g.surf(seg, 1, (u, v) => fn(cut + (PI - 2 * cut) * u, v), { uv: (u, v) => [v * 6, u * 20] })
    g.use(M.lead)
    for (const s of [-1, 1]) for (const [z, r] of [[D, RM], [W, RW]]) back((a, v) => [s * lerp(OUT, 7, v), S + (r + 0.02) * sin(a), z + s * r * cos(a)])
    back((a, v) => [RM * cos(a), S + (RM + 0.02) * sin(a), lerp(ZC - 0.7, Z1, v)])
    // Behind the crown of the western vault the roof is left out: the low dome covers it there.
    back((a, v) => [RM * cos(a), S + (RM + 0.02) * sin(a), lerp(Z2, W - 5.3, v)])
    back((a, v) => [RM * cos(a), S + (RM + 0.02) * sin(a), lerp(W + 5.3, Z6 + 0.1, v)])
    const side = Math.acos(6.2 / RM)
    for (const s of [-1, 1]) g.surf(5, 1, (u, v) => { const a = s > 0 ? lerp(cut, side, u) : lerp(PI - side, PI - cut, u); return [RM * cos(a), S + (RM + 0.02) * sin(a), lerp(W - 5.3, W + 5.3, v)] })
    // Shallow west dome rising out of the vault back, on a low square with cut corners.
    const y = S + 7.4
    g.use(...MASON)
    const P8 = [[-6.4, -5.2], [-5, -6.6], [5, -6.6], [6.4, -5.2], [6.4, 5.2], [5, 6.6], [-5, 6.6], [-6.4, 5.2]]
    g.at(0, 0, W, () => { for (let i = 0; i < 8; i++) { const a = P8[(i + 1) % 8], b = P8[i]; const q = i % 4 === 3 ? y - 2 : y; g.quad([a[0], q, a[1]], [b[0], q, b[1]], [b[0], y + 2, b[1]], [a[0], y + 2, a[1]]) } L.eaves(m, g, L.ring(P8), y + 1.85, { rows: 1, closed: true }); g.use(M.lead).surf(g.level === 2 ? 12 : 36, 6, (u, v) => { const a = u * TAU, k = 1 - v; const w = 1 / max(abs(sin(a)) / 6.8, abs(cos(a)) / 6.9, (abs(sin(a)) + abs(cos(a))) / 11.9); return [w * sin(a) * k, y + 2.12 + 1.9 * sin((v * PI) / 2), w * cos(a) * k] }); g.at(0, y + 4, 0, () => P.cross(g, 1)) })
    // Flat lead roofs over the gallery corners.
    g.use(M.lead)
    for (const s of [-1, 1]) for (const [a, b] of [[ZC - 0.6, D - 8.1], [D + 8.1, W - 6.6], [W + 6.6, Z6]]) if (b > a) s > 0 ? g.quad([7, TOP + 0.35, b], [OUT, TOP, b], [OUT, TOP, a], [7, TOP + 0.35, a]) : g.quad([-OUT, TOP, b], [-7, TOP + 0.35, b], [-7, TOP + 0.35, a], [-OUT, TOP, a])
  })
}

/** Columns under the galleries, the pierced piers, gallery floors. */
function arcades(m) {
  const X = 8.35, bays = [[Z1, Z2, 5], [Z3, Z4, 4]]
  L.piece(m, 'gallery-rail', { interior: true, far: 60 }, (g) => (g.level ? g.use(M.marble, 0xf0e8da).box(0, 0, 0, 3.0, 1.0, 0.16) : P.parapet(g, 3.0, { h: 1.0, every: 3 })))
  // Pier block with its passages, x from the nave to the outer wall.
  m.part('piers', { interior: true, solid: true }, (g) => {
    for (const s of [-1, 1]) for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) {
      const len = IN - N, o = [{ x: len / 2, y: 0, w: 2.5, h: 3.2, arch: 1 }, { x: len / 2, y: G, w: 2.5, h: 2.9, arch: 1 }]
      g.at(s > 0 ? N : -IN, 0, b, () => g.use(...INNER).wall(len, 0, S, b - a, o, { mats: { front: INNER, back: INNER, reveal: INNER }, seg: 14 }))
      const q = g.solid
      g.solid = false
      // Marble facing on the nave side and corner strips.
      g.at(s * N, 0, s > 0 ? a : b, s > 0 ? -PI / 2 : PI / 2, () => { L.revet(g, b - a, 0, G - 0.45, [], { seed: 11, rows: [{ h: 2.1, w: 0.95, mats: [M.verde, M.proconnesian] }, { h: 0.4, w: 1.4, mats: [M.porphyry] }, { h: 3.2, w: 0.95, mats: [M.proconnesian, M.proconnesian, M.rosso] }] }) })
      g.solid = q
    }
  })
  m.part('arcade', { interior: true }, (g) => {
    for (const s of [-1, 1]) for (const [a, b, n] of bays) {
      const len = b - a, d = len / n, o = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * d, y: 4.7, w: d - 0.62, h: 0.02, arch: 0.9 }))
      g.at(s * (X - 0.4), 0, s > 0 ? a : b, s > 0 ? -PI / 2 : PI / 2, () => {
        g.use(M.marble).wall(len, 4.7, G - 4.7, 0.8, o, { mats: { front: [M.marble, 0xf2eadb], back: INNER, reveal: STONE }, seg: 16 })
        for (const q of o) L.ringArch(g.use(M.marble, 0xf4ecde), q.x, q.y + q.h, 0.035, q.w / 2 - 0.01, 0.13, 0.05, 16, 0.9)
        for (let i = 1; i < n; i++) put(m, g, i % 2 ? 'nave-a' : 'nave-b', i * d, 0, -0.4)
        for (const x of [0.14, len - 0.14]) g.use(M.proconnesian).box(x, 0, -0.4, 0.28, 4.7, 0.62, { bevel: 0.01 })
        for (let i = 0; i < n; i++) put(m, g, 'gallery-rail', (i + 0.5) * d, G, -0.5, 0, { scale: [(d - 0.02) / 3.02, 1, 1] })
        g.collider(() => g.box(len / 2, G, -0.5, len, 1.1, 0.2))
      })
    }
    // Marble cornices along the nave at both levels.
    for (const s of [-1, 1]) g.at(s * N, 0, s > 0 ? ZC : Z5, s > 0 ? -PI / 2 : PI / 2, () => { const l = Z5 - ZC; L.carvedCornice(g, [[0, 0], [l, 0]], G - 0.42, 0.42, { out: 0.34 }); for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) { const p = s > 0 ? a - ZC : Z5 - b, q = s > 0 ? b - ZC : Z5 - a; L.carvedCornice(g, [[p, 0], [q, 0]], S - 0.36, 0.4) } })
  })
  m.part('gallery-floor', { interior: true, solid: true }, (g) => {
    const z0 = ZC, z1 = Z5
    for (const s of [-1, 1]) { const a = s > 0 ? N : -IN, b = s > 0 ? IN : -N; g.use(M.marblefloor, 0xdfd6c6).quad([a, G, z1], [b, G, z1], [b, G, z0], [a, G, z0]) }
    g.solid = false
    for (const s of [-1, 1]) for (const [a, b, n] of bays) for (let i = 0; i < n; i++) for (const p of [L.vaultBay(m, IN - 8.75, (b - a) / n, 1.35, INNER), Plain.groinArt(m, IN - 8.75, (b - a) / n, 1.35, { mat: M.fresco, net: false, field: 0x55728c })]) put(m, g, p, s * (8.75 + IN) / 2, 4.75, a + ((i + 0.5) * (b - a)) / n)
    for (const s of [-1, 1]) g.use(...INNER).quad([s > 0 ? N : -IN, G - 0.22, z0], [s > 0 ? IN : -N, G - 0.22, z0], [s > 0 ? IN : -N, G - 0.22, z1], [s > 0 ? N : -IN, G - 0.22, z1])
    for (const s of [-1, 1]) for (const z of [D - 4, D + 4, W]) { put(m, g, 'ring', s * 12, 3.2, z, 0, { scale: [0.8, 0.85, 0.8] }); L.lampAt(m, g, s * 12, 3.3, z, 3) }
  })
  m.part('floor', { interior: true, solid: true }, (g) => {
    g.use(M.marblefloor, 0xe2dacb).quad([-IN, -0.004, Z8], [IN, -0.004, Z8], [IN, -0.004, ZC - 0.6], [-IN, -0.004, ZC - 0.6])
    g.solid = false
    L.slabFloor(g, -N, Z1, N, Z5, 0, { a: 2.2, b: 1.1 })
    for (const s of [-1, 1]) L.slabFloor(g, s > 0 ? 9 : -IN, ZC, s > 0 ? IN : -9, Z5, 0, { a: 1.6, b: 1 })
    L.opusField(g, -4.4, W - 4.4, 4.4, W + 4.4, 0.003)
    // Marble dado along the outer walls.
    for (const s of [-1, 1]) g.at(s * IN, 0, s > 0 ? ZC : Z5, s > 0 ? -PI / 2 : PI / 2, () => {
      const l = Z5 - ZC, dz = s > 0 ? W - ZC : Z5 - D
      L.revet(g, l, 0, 2.05, [{ x0: dz - 1.15, x1: dz + 1.15, y0: 0, y1: 2.05 }], { seed: 31 + s, rows: [{ h: 1.7, w: 1.05, mats: [M.proconnesian, M.proconnesian, M.verde, M.proconnesian, M.proconnesian, M.rosso] }] })
      L.carvedCornice(g, [[0, 0.02], [l, 0.02]], 2.05, 0.14, { caps: false })
    })
  })
}

function apse(m) {
  const r = 6.7, h = S - 0.6, z = ZC - 0.6, o = { z, r, h, t: 1.15, sides: 3, windows: { y: 5.2, w: 2.1, h: 3.4 }, outer: MASON, inner: [M.marble, 0xeae2d3], conch: GOLD, stilt: 0, roofMat: [M.lead, 0xffffff] }
  L.shell(m, 'apse', {}, (g) => L.apse(m, g, null, o))
  m.part('apse-in', { interior: true }, (g) => {
    L.apse(m, null, g, o)
    L.carvedCornice(g, L.arcPts(0, z, r + 0.01, PI / 2, PI * 1.5, 28), h - 0.34, 0.34)
    // Marble on the wall of the apse, in pairs of sawn slabs between the windows.
    const holes = [-1, 0, 1].map((k) => ({ a: (k * PI) / 3, w: 2.3, y: 5.1, h: 3.4 + 1.15 }))
    g.at(0, 0, z, PI, () => Plain.roundSlabs(g, r, -PI / 2, PI / 2, [
      { y0: 2.56, y1: 5.0, w: 1.1, mats: [M.proconnesian, M.verde, M.proconnesian] }, { y0: 5.0, y1: 5.12, w: 1.6, mats: [M.porphyry] }, { y0: 5.12, y1: 9.7, w: 0.72, mats: [M.proconnesian, M.rosso, M.proconnesian] }, { y0: 9.7, y1: 9.82, w: 1.6, mats: [M.porphyry] }, { y0: 9.82, y1: h - 0.33, w: 1.3, mats: [M.proconnesian, M.verde] }], holes, { z: 0.02 }))
    // The gold conch: a green ground, on it the black-outlined cross on three steps.
    Plain.matt(g, r, h, z)
    const c = new A.Painter(g, { map: L.conchMap(r, h, z), edge: 0.6, lift: 0.02 }), ground = (k, col) => { const l = []; for (let i = 0; i <= 48; i++) l.push([lerp(-PI / 2, PI / 2, i / 48) * r, k]); c.line(l, 0.3, col) }
    ground(0.15, 0x33493a); ground(0.43, 0x4c6549); ground(0.6, 0x3d5641)
    c.at(0, 0.3, 1, () => Plain.outlineCross(c, 7.1))
    // Splay between the conch and the wall: marble below, folded ornament with Psalm 65 above; garland and Amos 9:6 on the face of the arch.
    const e = h
    for (const s of [-1, 1]) { const a = [s * r, z], b = [s * SPLAY, z + DEEP], [p, q] = s > 0 ? [a, b] : [b, a]; g.use(M.proconnesian, 0xf0eae0).quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 5.4, q[1]], [p[0], 5.4, p[1]]).use(M.verde).quad([p[0], 5.4, p[1]], [q[0], 5.4, q[1]], [q[0], e, q[1]], [p[0], e, p[1]]) }
    g.use(...INNER).surf(30, 1, (u, v) => { const a = PI * u, q = lerp(SPLAY, r, v); return [q * cos(a), h + q * sin(a), z + DEEP * (1 - v)] })
    Plain.archBands(m, g, { r0: r, r1: SPLAY, d: DEEP, w: N - SPLAY - 0.03, y: h, z, words: ['ΔΕΥΤΕ ΠΛΗCΘΗCΟΜΕΘΑ ΕΝ ΤΟΙC ΑΓΑΘΟΙC ΤΟΥ ΟΙΚΟΥ CΟΥ ΑΓΙΟC Ο ΝΑΟC CΟΥ ΘΑΥΜΑCΤΟC ΕΝ ΔΙΚΑΙΟCΥΝΗ', 'Ο ΟΙΚΟΔΟΜΩΝ ΕΙC ΤΟΝ ΟΥΡΑΝΟΝ ΤΗΝ ΑΝΑΒΑCΙΝ ΑΥΤΟΥ ΚΑΙ ΤΗΝ ΕΠΑΓΓΕΛΙΑΝ ΑΥΤΟΥ ΕΠΙ ΤΗC ΓΗC ΘΕΜΕΛΙΩΝ'] })
    for (const s of [-1, 1]) { const p = [[s * r, z], [s * SPLAY, z + DEEP], [s * N, z + DEEP]]; L.carvedCornice(g, s > 0 ? p.reverse() : p, h - 0.34, 0.34) }
    synthronon(g, r, z)
  })
}
/** Six tiers of seats for the clergy with a passage underneath, entered from both ends. */
function synthronon(g, r, z) {
  const n = 6, run = 0.55, rise = 0.42, R = (i) => r - (n - i) * run, pass = r - 1.12, head = 1.96
  g.at(0, 0, z, PI, () => {
    g.collidable(() => { g.use(M.marblefloor, 0xe2dacb).lathe([[r, -0.004], [0, -0.003]], { start: -PI / 2, sweep: PI, seg: 24 }); g.use(M.proconnesian, 0xece5d8).lathe([[R(0) + 0.06, 0.0], [R(0) + 0.06, 0.18], [0, 0.181]], { start: -PI / 2, sweep: PI, seg: 32 }) })
    for (const [q, id, y] of [[1.5, M.marble, 0.186], [1.36, M.verde, 0.188], [0.8, M.marble, 0.19], [0.7, M.porphyry, 0.192]]) g.use(id).lathe([[q, y], [0, y + 0.0005]], { z: 1.4, seg: 28 })
    const half = { start: -PI / 2, sweep: PI }
    for (let i = 0; i < n; i++) g.use(M.marble, i % 2 ? 0xe6decd : 0xeee6d6).lathe([[R(i + 1) + 0.03, (i + 1) * rise], [R(i) + 0.03, (i + 1) * rise], [R(i), (i + 1) * rise - 0.02], [R(i), (i + 1) * rise - 0.09], [R(i) + 0.05, (i + 1) * rise - 0.11], [R(i) + 0.05, i * rise]], { ...half, seg: 44, crease: 0.4 })
    g.use(M.brick, 0xd9c2b0).lathe([[pass, 0], [pass, head]], { ...half, seg: 30 })
    g.use(M.plaster, 0xcfc4b0).lathe([[pass, head], [r, head]], { ...half, seg: 30 })
    // Light slits of the passage in the riser of the fifth tier, closed with small bronze gratings.
    for (let i = 0; i < 8; i++) g.at(0, 4 * rise + 0.09, 0, ((i + 0.5) / 8 - 0.5) * PI, () => { const q = R(4) + 0.046; g.use(M.dirt, 0x15110e).quad([0.2, 0, q], [-0.2, 0, q], [-0.2, 0.18, q], [0.2, 0.18, q]); g.use(M.bronze, 0xb98f5c); for (let k = -2; k <= 2; k++) g.box(k * 0.08, 0, q - 0.012, 0.016, 0.18, 0.016) })
    g.collider(() => {
      for (let i = 0; i < 4; i++) g.lathe([[R(i), i * rise], [R(i), (i + 1) * rise], [R(i + 1), (i + 1) * rise]], { ...half, seg: 14, flip: true })
      g.lathe([[pass, 0], [pass, head + 0.3], [r, head + 0.3]], { ...half, seg: 14 })
      g.lathe([[R(4), 4 * rise], [R(4), 5 * rise], [r, 5 * rise]], { ...half, seg: 14, flip: true })
    })
    // Ends of the tiers, with the low doors of the passage.
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const a = R(i), b = R(i + 1), y = (i + 1) * rise, low = b > pass + 0.05 ? head : 0, p = s > 0 ? [a, b] : [-b, -a]
      g.use(M.marble, 0xe6decd).at(0, 0, 0, PI, () => { const q = [-p[1], -p[0]]; g.quad([q[0], low, 0], [q[1], low, 0], [q[1], y, 0], [q[0], y, 0]) })
    }
    // Marble frames of the two passage doors.
    for (const s of [-1, 1]) g.at(s * ((pass + r) / 2 + 0.02), 0, -0.02, PI, () => { const w = r - pass - 0.12; g.use(M.marble, 0xf2eadb).box(-w / 2 + 0.05, 0, 0, 0.13, head - 0.14, 0.12, { bevel: 0.012 }).box(w / 2 - 0.05, 0, 0, 0.13, head - 0.14, 0.12, { bevel: 0.012 }).box(0, head - 0.14, 0, w + 0.06, 0.2, 0.15, { bevel: 0.02 }); g.use(M.marble, 0xf6eee0).at(0, head - 0.11, 0.08, () => P.cross(g, 0.14, { mat: M.marble, t: 0.014 })) })
    g.use(M.cloth, 0x6b2147).box(0, n * rise, r - 0.44, 0.84, 0.1, 0.5, { bevel: 0.045 }).box(0, n * rise - 0.42 + 0.002, r - 0.96, 0.6, 0.12, 0.34, { bevel: 0.05 })
    // Bishop's throne on the axis with its own steps.
    g.use(M.marble, 0xf4ecdd).box(0, n * rise - 0.42, r - 0.42, 1.05, 0.95, 0.62, { bevel: 0.03 }).box(0, n * rise, r - 0.14, 1.1, 1.35, 0.16, { bevel: 0.04 })
    for (const s of [-1, 1]) g.box(s * 0.5, n * rise + 0.4, r - 0.42, 0.12, 0.34, 0.6, { bevel: 0.03 })
    for (let i = 0; i < 11; i++) g.box(0, 0, R(0) - 0.05 + i * 0.275, 0.9, (i + 1) * 0.21, 0.28, { bevel: 0.01 })
  })
}

function narthex(m) {
  const H = TOP - 1.4, well = 3.45, w = 1.1, top = H + 1.3
  L.shell(m, 'narthex', {}, (g) => {
    L.face(g, 'w', Z8, -OUT, OUT, (l) => {
      const c = l / 2, doors = [[0, 2.6, 4.4], [-4.8, 1.8, 3.4], [4.8, 1.8, 3.4]].map(([d, a, h]) => ({ x: c + d, y: 0, w: a, h }))
      g.use(...MASON)
      L.facade(m, g, { len: l, ends: false, y: 0, h: G, t: 1.3, openings: doors, mats: { back: INNER }, bays: [-13.6, -9.4, 9.4, 13.6].map((d) => ({ x: c + d, w: 2.7, y: 0.8, h: 3.7, windows: [win(c + d, 2.2, 1.3, 1.9)] })) })
      for (const o of doors) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: 1.3, f: 0.36 }); if (!g.level) g.at(0, 0, -0.7, () => P.doors(g, o.w, o.h, { open: 1.34, tint: 0xb99468, panels: 5 })) })
      g.use(...MASON)
      L.facade(m, g, { len: l, ends: false, y: G, h: H - G, t: 1.3, mats: { back: INNER }, bays: [-13, -8.7, -4.35, 0, 4.35, 8.7, 13].map((d) => ({ x: c + d, w: 3.1, y: G + 0.7, h: 3, windows: [win(c + d, G + 1.4, 1.5, 2.1)] })) })
      const q = g.solid
      g.solid = false
      g.use(M.marble, 0xe2d9c8).sweep(P.prof('string', 0.28), [[0, 0], [l, 0]], { y: G - 0.1, caps: false })
      L.eaves(m, g, [[0, 0], [l, 0]], H - 0.36, { rows: 2 })
      g.solid = q
    })
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? OUT : -OUT, Z6, Z8, (l) => { g.use(...MASON); L.facade(m, g, { len: l, ends: false, y: 0, h: 0, t: 1.3, topline: s === 's' ? [[0, H], [l, top]] : [[0, top], [l, H]], mats: { back: INNER }, bays: [{ x: l / 2, w: 3, y: G + 0.7, h: 3, windows: [win(l / 2, G + 1.4, 1.4, 2.1)] }] }) })
    g.use(M.lead).quad([-OUT - 0.2, H + 0.02, Z8 + 0.3], [OUT + 0.2, H + 0.02, Z8 + 0.3], [OUT + 0.2, top, Z6], [-OUT - 0.2, top, Z6])
    if (g.level === 2) return
    const a = -IN + well + 0.3
    g.use(...INNER).quad([-IN, H - 0.1, Z6], [IN, H - 0.1, Z6], [IN, H - 0.1, Z7], [-IN, H - 0.1, Z7])
    g.use(M.marblefloor, 0xdfd6c6).quad([a, G, Z7], [IN, G, Z7], [IN, G, Z6], [a, G, Z6])
    g.use(...INNER).quad([a, G - 0.25, Z6], [IN, G - 0.25, Z6], [IN, G - 0.25, Z7], [a, G - 0.25, Z7])
    const q = g.solid
    g.solid = false
    const nb = 5, d = (IN - a) / nb, v = L.vaultBay(m, d, Z7 - Z6, 1.5, INNER)
    // Pieces of a gold vault with a lozenge net are still to be seen in this narthex.
    const gold = L.vaultBay(m, d, Z7 - Z6, 1.5, GOLD), art = Plain.groinArt(m, d, Z7 - Z6, 1.5)
    for (let i = 0; i < nb; i++) { put(m, g, gold, a + (i + 0.5) * d, 4.6, (Z6 + Z7) / 2); put(m, g, art, a + (i + 0.5) * d, 4.6, (Z6 + Z7) / 2); put(m, g, v, a + (i + 0.5) * d, H - 1.7, (Z6 + Z7) / 2) }
    g.solid = q
    const xa = -IN + well - w / 2 - 0.06, xb = -IN + w / 2 + 0.03, za = Z7 - w / 2 - 0.05, zb = za - well + w
    L.wellStair(g, [[xa, za], [xa, zb], [xb, zb], [xb, za]], w, 0, G, [9, 8, 9, 8, 2], { m, tint: 0xcfc5b4 })
    g.use(...INNER).at(a, 0, Z7, PI / 2, () => g.wall(Z7 - Z6, 0, G, 0.18, [{ x: 0.64, y: 0, w: 1, h: 2.2, arch: 1 }], { mats: { front: INNER, back: INNER } }))
  })
  m.part('narthex-in', { interior: true }, (g) => {
    for (const x of [-7.5, 0, 7.5]) { put(m, g, 'glass-lamp', x, 3.4, (Z6 + Z7) / 2, 0, { scale: [1.3, 1.1, 1.3] }); L.lampAt(m, g, x, 3.4, (Z6 + Z7) / 2, 2) }
    g.at(0, 4.95, Z6 + 0.02, () => { const c = new A.Painter(g); c.poly(Array.from({ length: 19 }, (_, i) => [1.55 * cos((i / 18) * PI), 1.3 * sin((i / 18) * PI)]), 'gold'); c.at(0, 0.08, 1.1, () => A.steppedCross(c, { fill: 0x2f4f78 })) })
  })
}

/** Painted decoration without figures, as the rebuilding after 740 had it: borders, crosses, painted marble. Traces survive in the narthex and south aisle, the scheme here is conjecture. */
function painting(m) {
  m.part('painting', { interior: true, shadow: false }, (g) => {
    const zs = [D - 5, D, D + 5, W - 3.6, W, W + 3.6, (Z2 + Z3) / 2]
    for (const s of [-1, 1]) L.face(g, s > 0 ? 'n' : 's', s * IN, ZC, Z5, (l) => {
      const X = (z) => (s > 0 ? z - ZC : Z5 - z), door = X(s > 0 ? W : D), low = zs.filter((z) => abs(X(z) - door) > 0.1).map((z) => ({ x: X(z), w: 1.35, y: 2.2, h: 1.9, arch: 1 }))
      Mural.panels(g, l, 2.36, 4.35, [...low, { x: door, w: 2.3, y: 0, h: 3.6 }], { w: 1.7, first: s + 1 })
      const up = [...[-5.1, -1.7, 1.7, 5.1].map((d) => D + d), ...[-3.7, 0, 3.7].map((d) => W + d)].map((z) => ({ x: X(z), w: 1.5, y: G + 1.5, h: 1.8, arch: 1 }))
      Mural.panels(g, l, G + 0.1, G + 1.1, [], { w: 1.75, motifs: ['vein', 'lozenge'] })
      Mural.strip(g, 0, l, G + 1.14, 0.24, 'rosette')
      Mural.panels(g, l, G + 1.55, G + 3.6, up, { w: 1.7, first: 2 })
      for (const [c, r] of [[D, 6.4], [W, 5.2]]) { const a = X(c) - r, b = X(c) + r; Mural.strip(g, Math.max(0, a), Math.min(l, b), S + 0.3, 0.42, 'scroll') }
    })
    // Faces of the pierced piers in aisles and galleries, and towards the nave above the cornice.
    for (const s of [-1, 1]) for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) {
      for (const [side, z] of [['w', b], ['e', a]]) {
        if (z === ZC || z === Z5) continue
        L.face(g, side, z, s > 0 ? N + 1.05 : -IN, s > 0 ? IN : -N - 1.05, (l) => {
          const x = (side === 'w') === s > 0 ? (IN - N) / 2 - 1.05 : (IN - N) / 2, arch = { x, w: 2.5, h: 3.2, y: 0, arch: 1 }
          L.revet(g, l, 0, 2.05, [{ x0: x - 1.27, x1: x + 1.27, y0: 0, y1: 2.05 }], { seed: 37, rows: [{ h: 1.7, w: 1.05, mats: [M.proconnesian, M.proconnesian, M.verde] }] })
          Mural.panels(g, l, 2.36, 4.35, [arch], { w: 1.7, first: s + 2 })
          Mural.panels(g, l, G + 0.1, G + 1.1, [{ ...arch, y: G, h: 2.9 }], { w: 1.75, motifs: ['vein', 'lozenge'] })
          Mural.panels(g, l, G + 1.55, G + 3.6, [{ ...arch, y: G, h: 2.9 }], { w: 1.7, first: 1 })
        })
      }
      L.face(g, s > 0 ? 'n' : 's', s * N, a, b, (l) => { Mural.panels(g, l, G + 0.12, G + 1.5, [], { w: l / 2, motifs: ['vein', 'lozenge'] }); Mural.panels(g, l, G + 1.9, S - 0.75, [], { w: l, motifs: ['cross'] }); Mural.strip(g, 0, l, G + 1.55, 0.3, 'rosette') })
      for (const z of [a, b]) void z
    }
    // Upper west wall: painted slabs between and beside the openings of the west gallery, a scroll above, frames round the high windows.
    L.face(g, 'e', Z5, -N, N, (l) => {
      const c = l / 2, o = [-4.6, 0, 4.6].map((d) => ({ x: c + d, y: G, w: 3, h: 3.4, arch: 1 }))
      Mural.panels(g, l, 4.95, G - 0.5, [], { w: 1.95, motifs: ['lozenge', 'vein', 'disc'] })
      Mural.panels(g, l, G + 1.1, G + 4.2, o, { w: 1.3, motifs: ['vein'] })
      Mural.strip(g, 0, l, S - 0.55, 0.42, 'scroll')
      for (const x of o) Plain.windowFrame(g, x, { w: 0.26 })
      for (const [d, w, h] of [[0, 1.7, 2.4], [-2.6, 1.5, 1.4], [2.6, 1.5, 1.4]]) Plain.windowFrame(g, win(c + d, S + 2, w, h))
      const p = new A.Painter(g, { mat: M.fresco, gold: 0xd8a24c, lift: 0.012 })
      for (const s of [-1, 1]) p.at(c + s * 5.0, S + 1.35, 0.72, () => { p.oval(0, 0, 1, 1, 0x9a3428, { n: 34 }).oval(0, 0, 0.88, 0.88, 0x35557f, { n: 34 }).at(0, -0.72, 1.4, () => A.steppedCross(p, { steps: false, fill: 'gold', w: 0.02 })) })
    })
    // Ornament round the great side arches.
    for (const s of [-1, 1]) for (const [c, r] of [[D, N], [W, WB]]) g.at(s * N, 0, c, (s * PI) / 2, () => { Mural.arc(m, g, 0, S, 0.06, r, 'scroll', { h: 0.7 }); Mural.arc(m, g, 0, S, IN - N - 0.75, r, 'rosette', { h: 0.7 }) })
    // Narthex: marble below, painted slabs and a border above.
    const w = -IN + 3.75
    for (const [side, z, doors] of [['w', Z6, [[0, 2.6, 4.4], [-4.8, 1.8, 3.4], [4.8, 1.8, 3.4], [11.6, 1.6, 3.1]]], ['e', Z7, [[0, 2.6, 4.4], [-4.8, 1.8, 3.4], [4.8, 1.8, 3.4]]]]) L.face(g, side, z, w, IN, (l) => {
      const X = (x) => (side === 'w' ? x - w : IN - x), hs = doors.map(([x, a, h]) => ({ x: X(x), w: a + 0.72, y: 0, h: h + 0.5 })), ws = side === 'e' ? [-9.4, 9.4, 13.6].map((x) => ({ x: X(x), w: 1.3, y: 2.2, h: 1.9, arch: 1 })) : []
      L.revet(g, l, 0, 1.95, hs.map((o) => ({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: 0, y1: 1.95 })), { seed: side === 'w' ? 41 : 43, rows: [{ h: 1.6, w: 1.05, mats: [M.proconnesian, M.proconnesian, M.verde, M.proconnesian] }] })
      Mural.panels(g, l, 2.1, 4.3, [...hs, ...ws], { w: 1.5, first: side === 'w' ? 0 : 3 })
    })
    for (const [d, a, h, open] of [[0, 2.5, 4.3, 1], [-4.8, 1.7, 3.3, 2], [4.8, 1.7, 3.3, 1], [-11.6, 1.5, 3.0, 0], [11.6, 1.5, 3.0, 1]]) Fit.curtain(m, g, a, h, { tint: d ? 0x6b3a34 : 0x3a4f77, open, x: d, z: Z6 - 0.35 })
    put(m, g, Fit.wallBench(m, 2.4), 9.4, 0, Z7 - 0.03, PI); put(m, g, Fit.wallBench(m, 1.8), 7.9, 0, Z6 + 0.03); put(m, g, Fit.wallBench(m, 1.8), -7.9, 0, Z6 + 0.03)
    for (const s of [-1, 1]) { put(m, g, Fit.greatCandle(m), s * 2.6, 0, Z6 + 0.45); put(m, g, Fit.tapers(m), s * 3.2, 0, Z7 - 0.5) }
    // South end of the narthex: marble, a great painted cross, an icon with its lamp.
    L.face(g, 'n', IN, Z6, Z7, (l) => {
      L.revet(g, l, 0, 1.95, [], { seed: 47, rows: [{ h: 1.6, w: 1.05, mats: [M.proconnesian, M.verde] }] })
      const c = new A.Painter(g, { mat: M.fresco, gold: 0xd8a24c, lift: 0.01 })
      c.rect(0.7, 2.15, l - 1.4, 2.9, 0xd9c7a6).line([[0.75, 2.2], [l - 0.75, 2.2], [l - 0.75, 5.0], [0.75, 5.0]], 0.07, 0x9a3428, { closed: true }).at(l / 2, 2.3, 2.5, () => A.steppedCross(c, { fill: 0xc8953c }))
      for (const s of [-1, 1]) c.text(s < 0 ? 'ΙC' : 'ΧC', l / 2 + s * 0.75, 4.15, 0.26, 0x5a2a22).text(s < 0 ? 'ΝΙ' : 'ΚΑ', l / 2 + s * 0.75, 3.05, 0.26, 0x5a2a22)
    })
    put(m, g, Fit.icon(m, 'mother'), IN - 0.42, 0, (Z6 + Z7) / 2 - 0.9, -PI / 2)
    // West gallery over the narthex: painted slabs, borders and frames as in the side galleries. Conjecture.
    const H = TOP - 1.4, arch3 = [-4.6, 0, 4.6].map((x) => ({ x, w: 3, y: G, h: 3.4, arch: 1 })), side2 = [{ x: 11.6, w: 1.5, y: G, h: 2.6, arch: 1 }], lights = [-8.7, -4.35, 0, 4.35, 8.7, 13].map((x) => win(x, G + 1.4, 1.5, 2.1))
    for (const [side, z, holes] of [['w', Z6, [...arch3, ...side2]], ['e', Z7, lights]]) L.face(g, side, z, w, IN, (l) => {
      const o = holes.map((h) => ({ ...h, x: side === 'w' ? h.x - w : IN - h.x })).filter((h) => h.x > 0.4)
      Mural.panels(g, l, G + 0.12, G + 1.1, o, { w: 1.6, first: 1, motifs: ['vein', 'lozenge'] })
      if (side === 'w') { let x = 0; for (const h of [...o].sort((a, b) => a.x - b.x)) { const e = h.x - h.w / 2 - 0.3; if (e - x > 0.3) Mural.strip(g, x, e, G + 1.14, 0.24, 'rosette'); x = h.x + h.w / 2 + 0.3 } if (l - x > 0.3) Mural.strip(g, x, l, G + 1.14, 0.24, 'rosette') } else Mural.strip(g, 0, l, G + 1.14, 0.24, 'rosette')
      Mural.panels(g, l, G + 1.5, H - 1.95, o.map((h) => ({ ...h, w: h.w + 0.5, h: h.h + 0.25 })), { w: 1.5, first: side === 'w' ? 2 : 0 })
      for (const h of o) Plain.windowFrame(g, h, { w: 0.22 })
      if (side === 'w') Mural.coat(g, l, S - 0.02, H - 0.1, [], { tint: 0xece1cc }) // the brick of the west wall showed in the lunettes of the vault
    })
    const art2 = Plain.groinArt(m, (IN - w) / 5, Z7 - Z6, 1.5, { mat: M.fresco, line: 0x9a5a48, net: false })
    for (let i = 0; i < 5; i++) { const x = w + ((i + 0.5) * (IN - w)) / 5; put(m, g, art2, x, H - 1.7, (Z6 + Z7) / 2); if (i % 2 === 0) { put(m, g, 'glass-lamp', x, H - 3.1, (Z6 + Z7) / 2, 0, { scale: [1.2, 1, 1.2] }); L.lampAt(m, g, x, H - 3.1, (Z6 + Z7) / 2, 2) } }
    for (const x of [-7.6, 7.6]) put(m, g, Fit.wallBench(m, 1.8), x, G, Z6 + 0.03)
    for (const x of [-2.2, 6.6]) put(m, g, Fit.wallBench(m, 1.8), x, G, Z7 - 0.03, PI)
    put(m, g, Fit.icon(m, 'christ'), IN - 0.45, G, (Z6 + Z7) / 2 - 1.2, -PI / 2); put(m, g, Fit.tapers(m), IN - 0.7, G, (Z6 + Z7) / 2 + 1.1)
    put(m, g, Fit.jars(m), IN - 1, 0, Z6 + 0.35); put(m, g, Fit.cleaning(m), IN - 0.9, 0, Z7 - 0.04, PI)
  })
}

/** Painted ornament of the vaults and of the window walls above the galleries: nets of lozenges, roundels with crosses, ribs in the dome. Conjecture. */
function upper(m) {
  const along = (r, z0, z1, a0 = 0.1) => (g) => Plain.netVault(m, g, r, S, z0, z1, { s: 1.45, a0 })
  m.part('vault-nets', { interior: true, shadow: false }, (g) => {
    along(N, ZC + 0.75, Z1 - 0.75)(g)
    along(N, Z2 + 0.75, Z3 - 0.75)(g)
    along(N, Z4 + 0.75, Z5 - 0.75)(g)
    for (const s of [-1, 1]) for (const [z, r] of [[D, N], [W, WB]]) g.at(0, 0, z, (s * PI) / 2, () => Plain.netVault(m, g, r, S, N + 0.95, IN - 0.95, { s: 1.75, a0: 0.42, line: 0x6d3a30 }))
    // Dome: ribs and a ring moulding at its foot. Pendentives: a cross in a roundel each.
    const y = S + N, R = N * Math.SQRT2, rib = Plain.domeRib(m, N, 20, { rise: 0.92 }), pen = Plain.pendant(m, R, 1.5, 0.5)
    for (let i = 0; i < 20; i++) put(m, g, rib, 0, y + 5.2, D, (i / 20) * TAU)
    for (let k = 0; k < 4; k++) put(m, g, pen, 0, S, D, PI / 4 + (k * PI) / 2)
    const ring = (x, z, q, n = 64) => L.arcPts(x, z, q, TAU, 0, n)
    // Shallow west dome: eight garlands from the crown roundel to the arches and the corners, crosslets between them.
    const RS = hypot(N, WB)
    put(m, g, L.piece(m, 'west-dome-art', { interior: true, plain: 0, shadow: false, far: 120 }, (h) => {
      const c = new A.Painter(h, { map: (u, v) => [-u, sqrt(RS * RS - u * u - v * v), -v], edge: 0.7, q: 0.7, mat: M.fresco, gold: 0xc99a4a, lift: 0.045 })
      for (const q of [2.35, 2.62]) c.ring(0, 0, q, q < 2.5 ? 0.12 : 0.04, 0x8c2f2a, { n: 48 })
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; c.oval(2.48 * cos(a), 2.48 * sin(a), 0.05, 0.05, i % 2 ? 0x3f6a58 : 0x35557f, { n: 6 }) }
      for (let i = 0; i < 8; i++) c.at(0, 0, 1, () => {
        const end = i % 2 ? 8.6 : i % 4 ? 7.0 : 5.7, n = i % 2 ? 9 : 5
        c.line([[-0.03, 2.75], [-0.03, end]], 0.07, 0x4c6b46)
        for (let k = 0; k < n; k++) { const y = 2.95 + (k * (end - 3.2)) / n; for (const s of [-1, 1]) c.poly([[0, y], [s * 0.2, y + 0.16], [s * 0.26, y + 0.42], [s * 0.08, y + 0.3]], k % 2 ? 0x5f7f52 : 0x7f9a66, { smooth: 2 }); c.oval(0, y + 0.44, 0.055, 0.055, 0x9a3428, { n: 6 }) }
      }, (i / 8) * TAU)
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU, q = 4.7; c.at(q * cos(a), q * sin(a), 0.62, () => { c.oval(0, 0, 1, 1, 0x9a3428, { n: 26 }).oval(0, 0, 0.86, 0.86, i % 2 ? 0x35557f : 0x3f6a58, { n: 26 }); for (let k = 0; k < 4; k++) c.at(0, 0, 1, () => c.poly([[0, 0.08], [0.2, 0.58], [0, 0.74], [-0.2, 0.58]], 0xe9dfc4), (k * PI) / 2) }, a) }
    }), 0, S, W)
    g.use(M.marble, 0xe6dece).sweep([[0, 0], [0.1, 0.02], [0.2, 0.1], [0.24, 0.2], [0.2, 0.3], [0.1, 0.34], [0, 0.34]], ring(0, D, N + 0.02), { y: y - 0.3, caps: false, crease: 0.8 })
    // Painted slabs between the windows of the drum.
    for (let i = 0; i < 20; i++) g.at(0, y, D, ((i + 0.5) / 20) * TAU, () => g.at(-0.58, 0, N - 0.075, PI, () => g.at(-1.16, 0, 0, 0, () => Mural.panels(g, 1.16, 1.15, 4.1, [], { w: 2, first: i, motifs: ['lozenge', 'vein'] }))))
  })
  m.part('window-walls', { interior: true, shadow: false }, (g) => {
    for (const s of [-1, 1]) L.face(g, s > 0 ? 'n' : 's', s * IN, ZC, Z5, (l) => {
      const X = (z) => (s > 0 ? z - ZC : Z5 - z)
      for (const [c, r, list] of [[D, N, [[0, 1.7, 3.4], [2.4, 1.6, 2.4], [4.6, 1.3, 0.7]]], [W, WB, [[0, 1.6, 2.3], [2.4, 1.5, 1.2]]]]) {
        const a = X(c), win1 = list.flatMap(([d, w, h]) => (d ? [-1, 1] : [1]).map((k) => win(a + k * d, S + 0.9, w, h)))
        for (const o of win1) Plain.windowFrame(g, o)
        // Marble sill course below the great windows, painted garland of the arch above them.
        L.carvedCornice(g, [[max(0, a - r), 0], [min(l, a + r), 0]], S - 0.02, 0.26)
      }
      for (const [z, d] of [[D, [-5.1, -1.7, 1.7, 5.1]], [W, [-3.7, 0, 3.7]]]) for (const k of d) Plain.windowFrame(g, win(X(z + k), G + 1.5, 1.5, 1.8))
      Mural.strip(g, 0, l, S - 0.62, 0.42, 'rosette')
    })
  })
}

function furniture(m) {
  m.part('sanctuary', { interior: true }, (g) => {
    const z = Z1 + 1.2, w = 2 * N - 0.5, h = 0.18
    g.collidable(() => g.use(M.marble, 0xece4d4).box(0, 0, (ZC - 0.6 + z) / 2, w, h, z - ZC + 0.6, { bevel: 0.02 }).box(0, 0, z + 0.2, 2.6, h / 2, 0.4, { bevel: 0.02 }))
    L.opusField(g, -w / 2 + 0.4, ZC + 0.2, w / 2 - 0.4, z - 0.5, h, { roundel: false })
    g.at(0, h, z - 0.2, () => L.templon(m, g, w - 0.2, { n: 6, h: 3.1, door: 1.4, shaft: M.verde }))
    g.at(0, h, -23.3, () => L.altar(m, g, { size: 2.9, h: 5.2, w: 1.7, d: 1.05, shaft: M.proconnesian, clothTint: 0x3a4f77 }))
    for (const x of [-2.2, 2.2]) { put(m, g, 'candlestick', x, h, -22); L.lampAt(m, g, x, h + 1.55, -22, 2) }
    for (const x of [-5.2, -2.6, 2.6, 5.2]) { put(m, g, 'glass-lamp', x, 2.1, z - 0.2, 0, { scale: [1, 0.4, 1] }); L.lampAt(m, g, x, 2.1, z - 0.2, 1.5) }
    g.at(0, 0, D + 3.6, () => L.ambo(m, g, { h: 1.9, r: 1.2, shaft: M.proconnesian, panels: true }))
    Fit.chancel(m, g, { z: z - 0.2, h, w, az: -23.3, aw: 1.7, ad: 1.05, veil: 0x3a4f77, lect: 3.0 })
    for (const s of [-1, 1]) for (const q of [D - 5, D + 5, W - 3.7, W + 3.7]) put(m, g, Fit.wallBench(m, 2.4), s * (IN - 0.03), 0, q, (-s * PI) / 2)
    put(m, g, 'choros', 0, 9.4, D, 0, { scale: [1.15, 1.7, 1.15] }); L.lampAt(m, g, 0, 9.5, D, 16)
    put(m, g, 'choros', 0, 8.6, W, 0, { scale: [1, 1.02, 1] }); L.lampAt(m, g, 0, 8.7, W, 14)
  })
}

const TREES = [[7.6, 26.5], [-7.6, 26.5], [8.7, 47.6], [-7.6, 43.5]]
/** Walled forecourt with vaulted walks on brick piers and rooms above. */
function atrium(m) {
  const z0 = Z8, z1 = 55.4, X = 17.4, c = 11.6, H1 = 5.4, H = 9.4, n = 7, zf = z1 - 5.4, sp = (zf - z0) / n, ns = 5, sx = (2 * c) / ns
  const bay = (len) => (g) => {
    g.use(...MASON)
    L.facade(m, g, { len, y: 0, h: H1, t: 0.95, openings: [{ x: len / 2, y: 0, w: len - 1.25, h: 3.0, arch: 0.92 }], mats: { back: INNER, reveal: MASON }, bays: [] })
    if (!g.level) L.voussoirs(g, { x: len / 2, y: 0, w: len - 1.25, h: 3.0, arch: 0.92 }, { w: 0.4 })
    g.use(...MASON)
    L.facade(m, g, { len, y: H1, h: H - H1, t: 0.7, mats: { back: INNER }, bays: [{ x: len / 2, w: 2.6, y: H1 + 0.6, h: 1.5, steps: 1, windows: [win(len / 2, H1 + 1, 1.05, 1.1)] }] })
    const q = g.solid
    g.solid = false
    g.use(M.marble, 0xe2d9c8).sweep(P.prof('string', 0.24), [[0, 0], [len, 0]], { y: H1 - 0.1, caps: false })
    L.eaves(m, g, [[0, 0], [len, 0]], H - 0.34, { rows: 1 })
    g.solid = q
  }
  // Painted dado on the walls of the walks, benches, trees with stone rims, drains.
  m.part('court-goods', { far: 160 }, (g) => {
    for (const s of [-1, 1]) L.face(g, s > 0 ? 'n' : 's', s * (X - 0.9), z0 + 0.1, z1 - 0.9, (l) => Mural.dado(g, l, [], { first: s + 1 }))
    L.face(g, 'e', z1 - 0.9, -X + 0.9, X - 0.9, (l) => Mural.dado(g, l, [{ x: l / 2, w: 2.8 }, { x: l / 2 - 6.5, w: 1.7 }, { x: l / 2 + 6.5, w: 1.7 }]))
    for (const s of [-1, 1]) { for (const z of [z0 + 6, z0 + 14, z0 + 22]) put(m, g, Fit.wallBench(m, 2.4), s * (X - 0.93), 0, z, (-s * PI) / 2); for (const z of [z0 + 3, zf - 3]) put(m, g, Fit.drain(m), s * (c - 1.5), 0.002, z) }
    put(m, g, Fit.jars(m), -X + 1.9, 0, z1 - 1.3, PI); put(m, g, Fit.cleaning(m), X - 1.6, 0, z1 - 0.94, PI); put(m, g, Fit.bench(m, 2.2), c - 0.9, 0, zf - 8, PI / 2)
    for (const [x, z] of TREES) { g.collidable(() => { for (let k = 0; k < 4; k++) g.at(x, 0, z, (k * PI) / 2, () => g.use(M.marble, 0xdcd2c0).box(0, 0, 0.82, 1.86, 0.24, 0.22, { bevel: 0.02 })) }); g.use(M.dirt, 0xb8a58c).quad([x - 0.75, 0.11, z + 0.75], [x + 0.75, 0.11, z + 0.75], [x + 0.75, 0.11, z - 0.75], [x - 0.75, 0.11, z - 0.75]) }
  })
  m.extra('trees', TREES.map(([x, z], i) => [i % 3 ? 'cypress' : 'laurel', x, z, [5, 8.5, 9, 5][i]]))
  const a = L.piece(m, 'court-bay', {}, bay(sp)), b = L.piece(m, 'court-bay-w', {}, bay(sx))
  m.part('court-bays', {}, (g) => {
    for (let i = 0; i < n; i++) { put(m, g, a, c, 0, z0 + i * sp, -PI / 2); put(m, g, a, -c, 0, z0 + (i + 1) * sp, PI / 2) }
    for (let i = 0; i < ns; i++) put(m, g, b, c - i * sx, 0, zf, PI)
    const v = L.vaultBay(m, X - 0.9 - c - 0.9, sp, 1.5, INNER), vw = L.vaultBay(m, sx, z1 - 0.9 - zf - 0.9, 1.5, INNER)
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) put(m, g, v, (s * (c + X)) / 2, 3.75, z0 + (i + 0.5) * sp)
    for (let i = 0; i < ns; i++) put(m, g, vw, c - (i + 0.5) * sx, 3.75, (zf + z1) / 2)
  })
  L.shell(m, 'court-walls', {}, (g) => {
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? X : -X, z0 - 0.2, z1, (l) => { g.use(...MASON); L.facade(m, g, { len: l, ends: false, y: 0, h: H, t: 0.9, mats: { back: INNER }, bays: Array.from({ length: 9 }, (_, i) => (i + 0.5) * (l / 9)).map((x) => ({ x, w: 2.6, y: H1 + 0.4, h: 1.6, steps: 1, windows: [win(x, H1 + 0.9, 0.95, 1.1)] })) }); const q = g.solid; g.solid = false; L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 1 }); g.solid = q })
    L.face(g, 'w', z1, -X, X, (l) => {
      const d = [{ x: l / 2, y: 0, w: 2.8, h: 3.6, arch: 1 }, ...[-6.5, 6.5].map((k) => ({ x: l / 2 + k, y: 0, w: 1.7, h: 2.9, arch: 1 }))]
      g.use(...MASON)
      L.facade(m, g, { len: l, ends: false, y: 0, h: H, t: 0.9, openings: d, mats: { back: INNER }, bays: [-14, -10, -6.5, -3.2, 0, 3.2, 6.5, 10, 14].map((k) => ({ x: l / 2 + k, w: 2.6, y: H1 + 0.6, h: 1.4, steps: 1, windows: [win(l / 2 + k, H1 + 1, 0.95, 1.0)] })) })
      for (const o of d) L.voussoirs(g, o, { w: 0.44, hood: true })
      const q = g.solid
      g.solid = false
      L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 1 })
      g.solid = q
      if (!g.level) for (const o of d) g.at(o.x, 0, -0.55, () => P.doors(g, o.w, o.h, { open: 1.35, mat: M.planks, tint: 0x9c7650 }))
    })
    if (g.level === 2) return
    // Terrace floors of the upper rooms, as ceiling and lid of the vaults.
    g.use(...INNER)
    for (const [x0, za, x1, zb] of [[c, z0, X, z1], [-X, z0, -c, z1], [-c, zf, c, z1]]) g.quad([x0, H1 - 0.05, za], [x1, H1 - 0.05, za], [x1, H1 - 0.05, zb], [x0, H1 - 0.05, zb])
  })
  const k = 0.4, y = H + 0.03, up = 1.75
  L.roof(m, 'court-roof', [
    [[c - k, y - 0.1, z0 - 0.1], [c - k, y - 0.1, zf - k], [X - 0.3, y + up, z1 - 0.3], [X - 0.3, y + up, z0 - 0.1]],
    [[-c + k, y - 0.1, zf - k], [-c + k, y - 0.1, z0 - 0.1], [-X + 0.3, y + up, z0 - 0.1], [-X + 0.3, y + up, z1 - 0.3]],
    [[c - k, y - 0.1, zf - k], [-c + k, y - 0.1, zf - k], [-X + 0.3, y + up, z1 - 0.3], [X - 0.3, y + up, z1 - 0.3]],
  ])
  L.shell(m, 'court-parapet', { solid: false }, (g) => { // outer walls carried up to the high side of the lean-to roofs
    g.use(...MASON)
    for (const [x0, za, x1, zb] of [[X - 0.75, z0, X, z1], [-X, z0, -X + 0.75, z1], [-X, z1 - 0.75, X, z1]]) g.box((x0 + x1) / 2, H - 0.05, (za + zb) / 2, x1 - x0, up + 0.25, zb - za, { bevel: 0 })
    g.use(M.marble, 0xe2d9c8)
    for (const [x0, za, x1, zb] of [[X - 0.85, z0, X + 0.1, z1 + 0.1], [-X - 0.1, z0, -X + 0.85, z1 + 0.1], [-X, z1 - 0.85, X, z1 + 0.1]]) g.box((x0 + x1) / 2, H + up + 0.2, (za + zb) / 2, x1 - x0, 0.12, zb - za, { bevel: 0 })
  })
  m.part('court-ground', { solid: true, far: 1400 }, (g) => { g.use(M.paving, 0xebe0cd).quad([-X, 0, z1 + 1.6], [X, 0, z1 + 1.6], [X, 0, z0 - 0.6], [-X, 0, z0 - 0.6]) })
  m.part('court-things', { far: 260 }, (g) => { g.at(0, 0, 36.5, () => L.phiale(m, g, { r: 2.4, h: 3.2 })); g.at(-7.6, 0, z0 + 2, 0, () => L.semantron(g)) })
}

/** Loose things of the court and round the church, dressed marble at the street gate. */
function grounds(m) {
  const z1 = 55.4, X = 17.4, c = 11.6
  m.part('court-more', { far: 120 }, (g) => {
    put(m, g, Yard.sundial(m), 6.4, 0, 31.5, 0.12)
    put(m, g, Yard.trough(m), -c + 1.0, 0, 41.5, PI / 2)
    for (const [x, z, k] of [[3.0, Z8 + 0.55, 0], [-2.35, Z8 + 0.5, 1], [6.9, Z8 + 0.45, 2], [9.9, 45.6, 1], [8.9, 27.6, 0], [-6.4, 27.4, 2], [-c + 1.1, 43.1, 0]]) put(m, g, Yard.pot(m, k), x, 0, z, x + z)
    put(m, g, Fit.wallBench(m, 2.4), 9.4, 0, Z8 + 0.03); put(m, g, Fit.wallBench(m, 2.4), -10, 0, Z8 + 0.03)
    // Lamps in the walks: each hangs from the crown of every second vault.
    for (const s of [-1, 1]) for (const z of [23, 31, 39, 47]) { put(m, g, 'glass-lamp', s * (c + X) / 2, 2.9, z, 0, { scale: [1.2, 1.05, 1.2] }); L.lampAt(m, g, (s * (c + X)) / 2, 2.9, z, 2) }
    for (const s of [-1, 1]) for (const z of [Z8 + 0.6, 48.8]) put(m, g, Fit.wallLamp(m), s * (X - 0.95), 2.75, z, (-s * PI) / 2)
    // An old icon of the Mother of God over the inner side of the gate.
    g.at(0, 4.35, z1 - 0.93, PI, () => { const p = new A.Painter(g, { mat: M.fresco, gold: 0xd8a24c, lift: 0.012 }); p.rect(-1.0, 0, 2.0, 0.95, 0x9a3428).rect(-0.94, 0.05, 1.88, 0.85, 0x35557f).at(0, 0.03, 0.88, () => A.steppedCross(p, { fill: 'gold' })) })
  })
  // Marble round the three street doors, a cross slab above the middle one, two steps in front.
  m.part('street-gate', { far: 260 }, (g) => g.at(0, 0, z1, 0, () => {
    for (const [x, w, h] of [[0, 2.8, 3.6], [-6.5, 1.7, 2.9], [6.5, 1.7, 2.9]]) {
      g.use(M.marble, 0xece3d2)
      for (const s of [-1, 1]) g.collidable(() => g.box(x + s * (w / 2 + 0.11), 0, 0.03, 0.26, h - 0.02, 0.2, { bevel: 0.02 })).box(x + s * (w / 2 + 0.11), h - 0.02, 0.05, 0.36, 0.2, 0.3, { bevel: 0.03 }).box(x + s * (w / 2 + 0.11), 0, 0.05, 0.34, 0.22, 0.28, { bevel: 0.02 })
      g.use(M.marble, 0xdcd2c0).surf(8, 2, (u, v) => [x + (u - 0.5) * (w + 0.1), 0.05 - 0.028 * sin(PI * u) ** 2, 0.42 - 1.4 * v]).quad([x - w / 2 - 0.05, -0.05, 0.42], [x + w / 2 + 0.05, -0.05, 0.42], [x + w / 2 + 0.05, 0.04, 0.42], [x - w / 2 - 0.05, 0.04, 0.42])
    }
    g.use(M.proconnesian, 0xeee7da).box(0, 5.72, 0.02, 1.5, 0.66, 0.1, { bevel: 0.02 })
    g.use(M.marble, 0xf6eee0).at(0, 5.78, 0.09, () => { P.cross(g, 0.54, { mat: M.marble, t: 0.03 }); for (const s of [-1, 1]) g.at(s * 0.45, 0.05, 0, () => P.cross(g, 0.36, { mat: M.marble, t: 0.025 })) })
    for (const s of [-1, 1]) { put(m, g, Fit.wallBench(m, 2.4), s * 3.6, 0, 0.02); put(m, g, Fit.wallBench(m, 2.4), s * 11, 0, 0.02); put(m, g, Fit.wallLamp(m), s * 1.95, 3.05, 0.04) }
    put(m, g, Yard.pot(m, 1), 8.4, 0, 0.4); put(m, g, Yard.pot(m, 0), -8.5, 0, 0.42)
  }))
  L.shell(m, 'court-ends', { solid: false }, (g) => { g.use(...MASON); for (const s of [-1, 1]) g.box(s * (X - 0.45), 0, Z8 - 0.12, 0.9, 11.4, 0.3, { bevel: 0, skip: 'bottom' }) })
  // Round the church: spouts of the valleys between the gables, a paved way to the south door, stores along the shady side.
  m.part('round-about', { far: 140 }, (g) => {
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? OUT : -OUT, ZC - 0.6, Z6, (l) => { const at = (z) => (s === 's' ? Z6 - z : z - ZC + 0.6); for (const z of [(D + N + W - WB) / 2, ZC + 1.6, Z6 - 1.4]) put(m, g, Fit.spout(m), at(z), TOP - 0.75, 0.02) })
    const flat = () => 0
    Yard.path(g, [[OUT + 1.35, W + 1.9], [OUT + 1.35, Z1 - 3]], 2.3, flat)
    Yard.path(g, [[-OUT - 1.3, D + 2.4], [-OUT - 1.3, Z8 + 4]], 2.1, flat, { seed: 5 })
    put(m, g, Yard.firewood(m), -OUT - 0.05, 0, D - 5.4, -PI / 2); put(m, g, Yard.firewood(m), -OUT - 0.05, 0, D - 7.9, -PI / 2)
    put(m, g, Yard.tools(m), -OUT - 0.05, 0, D + 8.3, -PI / 2)
    put(m, g, Fit.wallBench(m, 2.4), OUT + 0.62, 0, W - 3.6, PI / 2); put(m, g, Fit.wallBench(m, 2.4), OUT + 0.62, 0, W - 9.2, PI / 2)
    for (const [z, k] of [[W - 1.7, 1], [W + 1.7, 0], [W - 5.4, 2]]) put(m, g, Yard.pot(m, k), OUT + 0.95, 0, z, z)
    put(m, g, Yard.trough(m), OUT + 0.95, 0, D + 1, PI / 2)
    // Graves of priests of the great church in the lee of the apse.
    for (const [x, z, k, y] of [[11.6, -29.4, 0, 0.04], [13.4, -29.2, 1, -0.03], [15.4, -29.6, 2, 0.05], [-11.8, -29.3, 1, 0.02], [-13.9, -29.5, 0, -0.05]]) { put(m, g, Yard.grave(m, k), x, 0, z, y); if (k !== 2) put(m, g, Yard.marker(m, k), x, 0, z - 1.2, y) }
  })
}

/** Plain volumes seen from more than a kilometre and a half away. */
function skyline(m) {
  m.part('far', { near: 1440 }, (g) => {
    const box = (x0, z0, x1, z1, y0, y1, r = M.lead) => { g.use(M.bands, 0xe9dccb).box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { bevel: 0, skip: 'top bottom' }); g.use(r).quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]) }
    box(-OUT, ZC, OUT, Z6, 0, TOP + 2)
    box(-OUT, Z6, OUT, Z8, 0, TOP - 0.8)
    box(-8.6, ZC, 8.6, Z6, TOP, S + 8)
    box(-9, D - 9, 9, D + 9, TOP, S + 8.7)
    g.use(...BRICK).lathe([[8.8, S + 8.7], [8.8, S + N + 5.4]], { z: D, seg: 12 })
    g.use(M.lead).dome(0, S + N + 5.4, D, 9, { outside: true, seg: 14, rows: 5, rise: 0.85 }).dome(0, S + 8, W, 6.6, { outside: true, seg: 12, rows: 3, rise: 0.5 })
    g.use(M.bands, 0xe9dccb).lathe([[7.9, 0], [7.9, S + 0.4]], { z: ZC, seg: 6, start: PI / 2, sweep: PI })
    g.use(M.lead).lathe([[8.1, S + 0.4], [0, S + 6]], { z: ZC, seg: 6, start: PI / 2, sweep: PI })
    for (const [a, b, c, d] of [[-17.4, Z8, -11.6, 55.4], [11.6, Z8, 17.4, 55.4], [-11.6, 50, 11.6, 55.4]]) box(a, b, c, d, 0, 10.4, M.rooftile)
  })
}
