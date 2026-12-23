// Cistern of Theodosius (Şerefiye), about 45 × 25 m: 32 marble columns about 9 m high in rows of four and eight, round brick arches
// between them and 45 shallow sail vaults. Built under Theodosius II.
// Sources: Müller-Wiener, Bildlexikon (1977); outline from OpenStreetMap.
// Choices: stair house, yard, wells, stage, plank walk and low water are conjecture, as in the Cistern of Philoxenos. The height is
// taken from the columns and must fit under the present ground, so the floor lies 2.4 m lower than in sites.json.
// Zone "water:theodosius": outline of the water, y1 = water level, y0 = floor.
import { M } from '../kit/materials.js'
import { PI, cos, floor as down, random, sin, sqrt } from '../kit/geom.js'
import * as A from './forums/arch.js'
import { archBand, basin, boards, boat, cover, landing, sail, stairHouse, walks, walkway, wallStair, wellYard } from './forums/cistern.js'
import { cloud, repaint, sheet as skin, span, tideRows, vaultTone, wetColumn } from './forums/cistern-skin.js'
import { localGround } from './forums/geo.js'

const P = 5, NX = 4, NZ = 8, X0 = -12.5, Z0 = -22.5, BAND = 0.4 // half-width of the arches
const CLEAR = P / 2 - BAND, SPAN = 2, R = sqrt(2.3 ** 2 + CLEAR ** 2) // sail vaults rest on the arches
const HEAD = 0.25, CROWN = -1.35, SPRING = CROWN - R, FLOOR = SPRING - 8.9, WATER = FLOOR + 0.42, DECK = FLOOR + 1.5
const cx = (i) => (i - (NX - 1) / 2) * P, cz = (j) => (j - (NZ - 1) / 2) * P
const Q = 0.6 // half-width of a light well

export default function build(m, site) {
  const rand = random(443), G = localGround(site)
  const brick = () => { const c = rand.range(0.78, 1); return (down(255 * c) << 16) | (down(255 * c * rand.range(0.96, 1)) << 8) | down(255 * c * rand.range(0.92, 1)) }
  const lineX = [X0, ...Array.from({ length: NX }, (_, i) => cx(i)), -X0], lineZ = [Z0, ...Array.from({ length: NZ }, (_, j) => cz(j)), -Z0]
  const midX = (i) => (lineX[i] + lineX[i + 1]) / 2, midZ = (j) => (lineZ[j] + lineZ[j + 1]) / 2
  // ---------------------------------------------------------------- vaults; three bays along the west wall stay open for the stair
  const shaft = { x0: X0, x1: cx(0), z0: Z0, z1: cz(2) }, isShaft = (i, j) => i === 0 && j <= 2
  const wells = [[2, 0], [2, 2]], wellAt = wells.map(([i, j]) => [midX(i), midZ(j)])
  for (const [name, well] of [['vault', 0], ['vault-well', Q / CLEAR]]) m.proto(name, [14, 6].map((seg, k) => ({ far: [26, 110][k], build: (g) => { const from = g.b.pos.length / 3; sail(g, CLEAR + 0.01, R, { seg, well, tint: 0xd9dad0 }); repaint(g, from, (x, y, z) => { const k = 0.6 + 0.6 * cloud(x * 0.7 + 3, z * 0.7, 6); return [k, k, k, 1] }) } })), { shadow: false })
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++)
    if (!isShaft(i, j)) m.instance(wells.some(([a, b]) => a === i && b === j) ? 'vault-well' : 'vault', midX(i), SPRING, midZ(j), 0, { tint: brick() })
  // arches between the columns and, half sunk in, along the walls; round the stair shaft they carry its walls
  const lods = (o) => [18, 8].map((seg, k) => ({ far: [30, 110][k], build: (g) => archBand(g, SPAN, { deep: BAND * 2, seg, ...o }) }))
  m.proto('arch', lods({}), { shadow: false }).proto('arch-wall', lods({ wall: HEAD - 0.45 - SPRING, bay: P }), { shadow: false })
  lineX.forEach((x, i) => { for (let j = 0; j <= NZ; j++) if (i || j > 2) m.instance(i === 1 && j <= 2 ? 'arch-wall' : 'arch', x, SPRING, midZ(j), PI / 2, { tint: brick() }) })
  lineZ.forEach((z, j) => { for (let i = 0; i <= NX; i++) if (i || j > 2) m.instance(!i && j === 3 ? 'arch-wall' : 'arch', midX(i), SPRING, z, 0, { tint: brick() }) })
  // ---------------------------------------------------------------- columns
  const H = SPRING - FLOOR, water = WATER - FLOOR, cuts = (level) => tideRows(7.6, water, level < 2).filter((h) => h > 0.42)
  for (const [k, [mat, tint]] of [[M.proconnesian, 0xd6d2ca], [M.marble, 0xd3cec4]].entries())
    A.column(m, 'column-' + k, { h: H, r: 0.36, shaft: mat, tint, kind: k % 2 ? 'cistern' : 'corinthian', cap: 0.92, impost: 0.52, base: 0.42, ao: 0.9, stoneTint: 0xded6c8, cuts, paint: wetColumn({ water, full: 7.6, seed: k * 4 + 3, h: H }), reach: [12, 32, 70], last: 110, shadow: false })
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const v = down(rand.range(196, 256))
    m.instance('column-' + rand.int(2), cx(i), FLOOR, cz(j), rand.int(4) * (PI / 2) + rand.range(-0.02, 0.02), { tint: (v << 16) | (down(v * rand.range(0.95, 1)) << 8) | down(v * rand.range(0.9, 1)) })
  }
  // corbels where the arches meet the walls
  m.proto('corbel', [{ far: 110, build: (g) => { g.use(M.limestone, 0xcfc4b0, 1, 0.85).box(0, -0.2, 0.26, 1.04, 0.2, 0.52, { skip: 'back' }).quad([-0.34, -0.62, 0.08], [0.34, -0.62, 0.08], [0.5, -0.2, 0.5], [-0.5, -0.2, 0.5]); for (const s of [-1, 1]) g.tri(...(s > 0 ? [[0.34, -0.62, 0.08], [0.5, -0.2, 0], [0.5, -0.2, 0.5]] : [[-0.34, -0.62, 0.08], [-0.5, -0.2, 0.5], [-0.5, -0.2, 0]])) } }], { shadow: false })
  for (let j = 0; j < NZ; j++) { if (j > 1) m.instance('corbel', X0, SPRING, cz(j), PI / 2); m.instance('corbel', -X0, SPRING, cz(j), -PI / 2) }
  for (let i = 0; i < NX; i++) m.instance('corbel', cx(i), SPRING, Z0, 0).instance('corbel', cx(i), SPRING, -Z0, PI)
  // ---------------------------------------------------------------- floor, walls, water
  const room = [[X0, Z0], [-X0, Z0], [-X0, -Z0], [X0, -Z0]]
  const sheet = (g, y) => g.quad([X0, y, -Z0], [-X0, y, -Z0], [-X0, y, Z0], [X0, y, Z0])
  m.collide((g) => sheet(g, FLOOR))
  m.part('floor', { shadow: false, far: 110 }, (g) => skin(g.use(M.dirt, 0x8e938c, 1, 0.85), span(X0, -X0, 10), span(-Z0, Z0, 18), (x, z) => [x, FLOOR, z], { nor: () => [0, 1, 0], uv: (x, z) => [x, -z], tone: (x, z) => { const k = 0.55 + 0.75 * cloud(x * 0.31, z * 0.31, 4); return [k, k, k * 0.94, 1] } }))
  const faces = basin(m, { lineX, lineZ, floor: FLOOR, spring: SPRING, top: CROWN + 0.4, mortar: 7.6, far: 110, water, panels: 2, step: 0.8, grain: 0.21 })
  m.part('shell', { far: 170 }, (g) => { // keeps the sun out below ground
    g.use(M.rubble)
    const a = -X0 + 0.25, b = -Z0 + 0.25, t = CROWN + 0.3
    g.quad([-a, FLOOR, b], [a, FLOOR, b], [a, t, b], [-a, t, b]).quad([a, FLOOR, -b], [-a, FLOOR, -b], [-a, t, -b], [a, t, -b])
    g.quad([a, FLOOR, b], [a, FLOOR, -b], [a, t, -b], [a, t, b]).quad([-a, FLOOR, -b], [-a, FLOOR, b], [-a, t, b], [-a, t, -b])
  })
  m.collide((g) => { for (const [a, b] of faces) g.quad([a[0], FLOOR, a[1]], [b[0], FLOOR, b[1]], [b[0], CROWN, b[1]], [a[0], CROWN, a[1]]) })
  m.part('water', { shadow: false, far: 110 }, (g) => sheet(g.use(M.wetstone, 0x55615a, 1, 1), WATER - 0.02))
  m.extra('water', [{ poly: room, y: WATER, tint: 0xa9ab98, ripple: 0.3, murk: 0.3, drips: true, dark: [0.0011, 0.0007, 0.0004] }])
  m.zone('water:theodosius', room, FLOOR, WATER)
  m.zone('Cistern of Theodosius', room, FLOOR - 1, CROWN)
  // ---------------------------------------------------------------- stair, stage, walk
  const W = 2, RUN = 0.29, x = X0 + W / 2 + 0.02, zTop = Z0 + 4.2, steps = Math.round((HEAD - DECK) / 0.175), zFoot = zTop + steps * RUN, open = 5.2
  wallStair(m, { wall: X0, x, w: W, head: HEAD, deck: DECK, floor: FLOOR, zTop, zFoot, steps, rise: (HEAD - DECK) / steps, run: RUN })
  const out = x + W / 2 + 0.42 // outer edge of the parapet
  m.part('shaft', { solid: true }, (g) => {
    const { x0, x1, z0, z1 } = shaft, y0 = CROWN + 0.38, y1 = HEAD - 0.45
    g.use(M.brick, 0xe0d0c0, 1, 0.8).quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]).quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0])
    // ceiling beyond the opening
    g.use(M.planks, 0xa89078, 0.8, 0.6).quad([x0, y1, zTop + open], [x1, y1, zTop + open], [x1, y1, z1], [x0, y1, z1]).quad([out, y1, z0], [x1, y1, z0], [x1, y1, zTop + open], [out, y1, zTop + open]).quad([x0, y1, z0], [out, y1, z0], [out, y1, zTop], [x0, y1, zTop])
  })
  const bay = P / 2, xe = midX(3), xw = midX(1), zn = midZ(1), zs = midZ(5), stage = { x0: X0 + 0.05, x1: -8.4, z0: zFoot, z1: zs + 1.6 }, e = 0.86
  walkway(m, bay, DECK - FLOOR)
  landing(m, stage, DECK, FLOOR)
  // from the stage along one aisle and in a loop round the wells; the rope runs on the outer side
  const spans = [[[stage.x1, zs], [xe + 0.85, zs]], [[xe, zs - 0.85], [xe, zn + 0.85]], [[xe + 0.85, zn], [xw - 0.85, zn]], [[xw, zn + 0.85], [xw, zs - 0.85]]]
  walks(m, spans, { bay, deck: DECK, floor: FLOOR, rand })
  boards(m, { stage, spans, deck: DECK, fences: [
    [[out, stage.z0], [stage.x1, stage.z0], [stage.x1, zs - e], [xw - e, zs - e], [xw - e, zn - e], [xe + e, zn - e], [xe + e, zs + e], [stage.x1, zs + e], [stage.x1, stage.z1], [stage.x0, stage.z1]],
    [[xw + e, zn + e], [xe - e, zn + e], [xe - e, zs - e], [xw + e, zs - e], [xw + e, zn + e]],
  ] })
  boat(m, X0 + 2.5, WATER - 0.12, stage.z1 + 1.1, PI / 2 + 0.05)
  // ---------------------------------------------------------------- lamps on the columns beside the walk, a few deeper in
  A.bracketLamp(m, 'lamp')
  const lamp = (px, pz, yaw, power, y = DECK + 2.15) => m.instance('lamp', px, y, pz, yaw).lamp(px + sin(yaw) * 0.34, y - 0.05, pz + cos(yaw) * 0.34, power)
  const S = 0.33
  lamp(cx(0), cz(5) - S, PI, 50), lamp(cx(2), cz(4) + S, 0, 50), lamp(cx(3) - S, cz(3), -PI / 2, 50), lamp(cx(2) + S, cz(2), PI / 2, 50)
  lamp(cx(2), cz(0) + S, 0, 50), lamp(cx(1), cz(1) - S, PI, 50), lamp(cx(1) - S, cz(3), -PI / 2, 50), lamp(cx(1), cz(7) - S, PI, 55), lamp(cx(3), cz(6) + S, 0, 55)
  lamp(X0 + 0.02, zFoot + 1.2, PI / 2, 24)
  // ---------------------------------------------------------------- above ground: cover, walled yard with two wells, stair house
  cover(m, G, { x0: X0, z0: Z0, crown: CROWN, shaft, wells: wellAt, q: Q })
  const yard = [X0 - 1, 4.2, Z0 + 0.8, -5.6], house = [X0 - 0.75, X0 + 4.5, Z0 + 1.1, Z0 + 10.56], [a, b, c, d] = house
  wellYard(m, G, { yard, house, wells: wellAt, q: Q, gate: [-6.4, -2.4], trough: [2.2, -14.6], foot: 0.6, bed: CROWN + 0.05 })
  stairHouse(m, { house, head: HEAD, wall: X0, out, zTop, open, doorZ: Z0 + 2.6, footing: 0.44 })
  // The ground over the shallow vaults stays free of houses (see `shallow` in mese.js): a small square with trees.
  m.extra('trees', [['plane', 8.6, 3, 12], ['plane', -7.5, 12.5, 11], ['fig', 9.2, -13.5, 5], ['cypress', -8.8, -3.2, 10], ['cypress', 0, -3.2, 9.5], ['plane', 5.5, 17.5, 10], ['bay', -10.5, 3.5, 5]])
  lamp(a + 0.55, zTop - 1.2, PI / 2, 12, HEAD + 1.9)
  // The stair house and the head of the shaft: a metre wider than the house, so that its outer walls keep the light of the open air.
  // The hall comes last because the later volume wins; its top row of probes sits just under the crowns.
  m.volume([a - 1.1, CROWN - 0.5, Z0 - 0.9], [b + 1.1, HEAD + 5.6, shaft.z1], 0.9)
  m.volume([X0 - 0.8, FLOOR + 0.05, Z0 - 0.8], [-X0 + 0.8, FLOOR + 0.05 + 9 * 1.3, -Z0 + 0.8], 1.3)
  m.zone('Well yard of Theodosius', [[yard[0], yard[2]], [yard[1], yard[2]], [yard[1], yard[3]], [yard[0], yard[3]]], -2, 12)
  m.stop('theodosius-cistern', { title: 'Cistern of Theodosius', x: stage.x1 - 0.6, y: DECK, z: zs, yaw: PI / 2 - 0.35, pitch: 0.12, note: 'Thirty-two marble columns about nine metres high carry the brick vaults of this cistern, built under Theodosius II.' })
}
