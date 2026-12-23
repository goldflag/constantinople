// The patriarchal palace: a two-storey range between the south side of Hagia Sophia and the Augustaion. Texts name the great hall
// called Thomaites (after the patriarch Thomas I, 607–610), which stood above the ground floor and looked on the Augustaion, the Makron,
// the library, offices, and doors from here into the church. Dark and Kostenec (2014) look for the Thomaites south-west of the church.
// Nothing of this range stands above ground; plan, sizes and decoration here are conjecture. The rooms of the patriarchate over the
// south-west vestibule of the church do survive (see hagia-sophia).
// Local frame: −Z = east, −X = the lane and the church, +X = the Augustaion. Floor y = 0 (33 m), upper floor F.
import { M } from '../kit/materials.js'
import { PI, abs, atan2, cos, hypot, lerp, max, min, round, sin, sqrt } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, archBands, band, ceiling, gableTop, plinth, portico, railing, reach, rect, revetment, roofing, sawtooth, side, walls } from './palace/lib.js'
import { hall } from './palace/hall.js'
import { bench } from './palace/garden.js'
import { frameFloor, roundel } from './palace/pictures.js'
import * as C from './churches/lib.js'
import { Painter, border, jewelCross } from './churches/paint.js'
import * as Fit from './churches/fittings.js'
import * as Mural from './churches/murals.js'
import { doorcase, footing, furniture, outline, paintedCeiling, paintedWall } from './precinct/props.js'

export const F = 5.6
const AX = 7.28, BAY = 3.09 // axis of the passage = middle arch of the Augustaion's north portico; spacing of its three arches
const SKIN = [M.bands, 0xf0dcc8], PLASTER = [M.plaster, 0xf0e5d0], JAMB = [M.marble, 0xf0e9da], STONE = [M.marble, 0xe9e2d4]
const RISE = F / 34, RUN = 0.3
const DOORS = [[5.9, 1.3, 2.7], [0, 2.2, 3.4], [-5.9, 1.3, 2.7]] // of the great hall: x, width, height

/** Inner faces of a room, one after the other, seen from inside: fn(length, i, u) with u(c) = place along the face of the world coordinate c. 0 = +Z, 1 = +X, 2 = −Z, 3 = −X. */
function faces(g, [x0, z0, x1, z1], y, fn, only = [0, 1, 2, 3]) {
  const F4 = [[x1, z1, PI, x1 - x0, (c) => x1 - c], [x1, z0, -PI / 2, z1 - z0, (c) => c - z0], [x0, z0, 0, x1 - x0, (c) => c - x0], [x0, z1, PI / 2, z1 - z0, (c) => z1 - c]]
  for (const i of only) g.at(F4[i][0], y, F4[i][1], F4[i][2], () => fn(F4[i][3], i, F4[i][4]))
}
const win = (x, y, w, h, o) => ({ x, y, w, h, arch: 1, ...o })

export default function build(m) {
  const L = new Local(m, 'pat')
  furniture(m, ['armarium0', 'armarium1', 'lectern', 'desk', 'chair', 'chest', 'bench-cloth', 'bench-plain', 'brazier', 'wall-lamp'])
  C.candlestick(m)
  const W = rect(-9, -4.9, 9, 24.2), A = rect(-9, -18, 9, -4.9), B = rect(-3, -28, 9, -18), HA = 11.3, HB = 9.0
  // ---------------------------------------------------------------- openings, x along each side of the ring
  // Sills of doors lie a little under the floor.
  const gate = (x) => ({ x, y: -0.03, w: 2.2, h: 3.18, arch: 1, gate: true })
  const slit = (x, y = 2.5) => win(x, y, 0.75, 0.8)
  const three = [AX - BAY, AX, AX + BAY]
  const opsW = [
    [slit(4, 3.4), slit(14, 3.4)],
    [...three.map((z) => gate(24.2 - z)), slit(24.2 + 1.5), slit(24.2 - 15.2), slit(24.2 - 18.4), slit(24.2 - 21.6)],
    [{ x: 9 + 5.4, y: -0.03, w: 1.4, h: 2.53 }],
    [...three.map((z) => gate(z + 4.9)), win(4.9 - 2.5, 1.9, 1.15, 1.35), win(4.9 + 0.3, 1.9, 1.15, 1.35), slit(4.9 + 15.2), slit(4.9 + 21.4), { x: 4.9 + 18.3, y: -0.03, w: 1.5, h: 2.53, leaf: true }],
  ]
  const up = (x, w = 1.2, h = 1.75) => win(x, F + 1.6, w, h)
  const opsA = [
    [],
    [up(-4.9 + 7.6), up(-4.9 + 11.45), up(-4.9 + 15.3), slit(-4.9 + 8), slit(-4.9 + 11.45), slit(-4.9 + 15)],
    [{ x: 9 - 3, y: F - 0.03, w: 1.5, h: 2.73, door: true }, up(9 + 5.4), win(9 + 5.4, 4.0, 1.0, 1.0)],
    [{ x: 18 - 8.17, y: -0.03, w: 1.6, h: 2.88, leaf: true, open: 1.42 }, win(18 - 12.1, 3.0, 1.1, 1.2), up(18 - 7.2), up(18 - 11.45), up(18 - 15.6)],
  ]
  const lib = (x) => win(x, F + 1.35, 1.1, 1.1)
  const opsB = [[], [lib(2.4), lib(5), lib(7.6), slit(3.4), slit(6.8)], [lib(2.9), lib(6), lib(9.1), slit(4), slit(8)], [lib(3), lib(7), slit(5)]]
  // ---------------------------------------------------------------- shell
  const mats = { back: PLASTER, reveal: [M.plaster, 0xeadfca] }
  L.part('ground', { far: 230, solid: true }, (g) => {
    g.use(...SKIN)
    walls(g, W, -1, F + 0.75, 1.1, opsW, { mats })
    // The apse of the hall above
    g.at(0, 0, 24.18, () => g.curvedWall(3.85, -PI / 2, PI / 2, -1, F + 0.8, 0.9, [], { step: 0.5 }))
  })
  L.part('east', { far: 230, solid: true }, (g) => {
    g.use(...SKIN)
    walls(g, A, -1, HA + 1, 0.9, opsA, { mats, caps: false, only: [1, 2, 3], tops: [null, null, gableTop(18, HA, 3.2), null] })
    walls(g, B, -1, HB + 1, 0.85, opsB, { mats, caps: false, only: [1, 2, 3], tops: [null, null, gableTop(12, HB, 2.0), null] })
    // Gable above the aisles of the great hall
    g.wallBetween([-9, -4.6], [9, -4.6], 10.0, HA - 10, 0.28, [], { topline: gableTop(18, HA, 3.2) })
  })
  const dress = (g, ring, ops, t, eaves, { only = [0, 1, 2, 3], foot = true } = {}) => { for (const i of only) side(g, ring, i, (len) => {
    const list = ops[i] ?? []
    for (const o of list) {
      if (o.gate) {
        archBands(g, [o], { w: 0.34, double: true })
        for (const s of [-1, 1]) g.use(...JAMB).box(o.x + (s * o.w) / 2, o.h - 0.22, -t / 2, 0.16, 0.24, t + 0.12, { bevel: 0.015 })
      } else if (o.arch) { archBands(g, [o], { w: 0.26 }); P.glazing(g, o, -t * 0.55) }
      else if (o.leaf) { doorcase(g, o, 0.02, { t: 0.28, hood: true }); g.at(o.x, 0, -t * 0.5, () => P.doors(g, o.w, o.h, { open: o.open ?? 0, mat: M.planks, tint: 0xb08a62 })) }
    }
    if (foot) {
      g.at(0, -0.1, 0, () => plinth(g, len, list.filter((o) => o.y < 0.1 && !o.door), { h: 0.55 }))
      footing(g, len, { y: -0.08, down: i === 0 ? 0 : 1.2, out: 0.5, corner: 0.5 })
    }
    C.putlogHoles(g, len, 1.35, (eaves[i] || F + 0.5) - 1.6, null, list)
    if (eaves[i]) sawtooth(g, [[-0.12, 0], [len + 0.12, 0]], eaves[i] - 0.34, { closed: false })
  }) }
  L.part('trim', { far: 130 }, (g) => {
    dress(g, W, opsW, 1.1, [], { only: [0, 1, 3] })
    dress(g, A, opsA, 0.9, [0, HA, 0, HA], { only: [1, 2, 3] })
    dress(g, B, opsB, 0.85, [0, HB, 0, HB], { only: [1, 2, 3] })
    // String courses at the upper floor
    band(g, [[-9, -4.9], [-9, 24.2]], F - 0.12, 0.2, { closed: false })
    band(g, [[9, 24.2], [9, -18]], F - 0.12, 0.2, { closed: false })
    band(g, [[-9, -18], [-9, -4.9]], F - 0.12, 0.2, { closed: false })
    band(g, [[9, -18], [9, -28], [-3, -28], [-3, -18]], F - 0.12, 0.2, { closed: false })
    // Flat buttresses of brick up the long walls of the hall
    const strip = (len, skip, h, y = F) => { const n = round(len / 4.533); for (let k = 0; k <= n; k++) { const x = min(len - 0.32, max(0.32, (k * len) / n)); if (!skip.some((q) => abs(q.x - x) < q.w / 2 + 0.55)) g.use(M.brick, 0xe9c9b0).box(x, y, 0.02, 0.6, h - y - 0.4, 0.16, { skip: 'back bottom' }) } }
    for (const i of [1, 3]) side(g, W, i, (len) => strip(len, [], F + 4.6))
    for (const i of [1, 3]) side(g, A, i, (len) => strip(len, opsA[i], HA))
    // Sill of the door between hall front and library
    g.use(...STONE).box(3, F - 0.2, -17.55, 1.5, 0.205, 1.0)
    for (const [z, a] of [[-17.08, 0], [-18.02, PI]]) g.at(3, F, z, a, () => doorcase(g, { x: 0, w: 1.5, h: 2.7 }, 0.02, { t: 0.24 }))
    g.at(3, F, -17.55, () => P.doors(g, 1.5, 2.7, { open: 1.42, mat: M.planks, tint: 0xa87e56 }))
  })
  L.part('far', { near: 230 }, (g) => {
    g.use(...SKIN)
    walls(g, W, -1, F + 0.75, 1, [], { only: [0, 1, 3] })
    walls(g, A, -1, HA + 1, 1, [], { only: [1, 2, 3], tops: [null, null, gableTop(18, HA, 3.2), null] })
    walls(g, B, -1, HB + 1, 1, [], { only: [1, 2, 3], tops: [null, null, gableTop(12, HB, 2.0), null] })
    g.wallBetween([-9, -4.6], [9, -4.6], 10.0, HA - 10, 0.28, [], { topline: gableTop(18, HA, 3.2) })
    g.at(0, 0, 24.18, () => g.lathe([[3.85, -1], [3.85, F]], { start: -PI / 2, sweep: PI, seg: 8 }))
    const dark = (q, t) => g.use(M.blackmarble, 0x5a5048).quad([q.x - q.w / 2, q.y, t], [q.x + q.w / 2, q.y, t], [q.x + q.w / 2, q.y + q.h + q.w * 0.35, t], [q.x - q.w / 2, q.y + q.h + q.w * 0.35, t])
    for (const [ring, ops] of [[W, opsW], [A, opsA], [B, opsB]]) for (const i of [1, 2, 3]) if (ring !== W || i !== 2) side(g, ring, i, () => { for (const q of ops[i]) if (!q.door) dark(q, 0.03) })
  })
  roofing(L, 'roof-a', -9, -18, 9, -4.9, HA, 3.2)
  roofing(L, 'roof-b', -3, -28, 9, -18.1, HB, 2.0)
  // ---------------------------------------------------------------- floors
  L.part('floors', { far: 260, solid: true, shadow: false }, (g) => {
    g.use(M.marblefloor, 0xf0e7d8).prism(rect(-9.02, -4.95, 9.02, 13), -0.6, 0)
    g.use(M.marblefloor, 0xe9dfce).prism(rect(-9.02, -17.2, -2.2, -4.95), -0.6, 0)
    g.use(M.marblefloor, 0xf2e9da).prism([[-2.72, -4.85], [8.15, -4.85], [8.15, -17.15], [-2.72, -17.15]], F - 0.3, F)
    g.prism([[-8.15, -4.85], [-2.72, -4.85], [-2.72, -9.4], [-8.15, -9.4]], F - 0.3, F)
    g.use(M.brick, 0xe6cdb8).prism(rect(-2.2, -27.2, 8.2, -17.9), F - 0.3, F)
    // The floor of the hall starts behind its front wall.
    // Steps from the portico of the Augustaion, which lies 0.44 m lower
    g.use(M.paving, 0xf1e9da).prism(rect(9, 2.2, 10.75, 12.36), -0.9, 0)
    for (let i = 1; i < 3; i++) g.use(...STONE).prism(rect(10.7 + (i - 1) * 0.36, 2.2, 10.75 + i * 0.36, 12.36), -0.9, -0.147 * i)
    g.collider(() => g.quad([10.6, 0, 12.36], [11.7, -0.44, 12.36], [11.7, -0.44, 2.2], [10.6, 0, 2.2]))
    // Under the lane portico and the porch
    g.use(M.paving, 0xf4ecdd).prism([[-12.62, 24.6], [-9, 24.6], [-9, -10.05], [-12.62, -10.05]], -0.6, 0)
    g.use(M.marblefloor, 0xf0e7d8).prism([[-18.5, 8.95], [-12.6, 8.95], [-12.6, 5.6], [-18.5, 5.6]], -0.6, 0.004)
  })
  passage(m, L, opsW)
  lane(m, L)
  offices(m, L, opsW, opsA)
  upstairs(m, L, opsA)
  library(m, L, opsB)
  thomaites(m, L)
  comforts(m, L)
  // ---------------------------------------------------------------- light, places
  L.volume([-12.7, -0.4, -18.2], [12, 11, 13.1], 0.9)
  L.volume([-3.2, F - 0.4, -28.2], [9.2, F + 3.7, -17.2], 0.7)
  L.zone('Patriarchal palace', rect(-12.6, -28, 11.4, 28.4), -1, F - 0.3)
  L.zone('Patriarchal palace', rect(-9, -28, 9, -4.9), F - 0.3, 14)
  L.zone('Thomaites', rect(-9, -4.9, 9, 28.4), F - 0.3, 18)
  L.stop('patriarchate', { title: 'The Thomaites', x: 0.9, y: F, z: -2.6, yaw: PI + 0.05, pitch: 0.06, note: 'The great hall of the patriarchs, built about 610 and used for councils. It is known only from texts; its plan and decoration here are conjecture.' })
  L.stop('patriarchate-library', { title: 'Library of the patriarch', x: 5.5, y: F, z: -19.7, yaw: -0.5, pitch: -0.06, note: 'Texts mention a library in this palace. The room and its furniture are conjecture.' })
  L.stop('patriarchate-passage', { title: 'Passage to the church', x: 6.6, y: 0, z: AX, yaw: -PI / 2, pitch: 0.05, note: 'Several doors led from the patriarch’s palace into Hagia Sophia. The place of this passage is conjecture.' })
  reach(m, /pat-(lane|porch)|railing/, 900)
}

// ------------------------------------------------------------------ ground floor

/** Three vaulted aisles from the Augustaion to the lane beside the church. */
function passage(m, L, opsW) {
  const x0 = -7.9, x1 = 7.9, z0 = AX - 1.5 * BAY, z1 = AX + 1.5 * BAY, S = 3.35, R = 1.5, bx = (x1 - x0) / 5, box = [x0, z0, x1, z1]
  const door = { at: x0 + 1.5 * bx, w: 1.3, h: 2.45 }
  C.slimColumn(m, 'pat-low', { h: S, r: 0.2, shaft: M.proconnesian, kind: 'impost', cap: 0.4, interior: true })
  for (let i = 1; i < 5; i++) for (const s of [-0.5, 0.5]) L.instance('pat-low', x0 + i * bx, 0, AX + s * BAY)
  L.part('passage-walls', { far: 60, solid: true }, (g) => {
    g.use(...PLASTER)
    g.at(x0 - 0.05, 0, z0, () => g.wall(x1 - x0 + 0.1, -0.3, F, 0.9, [{ x: door.at - x0 + 0.05, y: -0.3, w: door.w, h: door.h + 0.3 }], { mats: { reveal: JAMB } }))
    g.at(x1 + 0.05, 0, z1, PI, () => g.wall(x1 - x0 + 0.1, -0.3, F, 0.9))
  })
  const bay = (lod) => (g) => {
    const red = [M.fresco, 0x9c4a3a], ochre = [M.fresco, 0xd0a052], H = (t) => R * sqrt(max(0, 1 - t * t))
    g.use(M.fresco, 0xf0e6d0).groin(0, 0, 0, bx, BAY, { seg: lod ? 4 : 7, rise: R })
    // Painted lines along the groins and a rosette at the crown
    for (const [mat, w, e] of [[red, 0.085, 0.01], [ochre, 0.035, 0.014]]) for (const s of [-1, 1]) g.use(...mat).surf(lod ? 8 : 20, 1, (u, v) => {
      const q = lerp(-0.985, 0.985, u), l = hypot(bx, BAY), o = (v - 0.5) * 2 * w
      return [(q * bx) / 2 - (s * o * BAY) / l, H(q) - e, (s * q * BAY) / 2 + (o * bx) / l]
    })
    for (const [r, e, t] of [[0.34, 0, 0x9c4a3a], [0.29, 0.004, 0xd0a052], [0.25, 0.008, 0x4d6680]]) g.use(M.fresco, t).lathe([[0, 0], [r, 0]], { y: R - 0.04 - e, seg: lod ? 12 : 24 })
    for (let e = 0; e < 8; e++) g.at(0, R - 0.053, 0, (e * PI) / 4, () => g.use(M.fresco, e % 2 ? 0xf0e2c0 : 0xe2bb66).poly([[0, 0, 0.03], [0.05, 0, 0.12], [0, 0, 0.23], [-0.05, 0, 0.12]]))
  }
  m.proto('pat-bay', [{ far: 18, build: bay(0) }, { far: 60, build: bay(1) }], { interior: true })
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) L.instance('pat-bay', x0 + (i + 0.5) * bx, S, AX + (k - 1) * BAY)
  L.part('passage', { interior: true }, (g) => {
    const red = [M.fresco, 0x9c4a3a]
    // Ribs from column to column and to the walls
    const rib = (x, z, half, yaw) => g.at(x, S, z, yaw, () => { g.use(M.fresco, 0xcf9f72).arch(0, 0, 0, half - 0.17, 0.17, 0.34, { seg: 18, rise: R / half }); g.use(...red).surf(18, 1, (u, v) => { const a = PI * u, r = half - 0.172; return [r * cos(a), (r * sin(a) * R) / half, (0.5 - v) * 0.2] }) })
    for (let i = 0; i <= 5; i++) for (let k = 0; k < 3; k++) rib(x0 + i * bx, AX + (k - 1) * BAY, BAY / 2, PI / 2)
    for (let i = 0; i < 5; i++) for (const s of [-1.5, -0.5, 0.5, 1.5]) rib(x0 + (i + 0.5) * bx, AX + s * BAY, bx / 2, 0)
    // Corbels at the walls
    g.use(...JAMB)
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) g.box(x0 + i * bx, S - 0.28, AX + s * (1.5 * BAY - 0.12), 0.46, 0.28, 0.3, { bevel: 0.03 })
    for (const x of [x0 + 0.12, x1 - 0.12]) for (const s of [-0.5, 0.5]) g.box(x, S - 0.28, AX + s * BAY, 0.3, 0.28, 0.46, { bevel: 0.03 })
    faces(g, box, 0, (len, i, u) => {
      const holes = i % 2 ? opsW[1].slice(0, 3).map((o, k) => ({ x: u(AX + (k - 1) * BAY), y: 0, w: 2.2, h: 3.15, arch: 1 })) : i === 2 ? [{ x: u(door.at), y: 0, w: door.w, h: door.h }] : []
      revetment(g, len, 0, [{ h: 0.28, mat: STONE, w: 2.2, frame: false }, { h: 1.35, mat: [M.proconnesian, 0xf6efe2], w: 1.05 }, { h: 0.34, mats: [[M.verde], [M.rosso]], w: 0.8 }], holes, { clear: 0.12, fillet: 'light' })
      if (i % 2 === 0) for (let k = 0; k < 5; k++) if (!(i === 2 && k === 1)) { // painted panel above the marble
        const c = (k + 0.5) * bx, w = 1.05, y0 = 2.18, y1 = 3.2, q = (d, t) => g.use(M.fresco, t).quad([c - w + d, y0 + d, 0.006 + d * 0.04], [c + w - d, y0 + d, 0.006 + d * 0.04], [c + w - d, y1 - d, 0.006 + d * 0.04], [c - w + d, y1 - d, 0.006 + d * 0.04])
        q(0, 0x9c4a3a), q(0.045, 0xf0e2c4), q(0.065, 0xd9bd8c)
        const ball = (x, r, z, t) => g.use(M.fresco, t).poly(Array.from({ length: 28 }, (_, e) => [c + x + r * cos((e * PI) / 14), 2.69 + r * sin((e * PI) / 14), z]))
        ball(0, 0.36, 0.013, 0x9c4a3a), ball(0, 0.32, 0.015, 0xf0e2c4), ball(0, 0.295, 0.017, 0x5d7a86)
        for (const a of [0, 1, 2, 3]) g.at(c, 2.69, 0.0195, 0, () => g.use(M.fresco, 0xf2dfae).poly([[-0.02, 0, 0], [0.02, 0, 0], [0.055, 0.23, 0], [-0.055, 0.23, 0]]), { roll: (a * PI) / 2 })
        for (const s of [-1, 1]) for (const [d, z, t] of [[0.2, 0.013, 0x54704e], [0.13, 0.015, 0xf0e2c4], [0.1, 0.017, 0x9c4a3a]]) g.use(M.fresco, t).poly([[c + s * 0.7 - d, 2.69, z], [c + s * 0.7, 2.69 - d * 1.5, z], [c + s * 0.7 + d, 2.69, z], [c + s * 0.7, 2.69 + d * 1.5, z]])
      }
      if (i === 2) doorcase(g, holes[0], 0.02, { t: 0.22 })
    })
    g.at(door.at, 0, z0 - 0.9, PI, () => doorcase(g, { x: 0, w: door.w, h: door.h }, 0.02, { t: 0.2 }))
    g.at(door.at, 0, z0 - 0.75, PI, () => P.doors(g, door.w, door.h, { open: 1.45, mat: M.planks, tint: 0xa87e56 }))
    // Carpet of coloured marble along the axis
    frameFloor(g, x0 + 0.2, AX - 1.05, x1 - 0.2, AX + 1.05, 0.14, M.verde)
    for (let i = 0; i < 5; i++) roundel(g, x0 + (i + 0.5) * bx, AX, [[0.82, M.marble], [0.75, i % 2 ? M.verde : M.porphyry], [0.46, M.marble], [0.4, i % 2 ? M.rosso : M.giallo]], 0.006, 36)
  })
  L.part('passage-benches', { far: 40, solid: true }, (g) => { for (const x of [-1.6, 3.16, 6.2]) g.at(x, 0, z1 - 0.3, () => bench(g, 2.5)); for (const x of [0.2, 3.4, 6.2]) g.at(x, 0, z0 + 0.3, () => bench(g, 2.5)) })
  P.polykandelon(m, 'pat-lamp6', { r: 0.36, n: 6, drop: 1.75 })
  for (const i of [0, 2, 4]) P.placeLamp(L, 'pat-lamp6', x0 + (i + 0.5) * bx, 3.05, AX, { n: 6 })
  // Roofed link to the back wall of the Augustaion's portico
  L.part('link', { far: 260, solid: true }, (g) => {
    for (const [a, b] of [[[9.02, 2.2], [11.5, 2.2]], [[11.5, 12.36], [9.02, 12.36]]]) g.use(...SKIN).wallBetween(a, b, -1.1, 6.0, 0.45, [], { mats: { back: PLASTER }, topline: a[0] < b[0] ? [[0, 5.3], [2.48, 4.72]] : [[0, 4.72], [2.48, 5.3]] })
    g.use(M.planks, 0xa88d70).quad([9.02, 5.22, 2.3], [11.5, 4.66, 2.3], [11.5, 4.66, 12.3], [9.02, 5.22, 12.3])
  })
  roofing(L.sub('link', 9.02, 0, 0, PI / 2), 'roof', -12.36, 0, -2.2, 2.3, 4.72, 0.58, { kind: 'shed', over: 0.25 })
}

/** Portico along the lane and the roofed way across it to the door of the south aisle. */
function lane(m, L) {
  C.slimColumn(m, 'pat-lane', { h: 2.95, r: 0.19, shaft: M.proconnesian, kind: 'impost', cap: 0.4 })
  C.slimColumn(m, 'pat-porch', { h: 3.3, r: 0.15, shaft: M.marble, cap: 0.36 })
  const z0 = AX - 5.5 * BAY
  portico(L.sub('lane', -9.02, 0, z0, -PI / 2), 'pt', { len: 11 * BAY, depth: 3.0, bays: 11, h: 2.95, column: 'pat-lane', rise: 0.72, far: 700, dado: false })
  // Four columns carry a timber roof over the lane; one passes under it.
  const xa = -12.75, xb = -17.85, w = 1.42
  for (const x of [xa - 0.12, xb]) for (const s of [-1, 1]) L.instance('pat-porch', x, 0, AX + s * w)
  L.part('porch', { far: 420 }, (g) => {
    g.use(M.timber, 0xb08a62)
    for (const s of [-1, 1]) g.box((xa + xb) / 2 - 0.25, 3.3, AX + s * w, xa - xb + 0.95, 0.28, 0.26, { bevel: 0.02 })
    for (let i = 0; i < 5; i++) {
      const x = lerp(xa - 0.1, xb, i / 4)
      g.use(M.timber, 0xa88058).box(x, 3.52, AX, 0.2, 0.2, 2 * w + 0.5, { bevel: 0.015 })
      g.box(x, 3.7, AX, 0.14, 0.62, 0.14)
    }
    for (const s of [-1, 1]) { const e = w + 0.46, q = [[-12.4, 3.45, AX + s * e], [-18.42, 3.45, AX + s * e], [-18.42, 4.46, AX], [-12.4, 4.46, AX]]; g.use(M.planks, 0xc4a582).poly(s > 0 ? q : q.reverse()) }
    // Pediment towards the church
    g.at(-18.36, 0, AX, -PI / 2, () => g.use(M.planks, 0xb79468).poly([[-w - 0.15, 3.6, 0], [w + 0.15, 3.6, 0], [0, 4.4, 0]]))
  })
  roofing(L.sub('porch', (xa - 18.38) / 2, 0, AX, 0), 'porch-roof', -(xa + 18.38) / 2, -w - 0.15, (xa + 18.38) / 2, w + 0.15, 3.62, 0.85, { axis: 'x', over: 0.32 })
  C.hangingLamp(m, 'pat-glass', 1.0)
  for (const x of [-15.3]) { L.instance('pat-glass', x, 2.55, AX); L.lamp(x, 2.6, AX, 1.2) }
}

/** Scribes' room between the passage and the stair, and the stair hall with its door to the lane. */
function offices(m, L, opsW, opsA) {
  const box = [-7.9, -3.8, 1, 1.745]
  L.part('office-walls', { far: 60, solid: true }, (g) => g.use(...PLASTER).at(1, 0, -3.85, -PI / 2, () => g.wall(5.65, -0.3, F, 0.6)))
  L.part('office', { interior: true }, (g) => {
    ceiling(g, box[0], box[1], box[2], box[3], 4.75, { beams: 1.2, tint: 0xe0bc94 })
    faces(g, box, 0, (len, i, u) => {
      const holes = [[{ x: u(-3.16), y: 0, w: 1.3, h: 2.45 }], [], [{ x: u(-5.4), y: 0, w: 1.4, h: 2.5 }], [-2.5, 0.3].map((z) => ({ x: u(z), y: 1.9, w: 1.15, h: 1.35, arch: 1 }))][i]
      paintedWall(g, len, 4.75, holes, { dado: 0.95 })
      Mural.panels(g, len, 1.3, 3.55, holes, { w: 1.5, first: i, motifs: ['lozenge', 'vein', 'disc', 'vein'] }); Mural.strip(g, 0, len, 3.72, 0.32, 'scroll', { m })
      if (i === 2) doorcase(g, holes[0], 0.02, { t: 0.2 })
    })
  })
  L.instance('desk', -6.6, 0, -0.6, PI / 2)
  L.instance('chair', -5.95, 0, -0.6, -PI / 2)
  L.instance('desk', -1.4, 0, -1.3, 0)
  L.instance('chair', -1.4, 0, -0.65, PI)
  L.instance('armarium0', -1.6, 0, -3.8, 0)
  L.instance('armarium1', 1, 0, -1.2, -PI / 2)
  L.instance('chest', 0.62, 0, 0.75, -PI / 2)
  L.instance('chest', -6.9, 0, 1.4, PI)
  L.instance('bench-plain', -0.6, 0, 1.45, PI)
  for (const [x, z, a] of [[-3.3, -3.8, 0], [1, 0.6, -PI / 2]]) { L.instance('wall-lamp', x, 2.1, z, a); L.lamp(x + sin(a) * 0.35, 2.2, z + cos(a) * 0.35, 3) }
  P.placeLamp(L, 'pat-lamp6', -3.6, 2.7, -1.0, { n: 8 })
  // ---------------------------------------------------------------- stair: two flights beside each other, the upper one against the inner wall
  const n = 17, za = -9.4, zb = za - n * RUN, mid = F / 2
  L.part('stair', { interior: true, solid: true }, (g) => {
    g.use(...STONE).stairs(-6.85, 0, za, 2.5, n, RISE, RUN, { bevel: 0.015, side: false })
    g.use(M.marblefloor, 0xf0e7d8).prism([[-8.12, zb], [-2.68, zb], [-2.68, -17.12], [-8.12, -17.12]], mid - 0.3, mid)
    g.use(...STONE).at(-3.95, mid, zb, PI, () => g.stairs(0, 0, 0, 2.5, n, RISE, RUN, { bevel: 0.015, side: false }))
    // Wall between the flights, wall under the upper flight, wall below the arcade
    g.use(...PLASTER).at(-5.4, 0, 0, PI / 2, () => g.prismY([[-za, -0.2], [-zb, -0.2], [-zb, mid + 0.92], [-za, F + 0.92]], 0.4))
    g.use(...PLASTER).at(-5.2, 0, za, () => g.wall(2.55, -0.2, F + 0.15, 0.25, [{ x: 1.27, y: 0.7, w: 1.0, h: 1.2, arch: 1, back: false, depth: 0.2 }]))
    g.use(...PLASTER).at(-2.72, 0, -17.15, -PI / 2, () => g.wall(12.3, -0.2, F + 0.15, 0.5))
  })
  L.part('stair-trim', { interior: true }, (g) => {
    const s = F + 0.92 - (mid + 0.92), l = hypot(s, n * RUN)
    g.use(...JAMB).at(-5.4, mid + 0.92 + s / 2, (za + zb) / 2, 0, () => g.box(0, 0, 0, 0.48, 0.09, l + 0.04, { bevel: 0.02 }), { pitch: -atan2(s, n * RUN) })
    for (const [z, y0, h] of [[za + 0.12, 0, F + 1.12], [zb - 0.02, mid, 1.12]]) g.box(-5.4, y0, z, 0.46, h, 0.3, { bevel: 0.02 }).box(-5.4, y0 + h, z, 0.54, 0.09, 0.38, { bevel: 0.02 })
    ceiling(g, -8.1, za, -2.7, -4.9, F - 0.31, { beams: 1.15, tint: 0xe0bc94 })
    const holes0 = (u) => [{ x: u(-5.4), y: 0, w: 1.4, h: 2.5 }]
    faces(g, [-8.1, -17.1, -2.72, -4.92], 0, (len, i, u) => {
      const holes = i === 0 ? holes0(u) : i === 3 ? [{ x: u(-8.17), y: 0, w: 1.6, h: 2.85 }] : []
      if (i === 0) { paintedWall(g, len, F - 0.33, holes, { ground: PLASTER, dado: 1.0 }); doorcase(g, holes[0], 0.02, { t: 0.2 }) }
      if (i === 3) { g.use(M.fresco, 0x9c4a3a); for (const [a, b] of [[0, u(-8.17) - 0.82], [u(-8.17) + 0.82, u(za)]]) g.quad([a, 0, 0.008], [b, 0, 0.008], [b, 1.0, 0.008], [a, 1.0, 0.008]); doorcase(g, holes[0], 0.02, { t: 0.2 }) }
      if (i === 1) { const b = u(-4.92), a = u(za); g.at(a, 0, 0, () => paintedWall(g, b - a, F - 0.33, [], { dado: 1.0 })) }
    })
    // Red dado that climbs with the first flight
    g.use(M.fresco, 0x9c4a3a).poly([[-8.092, 0, za], [-8.092, mid, zb], [-8.092, mid + 1.0, zb], [-8.092, 1.0, za]])
    g.poly([[-8.092, mid, zb], [-8.092, mid, -17.1], [-8.092, mid + 1.0, -17.1], [-8.092, mid + 1.0, zb]])
    g.poly([[-8.1, mid, -17.092], [-2.72, mid, -17.092], [-2.72, mid + 1.0, -17.092], [-8.1, mid + 1.0, -17.092]])
    g.poly([[-2.728, mid, -17.1], [-2.728, mid, zb], [-2.728, mid + 1.0, zb], [-2.728, mid + 1.0, -17.1]])
    g.poly([[-2.728, mid, zb], [-2.728, F, za], [-2.728, F + 0.0, za], [-2.728, mid + 1.0, zb]])
  })
  for (const [x, y, z, a] of [[-2.72, 2.3, -7.2, -PI / 2], [-5.9, mid + 1.9, -17.1, 0]]) { L.instance('wall-lamp', x, y, z, a); L.lamp(x + sin(a) * 0.35, y + 0.1, z + cos(a) * 0.35, 1.8) }
}

// ------------------------------------------------------------------ upper floor

/** Anteroom between the stair, the library and the great hall. */
function upstairs(m, L, opsA) {
  const S = F + 2.5, H = 10.6, arcs = [[-7.15, 3.95], [-11.33, 3.3], [-15.17, 3.3]], len = 12.2
  C.slimColumn(m, 'pat-ante', { h: 2.5, r: 0.17, shaft: M.verde, cap: 0.46, interior: true })
  for (const z of [-9.42, -13.25]) L.instance('pat-ante', -2.4, F, z)
  L.part('ante-arcade', { interior: true }, (g) => g.at(-2.1, 0, -4.9, PI / 2, () => {
    const ops = arcs.map(([z, w]) => ({ x: -4.9 - z, y: S, w, h: 0.02, arch: 1 }))
    g.use(...PLASTER).wall(len, S, H - S, 0.6, ops, { caps: false, mats: { reveal: [M.fresco, 0xcf9f72] }, seg: 18 })
    archBands(g, ops, { w: 0.24, mat: M.marble, tint: 0xf4ecdd, sill: false, proud: 0.02, both: 0.6 })
    band(g, [[0, 0], [len, 0]], S + 2.2, 0.16, { closed: false, tint: 0xf6f0e2 })
    // Responds at both ends
    for (const x of [0.13, len - 0.1]) { g.use(M.proconnesian, 0xf6efe2).box(x, F, -0.3, 0.26, 2.32, 0.64, { bevel: 0.015 }); g.use(...JAMB).box(x, S - 0.18, -0.3, 0.32, 0.2, 0.74, { bevel: 0.03 }).box(x, F, -0.3, 0.32, 0.2, 0.72, { bevel: 0.02 }) }
  }))
  railing(L, [[[-2.4, -9.75], [-2.4, -13.0], F], [[-2.4, -13.5], [-2.4, -17.08], F], [[-8.08, -9.3], [-5.6, -9.3], F]], { h: 1.0, every: 1.7 })
  L.part('ante', { interior: true }, (g) => {
    paintedCeiling(g, -2.12, -17.1, 8.1, -4.92, H, { beams: 1.35, panel: 1.5 })
    ceiling(g, -8.1, -17.1, -2.68, -4.92, H, { beams: 1.35, tint: 0xe0bc94 })
    const rows = [{ h: 0.28, mat: STONE, w: 2.2, frame: false }, { h: 0.95, mats: [[M.verde], [M.proconnesian, 0xf4ecdd]], w: 0.8 }, { h: 0.12, mat: [M.rosso], w: 2, frame: false }]
    const run = (box, only, mask) => faces(g, box, F, (l, i, u) => {
      const holes = i === 0 ? DOORS.map(([x, w, h]) => ({ x: u(x), y: 0, w, h })) : i === 2 ? [{ x: u(3), y: 0, w: 1.5, h: 2.7 }, { x: u(-5.4), y: 1.6, w: 1.2, h: 1.75, arch: 1 }] : (i === 1 ? [-7.6, -11.45, -15.3] : [-7.2, -11.45, -15.6]).map((z) => ({ x: u(z), y: 1.6, w: 1.2, h: 1.75, arch: 1 }))
      const mine = holes.filter((o) => o.x > 0 && o.x < l)
      if (i === 0) g.use(...PLASTER).shape([[0, 0], [l, 0], [l, 5], [0, 5]], mine.map((o) => outline(o)), (a, b) => [a, b, 0.004])
      if (mask) paintedWall(g, l, 5, mine, { dado: 1.0 })
      else {
        revetment(g, l, 0, rows, mine, { clear: 0.1, fillet: 'light' })
        // Painted fields between the windows
        const c = [0, ...mine.flatMap((o) => [o.x - o.w / 2 - 0.28, o.x + o.w / 2 + 0.28]), l].sort((a, b) => a - b)
        for (let k = 0; k < c.length; k += 2) { const a = c[k] + 0.12, b = c[k + 1] - 0.12; if (b - a < 0.5) continue; for (const [d, t] of [[0, 0x8c3a2e], [0.05, 0xf0e2c4], [0.075, 0xc9a46a], [0.2, 0xe9dcc0]]) g.use(M.fresco, t).quad([a + d, 1.55 + d, 0.008 + d * 0.03], [b - d, 1.55 + d, 0.008 + d * 0.03], [b - d, 4.4 - d, 0.008 + d * 0.03], [a + d, 4.4 - d, 0.008 + d * 0.03]) }
        band(g, [[0, 0], [l, 0]], 4.5, 0.2, { closed: false, tint: 0xf6f0e2 })
      }
      if (i === 0) for (const o of mine) doorcase(g, o, 0.02, { t: 0.26, hood: !mask && l > 9 })
    }, only)
    run([-2.1, -17.1, 8.1, -4.92], [0, 1, 2], false)
    run([-8.1, -17.1, -2.72, -4.92], [0, 2, 3], true)
    frameFloor(g, -1.6, -16.4, 7.6, -5.6, 0.22, M.verde, 0xffffff, F + 0.004)
    roundel(g, 3, -11, [[1.7, M.marble], [1.58, M.porphyry], [1.0, M.marble], [0.9, M.verde], [0.34, M.giallo]], F + 0.006, 48)
  })
  for (const [x, z, a, n] of [[7.8, -9.5, -PI / 2, 'bench-cloth'], [7.8, -13.4, -PI / 2, 'bench-cloth'], [-0.4, -16.8, 0, 'bench-cloth'], [6.4, -16.8, 0, 'bench-plain'], [3.4, -5.25, PI, 'bench-cloth']]) L.instance(n, x, F, z, a)
  L.instance('brazier', 5.6, F, -8.2)
  L.lamp(5.6, F + 0.75, -8.2, 1.5, [1, 0.45, 0.18])
  P.polykandelon(m, 'pat-lamp10', { r: 0.6, n: 10, drop: 1.95 })
  for (const z of [-8.2, -13.8]) P.placeLamp(L, 'pat-lamp10', 3, F + 3.0, z, { n: 10 })
  P.placeLamp(L, 'pat-lamp6', -5.4, F + 3.2, -7.2, { n: 6 })
}

function library(m, L, opsB) {
  const box = [-2.15, -27.15, 8.15, -18], H = 3.3
  L.part('library', { interior: true }, (g) => {
    paintedCeiling(g, box[0], box[1], box[2], box[3], F + H, { beams: 1.3, deep: 0.22, thick: 0.2, panel: 1.3, field: 0x54704e })
    faces(g, box, F, (l, i, u) => {
      const w = (x) => ({ x, y: 1.35, w: 1.1, h: 1.1, arch: 1 })
      const holes = i === 0 ? [{ x: u(3), y: 0, w: 1.5, h: 2.7 }] : i === 1 ? [-20.4, -23, -25.6].map((z) => w(u(z))) : i === 2 ? [6.1, 3, -0.1].map((x) => w(u(x))) : [-21, -25].map((z) => w(u(z)))
      paintedWall(g, l, H, holes, { dado: 0.9, ground: i === 0 ? PLASTER : null, field: 0xe9dcc0 })
    })
  })
  for (const [x, a, k] of [[-1.15, PI, 0], [0.95, PI, 1], [5.05, PI, 0], [7.15, PI, 1]]) L.instance('armarium' + k, x, F, -18.02, a)
  for (const [z, k] of [[-23, 0]]) L.instance('armarium' + k, -2.13, F, z, PI / 2)
  for (const [x, k] of [[1.45, 1], [4.55, 1], [7.1, 1]]) L.instance('armarium' + k, x, F, -27.13, 0, { scale: [k === 1 ? 0.95 : 1, 1, 1] })
  L.instance('armarium1', -1.3, F, -27.13, 0, { scale: [0.88, 1, 1] })
  for (const [z, s] of [[-20.6, 1], [-23.6, 1]]) { L.instance('desk', 7.35, F, z, -PI / 2); L.instance('chair', 6.7, F, z, PI / 2) }
  L.instance('desk', 1.6, F, -23.4, 0)
  L.instance('chair', 1.6, F, -22.75, PI)
  L.instance('lectern', 4.3, F, -23.8, 0.5)
  L.instance('lectern', -0.9, F, -20.2, PI / 2 + 0.4)
  L.instance('chest', 7.7, F, -26.0, -PI / 2)
  L.instance('chest', -1.75, F, -25.6, PI / 2)
  for (const [x, z] of [[1.2, -22.4], [4.9, -22.4]]) P.placeLamp(L, 'pat-lamp6', x, F + 2.05, z, { n: 6 })
}

/** The Thomaites: three aisles, clerestory, apse with the patriarch's seat. */
function thomaites(m, L) {
  const D = 27.2, H = L.sub('thomaites', 0, F, 9.65, PI), back = -D / 2 - 0.93, R = 2.9
  hall(H, 'th', {
    w: 16.2, d: D, h: 4.6, t: 0.95, nave: 4.2, H: 9.6, bays: 7, colH: 3.7, shaft: M.verde, shaft2: M.proconnesian, marble: 1, foot: 0.25, blind: false, footing: true,
    apse: { r: R, h: 4.7, step: 0.45, lights: 3 }, windows: { left: 6, right: 6 }, win: { y: 1.95, w: 1.2, h: 1.45 }, ceil: { beams: 1.36, tint: 0xf0cea4 }, cell: 0.9, far: 900,
    doors: DOORS.map(([x, w, h]) => ({ side: 'front', at: -x, w, h, bare: true })),
    lamps: [...[-9, -2.4, 4.2, 10.4].map((z) => [0, 4.6, z, 14, 0.85]), ...[-7.7, 0, 7.7].flatMap((z) => [-6.4, 6.4].map((x) => [x, 2.75, z, 6, 0.34]))],
  })
  for (const [x, w, h] of DOORS) L.part('hall-doors', { far: 110 }, (g) => {
    g.at(x, F, -3.95, 0, () => doorcase(g, { x: 0, w, h }, 0.03, { t: 0.26, hood: w > 2 }))
    g.at(x, F, -4.35, PI, () => P.doors(g, w, h, { open: 1.45, ...(w > 2 ? {} : { mat: M.planks, tint: 0xb88c62 }) }))
  })
  H.part('painted-ceiling', { interior: true, shadow: false }, (g) => paintedCeiling(g, -4.2, -D / 2, 4.2, D / 2, 9.6 - 0.125, { beams: 1.36, deep: 0.3, thick: 0.23, panel: 1.4 }))
  H.part('inlay', { interior: true, shadow: false }, (g) => {
    frameFloor(g, -3.9, -13.3, 3.9, 13.3, 0.3, M.verde)
    frameFloor(g, -3.35, -12.7, 3.35, 12.7, 0.14, M.rosso)
    for (const [z, r, a] of [[10.2, 1.5, M.porphyry], [6, 1.8, M.verde], [1.2, 1.8, M.porphyry], [-3.6, 1.8, M.verde], [-8.4, 1.8, M.porphyry]]) roundel(g, 0, z, [[r, M.marble], [r - 0.12, a], [r * 0.62, M.marble], [r * 0.54, a === M.verde ? M.rosso : M.verde], [r * 0.2, M.giallo]], 0.012, 44)
    for (const q of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -11.6 + i * 3.88; g.use(i % 2 ? M.opus : M.proconnesian).quad([q * 6.4 - 1.25, 0.005, z + 1.5], [q * 6.4 + 1.25, 0.005, z + 1.5], [q * 6.4 + 1.25, 0.005, z - 1.5], [q * 6.4 - 1.25, 0.005, z - 1.5]) }
  })
  H.part('seat', { interior: true, solid: true }, (g) => {
    for (let i = 0; i < 2; i++) g.use(...(i ? JAMB : STONE)).box(0, 0, -D / 2 + 0.32 - i * 0.34, 6.6 - i * 0.7, 0.225 * (i + 1), 1.3, { bevel: 0.018, skip: 'bottom' })
    g.collider(() => g.quad([-3.2, 0, -D / 2 + 1.25], [3.2, 0, -D / 2 + 1.25], [3.2, 0.45, -D / 2 + 0.3], [-3.2, 0.45, -D / 2 + 0.3]))
    // Benches of the clergy round the apse, the chair of the patriarch raised in the middle
    g.at(0, 0.45, back, () => C.synthronon(g, R - 0.03, 1, { rise: 0.44, run: 0.56, throne: false, tint: 0xeee6d8 }))
    g.at(0, 0.45, back - R + 0.86, () => {
      for (let i = 0; i < 2; i++) g.use(i ? M.porphyry : M.verde).box(0, i * 0.17, 0.1 - i * 0.14, 2.0 - i * 0.5, 0.17, 1.5 - i * 0.36, { bevel: 0.015 })
      g.at(0, 0.34, -0.22, () => {
        g.use(M.marble, 0xf2ebdd).box(0, 0, 0, 0.92, 0.44, 0.66, { bevel: 0.02 })
        g.at(0, 0, -0.36, () => g.prismY([[-0.48, 0], [0.48, 0], [0.48, 1.15], ...Array.from({ length: 11 }, (_, i) => [0.48 * cos((i * PI) / 10), 1.15 + 0.42 * sin((i * PI) / 10)]).slice(1, 10), [-0.48, 1.15]], 0.14))
        for (const s of [-1, 1]) g.box(s * 0.44, 0.44, -0.02, 0.11, 0.3, 0.6, { bevel: 0.03 })
        g.use(M.cloth, 0x6f2a46).box(0, 0.44, 0.0, 0.74, 0.1, 0.58, { bevel: 0.04 }).box(0, 0.62, -0.27, 0.72, 0.72, 0.05, { bevel: 0.02 })
        g.use(M.gilt, 0xf4dcaa).at(0, 1.3, -0.285, () => P.cross(g, 0.24))
        g.use(M.timber, 0x9a734c).box(0, -0.17 + 0.17, 0.52, 0.6, 0.14, 0.3, { bevel: 0.015 })
      })
    })
  })
  // Gold conch with a jewelled cross; pictures of saints would be possible too, but nothing is recorded.
  H.part('conch', { interior: true, shadow: false }, (g) => g.at(0, 0, back + 0.02, () => {
    const c = new Painter(g, { map: C.conchMap(R, 4.7), edge: 0.2, lift: 0.012, step: 0.0016, q: 0.8 })
    c.at(0, 0.62, 2.5, () => jewelCross(c))
    c.at(-R * 1.32, 0.1, 1, () => border(c, R * 2.64, 0, 0.26, 'jewels', { a: 0x8c2f3a }))
    for (const s of [-1, 1]) for (const [x, y, r] of [[1.15, 2.35, 0.13], [1.55, 1.5, 0.12], [0.75, 3.2, 0.11]]) for (let i = 0; i < 4; i++) c.at(s * x, y, r, () => c.poly([[-0.1, 0], [0, 1], [0.1, 0], [0, -1]], 0x35557f), (i * PI) / 4)
  }))
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) H.instance('bench-cloth', s * 2.95, 0, -9.6 + i * 2.75, -s * (PI / 2))
    for (const z of [-6.8, -2.27, 2.27, 6.8]) H.instance('armarium' + ((round(z) + (s > 0 ? 1 : 0) + 9) % 2), s * 8.08, 0, z, -s * (PI / 2))
    H.instance('bench-plain', s * 7.8, 0, 11.35, -s * (PI / 2))
    H.instance('candlestick', s * 2.4, 0, -12.0)
    H.lamp(s * 2.4, 1.6, -12.0, 1)
  }
  H.instance('lectern', 0, 0, -10.9, PI)
}

/** Benches, lamps, jars and carpets: small things of daily use along the lane, in the offices and in the upper rooms. */
function comforts(m, L) {
  L.part('comforts', { far: 160 }, (g) => {
    // Under the portico of the lane: marble benches, a jar stand, a broom, gratings for the rain water.
    for (const z of [20.4, -0.6, -7.6]) put(m, g, Fit.wallBench(m, 2.4), -9.03 - 0.5, 0, z, -PI / 2)
    put(m, g, Fit.jars(m), -9.95, 0, 15.6, -PI / 2); put(m, g, Fit.cleaning(m), -9.56, 0, 0.9, -PI / 2)
    for (let i = 0; i < 11; i += 2) put(m, g, 'pat-glass', -10.7, 2.75, AX + (i - 5) * BAY, 0, { lamps: false })
    for (const z of [17.4, 1.6, -5.2]) put(m, g, Fit.drain(m), -13.35, 0.004, z, PI / 2)
    for (const [x, z] of [[-9.0, 11.9], [-9.0, 2.6]]) put(m, g, Fit.wallLamp(m), x, 2.4, z, -PI / 2)
  })
  L.part('comforts-in', { interior: true }, (g) => {
    put(m, g, Fit.carpet(m, 1.5, 3.4), -4.2, 0.008, -1.2, PI / 2); put(m, g, Fit.icon(m, 'mother'), 0.4, 0, -3.1, -PI / 2); put(m, g, Fit.stool(m), -2.6, 0, -1.0, 0.7)
    put(m, g, Fit.carpet(m, 1.6, 5.0, 0x5e2140, 0x2f4660), 3, F + 0.012, -14.2); put(m, g, Fit.carpet(m, 1.6, 4.2), 3, F + 0.012, -7.7)
    put(m, g, Fit.icon(m, 'christ'), 7.3, F, -5.6, -PI / 2 - 0.5); put(m, g, Fit.tapers(m), 6.5, F, -5.6); put(m, g, Fit.chest(m), -0.2, F, -5.3, PI); put(m, g, Fit.sideTable(m), 6.9, F, -11.4, 0.6)
    put(m, g, Fit.carpet(m, 1.5, 3.4, 0x2f4660, 0x7c2a2c), 3, F + 0.012, -20.6); put(m, g, Fit.stool(m), 4.2, F, -24.9, 0.4); put(m, g, Fit.stool(m), 0.3, F, -20.9, 1.2)
  })
}
const { put } = C
