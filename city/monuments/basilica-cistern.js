// Basilica cistern (Yerebatan) and the court of the Stoa Basilica above it. Built by Justinian after 532, 138 × 64.6 m,
// 336 columns in 12 rows of 28, brick groin vaults, walls 4 m thick lined with waterproof mortar.
// Sources: Forchheimer & Strzygowski, Die byzantinischen Wasserbehälter (1893); Müller-Wiener, Bildlexikon (1977), 283–5;
// Procopius, Buildings 1.11.12 (the court with four stoas over the cistern); Mango, Brazen House (1959), 48–51 (the Basilica).
// Choices: low water at the end of summer; stair, landing stage, plank walk and boat are conjecture (cisterns were served by
// wellheads and by boat for cleaning). The two Medusa bases stand in the corner where they were found.
// Zone "water:cistern": outline of the water, y1 = water level, y0 = floor.
import { M } from '../kit/materials.js'
import { PI, floor, lerp, random, sin } from '../kit/geom.js'
import * as A from './forums/arch.js'
import * as S from './forums/sculpt.js'
import { basin, boat, landing, walkway, wallStair, wellhead } from './forums/cistern.js'
import { cloud, limeDrops, repaint, sheet, span, tideRows, vaultSkin, vaultTone, wetColumn } from './forums/cistern-skin.js'
import { flight, stoa, stoaCourt } from './forums/stoa.js'
import { turned } from './forums/turn.js'
import { statue } from './forums/figures.js'

const DX = 4.76, DZ = 4.97, NX = 28, NZ = 12, LX = 138, LZ = 64.6 // clear size
export const FLOOR = -13.4, WATER = -13.0, SPRING = -4.35, RISE = 2.25
const X0 = -LX / 2, Z0 = -LZ / 2
const cx = (i) => (i - (NX - 1) / 2) * DX, cz = (j) => (j - (NZ - 1) / 2) * DZ
const DECK = -11.95
const WELL = 0.3 // half-width of a light well as a fraction of its bay

// Column lines of the four stoas round the court and their depth. The court is narrower than the cistern on the north side,
// where the Street of the Strategion runs over the vaults.
const C = { x0: -65.2, x1: 62.8, z0: -18.7, z1: 29.3, D: 7, T: 0.8, step: 0.34 }

/** Drawn with the long axis along X (stair in the west, Medusa corner in the north-east); the site has it along Z. */
export default function build(model) {
  const m = turned(model, -PI / 2)
  const rand = random(336)
  const T = 4 // wall thickness
  const H = SPRING - FLOOR
  // ---------------------------------------------------------------- stair: along the west wall, bays iz = 2…4 of the first aisle stay open
  const shaft = { x0: X0, x1: cx(0), z0: cz(1), z1: cz(4) } // well through the vaults, in plan
  const isShaft = (i, j) => i === 0 && j >= 2 && j <= 4
  // ---------------------------------------------------------------- vaults. Bay (i,j) lies between column lines i−1,i and j−1,j; edge bays reach the walls.
  const lineX = [X0, ...Array.from({ length: NX }, (_, i) => cx(i)), -X0], lineZ = [Z0, ...Array.from({ length: NZ }, (_, j) => cz(j)), -Z0]
  const wells = new Set()
  for (const [i, j] of [[4, 4], [5, 9], [9, 3], [9, 7], [13, 10], [14, 4], [18, 7], [19, 3], [22, 9], [23, 5], [25, 3], [26, 8]]) wells.add(i + ',' + j)
  // Bays with their own damp, lime and remains of mortar that shows the boards of the centring
  const VAULTS = 5
  const bay = (well, seed) => [0, 1].map((level) => ({ far: [26, 170][level], build: (g) => {
    const from = g.b.pos.length / 3
    A.vault(g, DX, DZ, RISE, { seg: level ? 4 : 8, well, ao: 0.85, tint: 0xd9dad0 })
    repaint(g, from, vaultTone(DX, DZ, seed))
    if (!level) vaultSkin(g, DX, DZ, RISE, { seed, well, share: 0.14 + 0.08 * (seed % 4), tint: 0xbdb4a6 })
  } }))
  for (let k = 0; k < VAULTS; k++) m.proto('vault-' + k, bay(0, k + 1), { shadow: false })
  m.proto('vault-well', bay(WELL, 9), { shadow: false })
  for (const k of [0, 1]) m.proto('lime-' + k, [{ far: 30, build: (g) => limeDrops(g, k) }], { shadow: false })
  for (let i = 0; i <= NX; i++)
    for (let j = 0; j <= NZ; j++) {
      if (isShaft(i, j)) continue
      const x = (lineX[i] + lineX[i + 1]) / 2, z = (lineZ[j] + lineZ[j + 1]) / 2
      const c = rand.range(0.78, 1), tint = (floor(255 * c) << 16) | (floor(255 * c * rand.range(0.95, 1)) << 8) | floor(255 * c * rand.range(0.9, 1)), well = wells.has(i + ',' + j)
      m.instance(well ? 'vault-well' : 'vault-' + rand.int(VAULTS), x, SPRING, z, rand.int(2) * PI, { scale: [((lineX[i + 1] - lineX[i]) / DX) * 1.013, 1, ((lineZ[j + 1] - lineZ[j]) / DZ) * 1.013], tint })
    }
  // ---------------------------------------------------------------- columns: reused shafts, stained by the water. Shafts and stones (base, capital, impost) are pieces of their own.
  const cuts = (level) => tideRows(6.4, WATER - FLOOR, level < 2).map((h) => h).filter((h) => h > 0.42)
  const aged = (seed, moss = 1) => ({ cuts, paint: wetColumn({ water: WATER - FLOOR, seed, moss, h: H }) })
  const common = { h: H, r: 0.36, last: 170, shadow: false, ao: 0.9, stoneTint: 0xded6c8, reach: [11, 32, 75], base: 0.42 }
  const shafts = [[M.marble, 0xded6c8], [M.marble, 0xc9c6c0], [M.marble, 0xd9cbb8], [M.proconnesian, 0xd8d4cc], [M.proconnesian, 0xc4c2be], [M.limestone, 0xd6cfc4], [M.limestone, 0xc2bdb6]]
  shafts.forEach(([mat, tint], s) => A.column(m, 'shaft-' + s, { ...common, shaft: mat, tint, cap: 0.95, impost: 0.42, only: 'shaft', ...aged(s + 1) }))
  const kinds = { corinthian: [0.95, 0.42], doric: [0.72, 0.65], cistern: [0.95, 0.42] }
  for (const [kind, [cap, impost]] of Object.entries(kinds)) A.column(m, 'stone-' + kind, { ...common, kind, cap, impost, only: 'stone', solid: null, ...aged(17) })
  A.column(m, 'column-tears', { ...common, kind: 'corinthian', cap: 0.95, impost: 0.42, r: 0.4, taper: 0.06, pattern: A.peacock(17, 7, 0.075, { mat: M.marble, tint: 0xa8a894, ao: 0.9 }), paint: wetColumn({ water: WATER - FLOOR, seed: 5, h: H }) })
  const med = S.medusa()
  const foot = (turn) => (g, level) => {
    g.use(M.limestone, 0xe6e4da, 1, 0.95)
    const from = g.b.pos.length / 3
    const c = [0.022, 0.05, 0.1, 0.2][level]
    // sideways or upside down, as they were set to make up the height
    if (turn === 2) g.at(0, 0.62, -0.05, 0, () => S.sculpt(g, med, [-0.75, -0.6, -0.65], [0.75, 0.68, 0.75], c), { roll: PI })
    else g.at(0, 0.6, -0.05, 0, () => S.sculpt(g, med, [-0.75, -0.6, -0.65], [0.75, 0.68, 0.75], c), { roll: PI / 2 })
    // hollows between locks and round the eyes hold dirt and shade
    const back = turn === 2 ? (x, y, z) => [-x, 0.62 - y, z + 0.05] : (x, y, z) => [y - 0.6, -x, z + 0.05], turned = turn === 2 ? (x, y, z) => [-x, -y, z] : (x, y, z) => [y, -x, z]
    if (level < 2) repaint(g, from, (x, y, z, ...n) => {
      const p = back(x, y, z), q = turned(...n)
      let k = 1
      for (const [h, w] of [[0.02, 0.2], [0.05, 0.3], [0.11, 0.3], [0.2, 0.2]]) k -= w * Math.min(1, Math.max(0, 1 - med(p[0] + q[0] * h, p[1] + q[1] * h, p[2] + q[2] * h) / h))
      k = k ** 1.5
      return [0.3 + 0.7 * k, 0.28 + 0.72 * k, 0.24 + 0.76 * k, 0.45 + 0.55 * k]
    })
    g.use(M.limestone, 0xc9c2b2, 1, 0.9).box(0, 1.14, 0, 1.0, 0.16, 1.0, { bevel: level ? 0 : 0.02 })
  }
  for (const k of [1, 2]) A.column(m, 'column-medusa-' + k, { ...common, shaft: M.marble, kind: 'corinthian', cap: 0.95, impost: 0.42, base: 1.3, foot: foot(k), tint: 0xb6ae9f, stoneTint: 0xc8c0b2, ...aged(20 + k, 0.45) })
  // Both heads look at the low stage between them
  const special = { [`${NX - 1},0`]: ['column-medusa-1', -0.42], [`${NX - 2},0`]: ['column-medusa-2', 0.34], '11,5': ['column-tears', 0] }
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NZ; j++) {
      const s = special[`${i},${j}`]
      const v = floor(rand.range(205, 256)), tint = (v << 16) | (floor(v * rand.range(0.95, 1)) << 8) | floor(v * rand.range(0.88, 1))
      if (s) m.instance(s[0], cx(i), FLOOR, cz(j), s[1])
      else {
        // 98 of the 336 capitals are Corinthian, some unfinished, the rest plain
        const yaw = rand.int(4) * (PI / 2) + rand.range(-0.03, 0.03), kind = rand.chance(0.3) ? 'corinthian' : rand.chance(0.22) ? 'cistern' : 'doric'
        m.instance('shaft-' + rand.pick([0, 0, 1, 1, 2, 2, 3, 4, 5, 6]), cx(i), FLOOR, cz(j), rand.range(-PI, PI), { tint }).instance('stone-' + kind, cx(i), FLOOR, cz(j), yaw, { tint })
        if (rand.chance(0.12)) m.instance('lime-' + rand.int(2), cx(i) + DX * 0.5 * rand.range(-0.2, 1), SPRING + RISE * 0.985, cz(j) + DZ / 2, rand.range(0, 6))
      }
    }
  // ---------------------------------------------------------------- floor, walls, water
  const S0 = SPRING + RISE + 0.4
  for (let k = 0; k < 4; k++)
    m.part('floor-' + k, { shadow: false, far: 170 }, (g) => {
      const a = X0 + (LX * k) / 4
      // brick paving under the silt that settles in still water, thinner along the walk where the cleaners wade
      const xs = span(a, a + LX / 4, 28), zs = span(-Z0, Z0, 52)
      g.use(M.dirt, 0x8e938c, 1, 0.85)
      sheet(g, xs, zs, (x, z) => [x, FLOOR, z], { nor: () => [0, 1, 0], uv: (x, z) => [x, -z], tone: (x, z) => { const k = 0.55 + 0.75 * cloud(x * 0.31, z * 0.31, 4); return [k, k, k * 0.94, 1] } })
    })
  m.collide((g) => g.quad([X0, FLOOR, -Z0], [-X0, FLOOR, -Z0], [-X0, FLOOR, Z0], [X0, FLOOR, Z0]))
  const faces = basin(m, { lineX, lineZ, floor: FLOOR, spring: SPRING, top: S0, water: WATER - FLOOR })
  m.part('shell', { far: 170 }, (g) => { // casts shadows: nothing else stops the sun below ground
    g.use(M.rubble)
    const a = -X0 + 1.4, b = -Z0 + T
    const t = SPRING + RISE + 0.33
    g.quad([-a, FLOOR, b], [a, FLOOR, b], [a, t, b], [-a, t, b]).quad([a, FLOOR, -b], [-a, FLOOR, -b], [-a, t, -b], [a, t, -b])
    g.quad([a, FLOOR, b], [a, FLOOR, -b], [a, t, -b], [a, t, b]).quad([-a, FLOOR, -b], [-a, FLOOR, b], [-a, t, b], [-a, t, -b])
  })
  m.collide((g) => {
    for (const [a, b] of faces) g.quad([a[0], FLOOR, a[1]], [b[0], FLOOR, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]])
  })
  m.part('water', { shadow: false, far: 170 }, (g) => g.use(M.wetstone, 0x55615a, 1, 1).quad([X0, WATER - 0.02, -Z0], [-X0, WATER - 0.02, -Z0], [-X0, WATER - 0.02, Z0], [X0, WATER - 0.02, Z0]))
  m.zone('water:cistern', [[X0, Z0], [-X0, Z0], [-X0, -Z0], [X0, -Z0]], FLOOR, WATER)
  m.extra('water', [{ poly: [[X0, Z0], [-X0, Z0], [-X0, -Z0], [X0, -Z0]].map((p) => m.point?.(...p) ?? p), y: WATER, tint: 0xa9ab98, ripple: 0.3, murk: 0.3, drips: true, dark: [0.0011, 0.0007, 0.0004] }])
  m.zone('Basilica cistern', [[X0, Z0], [-X0, Z0], [-X0, -Z0], [X0, -Z0]], FLOOR - 1, S0)

  // ---------------------------------------------------------------- the way down: straight flight along the west wall
  const RISER = 0.175, RUN = 0.29, W = 2.0
  const steps = Math.round((0 - DECK) / RISER), rise = -DECK / steps, zTop = cz(1) + 0.9
  const xs = X0 + W / 2 + 0.02
  // The kit's stair rises towards −Z, so the foot lies at the larger z.
  const zFoot = zTop + steps * RUN
  wallStair(m, { wall: X0, x: xs, w: W, head: 0, deck: DECK, floor: FLOOR, zTop, zFoot, steps, rise, run: RUN })
  // Walls of the shaft where it passes through the vaults and the earth.
  m.part('shaft', { solid: true }, (g) => {
    g.use(M.brick, 0xe0d0c0, 1, 0.8)
    const { x0, x1, z0, z1 } = shaft, y0 = SPRING, y1 = -0.55
    // inner faces
    g.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
    g.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    g.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    g.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1])
    // outer faces towards the neighbouring vaults
    g.quad([x1 + 0.01, y0, z0], [x1 + 0.01, y0, z1], [x1 + 0.01, y1, z1], [x1 + 0.01, y1, z0])
    g.quad([x1, y0, z1 + 0.01], [x0, y0, z1 + 0.01], [x0, y1, z1 + 0.01], [x1, y1, z1 + 0.01])
  })
  // ---------------------------------------------------------------- landing stage, plank walk, boat
  walkway(m, DX, DECK - FLOOR)
  // The walk runs between the column rows: from the stage at the foot of the stair east along the middle aisle, then north to the Medusa corner.
  const zMid = (cz(5) + cz(6)) / 2, xEast = (cx(NX - 2) + cx(NX - 1)) / 2, zNorth = cz(0) + 4.75
  // Steps down to a low stage in front of the two heads, a hand above the water
  const LOW = FLOOR + 0.62, zLow = zNorth - 1.4, pit = { x0: xEast - 2.1, x1: xEast + 2.1, z0: zLow - 1.75, z1: zLow }
  const walk = [[X0 + 3.6, zMid], [xEast, zMid], [xEast, zNorth]]
  const spans = []
  for (let k = 0; k + 1 < walk.length; k++) {
    const [a, b] = [walk[k], walk[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / DX), yaw = -Math.atan2(b[1] - a[1], b[0] - a[0])
    for (let i = 0; i < n; i++) {
      const x = lerp(a[0], b[0], i / n), z = lerp(a[1], b[1], i / n), s = L / n / DX
      m.instance('deck', x, DECK, z, yaw, { scale: [s, 1, 1], tint: rand.pick([0xffffff, 0xe8e0d4, 0xd8cdbd]) })
      m.instance('trestle', x, FLOOR, z, yaw)
      m.instance('rail', x, DECK, z, yaw, { scale: [s, 1, 1] })
    }
    m.instance('trestle', b[0], FLOOR, b[1], yaw)
    spans.push([a, b, yaw, L])
  }
  const stage = { x0: X0 + 0.05, x1: X0 + 4.4, z0: zFoot, z1: zMid + 1.6 }
  landing(m, stage, DECK, FLOOR)
  landing(m, pit, LOW, FLOOR)
  m.part('steps-low', { shadow: false }, (g) => g.at(xEast, LOW, zLow, PI, () => {
    const n = 5, rise = (DECK - LOW) / n
    for (let i = 1; i < n; i++) g.use(M.planks, 0xffffff, 0.62 + 0.05 * (i % 3), 0.85).box(0, i * rise - 0.05, -(i - 0.5) * 0.28, 1.5, 0.05, 0.3, { bevel: 0.006 })
    g.use(M.timber, 0xa08c76, 0.8, 0.8)
    for (const s of [-0.62, 0.62]) A.beam(g, [s, -0.3, 0.1], [s, DECK - LOW - 0.33, -1.42], 0.07, 0.24)
  }))
  m.collide((g) => {
    g.box((stage.x0 + stage.x1) / 2, DECK - 0.2, (stage.z0 + stage.z1) / 2, stage.x1 - stage.x0, 0.2, stage.z1 - stage.z0)
    for (const [a, b, yaw, L] of spans) g.at(a[0], DECK, a[1], yaw, () => {
      const end = a[0] === b[0] ? 0 : 0.85 // the second span ends at the steps
      g.box((L + end - 0.85) / 2, -0.2, 0, L + end + 0.85, 0.2, 1.7)
    })
    // keep people on the boards: low walls just outside the edges, left open where pieces join
    const fence = (x0, z0, x1, z1, y = DECK) => g.quad([x0, y - 0.3, z0], [x1, y - 0.3, z1], [x1, DECK + 1.1, z1], [x0, DECK + 1.1, z0])
    g.box(xEast, LOW - 0.2, (pit.z0 + pit.z1) / 2, 4.2, 0.2, pit.z1 - pit.z0).at(xEast, LOW, zLow, PI, () => g.stairs(0, 0, 0, 1.5, 5, (DECK - LOW) / 5, 0.28))
    for (const s of [-1, 1]) {
      fence(xEast + s * 0.78, zNorth, xEast + s * 0.78, pit.z1, LOW)
      fence(xEast + s * 0.78, pit.z1, xEast + s * 2.1, pit.z1, LOW)
      fence(xEast + s * 2.1, pit.z1, xEast + s * 2.1, pit.z0, LOW)
    }
    fence(pit.x0, pit.z0, pit.x1, pit.z0, LOW)
    const e = 0.86, [p, q, t] = walk
    fence(stage.x1, zMid - e, q[0] - e, q[1] - e)
    fence(stage.x1, zMid + e, q[0] + e, q[1] + e)
    fence(q[0] - e, q[1] - e, t[0] - e, t[1])
    fence(q[0] + e, q[1] + e, t[0] + e, t[1])
    fence(stage.x1, stage.z0, stage.x1, zMid - e)
    fence(stage.x1, zMid + e, stage.x1, stage.z1)
    fence(stage.x0, stage.z1, stage.x1, stage.z1)
    fence(xs + W / 2 + 0.4, stage.z0, stage.x1, stage.z0)
  })
  boat(m, stage.x1 + 1.15, WATER - 0.12, stage.z0 + 2.2)
  // ---------------------------------------------------------------- lamps on the columns beside the walk
  A.bracketLamp(m, 'lamp')
  const lamp = (x, z, yaw, power = 52) => {
    m.instance('lamp', x, DECK + 2.15, z, yaw)
    m.lamp(x + sin(yaw) * 0.34, DECK + 2.1, z + Math.cos(yaw) * 0.34, power)
  }
  for (let i = 0; i < NX - 2; i += 2) i % 4 ? lamp(cx(i), cz(6) - 0.33, PI) : lamp(cx(i), cz(5) + 0.33, 0)
  for (const j of [4, 2, 0]) lamp(cx(NX - 2) + 0.33, cz(j), PI / 2)
  // a few left burning deeper in, for the men who clear the silt
  for (const [i, j] of [[3, 2], [8, 1], [12, 3], [17, 1], [22, 3], [2, 9], [6, 10], [10, 8], [15, 10], [20, 8], [25, 10], [24, 1]]) lamp(cx(i), cz(j) + (j < 6 ? 0.33 : -0.33), j < 6 ? 0 : PI, 46)
  lamp(cx(NX - 1) - 0.33, cz(1), -PI / 2, 24)
  lamp(-X0 - 0.03, zMid, -PI / 2, 40)
  // Low lamps on the two short shafts show the Medusa heads below them.
  for (const i of [NX - 1, NX - 2]) { m.instance('lamp', cx(i), DECK + 0.75, cz(0) + 0.3, 0); m.lamp(cx(i), DECK + 0.68, cz(0) + 0.8, 5) }
  lamp(X0 + 0.02, zFoot + 1.4, PI / 2, 24)
  // ---------------------------------------------------------------- top slab and court (the stoas are added by court())
  const holes = [[[shaft.x0, zTop + 0.03], [xs + W / 2 + 0.42, zTop + 0.03], [xs + W / 2 + 0.42, zTop + 12.4], [shaft.x0, zTop + 12.4]]]
  const wellAt = []
  for (const k of wells) {
    const [i, j] = k.split(',').map(Number), x = (lineX[i] + lineX[i + 1]) / 2, z = (lineZ[j] + lineZ[j + 1]) / 2
    wellAt.push([x, z])
  }
  const qx = (WELL * DX) / 2, qz = (WELL * DZ) / 2
  const E = [C.x0 - C.D - C.T, C.x1 + C.D + C.T, C.z0 - C.D - C.T, C.z1 + C.D + C.T], F = [X0 - T, -X0 + 1.4, Z0 - T, -Z0 + T], YC = -C.step
  const flat = (r) => [[r[0], -r[2]], [r[1], -r[2]], [r[1], -r[3]], [r[0], -r[3]]], turn = (h) => h.map(([x, z]) => [x, -z])
  const inner = wellAt.map(([x, z]) => [[x - qx, z - qz], [x + qx, z - qz], [x + qx, z + qz], [x - qx, z + qz]])
  m.part('court-floor', { solid: true, far: 1500 }, (g) => {
    const I = [C.x0 + 0.4, C.x1 - 0.4, C.z0 + 0.4, C.z1 - 0.4]
    g.use(M.marblefloor, 0xf2e8d8).shape(flat(I), inner.map(turn), (x, y) => [x, YC, -y])
  })
  m.part('fill', { far: 170, shadow: true }, (g) => {
    // underside of the paving and rubble fill over the vaults: closes the space above the crowns
    const Y = SPRING + RISE + 0.03, cut = [[shaft.x0, shaft.z0], [shaft.x1, shaft.z0], [shaft.x1, shaft.z1], [shaft.x0, shaft.z1]]
    g.use(M.brick, 0xb0a090, 0.7, 0.5).shape(flat(F), [cut, ...inner].map(turn), (x, y) => [x, Y, -y], true)
    g.shape(flat(F), [cut, ...inner].map(turn), (x, y) => [x, Y + 0.3, -y])
    // shafts of the wells down to the vault crowns
    g.use(M.wetstone, 0xd8d0c0, 1, 0.7)
    const yb = SPRING + RISE - 0.14
    for (const [x, z] of wellAt) {
      g.quad([x - qx, yb, z - qz], [x + qx, yb, z - qz], [x + qx, YC, z - qz], [x - qx, YC, z - qz]).quad([x + qx, yb, z + qz], [x - qx, yb, z + qz], [x - qx, YC, z + qz], [x + qx, YC, z + qz])
      g.quad([x - qx, yb, z + qz], [x - qx, yb, z - qz], [x - qx, YC, z - qz], [x - qx, YC, z + qz]).quad([x + qx, yb, z - qz], [x + qx, yb, z + qz], [x + qx, YC, z + qz], [x + qx, YC, z - qz])
    }
  })
  // ---------------------------------------------------------------- the four stoas of the court
  const kit = stoa(m, 'stoa', { L: 4, D: C.D, h: 6.0, r: 0.35, steps: 2, drop: 4.5, kinds: ['wall', 'door', 'gate', 'bare'], shaft: M.proconnesian, dado: [M.rosso, M.verde] })
  const doors = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 'door']).filter(([i]) => i % 4 === f))
  const holeW = [shaft.x0, xs + W / 2 + 0.42, zTop + 0.03, zTop + 12.4]
  stoaCourt(m, kit, [C.x0, C.z0, C.x1, C.z1], { n: { ...doors(32, 1), 2: 'gate', 1: 'wall' }, s: doors(32, 2), w: { 6: 'gate', 9: 'bare', 10: 'bare', 11: 'bare' }, bare: ['nw'], e: { 3: 'door', 6: 'door', 9: 'door' } })
  m.part('stair-floor', { solid: true, far: 1500 }, (g) => { // portico floor round the stair head
    const r = [C.x0 - C.D, C.x0 - 0.4, C.z0 - C.D, C.z0 + 12], h = [[holeW[0], holeW[2]], [holeW[1], holeW[2]], [holeW[1], holeW[3]], [holeW[0], holeW[3]]]
    g.use(M.marblefloor, 0xfaf2e6).shape(flat(r), [turn(h)], (x, y) => [x, 0, -y])
    g.quad([C.x0 - 0.4, 0, C.z0 + 0.4], [C.x0 + 0.4, 0, C.z0 + 0.4], [C.x0 + 0.4, 0, C.z0 - C.D], [C.x0 - 0.4, 0, C.z0 - C.D])
    g.use(M.brick, 0xc8b8a8, 0.9, 0.6).shape(flat([shaft.x0, shaft.x1, shaft.z0, shaft.z1]), [turn(h)], (x, y) => [x, -0.55, -y], true)
    g.use(M.marble, 0xe8decd, 1, 0.8)
    h.forEach((p, i) => { const q = h[(i + 1) % 4]; g.quad([p[0], -0.55, p[1]], [q[0], -0.55, q[1]], [q[0], 0, q[1]], [p[0], 0, p[1]]) })
  })
  flight(m, 'steps-west', E[0], C.z1 - 26, -PI / 2, 3.4, 1.7)
  flight(m, 'steps-north', C.x0 + 10, E[2], PI, 3.4, 0.51)
  // parapet round the stair head
  m.part('stair-head', {}, (g) => g.collidable(() => {
    g.use(M.marble, 0xece2d1)
    const [a, b, c, d] = holeW
    g.box((a + b) / 2, 0, d + 0.12, b - a + 0.3, 0.95, 0.2, { bevel: 0.02 }).box(b + 0.1, 0, (c + d) / 2 + 0.1, 0.18, 0.95, d - c + 0.3, { bevel: 0.02 }).box(a - 0.1, 0, (c + d) / 2 + 0.1, 0.18, 0.95, d - c + 0.3, { bevel: 0.02 })
    for (const x of [a - 0.1, b + 0.1]) g.lathe([[0.16, 0], [0.16, 0.9], [0.12, 0.96], [0.15, 1.05], [0.11, 1.2], [0, 1.25]], { x, z: c - 0.05, seg: 12 })
  }))
  // ---------------------------------------------------------------- statues of the court, one of them the seated-ruler type
  statue(m, 'st-toga', 'sage', { mat: M.marble, tint: 0xefe6d8 })
  statue(m, 'st-robe', 'orator', { tint: 0xc8b48c })
  m.proto('base', [{ far: 60, build: (g) => S.pedestal(g, 0.95, 1.5, 0.95, { mat: M.marble, tint: 0xeee5d6 }) }, { build: (g) => g.use(M.marble, 0xeee5d6).box(0, 0, 0, 0.95, 1.5, 0.95) }], { solid: 'box' })
  for (let i = 0; i < 10; i++) for (const s of [0, 1]) {
    const x = C.x0 + 14 + i * 11, z = s ? C.z1 - 3.4 : C.z0 + 3.4, yaw = s ? PI : 0
    if (wellAt.some(([a, b]) => Math.hypot(a - x, b - z) < 2.2) || rand.chance(0.25)) continue
    m.instance('base', x, YC, z, yaw).instance(rand.chance(0.5) ? 'st-toga' : 'st-robe', x, YC + 1.5, z, yaw + rand.range(-0.15, 0.15), { scale: 1.08 })
  }
  wellhead(m)
  for (const [x, z] of wellAt) m.instance('wellhead', x, YC, z)
  m.hole([[E[0] + 0.1, E[2] + 0.1], [E[1] - 0.1, E[2] + 0.1], [E[1] - 0.1, E[3] - 0.1], [E[0] + 0.1, E[3] - 0.1]])
  // the top row of probes sits at the crowns: above it the stair is lit from the court
  m.volume([X0 - 1, FLOOR + 0.05, Z0 - 1], [-X0 + 1, FLOOR + 0.05 + 8 * 1.4, -Z0 + 1], 1.4)
  m.zone('Basilica court', [[E[0], E[2]], [E[1], E[2]], [E[1], E[3]], [E[0], E[3]]], -1.5, 20)
  m.stop('basilica', { title: 'Stoa Basilica', x: C.x0 + 6, y: YC, z: 6, yaw: PI / 2 - 0.2, note: 'Law courts, booksellers and teachers used the four stoas of this court, which lies over the cistern.' })
  m.stop('cistern', { title: 'Basilica cistern', x: walk[0][0] + 10, y: DECK, z: zMid, yaw: PI / 2, note: 'Built by Justinian after 532 to store water for the palace quarter. The vaults rest on 336 columns, most of them reused from older buildings.' })
  m.stop('medusa', { title: 'Medusa heads', x: t2(walk), y: LOW, z: pit.z1 - 0.25, yaw: 0, pitch: -0.3, note: 'Two carved Medusa blocks from an earlier monument were turned over and used as bases to make short shafts reach the vaults.' })
}
const t2 = (w) => w[2][0]
