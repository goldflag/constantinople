// The lower palace round the Chrysotriklinos, in the hall's own frame (−Z = east, towards the sea; +X = south-west; floor y = 0 = 16 m above
// the sea): Tripeton, Lausiakos, Ioustinianos, Koiton, the sea terrace of the Pharos with its lighthouse, the Mesokepion gardens and
// the covered gallery down to the Boukoleon. The order of the halls follows the Book of Ceremonies (Tripeton → Lausiakos →
// Ioustinianos → Skyla) and Featherstone 2006; exact places and elevations are conjecture fitted to the terrain.
import { M } from '../../kit/materials.js'
import { PI, TAU, atan2, cos, hypot, round, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { archBands, band, bank, domeSkin, portico, railing, rect, retaining, sawtooth, slab, terraceStair, walls } from './lib.js'
import { BLUE, CRIMSON, PURPLE, carpet, furnish } from './court.js'
import { footprint } from './chrysotriklinos.js'
import { bench, fountain, hedge, parterre, pavilion, pool } from './garden.js'
import { hall } from './hall.js'
import { frameFloor, roundel } from './pictures.js'
import { groundOf } from './ground.js'

/** Fountain under a small dome on eight columns. */
export function phiale(L, name, x, z, r = 2.6) {
  const m = L.m, S = L.sub(name, x, 0, z)
  P.column(m, name + '-col', { h: 3.6, r: 0.2, shaft: M.porphyry, kind: 'corinthian', cap: 0.55, base: 0.25 })
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * TAU) / 8; S.instance(name + '-col', r * 1.18 * sin(a), 0.3, r * 1.18 * cos(a), a) }
  S.part('basin', { far: 260 }, (g) => {
    fountain(g, { r: r * 0.72, mat: M.porphyry })
    // Octagonal platform of two steps that carries the columns; the basin stands in its middle.
    const R = (r * 1.18 + 0.46) / cos(PI / 8), i = r * 0.72 + 0.38
    g.collidable(() => g.use(M.marble, 0xe6decd).lathe([[R + 0.42, 0], [R + 0.42, 0.13], [R + 0.4, 0.15], [R, 0.15], [R, 0.28], [R - 0.02, 0.3], [i, 0.3], [i, 0.27]], { seg: 8, start: PI / 8, crease: 0.2 }))
  })
  S.part('canopy', { far: 320 }, (g) => {
    const R = r * 1.18, w = 2 * (R + 0.2) * Math.tan(PI / 8)
    g.around(8, () => g.at(-w / 2, 3.9, R + 0.2, () => { const o = [{ x: w / 2, y: 0, w: w - 0.5, h: 0.02, arch: 1 }]; g.use(M.marble, 0xf0e9da).wall(w, 0, w / 2 + 0.3, 0.4, o, { caps: false, seg: 10 }); archBands(g, o, { w: 0.16, mat: M.marble, tint: 0xf6f0e2, sill: false }) }))
    const oc = Array.from({ length: 8 }, (_, i) => { const a = ((i - 0.5) * TAU) / 8, q = (R + 0.2) / cos(PI / 8); return [q * sin(a), q * cos(a)] })
    band(g, oc, 3.9 + w / 2 + 0.06, 0.26, { kind: 'cornice', out: 0.24 })
    g.use(M.goldmosaic, 0xe9efff).dome(0, 3.9 + w / 2 - 0.1, 0, R, { rise: 0.6, seg: 24, rows: 8 })
    domeSkin(g, 0, 3.9 + w / 2 + 0.3, 0, R + 0.25, { rise: 0.62, ribs: 16, lod: 2, seg: 24, rows: 8, mat: M.gilt, tint: 0xffdca0 })
  })
  S.part('canopy-far', { near: 320, far: 1200 }, (g) => { const R = r * 1.18, y = 3.9 + R * 0.6; g.use(M.marble, 0xf0e9da).lathe([[R + 0.3, 3.8], [R + 0.3, y]], { seg: 8, start: PI / 8, crease: 0.1 }); domeSkin(g, 0, y, 0, R + 0.25, { rise: 0.62, lod: 0, seg: 8, rows: 3, mat: M.gilt, tint: 0xffdca0, finial: false, skirt: false }) })
}
/** The lighthouse of the palace: square stage, octagon, open lantern with an iron fire basket. */
function lighthouse(L, x, z) {
  const S = L.sub('light', x, 0, z), m = L.m, skin = [M.ashlar, 0xefe6d6]
  const h1 = 13.5, h2 = 9, w = 4.3
  S.part('tower', { far: 6000, solid: true }, (g) => {
    const ring = rect(-w, -w, w, w), slit = (y) => ({ x: w, y, w: 0.5, h: 1.3, arch: 1 })
    walls(g.use(...skin), ring, -1, h1 + 1, 1.3, [[{ x: w, y: -1, w: 1.5, h: 3.5 }, slit(6.5), slit(10.2)], [slit(4), slit(9)], [slit(6), slit(10)], [slit(5), slit(9.5)]])
    g.use(M.paving, 0xe9e1d2).prism(ring, h1 - 0.3, h1)
    const oc = Array.from({ length: 8 }, (_, i) => { const a = ((i - 0.5) * TAU) / 8, q = 3 / cos(PI / 8); return [q * sin(a), q * cos(a)] })
    walls(g.use(M.bands, 0xf0dcc8), oc, h1, h2, 0.9, Array.from({ length: 8 }, (_, i) => (i % 2 ? [] : [{ x: 1.24, y: h1 + 3.4, w: 0.7, h: 1.7, arch: 1 }])))
    g.use(M.paving, 0xe9e1d2).prism(oc, h1 + h2 - 0.3, h1 + h2)
  })
  railing(S, [[[-w, w - 0.1], [w, w - 0.1], h1], [[w - 0.1, w], [w - 0.1, -w], h1], [[w, -w + 0.1], [-w, -w + 0.1], h1], [[-w + 0.1, -w], [-w + 0.1, w], h1]])
  S.part('trim', { far: 600 }, (g) => {
    const ring = rect(-w, -w, w, w)
    band(g, ring, h1 - 0.25, 0.42, { kind: 'cornice', out: 0.42 })
    band(g, ring, 4.8, 0.24)
    band(g, ring, -0.02, 0.4, { kind: 'base', out: 0.3 })
    const oc = Array.from({ length: 8 }, (_, i) => { const a = ((i - 0.5) * TAU) / 8, q = 3 / cos(PI / 8); return [q * sin(a), q * cos(a)] })
    band(g, oc, h1 + h2 - 0.2, 0.36, { kind: 'cornice', out: 0.36 })
    sawtooth(g, oc, h1 + h2 - 0.55, { out: 0.16 })
    g.at(0, 0, w - 0.5, () => P.doors(g, 1.5, 2.5, { open: 0, mat: M.planks, tint: 0x8a6f58, panels: 3 }))
    // Lantern: eight pillars and arches round the fire, open to the sky.
    g.at(0, h1 + h2, 0, () => {
      g.use(M.marble, 0xe9e2d4).lathe([[2.52, 0], [2.52, 0.44], [2.46, 0.5], [1.78, 0.5], [1.78, 0]], { seg: 32, crease: 0.2 })
      g.around(8, () => g.box(0, 0.5, 2.15, 0.5, 2.5, 0.42, { bevel: 0.03 }), PI / 8)
      g.around(8, () => g.arch(0, 2.9, 2.15, 0.56, 0.34, 0.4, { seg: 8 }))
      g.lathe([[2.42, 0], [2.55, 0.1], [2.55, 0.3], [1.9, 0.32], [1.9, 0]], { y: 3.7, seg: 24, crease: 0.3 })
      g.use(M.iron)
      for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14; g.tube([[0.55 * sin(a), 0.6, 0.55 * cos(a)], [0.95 * sin(a), 1.9, 0.95 * cos(a)]], 0.035, { seg: 5 }) }
      for (const [r, y] of [[0.57, 0.65], [0.76, 1.25], [0.96, 1.9]]) g.lathe([[r - 0.03, -0.03], [r + 0.03, -0.03], [r + 0.03, 0.03], [r - 0.03, 0.03], [r - 0.03, -0.03]], { y, seg: 24 })
      g.lathe([[0.5, 0], [0.3, 0.5], [0.5, 0.62]], { y: 0, seg: 10 })
      for (let i = 0; i < 18; i++) g.use(M.timber, 0x5a4638).at((g.rand() - 0.5) * 0.7, 0.85 + g.rand() * 0.9, (g.rand() - 0.5) * 0.7, g.rand() * 3, () => g.cyl(0, 0, 0, 0.07, 0.95, { seg: 6 }), { pitch: 1.2 + g.rand() * 0.5 })
      for (let i = 0; i < 26; i++) { const a = g.rand() * TAU, q = g.rand() * 0.62, h = 0.5 + g.rand() * 1.1 * (1 - q * 0.8); g.use(M.flame, [0xff9a3a, 0xffb85a, 0xff7a28][i % 3], 0.5).at(q * sin(a), 1.45 + g.rand() * 0.4, q * cos(a), a, () => g.lathe([[0, 0], [0.09, h * 0.2], [0.07, h * 0.5], [0, h]], { seg: 6 })) }
    })
  })
}

/** Covered way of level stretches and short flights along local X from 0 to len, dropping `drop` metres; open arcade towards −Z. */
export function coveredWay(L, name, { len, drop, flights = 4, w = 4.4, column, ground, h = 3.3, bay = 3.7, steps = 11, pics, tiles = 2 }) {
  const n = steps, run = 0.36, fl = n * run + 1.4, dy = drop / flights, stretch = (len - flights * fl) / flights
  for (let i = 0; i < flights; i++) {
    const u0 = i * (stretch + fl), y = -i * dy, S = L.sub(name + i, u0, y, 0)
    const low = (a, b) => { let v = 1e9; for (let k = 0; k <= 8; k++) for (const z of [-w / 2 - 0.6, w / 2 + 0.4]) v = Math.min(v, ground(u0 + a + ((b - a) * k) / 8, z) - y); return v }
    portico(S.sub('p', stretch, 0, w / 2, PI), 'pt', { len: stretch, depth: w - 0.4, bays: round(stretch / bay), h, column, rise: 1.0, far: 600, pics })
    S.part('body', { far: 1500, solid: true }, (g) => {
      g.use(M.bands, 0xf0dcc8).at(0, 0, w / 2 + 0.7, () => g.wall(stretch, low(0, stretch) - 1, h + 3.6 - low(0, stretch) + 1, 0.7, [], { mats: { back: [M.plaster, 0xf2e6d2] } }))
      slab(g, rect(0, -w / 2 - 0.35, stretch, w / 2), -0.5, 0, M.marblefloor, 0xe6ddcd)
      const d = -low(0, stretch)
      if (d > 0.9) g.at(stretch, -0.5, -w / 2 - 0.33, PI, () => retaining(g, stretch, d - 0.5, { bay: bay * 1.5, foot: 0.8, coping: true }))
    })
    { const b = stretch / round(stretch / bay); railing(S, Array.from({ length: round(stretch / bay) }, (_, k) => [[k * b + 0.25, -w / 2 + 0.4], [(k + 1) * b - 0.25, -w / 2 + 0.4]]), { h: 0.95, every: 1.6 }) }
    // Flight under its own little roof.
    const F = S.sub('f', stretch, 0, 0)
    F.part('steps', { far: 600, solid: true }, (g) => {
      slab(g, rect(-0.1, -w / 2 - 0.3, 0.75, w / 2 + 0.3), -dy - 3, 0, M.marblefloor, 0xe6ddcd)
      g.at(fl - 0.7, -dy, 0, PI / 2, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, w - 0.4, n, dy / n, run, { bevel: 0.02 }))
      slab(g, rect(fl - 0.75, -w / 2 - 0.3, fl + 0.05, w / 2 + 0.3), -dy - 3, -dy, M.marblefloor, 0xe6ddcd)
    })
    pavilion(F, 'roof', fl / 2, 0.15, fl, w + 1.1, h + 2.6, { open: [1, 3], arch: 3.0, spring: 2.5, foot: dy + 0.02 - 0, rise: 1.3, far: 900, tiles })
    F.part('base', { far: 1500, solid: true }, (g) => { const d = low(stretch, stretch + fl) - 1; g.use(M.bands, 0xead2bc).prism(rect(0, 0.15 - (w + 1.1) / 2 + 0.02, fl, 0.15 + (w + 1.1) / 2 - 0.02), d, -dy - 0.02, { top: false }) })
  }
}

export function lowerPalace(L) {
  const lx = 1, W = 26, m = L.m, G = groundOf('chrysotriklinos'), pave = [M.paving, 0xf1e9da]
  P.column(m, 'lp-col', { h: 3.6, r: 0.22, shaft: M.proconnesian, kind: 'ionic', cap: 0.34, impost: 0.34, base: 0.26 })
  P.column(m, 'lp-col2', { h: 3.6, r: 0.22, shaft: M.verde, kind: 'ionic', cap: 0.34, impost: 0.34, base: 0.26 })
  // ---------------------------------------------------------------- the cut in the hillside
  L.part('bank', { far: 900 }, (g) => { bank(g, [[17.4, 25.6], [-24.4, 25.6], [-24.4, -30]], G, { D: 8.5 }) })
  L.part('paving', { far: 700, solid: true, shadow: false }, (g) => {
    // Nothing of it lies under the floors of the throne hall and the Lausiakos.
    slab(g, rect(-24.4, -26, 24, 25.6), -0.6, 0, ...pave, { holes: [footprint(), rect(lx - W / 2 - 0.6, 17.4, lx + W / 2 + 0.6, 24.4)] })
    // 4 cm behind the face of the retaining walls, which run up to the same edge
    slab(g, rect(-12.2, -98.46, 30.36, -25.95), -0.7, 0, M.marblefloor, 0xe9e1d2)
    slab(g, rect(23.9, -26, 30.36, -5.5), -0.7, 0, ...pave)
  })
  // ---------------------------------------------------------------- Tripeton and Lausiakos
  const lamp = (y, n, xs, z = 0) => xs.map((x) => [x, y, z, n, 0.42])
  hall(L.sub('lausiakos', lx, 0, 20.9), 'hall', {
    w: W, d: 5.8, h: 6.6, axis: 'x', rise: 1.7, marble: 1, windows: { front: [-10.4, -5.2, 5.2, 10.4], left: 1 }, win: { y: 3.6, w: 1.3, h: 1.0 }, ceil: { coffer: 1.45 }, lamps: lamp(3.9, 8, [-8.5, 0, 8.5]), cell: 0.8,
    doors: [{ side: 'right', at: 0, w: 2.2, h: 3.4 }, { side: 'back', at: -1, w: 2.2, h: 3.4 }, { side: 'back', at: -9, w: 1.6, h: 2.8 }, { side: 'back', at: 9, w: 1.6, h: 2.8 }], blind: false, rich: true,
  })
  L.part('lausiakos-floor', { interior: true, shadow: false }, (g) => {
    frameFloor(g, lx - 12.6, 18.4, lx + 12.6, 23.4, 0.22, M.verde)
    for (let i = 0; i < 7; i++) roundel(g, lx + (i - 3) * 3.55, 20.9, [[1.45, M.marble], [1.33, i % 2 ? M.porphyry : M.verde], [0.8, M.marble], [0.7, i % 2 ? M.verde : M.porphyry]], 0.006, 40)
    for (let i = 0; i < 8; i++) for (const z of [19.05, 22.75]) roundel(g, lx + (i - 3.5) * 3.55 * 0.86, z, [[0.42, M.marble], [0.34, M.giallo]], 0.006, 20)
  })
  // Officials waited in this hall on benches along the walls until they were called in.
  {
    const at = (kind, x, z, yaw, o) => furnish(L, kind, lx + x, 0, z, yaw, { near: 10, ...o })
    for (const x of [-10.6, -7.8, -3.2, 3.2, 7.8, 10.6]) at('settle', x, 23.45, PI, { cloth: x < 0 ? BLUE : CRIMSON })
    for (const x of [-5.2, 4.4]) at('settle', x, 18.35, 0, { cloth: CRIMSON })
    for (const x of [-12.3, -5.5, 5.5]) at('candelabrum', x, 23.3, 0, {})
    at('chest', 6.7, 18.4, 0, {}), at('brazier', -11, 19.4, 0, {}), at('armsRack', 11.6, 18.02, 0, {})
  }
  portico(L.sub('tripeton', lx + W / 2 + 0.95, 0, 17.05, PI), 'pt', { len: W + 1.9, depth: 3.0, bays: 9, h: 3.6, column: 'lp-col2', rise: 0.8, far: 500, dado: false })
  // The Horologion: a sundial on a marble pillar beside the entrance.
  L.part('dial', { far: 60 }, (g) => g.at(6.4, 0, 15.4, PI, () => { g.use(M.marble, 0xf0e9da).box(0, 0, 0, 0.5, 1.25, 0.5, { bevel: 0.02 }).lathe([[0.3, 0], [0.42, 0.06], [0.42, 0.13], [0, 0.13]], { y: 1.25, seg: 24 }); g.use(M.bronze).at(0, 1.38, 0, () => g.prismY([[-0.16, 0], [0.16, 0], [0.16, 0.24]], 0.015)); for (let i = 0; i < 12; i++) { const a = (i * PI) / 11 - PI / 2; g.use(M.iron).at(0.3 * sin(a), 1.385, 0.3 * cos(a), a, () => g.box(0, 0, 0, 0.012, 0.006, 0.14)) } }))
  // ---------------------------------------------------------------- Ioustinianos, on its own terrace
  const J = L.sub('ioustinianos', 45, 1.95, 12.6)
  hall(J, 'hall', {
    w: 32, d: 8.6, h: 8.2, axis: 'x', rise: 2.3, marble: 0, foot: 3.4, windows: { front: [-12, -6, 0, 6, 12], back: [-12, -6, 0, 6, 12] }, win: { y: 4.4, w: 1.5, h: 1.6 }, ceil: { coffer: 1.7 }, lamps: lamp(4.4, 10, [-10, 0, 10]), cell: 0.9,
    doors: [{ side: 'left', at: 0, w: 2.4, h: 3.9 }, { side: 'right', at: 0, w: 1.8, h: 3.2, open: 0 }],
  })
  J.part('floor-inlay', { interior: true, shadow: false }, (g) => { frameFloor(g, -15.4, -3.7, 15.4, 3.7, 0.3, M.porphyry); for (let i = 0; i < 5; i++) roundel(g, (i - 2) * 6, 0, [[2.2, M.marble], [2.05, i % 2 ? M.verde : M.opus], [1.2, M.marble], [1.05, i % 2 ? M.opus : M.porphyry]], 0.006, 44) })
  {
    const at = (kind, x, z, yaw, o) => furnish(J, kind, x, 0, z, yaw, { near: 10, ...o })
    for (const x of [-13.4, -9.2, -4, 4, 9.2, 13.4]) at('settle', x, 3.95, PI, { cloth: x < 0 ? CRIMSON : BLUE }), at('settle', x, -3.95, 0, { cloth: x < 0 ? BLUE : CRIMSON })
    for (const x of [-15, -6.6, 6.6, 15]) for (const z of [-3.8, 3.8]) at('candelabrum', x, z, 0, { h: 1.7 })
    at('throne', 14.6, 0, -PI / 2, { cloth: CRIMSON }), at('organ', 11.6, -2.6, 0, {}), at('brazier', -6, 0, 0, {}), at('brazier', 6, 0, 0, {})
    J.part('carpets', { interior: true, shadow: false, far: 60 }, (g) => { g.at(12.2, 0, 0, 0, () => carpet(g, 3.2, 1.9, {})); g.at(-12.4, 0, 0, 0, () => carpet(g, 4.2, 2.2, { field: 0x2c3f66, other: 0x7c2230 })) })
  }
  L.part('ioustinianos-steps', { far: 400, solid: true }, (g) => {
    g.at(24.6, 0, 12.6, -PI / 2, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 5, 12, 1.95 / 12, 0.27, { bevel: 0.02 }))
    slab(g, rect(27.8, 9.9, 28.2, 15.3), -1, 1.95, M.marble, 0xe6decf)
    for (const z of [9.75, 15.45]) g.use(M.marble, 0xe9e2d4).box(26.3, -0.4, z, 3.6, 2.35, 0.4, { bevel: 0.02 })
  })
  // ---------------------------------------------------------------- Koiton, the imperial bedchamber (closed)
  hall(L.sub('koiton', 24.6, 0, 0.6), 'hall', { w: 17.6, d: 10.2, h: 9.4, axis: 'x', rise: 2.6, closed: true, volume: false, floor: false, windows: { front: 4, back: 4, right: 2 }, win: { y: 5.8, w: 1.4, h: 1.5 }, doors: [{ side: 'back', at: 3, w: 1.9, h: 3.2, open: 0 }], foot: 2 })
  // ---------------------------------------------------------------- terrace over the sea
  L.part('terrace-walls', { far: 1500, solid: true }, (g) => {
    g.at(30.4, 0, -5.5, PI / 2, () => retaining(g, 93, 7.2, { bay: 5.8, foot: 0.8 }))
    g.at(30.4, 0, -98.5, PI, () => retaining(g, 42.6, 6.4, { bay: 5.3, foot: 0.8 }))
    g.at(-12.2, 0, -98.4, PI, () => retaining(g, 48, 4.2, { bay: 5.3, foot: 0.8 }))
    g.at(-60.2, 0, -98.4, -PI / 2, () => retaining(g, 34, 1.6, { bay: 5.6, foot: 0.8, arcade: false }))
  })
  railing(L, [[[30.1, -5.8], [30.1, -27.2]], [[30.1, -33.2], [30.1, -87.5]], [[-59.9, -98.1], [20.8, -98.1]], [[-59.9, -98.1], [-59.9, -64.5]]])
  L.part('terrace-benches', { far: 200 }, (g) => {
    for (const [x, z, y] of [[28.6, -44, -PI / 2], [28.6, -54, -PI / 2], [28.6, -64, -PI / 2], [6, -96.6, 0], [-2, -96.6, 0], [-20, -96.6, 0], [-44, -96.6, 0]]) g.at(x, 0, z, y, () => bench(g))
  })
  L.part('terrace-inlay', { far: 160, shadow: false }, (g) => {
    const y = 0.005
    frameFloor(g, -11, -64, 29, -27, 0.5, M.verde, 0xffffff, y)
    frameFloor(g, -9.8, -62.8, 27.8, -28.2, 0.18, M.rosso, 0xffffff, y)
    g.use(M.proconnesian, 0xefe7d8).quad([9.6, y + 0.002, -28.5], [14.3, y + 0.002, -28.5], [14.3, y + 0.002, -62.5], [9.6, y + 0.002, -62.5])
    for (const z of [-31.5, -52, -58.5]) roundel(g, 11.95, z, [[2.0, M.marble], [1.85, M.porphyry], [1.1, M.marble], [0.95, M.verde], [0.35, M.giallo]], y + 0.004, 44)
  })
  phiale(L, 'phiale', 11.95, -42, 3)
for (const z of [-36, -54]) for (const x of [0, 22.5]) parterre(L, x, 0, z, 9, 9, { path: 1.5 })
  lighthouse(L, 25.6, -93.6)
  // ---------------------------------------------------------------- two garden terraces towards the Nea
  const U = 1.85
  L.part('garden-ground', { far: 1200, solid: true, shadow: false }, (g) => {
    slab(g, rect(-60.2, -62, -14, -30), -1.5, U, M.gravel, 0xf4e6cc)
    slab(g, rect(-60.2, -98.4, -12.1, -61.9), -0.7, 0, M.gravel, 0xf4e6cc)
  })
  L.part('garden-walls', { far: 900, solid: true }, (g) => {
    g.at(-14, U, -30, PI / 2, () => retaining(g, 32, U + 0.6, { arcade: false, foot: 0.4 }))
    g.at(-14, U, -62, PI, () => retaining(g, 46.2, U + 0.3, { arcade: false, foot: 0.4 }))
    // North and west walls with a gate towards the New Church.
    g.use(M.bands, 0xf0dcc8)
    g.wallBetween([-60.8, -29.4], [-13.4, -29.4], -0.8, U + 4, 0.6, [])
    g.wallBetween([-60.8, -98.4], [-60.8, -29.4], -2, U + 5.2, 0.6, [{ x: 98.4 - 46, y: -2, w: 2.4, h: U + 2 + 3 }, ...[8, 16, 24, 32].map((x) => ({ x, y: 1.2, w: 3.4, h: 1.0, arch: 1 }))])
    // Stairs between the terraces.
    g.at(-37, 0, -61.9 - 3.55, PI, () => terraceStair(g, 0, 0, 0, 5, U, { rise: U / 11, run: 0.32, deep: 0.3 }))
    g.at(-14 + 3.55, 0, -46, PI / 2, () => terraceStair(g, 0, 0, 0, 4, U, { rise: U / 11, run: 0.32, deep: 0.3 }))
  })
  railing(L, [[[-14.3, -30], [-14.3, -43.6], U], [[-14.3, -48.4], [-14.3, -61.7], U], [[-14.3, -61.7], [-34.1, -61.7], U], [[-39.9, -61.7], [-60, -61.7], U]])
  L.part('garden-benches', { far: 200 }, (g) => {
    for (const x of [-24, -50]) for (const z of [-33, -59]) g.at(x, U, z, z < -40 ? 0 : 0, () => bench(g))
    g.at(-60.8, U, -46, -PI / 2, () => { sawtooth(g, [[-1.8, 0], [1.8, 0]], 3.4, { closed: false }); g.use(M.marble, 0xece5d6).box(0, 3.0, 0.02, 3.3, 0.4, 0.16, { bevel: 0.02 }) })
  })
  for (const x of [-24.5, -49.5]) { parterre(L, x, U, -46, 17, 22, { path: 3 }); parterre(L, x, 0, -88, 17, 12, { path: 2, seed: 1 }) }
  L.part('garden-hedge', { far: 260 }, (g) => { for (const [p, q] of [[-59, -40.5], [-33.5, -15.4]]) hedge(g, [[p, -67], [q, -67]], { closed: false, h: 0.9 }) })
  L.part('garden-water', { far: 400 }, (g) => { g.at(-37, 0, -76, () => pool(g, 34, 7, { h: 0.6 })); for (const x of [-24.5, -49.5]) g.at(x, U, -46, () => fountain(g, { r: 1.25, mat: M.marble, tint: 0xf0e8da })) })
  // ---------------------------------------------------------------- gallery to the Boukoleon
  const a = -atan2(32, 146), GL = L.sub('gallery', 30.6, 0, -30.2, a)
  const [gx, gz] = [30.6, -30.2]
  coveredWay(GL, 'way', { len: 149.5, drop: 7, column: 'lp-col', ground: (u, z) => G(gx + u * cos(a) + z * sin(a), gz - u * sin(a) + z * cos(a)) })
  // ---------------------------------------------------------------- names and trees
  L.zone('Lausiakos', rect(lx - 14, 17, lx + 14, 25), -1, 9)
  L.zone('Ioustinianos', rect(28, 7, 62, 18), 0, 12)
  L.zone('Terrace of the Pharos', rect(-12.2, -98.5, 30.4, -13), -2, 40)
  L.zone('Garden of the Pharos terrace', rect(-60.2, -98.4, -12.2, -30), -3, 20)
  L.stop('pharos-terrace', { title: 'The terrace of the Pharos', x: 24, y: 0, z: -50, yaw: 0.35, pitch: 0.06, note: 'The lighthouse of the palace received the last of a chain of fire signals from the eastern frontier in Cilicia.' })
  L.stop('pharos-garden', { title: 'Garden of the Pharos terrace', x: -37, y: U, z: -34, yaw: 0, pitch: -0.06, note: 'Gardens, pools and pavilions lay between the halls of the palace. This one, with its long basin, is conjecture.' })
  m.extra('trees', [
    ...[[-1, -36], [-1, -54], [23.5, -36], [23.5, -54]].map(([x, z]) => ['orange', x, z, 3.2]),
    ...[-24.5, -49.5].flatMap((x) => [-6, 6].flatMap((d) => [-52, -40].map((z) => ['orange', x + d, z, 3.8]))),
    ...[-57, -47, -27, -17].flatMap((x) => [['cypress', x, -65, 11], ['plum', x, -94.5, 4.5]]),
    ['pine', -20, 34, 12], ['pine', -6, 36, 11], ['cypress', -29, 8, 12], ['cypress', -29, -4, 13], ['cypress', -29, -16, 12], ['pine', 38, -14, 11], ['pine', 50, -8, 12], ['laurel', 19.5, 22.5, 4],
  ])
}
