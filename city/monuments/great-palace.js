// The upper Great Palace between the Chalke and the Kathisma of the Hippodrome: the court behind the gate, the quarters of the guards (Scholai,
// Exkoubitoi, Kandidatoi), the Tribunal, the Hall of the Nineteen Couches, the Onopodion and the old palace of Daphne with the
// Augusteus, the Octagon and St Stephen. In the tenth century this quarter was used for ceremonies only, and part of Daphne was falling
// down; Nikephoros II left it outside his wall in 969. The order of the rooms follows the Book of Ceremonies I.1; the plan is one
// coherent choice from Mango (1959), Bardill (1999, 2006), Kostenec (2004) and Featherstone (2006). All positions and elevations
// here are conjecture. Other parts of the palace: chalke, magnaura, palace-peristyle, chrysotriklinos, pharos-church,
// nea-ekklesia, tzykanisterion, boukoleon and palace-grounds. Local frame: floor y = 0 is 30.5 m, +Z = the Hippodrome.
import { M } from '../kit/materials.js'
import { PI, TAU, cos, hypot, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, archBands, band, cloister, domeSkin, drum, frontSteps, railing, rect, retaining, roof, sawtooth, slab, walls, yard, reach } from './palace/lib.js'
import { church } from './palace/church.js'
import { nineteenCouches } from './palace/couches.js'
import { bench, fountain, pools } from './palace/garden.js'
import { CRIMSON, PURPLE, furnish } from './palace/court.js'
import { statue } from './imperial/stone.js'
import { hall } from './palace/hall.js'
import { inscribe } from './palace/letters.js'
import { phiale } from './palace/lower.js'
import { frameFloor, roundel } from './palace/pictures.js'
import { weld } from './palace/weld.js'

const PAVE = [M.paving, 0xf1e9da], A = 1.5, B = -0.9

/** Eight-sided room with a lead dome, outside only. */
function octagon(L, name, x, z, r = 6.2) {
  const O = L.sub(name, x, 0, z), ring = Array.from({ length: 8 }, (_, i) => { const a = ((i - 0.5) * TAU) / 8, q = r / cos(PI / 8); return [q * sin(a), q * cos(a)] }), len = hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1])
  O.part('body', { far: 1500, solid: true }, (g) => walls(g.use(M.bands, 0xf0dcc8), ring, -1, 9.6, 1, ring.map((_, i) => [{ x: len / 2, y: i ? 4.6 : 0, w: 1.7, h: i ? 2 : 3.6, arch: i ? 1 : 0, back: false, depth: 0.45, mat: i ? [M.brick, 0x2a211c] : [M.bronze, 0xb48a60] }])))
  O.part('trim', { far: 200 }, (g) => { sawtooth(g, ring, 8.28); ring.forEach((a, i) => { const b = ring[(i + 1) % 8]; g.at(a[0], 0, a[1], -Math.atan2(b[1] - a[1], b[0] - a[0]), () => { archBands(g, [{ x: len / 2, y: 0, w: len - 1.2, h: 5.4, arch: 1 }], { w: 0.34, sill: false }); if (i) P.glazing(g, { x: len / 2, y: 4.6, w: 1.7, h: 2, arch: 1 }, -0.3) }) }) })
  O.part('roof', { far: 1500 }, (g) => { g.use(M.lead, 0xc4cad0).lathe([[(r + 0.5) / cos(PI / 8), 8.6], [r * 0.72, 9.7]], { seg: 8, start: PI / 8, crease: 0.1 }); drum(g, r * 0.72, 9.5, 2.4, 0.5, 8, { ww: 1.3, wy: 0.6, wh: 1.0 }) })
  O.part('dome', { far: 260 }, (g) => domeSkin(g, 0, 11.94, 0, r * 0.72 + 0.1, { rise: 0.86, ribs: 24, lod: 2 }))
  O.part('dome-far', { near: 260 }, (g) => domeSkin(g, 0, 11.94, 0, r * 0.72 + 0.1, { rise: 0.86, lod: 0 }))
}
/** The part of Daphne given up by 1000: walls broken off at different heights, columns down, weeds. */
function ruin(L, x0, z0, x1, z1) {
  const jag = (g, len, a, b) => { const n = Math.round(len / 1.6); return Array.from({ length: n + 1 }, (_, i) => [(i * len) / n, a + (b - a) * (0.5 + 0.5 * sin(i * 0.55 + a)) * (0.75 + g.rand() * 0.5)]) }
  L.part('ruin-walls', { far: 1200, solid: true }, (g) => {
    const t = 0.9, ring = rect(x0, z0, x1, z1), mats = { mats: { back: [M.plasterWorn, 0xe9d9c4], top: [M.rubble, 0xd9cbb6] } }
    ring.forEach((a, i) => { const b = ring[(i + 1) % 4], len = hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 5); g.use(M.bands, 0xe2cdb8).wallBetween(a, b, -0.6, 4, t, Array.from({ length: n }, (_, k) => ({ x: ((k + 0.5) * len) / n, y: k === (i ? 1 : 3) ? 0 : 1.6, w: 1.5, h: k === (i ? 1 : 3) ? 3 : 1.5, arch: 1 })), { ...mats, topline: jag(g, len, 5.0, 8.4) }) })
    for (const [p, q, a, b] of [[[x0 + 15, z1 - 1], [x0 + 15, z0 + 1], 1.2, 5.2], [[x0 + 30, z0 + 1], [x0 + 30, z1 - 1], 1.0, 4.4]]) { const len = z1 - z0 - 2; g.use(M.brick, 0xe2c4ad).wallBetween(p, q, -0.6, 2, 0.7, [{ x: len / 2, y: 0, w: 2.2, h: 2.4 }].slice(0, 0), { ...mats, topline: jag(g, len, a, b) }) }
  })
  L.part('ruin-stones', { far: 160, solid: true }, (g) => {
    for (let i = 0; i < 5; i++) {
      const x = x0 + 18 + i * 2.4, z = z0 + 5
      g.use(M.marble, 0xe0d6c4).box(x, 0, z, 0.95, 0.24, 0.95, { bevel: 0.02 })
      if (i !== 2) g.use(M.proconnesian, 0xeadfcd).cyl(x, 0.24, z, 0.3, [3.6, 1.3, 0, 2.4, 0.8][i], { seg: 16, top: 0.28 })
    }
    for (const [x, z, yaw, l] of [[x0 + 23, z0 + 9, 0.7, 2.6], [x0 + 20, z0 + 13, 2.1, 1.7], [x0 + 26, z0 + 15, 1.2, 1.2]]) g.use(M.proconnesian, 0xe4d9c7).at(x, 0.3, z, yaw, () => g.cyl(0, 0, 0, 0.3, l, { seg: 14 }), { pitch: PI / 2 })
    for (let i = 0; i < 90; i++) { const x = x0 + 2 + g.rand() * (x1 - x0 - 4), z = z0 + 2 + g.rand() * (z1 - z0 - 4), s = 0.2 + g.rand() * 0.45; g.use([M.brick, M.ashlar, M.marble][i % 3], 0xe0d2c0).at(x, -0.08, z, g.rand() * 3, () => g.box(0, 0, 0, s, s * 0.6, s * 0.7, { bevel: 0.03 }), { pitch: g.rand() * 0.4, roll: g.rand() * 0.4 }) }
  })
  L.part('ruin-ground', { far: 700, shadow: false }, (g) => g.use(M.drygrass).prism(rect(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5), -0.05, 0.07))
}

export default function build(m) {
  const L = new Local(m, 'gp')
  P.column(m, 'gp-col', { h: 3.9, r: 0.24, shaft: M.proconnesian, kind: 'ionic', cap: 0.36, impost: 0.34, base: 0.27 })
  P.column(m, 'gp-col2', { h: 3.9, r: 0.24, shaft: M.limestone, tint: 0xe3cdb4, kind: 'ionic', cap: 0.36, impost: 0.34, base: 0.27 })
  P.column(m, 'gp-tall', { h: 4.8, r: 0.3, shaft: M.proconnesian, kind: 'corinthian', cap: 0.72, impost: 0.36 })
  P.column(m, 'gp-tall2', { h: 4.8, r: 0.3, shaft: M.verde, kind: 'corinthian', cap: 0.72, impost: 0.36 })
  // ---------------------------------------------------------------- court behind the Chalke
  const C = L.sub('a', 0, A, 0), ca = { x0: -379.4, x1: -305.6, z0: -44, z1: -20.9 }
  const ga = yard(C, 'court', { ...ca, h: 8.0, foot: 2, sides: [0, 2, 3], doors: [{ side: 2, at: -374.2, w: 4.6, h: 4.4 }, { side: 3, at: -30, w: 3, h: 4.6 }] })
  cloister(C, 'court', { ...ca, depth: 5, bays: [16, 4], h: 3.9, column: 'gp-col', column2: 'gp-col2', sides: [0, 2, 3], gaps: ga, rise: 1.2, tile: 40, vela: [0x7c2430, 0x2f4a7c] })
  C.part('court-floor', { far: 900, solid: true, shadow: false }, (g) => { slab(g, rect(ca.x0 - 0.4, ca.z0 - 0.4, ca.x1 + 0.4, ca.z1 + 0.4), -1.4, 0, ...PAVE); slab(g, [[-377.6, -44.3], [-371.2, -44.3], [-371.6, -49.6], [-379.6, -46.8]], -1.2, 0, M.marblefloor, 0xe6ddcd) })
  C.part('court-end', { far: 900, solid: true }, (g) => { g.use(M.bands, 0xf0dcc8).wallBetween([-379.6, -44.6], [-379.6, -34.6], -2, 10, 0.8, []); g.wallBetween([-379.6, -11.4], [-379.6, -21.4], -2, 10, 0.8, []) })
  C.part('court-fountain', { far: 260 }, (g) => { g.at(-342, 0, -32.4, () => fountain(g, { r: 1.6, mat: M.marble, tint: 0xf0e8da })); for (const x of [-360, -351, -333, -324]) g.at(x, 0, -28.6, () => bench(g)) })
  // ---------------------------------------------------------------- three courts of the guards
  const bz = { z0: -40, z1: -6 }, by = [[-299, -231.2], [-230.4, -162.2], [-161.4, -93]], names = ['scholai', 'exkoubitoi', 'kandidatoi'], G = L.sub('b', 0, B, 0)
  G.part('steps-down', { far: 700, solid: true }, (g) => {
    const n = 14, H = A - B
    g.at(-299.4, 0, -30, PI / 2, () => g.use(M.marble, 0xe6decf).stairs(0, 0, 0, 4.4, n, H / n, 0.36, { bevel: 0.02 }))
    slab(g, rect(-305.2, -33.4, -304.3, -26.6), -1, H, M.marble, 0xe6decf)
    g.use(M.bands, 0xf0dcc8)
    for (const [z, f] of [[-33.4, 1], [-26.0, 0]]) g.at(-305.4, 0, z, f ? 0 : 0, () => g.use(M.bands, 0xf0dcc8).wall(6.4, -2.4, H + 9.4, 0.6, [], { mats: { back: [M.plaster, 0xf2e6d2] } }))
    slab(g, rect(-299.6, -33.4, -298.5, -26.6), -1, 0, M.marble, 0xe6decf)
  })
  G.part('steps-roof', { far: 900 }, (g) => roof(g, -305.9, -34, -298.9, -25.4, 9.3, 1.9, { axis: 'x', lod: 1 }))
  by.forEach(([x0, x1], i) => {
    const box = { x0, x1, ...bz }
    const gaps = yard(G, names[i], { ...box, h: 7.4, foot: 2, sides: i ? [0, 2, 3] : [0, 1, 2, 3], doors: [{ side: 1, at: i ? -23 : -30, w: 3, h: 4.4 }, { side: 3, at: -23, w: 3, h: 4.4 }, { side: 0, at: (x0 + x1) / 2, w: 2.4, h: 3.8, open: 0 }, { side: 0, at: x0 + 13, w: 1.8, h: 3, open: 0 }, { side: 0, at: x1 - 13, w: 1.8, h: 3, open: 0 }] })
    cloister(G, names[i], { ...box, depth: 4.4, bays: [14, 6], h: 3.9, column: i === 1 ? 'gp-col2' : 'gp-col', gaps, rise: 1.1, tile: 34, pics: ['guard', 'peacock', 'guard2', 'stag', 'wreath', 'rider'], vela: [[0x2f4a7c, 0x7c2430, 0x3f6a4a][i]] })
    G.part(names[i] + '-floor', { far: 900, solid: true, shadow: false }, (g) => slab(g, rect(x0 - 0.8, bz.z0 - 0.5, x1 + 0.8, bz.z1 + 0.5), -2.6, 0, ...(i === 1 ? [M.cobble, 0xf0e4d2] : PAVE)))
  })
  // The octagonal canopy of the Scholai, the well of the Exkoubitoi, the church of the Lord beside the Kandidatoi.
  phiale(G, 'tholos', -265, -23, 3.4)
  G.part('ex-fountain', { far: 260 }, (g) => { g.at(-196.3, 0, -23, () => fountain(g, { r: 2.2, mat: M.marble, tint: 0xeee4d3 })); for (const x of [-214, -205, -187, -178]) g.at(x, 0, -15.6, () => bench(g)) })
  const K = church(G.sub('kyrios', -127, 0, -24.4, 0), { name: 'kyr', c: 1.7, s: 0.5, a: 1.35, e: 1.0, hc: 3.4, narthex: 1.9, t: 0.65, drumH: 1.6, shell: true, floorDrop: 0.3 })
  G.part('kyrios-door', { far: 160 }, (g) => g.at(-127, 0, -24.4 + K.ZW - 0.33, () => P.doors(g, 1.7 * 0.7, 3.4 * 0.68, { open: 0 })))
  // What stood about in the courts of the guards: arms, tables with a game, water, standards of the four corps, wells and drains.
  const out = { interior: false, near: 16, far: 130 }
  by.forEach(([x0, x1], i) => {
    const mid = (x0 + x1) / 2, at = (kind, x, z, yaw, o) => furnish(G, kind, x, 0, z, yaw, { ...out, ...o })
    for (const [dx, k] of [[-24, 0], [-9.5, 1], [9.5, 0], [24, 1]]) at('armsRack', mid + dx, -6.04, PI, { shields: k ? [0x2f4a7c, 0x7c2620, 0x2f4a7c] : [0x7c2620, 0x3f6a4a, 0x7c2620] }), at('armsRack', mid + dx * 0.86 + 3, -39.96, 0, { shields: [0x7c2620, 0x2f4a7c, 0x7c2620] })
    for (const dx of [-20.5, 15.5]) { at('trestle', mid + dx, -7.7, 0, { set: 1 }); for (const q of [-0.55, 0.6]) at('faldstool', mid + dx + q, -8.5, q > 0 ? 0.2 : -0.15, { cloth: 0x7c2430, scale: 0.94 }) }
    at('jars', mid - 5.5, -39.6, 0), at('jars', x1 - 5.4, -6.4, PI), at('chest', mid + 5.2, -39.55, 0), at('chest', mid + 6.9, -39.5, 0.12)
    for (const q of [-1, 1]) at('standard', mid + q * 2.4, -35.0, 0, { kind: q > 0 ? 1 : 0, h: q > 0 ? 3.9 : 3.5, tint: [0x2f4a7c, 0x7c2430, 0x3f6a4a][i] })
    for (const [dx, z] of [[-22, -33.4], [-22, -12.6], [0.6, -12.6], [22, -33.4], [22, -12.6]]) at('drain', mid + dx, z, 0, { solid: false, far: 60 })
    if (i !== 0) at('wellhead', mid + (i === 1 ? -19 : 20), -23, 0.4)
  })
  for (const x of [-371, -354, -337, -320]) { furnish(C, 'tub', x + 4, 0, -25.4, 0, out); furnish(C, 'tub', x + 4, 0, -36.6, 0, out); furnish(C, 'drain', x, 0, -29.5, 0, { ...out, solid: false, far: 60 }) }
  for (const [x, z] of [[-367.4, -39.2], [-311, -39.2]]) furnish(C, 'crater', x, 0, z, 0, out)
  // Steps up to the terrace of the old palace.
  L.part('steps-up', { far: 700, solid: true }, (g) => {
    slab(g, rect(-92.4, -29, -80.6, -17), -1.8, B, ...PAVE)
    const n = 6
    g.at(-80.6 + 0.02, B, -23, -PI / 2, () => g.use(M.marble, 0xe6decf).stairs(-0, 0, 0, 7, n, -B / n, 0.36, { bevel: 0.02 }))
    slab(g, rect(-78.5, -29, -76.6, -17), -1.5, 0, ...PAVE)
    for (const z of [-28.6, -17.4]) g.use(M.bands, 0xf0dcc8).box(-85, B - 1, z, 16, 6.2, 0.7)
  })
  // ---------------------------------------------------------------- the terrace
  L.part('terrace', { far: 1500, solid: true, shadow: false }, (g) => slab(g, rect(-77, -40.9, 77, 44), -0.9, 0, ...PAVE))
  L.part('terrace-walls', { far: 1500, solid: true }, (g) => {
    g.at(77, 0, 44, PI / 2, () => retaining(g, 84.9, 2.4, { bay: 6, arcade: false }))
    g.at(77, 0, -40.9, PI, () => retaining(g, 41, 4.4, { bay: 5.8 }))
    g.at(-36, 0, -40.9, PI, () => retaining(g, 41, 2.6, { bay: 5.8, arcade: false }))
    slab(g, rect(-36, -42, 36, -40.8), -1.2, 0, ...PAVE)
  })
  // Tribunal: the wide court for assemblies.
  const tr = { x0: -76, x1: -13.8, z0: -40, z1: 15 }
  const gt = yard(L, 'tribunal', { ...tr, h: 9.4, sides: [0, 1, 2, 3], doors: [{ side: 1, at: -23, w: 3.6, h: 5 }, { side: 3, at: -12, w: 3.6, h: 5 }] })
  cloister(L, 'tribunal', { ...tr, depth: 5, bays: [10, 9], h: 4.8, column: 'gp-tall', column2: 'gp-tall', gaps: gt, rise: 1.3, tile: 40, pics: ['guard', 'griffin', 'wreath', 'guard2', 'rider'], vela: [0x6a2348] })
  L.part('tribunal-inlay', { far: 160, shadow: false }, (g) => {
    const cx = (tr.x0 + tr.x1) / 2, cz = (tr.z0 + tr.z1) / 2
    frameFloor(g, tr.x0 + 7, tr.z0 + 7, tr.x1 - 7, tr.z1 - 7, 0.5, M.marble, 0xf0e9da, 0.006)
    roundel(g, cx, cz, [[5.4, M.marble], [5, M.verde], [3.6, M.marble], [3.3, M.porphyry], [1.2, M.marble], [1.05, M.giallo]], 0.006, 64)
    for (const x of [-15, 15]) roundel(g, cx + x, cz, [[2.4, M.marble], [2.2, M.rosso], [1.1, M.marble], [0.95, M.verde]], 0.006, 48)
  })
  L.part('tribunal-dais', { far: 300, solid: true }, (g) => { frontSteps(g, -47.5, 0, 10.62, 4.2, 3); g.use(M.marble, 0xf0e9da).box(-47.5, 0, 12.76, 9, 0.5, 4.3, { bevel: 0.02 }).use(M.porphyry).box(-47.5, 0.5, 13.5, 2.6, 0.14, 2.2, { bevel: 0.02 }) })
  {
    const at = (kind, x, z, yaw, o) => furnish(L, kind, x, 0, z, yaw, { ...out, ...o })
    furnish(L, 'throne', -47.5, 0.64, 13.9, PI, { ...out, cloth: PURPLE })
    for (const q of [-1, 1]) furnish(L, 'standard', -47.5 + q * 2.2, 0.5, 13.9, PI, { ...out, h: 3.6 }), furnish(L, 'faldstool', -47.5 + q * 3.5, 0.5, 13.4, PI, { ...out, cloth: CRIMSON })
    for (const q of [-1, 1]) { at('organ', -47.5 + q * 7.8, 8.6, PI + q * 0.35), at('candelabrum', -47.5 + q * 2.35, 9.2, 0, { h: 1.9, flame: false }); for (let i = 0; i < 3; i++) at('settle', -47.5 + q * (12.5 + i * 2.7), 14.6, PI, { cloth: q > 0 ? CRIMSON : 0x2f4a7c }) }
    for (const [x, z] of [[-68, -32], [-68, -12], [-68, 7], [-22, -32], [-22, -12], [-22, 7], [-45, -32]]) at('drain', x, z, 0, { solid: false, far: 60 })
    // Bronzes and marbles brought from older cities, on their bases before the porticoes.
    statue(m, 'gp-orator', 'orator', { mat: M.bronze, tint: 0xc8b48a, size: 1.2, base: [0.95, 0.95, 1.35], far: 500 }), statue(m, 'gp-lady', 'matron', { mat: M.marble, tint: 0xe6dcc8, size: 1.2, base: [0.95, 0.95, 1.35], far: 500 })
    for (const [n, x, z, yaw] of [['gp-orator', -69.4, -24, PI / 2], ['gp-lady', -69.4, 0, PI / 2], ['gp-orator', -20.4, -24, -PI / 2], ['gp-orator', -20.4, 0, -PI / 2], ['gp-lady', -57.5, -33.6, 0], ['gp-orator', -32.5, -33.6, 0]]) L.instance(n, x, 0, z, yaw)
  }
  // The Nineteen Couches.
  nineteenCouches(L.sub('couches', -41.4, 0.17, 29.2, PI / 2))
  L.part('couches-step', { far: 300, solid: true }, (g) => g.use(M.marble, 0xe6decf).box(-9.1, 0, 29.2, 1.6, 0.165, 5, { bevel: 0.02 }))
  // Onopodion: the court from which the way leads to Daphne, the Kathisma and the peristyle.
  const on = { x0: -8.9, x1: 26, z0: -40, z1: 42.6 }
  const go = yard(L, 'onopodion', { ...on, h: 9.4, sides: [0, 2, 3], doors: [{ side: 0, at: 8.5, w: 3, h: 4.8 }, { side: 2, at: -2, w: 3, h: 4.6 }, { side: 3, at: 7, w: 2.6, h: 4.4, open: 0 }, { side: 3, at: -21, w: 2.6, h: 4.2 }] })
  go[1] = [[-12, 3.6, 0, 5], [29.2, 3, 0, 5]]
  cloister(L, 'onopodion', { ...on, depth: 4.6, bays: [6, 15], h: 4.8, column: 'gp-tall2', column2: 'gp-tall', gaps: go, rise: 1.25, tile: 40, pics: ['peacock', 'urn', 'goose', 'stag', 'basket', 'wreath'], vela: [0x6a2348, 0xb98a3c] })
  L.part('onopodion-wall', { far: 900, solid: true }, (g) => { const pl = { mats: { front: [M.plaster, 0xf2e6d2], back: [M.bands, 0xf0dcc8], reveal: [M.marble, 0xf0e9da] } }; g.use(M.bands, 0xf0dcc8).wallBetween([-8.92, 21.4], [-8.92, -40.8], 0, 9.4, 0.9, [{ x: 21.4 + 12, y: 0, w: 3.6, h: 5 }], pl); g.wallBetween([-8.92, 43.4], [-8.92, 37], 0, 9.4, 0.9, [], pl); slab(g, rect(-13.2, -14, -9, -10), -0.3, 0.01, M.marble, 0xe6decf) })
  phiale(L, 'onopodion-phiale', 8.5, -12, 3)
  L.part('onopodion-fountain', { far: 260 }, (g) => { g.at(8.5, 0, 16, () => fountain(g, { r: 1.7, mat: M.porphyry })); for (const z of [2, 28]) g.at(8.5, 0, z, z > 10 ? 0 : 0, () => bench(g)) })
  {
    // The statue of Daphne that gave the old palace its name is known from a late text; place and look are conjecture.
    const at = (kind, x, z, yaw, o) => furnish(L, kind, x, 0, z, yaw, { ...out, ...o })
    L.instance('gp-lady', 8.5, 0, 6.5, 0), L.part('daphne-name', { far: 40, shadow: false }, (g) => g.at(8.5, 0.86, 6.5 + 0.482, 0, () => inscribe(g.use(M.iron, 0x3a322a), 'ΔΑΦΝΗ', 0.13, (a, b, l) => [a - 0.27, b, l], { depth: 0.003 }))), L.instance('gp-orator', 8.5, 0, -30, 0)
    for (const z of [-24, -2, 10, 22, 33]) for (const x of [0.6, 16.4]) at('tub', x, z, 0)
    for (const [x, z] of [[-1.6, 20.4], [18.7, 20.4], [-1.6, -18], [18.7, -18]]) at('crater', x, z, 0)
    for (const [x, z] of [[2, -20], [15, -20], [2, 4], [15, 4], [2, 26], [15, 26]]) at('drain', x, z, 0, { solid: false, far: 60 })
    for (const z of [34, 25, -5, -29]) at('settle', 25.55, z, -PI / 2, { cloth: 0x6a2348 })
    for (const q of [-1, 1]) at('standard', 8.5 + q * 2.6, 36.8, PI, { h: 3.5, tint: PURPLE }), at('candelabrum', 8.5 + q * 2.1, 41.9, 0, { h: 1.9, flame: false })
  }
  // ---------------------------------------------------------------- Daphne
  ruin(L, 28.4, -39.4, 75, -11)
  hall(L.sub('augusteus', 51.6, 0, 1.4, 0), 'hall', { w: 42, d: 13, h: 10.4, axis: 'x', rise: 2.9, closed: true, volume: false, floor: false, tiles: 0, windows: { front: 7, back: 7, right: 2 }, win: { y: 6, w: 1.6, h: 1.9 }, doors: [{ side: 'left', at: 5.6, w: 2.6, h: 4.4, open: 0 }, { side: 'back', at: -12, w: 2.2, h: 3.6, open: 0 }], blind: true })
  octagon(L, 'octagon', 64.5, 27.5)
  const St = church(L.sub('stephen', 42, 0, 27.6, 0), { name: 'ste', c: 2.1, s: 0.6, a: 1.7, e: 1.3, hc: 4, narthex: 2.3, t: 0.75, drumH: 1.9, shell: true, floorDrop: 0.3 })
  L.part('stephen-door', { far: 160 }, (g) => g.at(42, 0, 27.6 + St.ZW - 0.38, () => P.doors(g, 2.1 * 0.7, 4 * 0.68, { open: 0 })))
  railing(L, [[[76.6, -40.4], [76.6, 43.6]], [[27.4, 43.6], [76.6, 43.6]]])
  L.part('daphne-tree', { far: 200 }, (g) => { g.use(M.marble, 0xe9e2d4).lathe([[1.5, 0], [1.5, 0.45], [1.25, 0.45], [1.25, 0.2]], { x: 53, z: 36, seg: 20, crease: 0.2 }).use(M.soil).lathe([[1.26, 0.34], [0, 0.4]], { x: 53, z: 36, seg: 16 }) })
  // ---------------------------------------------------------------- names, stops, trees
  L.zone('Court of the Chalke', rect(-380, -45, -305, -20), -1, 14)
  names.forEach((n, i) => L.zone(['Scholai', 'Exkoubitoi', 'Kandidatoi'][i], rect(by[i][0], -41, by[i][1], -5), -3, 12))
  L.zone('Tribunal', rect(-77, -41, -13, 16), -1, 14)
  L.zone('Onopodion', rect(-9, -41, 27, 43), -1, 14)
  L.zone('Palace of Daphne', rect(27, -41, 77, 44), -1, 20)
  L.stop('scholai', { title: 'The quarters of the guards', x: -279, y: B, z: -18.5, yaw: 0.9, pitch: 0.04, note: 'Behind the Chalke lay the halls of the Scholai, Exkoubitoi and Kandidatoi. Their order is known from the Book of Ceremonies, the plan is conjecture.' })
  L.stop('tribunal', { title: 'The Tribunal', x: -66, y: 0, z: -12, yaw: PI / 2, pitch: 0.05, note: 'Old court for acclamations beside the Hall of the Nineteen Couches. New emperors were shown to the guards here. Plan and size are conjecture.' })
  L.stop('daphne', { title: 'The palace of Daphne', x: 24, y: 0, z: 34, yaw: 0.5, pitch: 0.05, note: 'The first palace, begun by Constantine the Great. By the year 1000 it was used for ceremonies only and partly in ruins; its plan is conjecture.' })
  m.extra('trees', [['laurel', 53, 36, 5], ['cypress', 72, 40, 12], ['cypress', 34, 40, 11], ['fig', 38, -20, 4], ['fig', 62, -30, 5], ['plane', -320, -32.5, 11], ['plane', -363, -32.5, 10], ['cypress', -246, -14, 10], ['cypress', -284, -14, 10], ...[-371, -354, -337, -320].flatMap((x) => [-25.4, -36.6].map((z) => ['laurel', x + 4, z, 1.9, A + 0.5])), ...[-24, -2, 10, 22, 33].flatMap((z) => [0.6, 16.4].map((x) => ['laurel', x, z, 1.9, 0.5]))])
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
  weld(m)
}
