// Hagia Irene after the earthquake of 740: Justinian's ground floor, rebuilt above as a cross-domed church with a second, shallow dome to the west.
import { PI, TAU, abs, atan2, cos, hypot, lerp, max, min, sin, sqrt } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'
const { M, P, put } = L
const MASON = [M.bands, 0xf6ead9], BRICK = [M.brick, 0xf0dccc], INNER = [M.plaster, 0xf0e6d4], GOLD = [M.goldmosaic, 0xffffff], STONE = [M.marble, 0xe9e1d2]
// Plan, z from apse to street: apse chord, east arch, main dome, middle arch, west bay, west arch, narthex, front.
const N = 7.75, IN = 15.3, OUT = 16.6, G = 6.4, S = 12.2, TOP = 14.6
const ZC = -25, Z1 = -20.6, D = Z1 + N, Z2 = Z1 + 2 * N, Z3 = Z2 + 2.8, WB = 6.4, W = Z3 + WB, Z4 = Z3 + 2 * WB, Z5 = Z4 + 2.2, Z6 = Z5 + 1.3, Z7 = Z6 + 5, Z8 = Z7 + 1.3
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })

export default function build(m) {
  for (const [n, shaft] of [['nave-a', M.proconnesian], ['nave-b', M.verde]]) L.column(m, n, { h: 4.7, r: 0.31, shaft, kind: 'composite', impost: 0.34, interior: true })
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
  atrium(m)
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
    L.facade(m, g, { len: l, y: 0, h: G, t: 1.3, openings: doors, mats: { back: INNER }, bays: open.map((x) => ({ x, w: 2.7, y: 0.8, h: 3.7, windows: [win(x, 2.2, 1.35, 1.9)] })) })
    for (const d of doors) g.at(d.x, 0, 0, () => { L.doorframe(g, d.w, d.h, { depth: 1.3, f: 0.3 }); if (!g.level) g.at(0, 0, -0.7, () => P.doors(g, d.w, d.h, { open: 0, mat: M.planks, tint: 0xa07a56 })) })
    const mid = [...q(a, [-5.1, -1.7, 1.7, 5.1]), ...q(b, [-3.7, 0, 3.7])]
    g.use(...MASON)
    L.facade(m, g, { len: l, y: G, h: S - G, t: 1.3, mats: { back: INNER }, bays: mid.map((x) => ({ x, w: 2.7, y: G + 0.7, h: 2.6, windows: [win(x, G + 1.5, 1.5, 1.8)] })) })
    g.use(...MASON)
    L.facade(m, g, { len: l, y: S, h: 0, t: 1.3, topline: crowns(l, [[a, RM], [b, RW]].sort((p, r) => p[0] - r[0])), mats: { back: INNER }, bays: [
      { x: a, w: 12.6, y: S + 0.35, h: 0.1, steps: 2, windows: [win(a, S + 0.9, 1.7, 3.4), ...[-1, 1].flatMap((k) => [win(a + k * 2.4, S + 0.9, 1.6, 2.4), win(a + k * 4.6, S + 0.9, 1.3, 0.7)])] },
      { x: b, w: 10, y: S + 0.35, h: 0.1, steps: 2, windows: [win(b, S + 0.9, 1.6, 2.3), ...[-1, 1].map((k) => win(b + k * 2.4, S + 0.9, 1.5, 1.2))] }] })
    trim(g, l, [[a, RM], [b, RW]])
  }))
  // East wall beside the apse and above it.
  L.shell(m, 'wall-e', {}, (g) => L.face(g, 'e', ZC - 0.6, -OUT, OUT, (l) => {
    const c = l / 2, r = 6.7, side = [3.4, l - 3.4]
    g.use(...MASON)
    L.facade(m, g, { len: l, y: 0, h: 0, t: 1.0, topline: crowns(l, [[c, RM]]), openings: [{ x: c, y: 0, w: 2 * r, h: S - 0.6, arch: 1 }], mats: { back: INNER, reveal: INNER }, bays: side.flatMap((x) => [{ x, w: 3, y: 0.8, h: 3.7, windows: [win(x, 2.2, 1.35, 1.9)] }, { x, w: 3, y: G + 0.7, h: 2.8, windows: [win(x, G + 1.5, 1.4, 1.8)] }]) })
    trim(g, l, [[c, RM]])
  }))
  // West wall between nave and narthex, and its gable.
  L.shell(m, 'wall-w', {}, (g) => L.face(g, 'w', Z6, -OUT, OUT, (l) => {
    const c = l / 2, doors = [[0, 2.6, 4.4], [-4.8, 1.8, 3.4], [4.8, 1.8, 3.4], [-11.6, 1.6, 3.1], [11.6, 1.6, 3.1]].map(([d, w, h]) => ({ x: c + d, y: 0, w, h }))
    const up = [...[-4.6, 0, 4.6].map((d) => ({ x: c + d, y: G, w: 3, h: 3.4, arch: 1 })), ...[-11.6, 11.6].map((d) => ({ x: c + d, y: G, w: 1.5, h: 2.6, arch: 1 }))]
    g.use(...INNER)
    L.facade(m, g, { len: l, y: 0, h: G, t: 1.3, openings: doors, mats: { front: INNER, back: INNER, reveal: STONE } })
    L.facade(m, g, { len: l, y: G, h: S - G, t: 1.3, openings: up, mats: { front: INNER, back: INNER, reveal: STONE } })
    g.use(...MASON)
    L.facade(m, g, { len: l, y: S, h: 0, t: 1.3, topline: crowns(l, [[c, RM]]), mats: { back: INNER }, bays: [{ x: c, w: 12.6, y: S + 0.9, h: 0.1, steps: 2, windows: [win(c, S + 2, 1.7, 2.4), ...[-1, 1].map((k) => win(c + k * 2.6, S + 2, 1.5, 1.4))] }] })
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
  const dome = { z: D, y: S + N, r: N, n: 20, h: 5.2, t: 1.05, w: 1.15, sillY: 1.0, wh: 3.0, sides: 20, ripple: 0.35, outer: BRICK, inner: INNER, ribs: 40, shell: 0.86, innerRise: 0.92, cross: 2 }
  const along = (g, r, y, z0, z1, flip, seg = 28) => g.surf(seg, max(1, Math.round((z1 - z0) / 3)), (u, v) => { const a = PI * u; return [r * cos(a), y + r * sin(a), lerp(z0, z1, v)] }, { flip, uv: (u, v) => [v * (z1 - z0), u * PI * r] })
  const across = (g, s, r, z, x0, x1, flip, seg = 28) => g.surf(seg, 3, (u, v) => { const a = PI * u; return [s * lerp(x0, x1, v), S + r * sin(a), z - s * r * cos(a)] }, { flip, uv: (u, v) => [v * (x1 - x0), u * PI * r] })
  const sail = (g, lift, flip, seg = 20) => g.surf(seg, seg, (u, v) => { const x = lerp(N, -N, u), z = lerp(W - WB, W + WB, v); return [x, S + lift + sqrt(max(0.01, N * N + WB * WB - x * x - z * z + 2 * z * W - W * W)), z] }, { flip })
  m.part('vaults-in', { interior: true }, (g) => {
    g.use(...INNER)
    along(g, N, S, ZC, Z1, true)
    along(g, N, S, Z2, Z3, true)
    along(g, N, S, Z4, Z5, true)
    for (const s of [-1, 1]) { across(g, s, N, D, N, IN, true); across(g, s, WB, W, N, IN, true) }
    g.pendentives(0, S, D, N, { seg: 18 })
    sail(g, 0, true)
    L.drumDome(m, null, g, dome)
    // Low vaults over the gallery corners.
    for (const s of [-1, 1]) for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) g.quad([s * N, S - 0.1, s > 0 ? a : b], [s * IN, S - 0.1, s > 0 ? a : b], [s * IN, S - 0.1, s > 0 ? b : a], [s * N, S - 0.1, s > 0 ? b : a])
    g.collider(() => { for (const [a, b] of [[ZC, Z1], [Z2, Z3], [Z4, Z5]]) g.quad([-IN, S + N, a], [IN, S + N, a], [IN, S + N, b], [-IN, S + N, b]); for (const s of [-1, 1]) g.quad([s * N, S + 6, Z1], [s * IN, S + 6, Z1], [s * IN, S + 6, Z5], [s * N, S + 6, Z5]); g.dome(0, S + 1, W, N, { seg: 10, rows: 3 }) })
    // Painted bands instead of figures: the iconoclast scheme of borders, crosses and rosettes.
    const band = (map, len, y, h, st) => A.border(new A.Painter(g, { map, edge: 0.5, q: 0.7, mat: M.fresco, gold: 0xd8a24c }), len, y, h, st)
    for (const z of [ZC + 0.15, Z1 - 0.7, Z2 + 0.15, Z3 - 0.7, Z4 + 0.15, Z5 - 0.7]) band((u, v) => [-N * cos(u / N), S + N * sin(u / N), z + v], PI * N, 0, 0.55, 'scroll')
    band((u, v) => { const t = -u / N; return [N * sin(t), S + N + v, D + N * cos(t)] }, TAU * N, 0.12, 0.6, 'rosette')
    const c = new A.Painter(g, { map: L.crownMap(N, S + N + 5.2, 0.92), edge: 0.4 })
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
    back((a, v) => [RM * cos(a), S + (RM + 0.02) * sin(a), lerp(Z2, Z6 + 0.1, v)])
    // Shallow west dome rising out of the vault back, on a low square with cut corners.
    const y = S + 7.4
    g.use(...MASON)
    const P8 = [[-6.4, -5.2], [-5, -6.6], [5, -6.6], [6.4, -5.2], [6.4, 5.2], [5, 6.6], [-5, 6.6], [-6.4, 5.2]]
    g.at(0, 0, W, () => { for (let i = 0; i < 8; i++) { const a = P8[(i + 1) % 8], b = P8[i]; g.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 2, b[1]], [a[0], y + 2, a[1]]) } L.eaves(m, g, L.ring(P8), y + 1.85, { rows: 1, closed: true }); g.use(M.lead).surf(g.level === 2 ? 12 : 36, 6, (u, v) => { const a = u * TAU, k = 1 - v; const w = 1 / max(abs(sin(a)) / 6.8, abs(cos(a)) / 6.9, (abs(sin(a)) + abs(cos(a))) / 11.9); return [w * sin(a) * k, y + 2.12 + 1.9 * sin((v * PI) / 2), w * cos(a) * k] }); g.at(0, y + 4, 0, () => P.cross(g, 1)) })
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
    for (const s of [-1, 1]) for (const [a, b, n] of bays) for (let i = 0; i < n; i++) put(m, g, L.vaultBay(m, IN - 8.75, (b - a) / n, 1.35, INNER), s * (8.75 + IN) / 2, 4.75, a + ((i + 0.5) * (b - a)) / n)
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
    // The gold conch with its black-outlined cross on three steps.
    const c = new A.Painter(g, { map: L.conchMap(r, h, z), edge: 0.4 })
    c.at(0, 0.75, 6.6, () => A.steppedCross(c, { w: 0.034 }))
    // Three borders and the verse of Psalm 65 on the arch in front of it.
    const arch = new A.Painter(g, { map: (u, v) => [-(r + v) * cos(u / r), h + (r + v) * sin(u / r), ZC + 0.41], edge: 0.4 })
    const strip = (v, w, col) => arch.line(Array.from({ length: 61 }, (_, i) => [(i / 60) * PI * r, v]), w, col)
    strip(0.46, 0.88, 'gold')
    A.border(arch, PI * r, 0.03, 0.16, 'jewels')
    A.border(arch, PI * r, 0.74, 0.16, 'jewels')
    arch.text('ΔΕΥΤΕ ΠΟΡΕΥΣΩΜΕΘΑ ΕΝ ΤΟΙC ΑΓΑΘΟΙC ΤΟΥ ΟΙΚΟΥ CΟΥ ΑΓΙΟC Ο ΝΑΟC CΟΥ ΘΑΥΜΑCΤΟC ΕΝ ΔΙΚΑΙΟCΥΝΗ', (PI * r) / 2, 0.31, 0.29, 0x1d1916)
    synthronon(g, r, z)
  })
}
/** Six tiers of seats for the clergy with a passage underneath, entered from both ends. */
function synthronon(g, r, z) {
  const n = 6, run = 0.55, rise = 0.42, R = (i) => r - (n - i) * run, pass = r - 1.12, head = 1.96
  g.at(0, 0, z, PI, () => {
    const half = { start: -PI / 2, sweep: PI }
    for (let i = 0; i < n; i++) g.use(M.marble, i % 2 ? 0xe6decd : 0xeee6d6).lathe([[R(i + 1) + 0.03, (i + 1) * rise], [R(i) + 0.03, (i + 1) * rise], [R(i), (i + 1) * rise - 0.02], [R(i), (i + 1) * rise - 0.09], [R(i) + 0.05, (i + 1) * rise - 0.11], [R(i) + 0.05, i * rise]], { ...half, seg: 44, crease: 0.4 })
    g.use(M.brick, 0xd9c2b0).lathe([[pass, head], [pass, 0]], { ...half, seg: 30, flip: false })
    g.use(M.plaster, 0xcfc4b0).lathe([[r, head], [pass, head]], { ...half, seg: 30 })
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
      L.facade(m, g, { len: l, y: 0, h: G, t: 1.3, openings: doors, mats: { back: INNER }, bays: [-13.6, -9.4, 9.4, 13.6].map((d) => ({ x: c + d, w: 2.7, y: 0.8, h: 3.7, windows: [win(c + d, 2.2, 1.3, 1.9)] })) })
      for (const o of doors) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: 1.3, f: 0.36 }); if (!g.level) g.at(0, 0, -0.7, () => P.doors(g, o.w, o.h, { open: 1.34, tint: 0xb99468, panels: 5 })) })
      g.use(...MASON)
      L.facade(m, g, { len: l, y: G, h: H - G, t: 1.3, mats: { back: INNER }, bays: [-13, -8.7, -4.35, 0, 4.35, 8.7, 13].map((d) => ({ x: c + d, w: 3.1, y: G + 0.7, h: 3, windows: [win(c + d, G + 1.4, 1.5, 2.1)] })) })
      const q = g.solid
      g.solid = false
      g.use(M.marble, 0xe2d9c8).sweep(P.prof('string', 0.28), [[0, 0], [l, 0]], { y: G - 0.1, caps: false })
      L.eaves(m, g, [[0, 0], [l, 0]], H - 0.36, { rows: 2 })
      g.solid = q
    })
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? OUT : -OUT, Z6, Z8, (l) => { g.use(...MASON); L.facade(m, g, { len: l, y: 0, h: 0, t: 1.3, topline: s === 's' ? [[0, H], [l, top]] : [[0, top], [l, H]], mats: { back: INNER }, bays: [{ x: l / 2, w: 3, y: G + 0.7, h: 3, windows: [win(l / 2, G + 1.4, 1.4, 2.1)] }] }) })
    g.use(M.lead).quad([-OUT - 0.2, H + 0.02, Z8 + 0.3], [OUT + 0.2, H + 0.02, Z8 + 0.3], [OUT + 0.2, top, Z6], [-OUT - 0.2, top, Z6])
    if (g.level === 2) return
    const a = -IN + well + 0.3
    g.use(...INNER).quad([-IN, H - 0.1, Z6], [IN, H - 0.1, Z6], [IN, H - 0.1, Z7], [-IN, H - 0.1, Z7])
    g.use(M.marblefloor, 0xdfd6c6).quad([a, G, Z7], [IN, G, Z7], [IN, G, Z6], [a, G, Z6])
    g.use(...INNER).quad([a, G - 0.25, Z6], [IN, G - 0.25, Z6], [IN, G - 0.25, Z7], [a, G - 0.25, Z7])
    const q = g.solid
    g.solid = false
    const nb = 5, d = (IN - a) / nb, v = L.vaultBay(m, d, Z7 - Z6, 1.5, INNER)
    for (let i = 0; i < nb; i++) { put(m, g, v, a + (i + 0.5) * d, 4.6, (Z6 + Z7) / 2); put(m, g, v, a + (i + 0.5) * d, H - 1.7, (Z6 + Z7) / 2) }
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

function furniture(m) {
  m.part('sanctuary', { interior: true }, (g) => {
    const z = Z1 + 1.2, w = 2 * N - 0.5, h = 0.18
    g.collidable(() => g.use(M.marble, 0xece4d4).box(0, 0, (ZC - 0.6 + z) / 2, w, h, z - ZC + 0.6, { bevel: 0.02 }).box(0, 0, z + 0.2, 2.6, h / 2, 0.4, { bevel: 0.02 }))
    L.opusField(g, -w / 2 + 0.4, ZC + 0.2, w / 2 - 0.4, z - 0.5, h, { roundel: false })
    g.at(0, h, z - 0.2, () => L.templon(m, g, w - 0.2, { n: 6, h: 3.1, door: 1.4, shaft: M.verde }))
    g.at(0, h, -23.3, () => L.altar(m, g, { size: 2.9, h: 5.2, w: 1.7, d: 1.05, shaft: M.proconnesian, clothTint: 0x3a4f77 }))
    for (const x of [-2.2, 2.2]) { put(m, g, 'candlestick', x, h, -22); L.lampAt(m, g, x, h + 1.55, -22, 2) }
    for (const x of [-5.2, -2.6, 2.6, 5.2]) { put(m, g, 'glass-lamp', x, 2.1, z - 0.2, 0, { scale: [1, 0.4, 1] }); L.lampAt(m, g, x, 2.1, z - 0.2, 1.5) }
    g.at(0, 0, D + 3.6, () => L.ambo(m, g, { h: 1.9, r: 1.2, shaft: M.proconnesian }))
    put(m, g, 'choros', 0, 9.4, D, 0, { scale: [1.15, 1.7, 1.15] }); L.lampAt(m, g, 0, 9.5, D, 16)
    put(m, g, 'choros', 0, 8.6, W, 0, { scale: [1, 1.02, 1] }); L.lampAt(m, g, 0, 8.7, W, 14)
  })
}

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
  const a = L.piece(m, 'court-bay', {}, bay(sp)), b = L.piece(m, 'court-bay-w', {}, bay(sx))
  m.part('court-bays', {}, (g) => {
    for (let i = 0; i < n; i++) { put(m, g, a, c, 0, z0 + i * sp, -PI / 2); put(m, g, a, -c, 0, z0 + (i + 1) * sp, PI / 2) }
    for (let i = 0; i < ns; i++) put(m, g, b, c - i * sx, 0, zf, PI)
    const v = L.vaultBay(m, X - 0.9 - c - 0.9, sp, 1.5, INNER), vw = L.vaultBay(m, sx, z1 - 0.9 - zf - 0.9, 1.5, INNER)
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) put(m, g, v, (s * (c + X)) / 2, 3.75, z0 + (i + 0.5) * sp)
    for (let i = 0; i < ns; i++) put(m, g, vw, c - (i + 0.5) * sx, 3.75, (zf + z1) / 2)
  })
  L.shell(m, 'court-walls', {}, (g) => {
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? X : -X, z0 - 0.2, z1, (l) => { g.use(...MASON); L.facade(m, g, { len: l, y: 0, h: H, t: 0.9, mats: { back: INNER }, bays: Array.from({ length: 9 }, (_, i) => (i + 0.5) * (l / 9)).map((x) => ({ x, w: 2.6, y: H1 + 0.4, h: 1.6, steps: 1, windows: [win(x, H1 + 0.9, 0.95, 1.1)] })) }); const q = g.solid; g.solid = false; L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 1 }); g.solid = q })
    L.face(g, 'w', z1, -X, X, (l) => {
      const d = [{ x: l / 2, y: 0, w: 2.8, h: 3.6, arch: 1 }, ...[-6.5, 6.5].map((k) => ({ x: l / 2 + k, y: 0, w: 1.7, h: 2.9, arch: 1 }))]
      g.use(...MASON)
      L.facade(m, g, { len: l, y: 0, h: H, t: 0.9, openings: d, mats: { back: INNER }, bays: [-14, -10, -6.5, -3.2, 0, 3.2, 6.5, 10, 14].map((k) => ({ x: l / 2 + k, w: 2.6, y: H1 + 0.6, h: 1.4, steps: 1, windows: [win(l / 2 + k, H1 + 1, 0.95, 1.0)] })) })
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
