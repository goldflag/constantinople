// What a thousand years of leaks and neighbours left on the Aqueduct of Valens: crusts of lime under the channel, workshops let into the arches and
// sheds leaning on the piers. All of it conjecture; crusts like these hang on every aqueduct that was fed with hard water, and arches in
// towns were commonly let to craftsmen.
import { M } from '../../kit/materials.js'
import { PI, cos, max, min, random, sin, smooth } from '../../kit/geom.js'
import { facade, doorFill, windowFill, pantiles, eaves, WOOD } from '../fabric/parts.js'
import { amphora, barrel, basket } from '../fabric/props.js'
import { log } from './timber.js'
import { noise1 } from './masonry.js'
import { cloud, sheet, span } from './cistern-skin.js'

const local = (at, X, k, along, across) => { const p = at(X(k) + along), c = cos(p.yaw), s = sin(p.yaw); return [p.x + across * s, p.z + across * c, p.yaw] }

/** Tongues of lime where water came through under the cornice. */
export function crusts(m, { at, X, K0, K1, MID, YU, DU, DL, B, gnd }) {
  for (let v = 0; v < 3; v++) m.proto('lime-' + v, [70, 260].map((far, level) => ({ far, build: (g) => {
    const w = 1.5, h = [3.3, 2.5, 3.5][v], seed = 40 + v * 9
    // broad stain high up, thin runs below it
    const tongue = (x) => (1 - (x / w) ** 2) * (0.1 + 0.42 * noise1(x * 1.9, seed) + 0.75 * noise1(x * 5.2, seed + 2) ** 3.2 + 0.2 * noise1(x * 14, seed + 1) ** 2) - 0.05
    g.use(M.plaster, 0xe9e2d3)
    sheet(g, span(-w, w, level ? 9 : 32), span(-h, 0, level ? 7 : 22), (x, y) => [x, y, 0.04 + 0.045 * smooth(0, 0.5, tongue(x) + y / h) * (0.5 + 0.9 * noise1(x * 5, seed + 3))], {
      nor: () => [0, 0, 1], uv: (x, y) => [x, y], field: (x, y) => tongue(x) + y / h + 0.22 * (cloud(x * 5, y * 2.4, seed + 5) - 0.5),
      tone: (x, y) => { const k = 0.6 + 0.4 * smooth(0, 0.35, tongue(x) + y / h) - 0.22 * cloud(x * 3, y * 2, seed) + 0.1 * noise1(x * 6.5, seed + 7); return [k, k * 0.975, k * 0.92, 0.95] }, rim: 0.03,
    })
  } })), { shadow: false })
  const r = random(539)
  for (let k = K0; k <= K1; k++) for (const s of [-1, 1]) {
    const p = at(X(k)), h = gnd(p.x, p.z), wet = noise1(k * 0.43 + (s > 0 ? 40 : 0), 3)
    if (wet > 0.62 && h < YU && r() < 0.6) { const q = local(at, X, k, B + r.range(-0.9, 0.9), s * (DU / 2)); m.instance('lime-' + r.int(3), q[0], YU + 8 * 0.45, q[1], q[2] + (s > 0 ? 0 : PI), { scale: r.range(0.8, 1), tint: r.pick([0xffffff, 0xe6dccb, 0xd9d2c4]) }) }
    if (wet > 0.72 && h < 9 && r() < 0.6) { const q = local(at, X, k, B + r.range(-0.8, 0.8), s * (DL / 2)); m.instance('lime-' + r.int(3), q[0], MID - 0.36, q[1], q[2] + (s > 0 ? 0 : PI), { scale: r.range(0.75, 1.05), tint: r.pick([0xf2ead8, 0xd9d2c4]) }) }
  }
}

/** Bays with a workshop: [arch, side of its front], piers with a shed: [arch before the pier, side]. Only where no lane or street passes. */
export const DENS = [[20, -1, 0], [13, 1, 1], [22, 1, 0], [25, -1, 1], [9, -1, 0], [30, -1, 0], [5, 1, 1], [34, 1, 0]], LEANS = [[21, -1], [14, -1], [27, 1], [7, 1], [31, -1]]
export const sooty = (k) => DENS.some(([a, , v]) => a === k && v === 0)

export function sheds(m, { at, X, gnd, W, P, DL }) {
  const far = [55, 190, 800], C = (P - W) / 2 - 0.03
  // A workshop set back between two piers, with a tiled roof of its own: x = 0 middle of the arch, z = 0 face of the piers.
  for (let v = 0; v < 2; v++) m.proto('den-' + v, far.map((f, L) => ({ far: f, build: (g) => {
    const slope = 0.34, eave = 2.62, zf = -0.75, zb = -5.6, zr = -3.2, yr = eave + slope * (0.55 - zr), under = (z) => yr - slope * Math.abs(z - zr) - 0.06
    const skin = v ? { mat: M.brick, tint: 0xf2e2d2 } : { mat: M.rubble, tint: 0xe8dcc8 }, foot = -1.1
    const open = v ? [{ x: C, y: 0, w: 2.2, h: 2.3 }] : [{ x: 1.0, y: 0, w: 0.95, h: 1.95 }, { x: 2.85, y: 0.95, w: 1.35, h: 1.05 }]
    g.at(-C, 0, zf, 0, () => {
      facade(g, L, 2 * C, 0, under(zf), open, skin)
      g.use(skin.mat, skin.tint, 0.85, 0.85).quad([0, foot, 0], [2 * C, foot, 0], [2 * C, 0, 0], [0, 0, 0])
      if (v) doorFill(g, L, open[0], { tint: WOOD[2], style: 'gate', step: 0 })
      else { doorFill(g, L, open[0], { tint: WOOD[1], style: 'timber', step: 0.1 }); windowFill(g, L, open[1], { kind: 'shutters', tint: 0x8a7a62 }) }
    })
    g.at(C, 0, zb, PI, () => g.use(M.planks, 0x9a8a76, 0.92).quad([0, foot, 0], [2 * C, foot, 0], [2 * C, under(zb), 0], [0, under(zb), 0]))
    pantiles(g, [-C, eave, 0.55], [C, eave, 0.55], [C, yr, zr], [-C, yr, zr], { level: L, pitch: 0.34, course: 0.52, lite: L > 0 })
    pantiles(g, [C, yr - slope * 2.75, zr - 2.75], [-C, yr - slope * 2.75, zr - 2.75], [-C, yr, zr], [C, yr, zr], { level: max(L, 1), lite: true })
    if (!L) {
      eaves(g, -C, C, under(zf) + 0.02, zf, 1.2, slope * 1.2, 0)
      for (const x of [-C + 0.14, C - 0.14]) { g.use(M.timber, 0xb39c84, 0.9); log(g, x, foot, 0.35, 0.075, eave - foot + 0.02, { seg: 7 }) }
      g.use(M.timber, 0xa9927b, 0.9).box(0, eave - 0.06, 0.35, 2 * C, 0.14, 0.13, { bevel: 0.01 })
      if (v) { g.at(-1.55, 0, -0.35, 0.4, () => barrel(g, 0)); g.at(1.62, 0, -0.3, 1.2, () => barrel(g, 0, 0.27, 0.74)); g.at(1.5, 0, 0.35, 0, () => basket(g, 0)) }
      else { const r = random(9); g.use(M.planks, 0xd6c0a2, 1); for (let i = 0; i < 9; i++) g.at(1.1 + (i % 4) * 0.2 + r() * 0.03, 0.09 + Math.floor(i / 4) * 0.15, -0.3, PI / 2, () => g.tube([[-0.45, 0, 0], [0.42 + r() * 0.1, 0, 0]], 0.07, { seg: 7 })); g.at(-0.3, 0, -0.42, 0, () => amphora(g, 0)) }
    }
  } })), { shadow: 2 })
  // A shed of planks on the face of a pier: z = 0 is the pier.
  m.proto('lean', far.map((f, L) => ({ far: f, build: (g) => {
    const X0 = 1.68, D = 1.62, y0 = 2.05, y1 = 2.95, foot = -0.9, o = [{ x: 0.95, y: 0, w: 0.9, h: 1.8 }]
    g.at(-X0, 0, D, 0, () => { facade(g, L, 2 * X0, 0, y0, o, { mat: M.planks, tint: 0xa8937c }); doorFill(g, L, o[0], { tint: WOOD[3], style: 'timber', step: 0 }) })
    g.use(M.rubble, 0xd8ccb6, 0.85)
    for (const [a, b] of [[[-X0, D], [X0, D]], [[X0, D], [X0, 0]], [[-X0, 0], [-X0, D]]]) g.quad([a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]])
    g.use(M.planks, 0x94826e, 0.95).quad([X0, 0, D], [X0, 0, 0], [X0, y1, 0], [X0, y0, D]).quad([-X0, 0, 0], [-X0, 0, D], [-X0, y0, D], [-X0, y1, 0])
    const s = (y1 - y0) / D
    pantiles(g, [-X0 - 0.18, y0 - s * 0.35 + 0.06, D + 0.35], [X0 + 0.18, y0 - s * 0.35 + 0.06, D + 0.35], [X0 + 0.18, y1 + 0.06, 0.05], [-X0 - 0.18, y1 + 0.06, 0.05], { level: L, pitch: 0.34, course: 0.5, lite: L > 0, top: true })
    if (!L) { g.at(0.95, 0, D + 0.4, 0, () => basket(g, 0, 0.27, 0.3)); g.at(1.42, 0, D + 0.35, 0, () => amphora(g, 0, 0.6)); g.use(M.timber, 0x9c8a78, 0.95); for (const [x, t] of [[-1.42, 0.1], [-1.3, 0.16]]) g.at(x, 0, D + 0.42, 0, () => g.tube([[0, 0, 0], [0.05, 2.0, -0.35 + t * 0.2]], 0.035, { seg: 6 })) }
  } })), { shadow: 2 })
  const solid = (q, y, w, d, z, h) => m.collide((g) => g.at(q[0], y, q[1], q[2], () => g.box(0, -1, z, w, h + 1, d)))
  for (const [k, s, v] of DENS) {
    const q = local(at, X, k, 0, s * (DL / 2)), o = local(at, X, k, 0, s * (DL / 2 - 0.6)), y = gnd(o[0], o[1]) - 0.02
    q[2] += s > 0 ? 0 : PI
    m.instance('den-' + v, q[0], y, q[1], q[2])
    solid(q, y, 2 * C, 4.9, -3.2, 2.9)
  }
  for (const [k, s] of LEANS) {
    const q = local(at, X, k, P / 2, s * (DL / 2)), o = local(at, X, k, P / 2, s * (DL / 2 + 1.7)), y = min(gnd(o[0], o[1]), gnd(q[0], q[1]))
    q[2] += s > 0 ? 0 : PI
    m.instance('lean', q[0], y, q[1], q[2])
    solid(q, y, 3.4, 1.65, 0.82, 2.1)
  }
}

/**
 * East end: a tower in which the water of the channel fell to the pipes of the city (castellum divisorium). That the bridge fed a great basin at the
 * nymphaeum of the Forum Tauri is recorded; the tower is conjecture, after the water towers of other Roman towns.
 */
export function castellum(m, p, { ground, MID, TOP }) {
  const X = 5.1, Z = 5.35, top = TOP + 4.1, t = 0.5
  m.proto('castellum', [80, 420, 1e9].map((far, L) => ({ far, build: (g) => {
    for (let s = 0; s < 4; s++) g.at(0, 0, 0, (s * PI) / 2, () => {
      const w = (s % 2 ? Z : X) * 2, z = s % 2 ? X : Z
      g.at(-w / 2, 0, z, 0, () => {
        const niche = (x, y, h, r) => ({ x, y, w: r * 2, h, arch: 1, back: false, depth: 0.32, mat: [M.bands, 0xd8ccba] }), xs = [w * 0.27, w * 0.73]
        const win = (x) => ({ x, y: TOP + 1.2, w: 0.95, h: 1.0, arch: 1, back: false, depth: 0.45, mat: [M.plaster, 0x2a241d, 0.6, 0.3] })
        g.use(M.ashlar, 0xc6c1b6, 0.98).wall(w, ground - 1.4, MID - ground + 1.4, t, L > 1 ? [] : [{ x: w / 2, y: ground + 0.15, w: 1.5, h: 2.2, arch: s === 1 ? 1 : 0, back: false, depth: s === 1 ? 0.4 : 0.06, mat: s === 1 ? [M.planks, 0x7f6c58] : [M.ashlar, 0xb8b2a6] }], { caps: false, seg: 10 })
        g.use(M.bands, 0xeadfce).wall(w, MID, top - MID, t, L > 1 ? [] : [...xs.map((x) => niche(x, MID + 1.3, 7.4, 1.35)), ...(s === 3 ? [] : xs.map(win))], { caps: false, seg: L ? 5 : 10 })
        if (L > 1) return
        for (const o of s === 3 ? [] : xs) g.use(M.brick, 0xf0dccb).arch(o, TOP + 2.2, 0, 0.47, 0.24, 0.06, { seg: L ? 4 : 7, soffit: false })
        for (const x of xs) g.use(M.brick, 0xf0dccb).arch(x, MID + 8.7, 0, 1.35, 0.42, 0.06, { seg: L ? 5 : 11, soffit: false })
      })
      // mouldings: at the foot, between the storeys, at the level of the channel, under the roof
      for (const [y, h, d] of [[ground - 0.6, 1.0, 0.16], [MID - 0.3, 0.32, 0.16], [TOP - 0.1, 0.24, 0.1], [top - 0.34, 0.16, 0.12], [top - 0.18, 0.22, 0.28]]) g.use(M.limestone, 0xcfcabf, 0.97).box(0, y, z + d / 2 - 0.1, w + 2 * d, h, d + 0.2, { bevel: L ? 0 : 0.025, skip: 'back' })
    })
    // low roof of tiles with a ball of stone
    const e = 0.45, y0 = top - 0.02, y1 = top + 2.1, c = [[-X - e, y0, Z + e], [X + e, y0, Z + e], [X + e, y0, -Z - e], [-X - e, y0, -Z - e]]
    for (let s = 0; s < 4; s++) g.use(M.rooftile, 0xe4d2c4).tiles(c[s], c[(s + 1) % 4], [0, y1, 0], [0, y1, 0], { relief: L ? 0 : 1, pitch: 0.55 })
    if (!L) g.use(M.limestone, 0xd8d2c6).ball(0, y1 + 0.22, 0, 0.3, { seg: 12 })
  } })), { shadow: 2 })
  m.instance('castellum', p.x, 0, p.z, p.yaw)
  m.collide((g) => g.at(p.x, 0, p.z, p.yaw, () => g.box(0, ground - 2, 0, X * 2, top - ground + 2, Z * 2)))
}
