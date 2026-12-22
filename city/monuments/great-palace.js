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
import { hall } from './palace/hall.js'
import { phiale } from './palace/lower.js'
import { frameFloor, roundel } from './palace/pictures.js'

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
  cloister(C, 'court', { ...ca, depth: 5, bays: [16, 4], h: 3.9, column: 'gp-col', column2: 'gp-col2', sides: [0, 2, 3], gaps: ga, rise: 1.2, tile: 40 })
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
    cloister(G, names[i], { ...box, depth: 4.4, bays: [14, 6], h: 3.9, column: i === 1 ? 'gp-col2' : 'gp-col', gaps, rise: 1.1, tile: 34 })
    G.part(names[i] + '-floor', { far: 900, solid: true, shadow: false }, (g) => slab(g, rect(x0 - 0.8, bz.z0 - 0.5, x1 + 0.8, bz.z1 + 0.5), -2.6, 0, ...(i === 1 ? [M.cobble, 0xf0e4d2] : PAVE)))
  })
  // The octagonal canopy of the Scholai, the well of the Exkoubitoi, the church of the Lord beside the Kandidatoi.
  phiale(G, 'tholos', -265, -23, 3.4)
  G.part('ex-fountain', { far: 260 }, (g) => { g.at(-196.3, 0, -23, () => fountain(g, { r: 2.2, mat: M.marble, tint: 0xeee4d3 })); for (const x of [-214, -205, -187, -178]) g.at(x, 0, -15.6, () => bench(g)) })
  G.part('racks', { far: 90 }, (g) => {
    // Shields and spears of the guards against the walls of the porticoes.
    for (const [x, z, s] of [[-250, -39.6, 1], [-280, -39.6, 1], [-215, -39.6, 1], [-180, -39.6, 1]]) g.at(x, 0, z, () => {
      g.use(M.timber, 0x8a6446); for (const y of [0.5, 1.5]) g.box(0, y, 0.24, 4.4, 0.08, 0.1)
      for (const q of [-2.1, 0, 2.1]) g.box(q, 0, 0.18, 0.1, 1.7, 0.1)
      for (let i = 0; i < 9; i++) g.use(M.timber, 0x9a7450).tube([[-2 + i * 0.5, 0.02, 0.5], [-2 + i * 0.5 + 0.05, 2.5, 0.2]], 0.017, { seg: 5 }).use(M.iron).tube([[-2 + i * 0.5 + 0.05, 2.5, 0.2], [-2 + i * 0.5 + 0.055, 2.8, 0.165]], 0.03, { seg: 4, end: 0.002 })
      for (let i = 0; i < 5; i++) { const c = [0x8a2a25, 0x2f4f7f, 0xc9a24a][(i + (x & 1)) % 3]; g.at(-1.7 + i * 0.85, 0.52, 0.46, 0, () => { g.use(M.planks, c).lathe([[0.4, 0], [0.38, 0.03], [0.12, 0.11], [0, 0.12]], { seg: 20 }); g.use(M.bronze, 0xd9b27a).lathe([[0.1, 0.1], [0.07, 0.17], [0, 0.19]], { seg: 10 }).lathe([[0.41, 0.0], [0.42, 0.025], [0.38, 0.045]], { seg: 20 }) }, { pitch: 1.32 }) }
    })
  })
  const K = church(G.sub('kyrios', -127, 0, -24.4, 0), { name: 'kyr', c: 1.7, s: 0.5, a: 1.35, e: 1.0, hc: 3.4, narthex: 1.9, t: 0.65, drumH: 1.6, shell: true, floorDrop: 0.3 })
  G.part('kyrios-door', { far: 160 }, (g) => g.at(-127, 0, -24.4 + K.ZW - 0.33, () => P.doors(g, 1.7 * 0.7, 3.4 * 0.68, { open: 0 })))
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
  cloister(L, 'tribunal', { ...tr, depth: 5, bays: [10, 9], h: 4.8, column: 'gp-tall', column2: 'gp-tall', gaps: gt, rise: 1.3, tile: 40 })
  L.part('tribunal-inlay', { far: 160, shadow: false }, (g) => {
    const cx = (tr.x0 + tr.x1) / 2, cz = (tr.z0 + tr.z1) / 2
    frameFloor(g, tr.x0 + 7, tr.z0 + 7, tr.x1 - 7, tr.z1 - 7, 0.5, M.marble, 0xf0e9da, 0.006)
    roundel(g, cx, cz, [[5.4, M.marble], [5, M.verde], [3.6, M.marble], [3.3, M.porphyry], [1.2, M.marble], [1.05, M.giallo]], 0.006, 64)
    for (const x of [-15, 15]) roundel(g, cx + x, cz, [[2.4, M.marble], [2.2, M.rosso], [1.1, M.marble], [0.95, M.verde]], 0.006, 48)
  })
  L.part('tribunal-dais', { far: 300, solid: true }, (g) => { frontSteps(g, -45, 0, 9.4, 9, 3); g.use(M.marble, 0xf0e9da).box(-45, 0, 11.6, 9, 0.5, 4.6, { bevel: 0.02 }); for (const q of [-1, 1]) { g.use(M.porphyry).cyl(-45 + q * 3.9, 0.5, 10.2, 0.16, 2.9, { seg: 16 }); g.at(-45 + q * 3.9, 3.4, 10.2, () => P.capital(g, 0.15, 0.4, 'corinthian', M.gilt, 1)) } })
  // The Nineteen Couches.
  nineteenCouches(L.sub('couches', -41.4, 0.17, 29.2, PI / 2))
  L.part('couches-step', { far: 300, solid: true }, (g) => g.use(M.marble, 0xe6decf).box(-9.1, 0, 29.2, 1.6, 0.165, 5, { bevel: 0.02 }))
  // Onopodion: the court from which the way leads to Daphne, the Kathisma and the peristyle.
  const on = { x0: -8.9, x1: 26, z0: -40, z1: 42.6 }
  const go = yard(L, 'onopodion', { ...on, h: 9.4, sides: [0, 2, 3], doors: [{ side: 0, at: 8.5, w: 3, h: 4.8 }, { side: 2, at: -2, w: 3, h: 4.6 }, { side: 3, at: 7, w: 2.6, h: 4.4, open: 0 }, { side: 3, at: -21, w: 2.6, h: 4.2 }] })
  go[1] = [[-12, 3.6, 0, 5], [29.2, 3, 0, 5]]
  cloister(L, 'onopodion', { ...on, depth: 4.6, bays: [6, 15], h: 4.8, column: 'gp-tall2', column2: 'gp-tall', gaps: go, rise: 1.25, tile: 40 })
  L.part('onopodion-wall', { far: 900, solid: true }, (g) => { const pl = { mats: { front: [M.plaster, 0xf2e6d2], back: [M.bands, 0xf0dcc8], reveal: [M.marble, 0xf0e9da] } }; g.use(M.bands, 0xf0dcc8).wallBetween([-8.92, 21.4], [-8.92, -40.8], 0, 9.4, 0.9, [{ x: 21.4 + 12, y: 0, w: 3.6, h: 5 }], pl); g.wallBetween([-8.92, 43.4], [-8.92, 37], 0, 9.4, 0.9, [], pl); slab(g, rect(-13.2, -14, -9, -10), -0.3, 0.01, M.marble, 0xe6decf) })
  phiale(L, 'onopodion-phiale', 8.5, -12, 3)
  L.part('onopodion-fountain', { far: 260 }, (g) => { g.at(8.5, 0, 16, () => fountain(g, { r: 1.7, mat: M.porphyry })); for (const z of [2, 28]) g.at(8.5, 0, z, z > 10 ? 0 : 0, () => bench(g)) })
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
  m.extra('trees', [['laurel', 53, 36, 5], ['cypress', 72, 40, 12], ['cypress', 34, 40, 11], ['fig', 38, -20, 4], ['fig', 62, -30, 5], ['plane', -320, -32.5, 11], ['plane', -363, -32.5, 10], ['cypress', -246, -14, 10], ['cypress', -284, -14, 10]])
  reach(m, /col|porch|atrium|railing|niche/, 1000)
  pools(m)
}
