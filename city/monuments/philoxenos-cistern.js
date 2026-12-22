// Cistern of Philoxenos (Binbirdirek), about 64 × 56.4 m, 224 columns in 16 rows of 14. Each column is two shafts set end to end
// and held by a marble collar, about 12.4 m high, so the vaults stand twice as high above the floor as those of the Basilica cistern.
// Sources: Forchheimer & Strzygowski, Die byzantinischen Wasserbehälter (1893); Müller-Wiener, Bildlexikon (1977), 280–1.
// Choices: low water, stair house, well yard, stage and plank walk are conjecture. The ground above drops 5 m to the north-east,
// so the vaults lie deeper under the south-west side; sites.json gives the present floor, which stands on silt.
// Zone "water:philoxenos": outline of the water, y1 = water level, y0 = floor.
import { M } from '../kit/materials.js'
import { PI, floor as down, random, sin } from '../kit/geom.js'
import * as A from './forums/arch.js'
import { basin, boards, boat, cover, landing, stairHouse, walks, walkway, wallStair, wellYard } from './forums/cistern.js'
import { localGround } from './forums/geo.js'

const P = 3.76, NX = 14, NZ = 16, X0 = -28.2, Z0 = -31.96
const HEAD = -3.45, SPRING = -6.95, RISE = 1.6, FLOOR = -19.35, WATER = FLOOR + 0.72, DECK = FLOOR + 1.5
const cx = (i) => (i - (NX - 1) / 2) * P, cz = (j) => (j - (NZ - 1) / 2) * P
const WELL = 0.32
const CROWN = SPRING + RISE

export default function build(m, site) {
  const rand = random(1001), G = localGround(site)
  const lineX = [X0, ...Array.from({ length: NX }, (_, i) => cx(i)), -X0], lineZ = [Z0, ...Array.from({ length: NZ }, (_, j) => cz(j)), -Z0]
  // ---------------------------------------------------------------- vaults; three bays along the west wall stay open for the stair
  const shaft = { x0: X0, x1: cx(0), z0: cz(0), z1: cz(3) }, isShaft = (i, j) => i === 0 && j >= 1 && j <= 3
  const wells = [[2, 1], [4, 3], [2, 4], [5, 1]], wellAt = wells.map(([i, j]) => [(lineX[i] + lineX[i + 1]) / 2, (lineZ[j] + lineZ[j + 1]) / 2])
  for (const [name, well] of [['vault', 0], ['vault-well', WELL]])
    m.proto(name, [8, 4].map((seg, k) => ({ far: [26, 110][k], build: (g) => A.vault(g, P, P, RISE, { seg, well, ao: 0.85, tint: 0xe6d8c8, top: 0.3 }) })), { shadow: false })
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NZ; j++) {
      if (isShaft(i, j)) continue
      const c = rand.range(0.86, 1), tint = (down(255 * c) << 16) | (down(255 * c * rand.range(0.96, 1)) << 8) | down(255 * c * rand.range(0.92, 1))
      m.instance(wells.some(([a, b]) => a === i && b === j) ? 'vault-well' : 'vault', (lineX[i] + lineX[i + 1]) / 2, SPRING, (lineZ[j] + lineZ[j + 1]) / 2, 0, { scale: [1.013, 1, 1.013], tint })
    }
  // ---------------------------------------------------------------- double columns
  const H = SPRING - FLOOR, J = 6.15 // height of the joint
  const double = (mat, tint) => (level) => (g) => {
    const seg = [28, 14, 8, 5][level], r = 0.35, q = 0.32, cap = 0.82
    const wet = [[0.5, M.wetstone, 0xb9b7a4], [0.62, mat, 0xddd4c2], [2.1, mat, 0xb9b2a2], [2.16, mat, 0xddd4c2], [3.4, mat, 0xc9c1b1]]
    g.use(M.marble, 0xb8b2a2, 1, 0.85).box(0, 0, 0, 0.98, 0.34, 0.98, { bevel: level ? 0 : 0.03, skip: 'bottom' })
    let y = 0.34
    for (const [t, c, k] of [...wet.map(([d, c, k]) => [0.34 + d, c, k]), [J, mat, tint]]) {
      g.use(c, k, 1, 0.9)
      const foot = y === 0.34 && level < 2
      g.lathe(foot ? [[r + 0.05, y], [r + 0.05, y + 0.09], [r, y + 0.15], [r, t]] : [[r - 0.004 * y, y], [r - 0.004 * t, t]], { seg })
      y = t
    }
    // the collar round the joint, and the lead run in above it
    g.use(M.marble, 0xd6cebe, 1, 0.9)
    level < 2 ? g.lathe([[r - 0.03, J - 0.2], [r + 0.1, J - 0.19], [r + 0.13, J - 0.15], [r + 0.13, J + 0.13], [r + 0.1, J + 0.17], [q, J + 0.18]], { seg }) : g.lathe([[r + 0.12, J - 0.2], [r + 0.12, J + 0.17], [q, J + 0.17]], { seg })
    const top = H - cap
    g.use(mat, tint, 1, 0.9).lathe(level < 2 ? [[q, J + 0.17], [q - 0.03, top - 0.16], [q + 0.03, top - 0.13], [q + 0.03, top - 0.04], [q, top]] : [[q, J + 0.17], [q - 0.03, top]], { seg })
    // plain impost block, square above and round-cornered below
    g.use(M.marble, 0xd6cebe, 1, 0.9)
    const a = q * 0.98, b = 0.56, n = level < 2 ? 5 : 1
    for (let k = 0; k < 4; k++) g.at(0, top, 0, (k * PI) / 2, () => {
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [i / n, (i + 1) / n], w = (t) => a + (b - a) * (1 - (1 - t) ** 1.5)
        g.quad([-w(t0), 0.62 * t0, w(t0)], [w(t0), 0.62 * t0, w(t0)], [w(t1), 0.62 * t1, w(t1)], [-w(t1), 0.62 * t1, w(t1)])
      }
    })
    g.box(0, top + 0.62, 0, b * 2.04, 0.2, b * 2.04, { bevel: level ? 0 : 0.012, skip: level > 1 ? 'top bottom' : 'top' })
  }
  const marbles = [[M.proconnesian, 0xd2ccc0], [M.proconnesian, 0xc6c0b4], [M.marble, 0xd9d2c4]]
  marbles.forEach(([mat, tint], k) => m.proto('column-' + k, [12, 30, 65, 110].map((far, level) => ({ far, build: double(mat, tint)(level) })), { shadow: false, solid: 'cylinder', solidScale: 0.62 }))
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NZ; j++) {
      const v = down(rand.range(208, 256))
      m.instance('column-' + rand.pick([0, 0, 1, 1, 2]), cx(i), FLOOR, cz(j), rand.int(4) * (PI / 2) + rand.range(-0.02, 0.02), { tint: (v << 16) | (down(v * rand.range(0.95, 1)) << 8) | down(v * rand.range(0.9, 1)) })
    }
  // ---------------------------------------------------------------- floor, walls, water
  const room = [[X0, Z0], [-X0, Z0], [-X0, -Z0], [X0, -Z0]]
  const sheet = (g, y) => g.quad([X0, y, -Z0], [-X0, y, -Z0], [-X0, y, Z0], [X0, y, Z0])
  m.part('floor', { solid: true, shadow: false, far: 110 }, (g) => sheet(g.use(M.wetstone, 0xc9c4b2, 1, 0.8), FLOOR))
  const faces = basin(m, { lineX, lineZ, floor: FLOOR, spring: SPRING, top: CROWN + 0.4, mortar: 10.6, far: 110 })
  m.part('shell', { far: 170 }, (g) => { // keeps the sun out below ground
    g.use(M.rubble)
    const a = -X0 + 0.25, b = -Z0 + 0.25, t = CROWN + 0.3
    g.quad([-a, FLOOR, b], [a, FLOOR, b], [a, t, b], [-a, t, b]).quad([a, FLOOR, -b], [-a, FLOOR, -b], [-a, t, -b], [a, t, -b])
    g.quad([a, FLOOR, b], [a, FLOOR, -b], [a, t, -b], [a, t, b]).quad([-a, FLOOR, -b], [-a, FLOOR, b], [-a, t, b], [-a, t, -b])
  })
  m.collide((g) => { for (const [a, b] of faces) g.quad([a[0], FLOOR, a[1]], [b[0], FLOOR, b[1]], [b[0], CROWN, b[1]], [a[0], CROWN, a[1]]) })
  m.part('water', { shadow: false, far: 110 }, (g) => sheet(g.use(M.wetstone, 0x55615a, 1, 1), WATER - 0.02))
  m.extra('water', [{ poly: room, y: WATER, ripple: 0.3, drips: true }])
  m.zone('water:philoxenos', room, FLOOR, WATER)
  m.zone('Cistern of Philoxenos', room, FLOOR - 1, CROWN)
  // ---------------------------------------------------------------- stair, stage, walk
  const W = 2, RUN = 0.29, x = X0 + W / 2 + 0.02, zTop = Z0 + 4.2, steps = Math.round((HEAD - DECK) / 0.175), zFoot = zTop + steps * RUN, open = 5.2
  wallStair(m, { wall: X0, x, w: W, head: HEAD, deck: DECK, floor: FLOOR, zTop, zFoot, steps, rise: (HEAD - DECK) / steps, run: RUN })
  const out = x + W / 2 + 0.42 // outer edge of the parapet
  m.part('shaft', { solid: true }, (g) => {
    const { x0, x1, z0, z1 } = shaft, y0 = SPRING, y1 = HEAD - 0.45
    g.use(M.brick, 0xe0d0c0, 1, 0.8)
    // each wall has two faces: into the shaft and towards the neighbouring vaults; the basin wall already covers the lower part in the west
    const face = (a, b, lo, hi) => g.quad([a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], hi, b[1]], [a[0], hi, a[1]])
    face([x0, z1], [x0, z0], CROWN + 0.38, y1)
    for (const [a, b] of [[[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]], [[x0, z1], [x1, z1]]]) face(a, b, y0, y1), face(b, a, y0, y1)
    // ceiling beyond the opening
    g.use(M.planks, 0xa89078, 0.8, 0.6).quad([x0, y1, zTop + open], [x1, y1, zTop + open], [x1, y1, z1], [x0, y1, z1]).quad([out, y1, z0], [x1, y1, z0], [x1, y1, zTop + open], [out, y1, zTop + open])
  })
  const bay = P, xe = (cx(11) + cx(12)) / 2, xw = -xe, zs = (cz(12) + cz(13)) / 2, stage = { x0: X0 + 0.05, x1: xw - P, z0: zFoot, z1: 1.7 }
  walkway(m, bay, DECK - FLOOR)
  landing(m, stage, DECK, FLOOR)
  // from the stage across the room, and a loop round the southern half; the rope runs on the outer side
  const spans = [[[xe + 0.85, 0], [stage.x1, 0]], [[xw, 0.85], [xw, zs - 0.85]], [[xw - 0.85, zs], [xe + 0.85, zs]], [[xe, zs - 0.85], [xe, 0.85]]]
  walks(m, spans, { bay, deck: DECK, floor: FLOOR, rand })
  const e = 0.86
  boards(m, { stage, spans, deck: DECK, fences: [
    [[out, stage.z0], [stage.x1, stage.z0], [stage.x1, -e], [xe + e, -e], [xe + e, zs + e], [xw - e, zs + e], [xw - e, e], [stage.x1, e], [stage.x1, stage.z1], [stage.x0, stage.z1]],
    [[xw + e, e], [xe - e, e], [xe - e, zs - e], [xw + e, zs - e], [xw + e, e]],
  ] })
  boat(m, stage.x1 + 1.3, WATER - 0.12, stage.z0 + 1.6, -0.05)
  // ---------------------------------------------------------------- lamps
  A.bracketLamp(m, 'lamp')
  const lamp = (px, pz, yaw, power) => m.instance('lamp', px, DECK + 2.15, pz, yaw).lamp(px + sin(yaw) * 0.34, DECK + 2.1, pz + Math.cos(yaw) * 0.34, power)
  for (let i = 1; i < 13; i += 3) lamp(cx(i), cz(7) + 0.33, 0, 85), lamp(cx(i) + P, cz(13) - 0.33, PI, 85)
  for (const j of [9, 11]) lamp(cx(1) + 0.33, cz(j), PI / 2, 85), lamp(cx(12) - 0.33, cz(j), -PI / 2, 85)
  for (const [i, j] of [[3, 1], [7, 3], [11, 2], [9, 5], [6, 10], [1, 4], [12, 15], [4, 15]]) lamp(cx(i), cz(j) + 0.33, 0, 95)
  lamp(X0 + 0.02, zFoot + 1.2, PI / 2, 50)
  // ---------------------------------------------------------------- rubble over the vaults with the shafts of the wells
  const q = (WELL * P) / 2
  cover(m, G, { x0: X0, z0: Z0, crown: CROWN, shaft, wells: wellAt, q })
  // ---------------------------------------------------------------- the yard above: paving that follows the slope, four wells
  const yard = [X0 - 1, -4.4, Z0 + 0.8, -11.4], house = [X0 - 0.75, -23.7, Z0 + 1.1, -21.4]
  wellYard(m, G, { yard, house, wells: wellAt, q, gate: [-19.5, -15.5], trough: [-15.4, -26.3] })
  // ---------------------------------------------------------------- stair house
  const [a, b, c, d] = house, T = 0.55
  stairHouse(m, { house, head: HEAD, wall: X0, out, zTop, open, doorZ: Z0 + 2.6 })
  lamp2(m, a + T, HEAD + 1.9, zTop - 1.2)
  // The stair house and the head of the shaft: a metre wider than the house, so that its outer walls keep the light of the open air.
  // The hall comes last because the later volume wins; its top row of probes sits at the crowns.
  m.volume([a - 1.1, CROWN - 0.5, c - 1.1], [b + 1.1, HEAD + 5.6, shaft.z1], 0.9)
  m.volume([X0 - 0.8, FLOOR + 0.05, Z0 - 0.8], [-X0 + 0.8, FLOOR + 0.05 + 10 * 1.4, -Z0 + 0.8], 1.4)
  m.zone('Well yard of Philoxenos', [[yard[0], yard[2]], [yard[1], yard[2]], [yard[1], yard[3]], [yard[0], yard[3]]], -5, 12)
  m.stop('philoxenos-yard', { title: 'Well yard', x: -17.5, y: G(-17.5, -13) + 0.05, z: -13, yaw: -0.45, note: 'Wells in this yard draw from the cistern of Philoxenos. The stair house on the left leads down to it.' })
  m.stop('philoxenos', { title: 'Cistern of Philoxenos', x: xw - 1.5, y: DECK, z: 0, yaw: PI / 2 + 0.12, pitch: 0.12, note: 'This cistern has 224 columns, each made of two shafts joined by a marble collar and about 12 m high.' })
}

const lamp2 = (m, x, y, z) => m.instance('lamp', x, y, z, PI / 2).lamp(x + 0.34, y - 0.05, z, 12)
