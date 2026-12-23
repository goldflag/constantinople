// The hospital of Sampson, the largest and oldest xenon of the city, between Hagia Sophia and Hagia Irene. Burned in the Nika riot of
// 532 and rebuilt by Justinian (Procopius, Buildings I.2). Walls and a colonnaded court were excavated south of Hagia Irene; the rest of the
// plan is not known. Here: a court with porticoes and galleries, two-storey ranges with wards, a chapel, a bath, kitchens. Beds, blankets,
// hearths, lamps and the drug store follow the typikon of the Pantokrator hospital (1136). Plan and furniture are conjecture.
// Local frame: +Z = west, −X = Hagia Irene, +X = the Street of the Hodegetria and Hagia Sophia. The hill behind (−Z) stands 5 m higher.
import { M } from '../kit/materials.js'
import { PI, abs, cos, lerp, max, min, round, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, archBands, band, bank, ceiling, cloister, domeSkin, gableTop, plinth, portico, railing, reach, rect, roofing, sawtooth, side, walls } from './palace/lib.js'
import { bench, parterre } from './palace/garden.js'
import { church } from './palace/church.js'
import { groundOf } from './palace/ground.js'
import * as C from './churches/lib.js'
import * as Fit from './churches/fittings.js'
import * as Mural from './churches/murals.js'
import { doorcase, footing, furniture, paintedWall } from './precinct/props.js'
const { put } = C

const SKIN = [M.bands, 0xf0dcc8], PLASTER = [M.plaster, 0xf0e5d0], JAMB = [M.marble, 0xf0e9da], STONE = [M.marble, 0xe9e2d4]
const X = 33.5, XC = 22, Z0 = -13, ZC = 19.5, Z1 = 31.5, D = 4 // outer face, back walls of the court, depth of its porticoes
const F = 5.1, H = 9.9 // upper floor, eaves
const GATE = 16, BAY = 4.2, bays = Array.from({ length: 10 }, (_, i) => (i - 4.5) * BAY)
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
const door = (x, w = 1.4, h = 2.5, o = {}) => ({ x, y: -0.03, w, h: h + 0.03, leaf: true, ...o })

const once = (m, name, lods, o) => { if (!m.protos.has(name)) m.proto(name, lods, o); return name }
/** Window with brick arch, sill and pane; origin in the middle of the sill on the outer face of a wall t thick. */
const windowPiece = (m, { w, h, arch }, t) => once(m, `sam-win-${w}-${h}-${t}`, [[14, 34], [8, 130]].map(([seg, far]) => ({ far, build: (g) => { const o = { x: 0, y: 1, w, h, arch }; g.at(0, -1, 0, () => { archBands(g, [o], { w: 0.24, seg }); P.glazing(g, o, -t * 0.55) }) } })), { shadow: 1 })
const doorPiece = (m, { w, h, open = 0, hood = false }, t) => once(m, `sam-door-${w}-${h}-${open}-${hood}`, [{ far: 60, build: (g) => { doorcase(g, { x: 0, w, h: h - 0.03 }, 0.02, { t: 0.24, hood }); g.at(0, 0, -t * 0.5, () => P.doors(g, w, h - 0.03, { open, mat: M.planks, tint: 0xb48e64 })) } }, { far: 160, build: (g) => { doorcase(g, { x: 0, w, h: h - 0.03 }, 0.02, { t: 0.24 }); g.use(M.planks, 0xb48e64); if (!open) g.quad([-w / 2, 0, -t * 0.5], [w / 2, 0, -t * 0.5], [w / 2, h, -t * 0.5], [-w / 2, h, -t * 0.5]) } }], { shadow: 1 })
const eavesPiece = (m) => once(m, 'sam-eaves', [[true, 45], [false, 160]].map(([near, far]) => ({ far, build: (g) => sawtooth(g, [[-1.05, 0], [1.05, 0]], 0, { closed: false, near }) })), { shadow: 1 })

/** One range: walls with windows and doors, brick trim, tiled roof, plain far version. ops[i] = openings of side i, x measured in the frame of the range. */
function block(L, name, [x0, z0, x1, z1], ops, { h = H, t = 0.9, rise = 2.5, axis = 'z', only = [0, 1, 2, 3], foot = 1.6, strips = [], roof = [0, 0], skins = {}, eaves = null, bare = {} } = {}) {
  const ring = rect(x0, z0, x1, z1), along = [(x) => x - x0, (z) => z1 - z, (x) => x1 - x, (z) => z - z0]
  const list = ops.map((l, i) => (l ?? []).map((o) => ({ ...o, x: along[i](o.x) }))), ends = axis === 'z' ? [0, 2] : [1, 3]
  const tops = [0, 1, 2, 3].map((i) => (rise && ends.includes(i) ? gableTop(i % 2 ? z1 - z0 : x1 - x0, h, rise) : null))
  const draw = (g, open) => { for (const i of only) { g.use(...(skins[i] ?? SKIN)); walls(g, ring, -foot, h + foot, t, open ? list : [], { only: [i], tops, caps: false, mats: { back: PLASTER, reveal: [M.plaster, 0xeadfca] } }) } }
  L.part(name + '-walls', { far: 240, solid: true }, (g) => draw(g, true))
  // Windows, doors and eaves are shared pieces; only plinths and buttresses are drawn for each range.
  const m = L.m, from = [[x0, z1, 0], [x1, z1, PI / 2], [x1, z0, PI], [x0, z0, -PI / 2]]
  const place = (i, what, x, y, o) => { const [a, b, yaw] = from[i]; L.instance(what, a + x * cos(yaw), y, b - x * sin(yaw), yaw, o) }
  for (const i of only) {
    for (const o of list[i]) if (!o.gate) place(i, o.leaf ? doorPiece(m, o, t) : windowPiece(m, o, t), o.x, o.leaf ? o.y + 0.03 : o.y)
    if (!(rise && ends.includes(i)) && (eaves ?? only).includes(i)) { const len = i % 2 ? z1 - z0 : x1 - x0, n = round(len / 2.1); eavesPiece(m); for (let k = 0; k < n; k++) place(i, 'sam-eaves', ((k + 0.5) * len) / n, h - 0.34, { scale: [len / n / 2.1, 1, 1] }) }
  }
  L.part(name + '-trim', { far: 130 }, (g) => { for (const i of only) side(g, ring, i, (len) => {
    for (const o of list[i]) if (o.gate) { archBands(g, [o], { w: 0.36, double: true }); for (const s of [-1, 1]) g.use(...JAMB).box(o.x + (s * o.w) / 2, o.h - 0.22, -t / 2, 0.18, 0.24, t + 0.14, { bevel: 0.015 }) }
    if (!skins[i]) { plinth(g, len, list[i].filter((o) => o.y < 0.1), { h: 0.4 }); footing(g, len, { y: 0.02, down: foot, out: 0.37, corner: 0.41 }); C.putlogHoles(g, len, 1.45, h - 1.9, null, list[i]) }
    if (strips.includes(i)) { const n = round(len / BAY); for (let k = 0; k <= n; k++) { const x = min(len - 0.32, max(0.32, (k * len) / n)); if (k / n !== bare[i] && !list[i].some((o) => abs(o.x - x) < o.w / 2 + 0.5)) g.use(M.brick, 0xe9c9b0).box(x, -foot, 0.02, 0.62, h + foot - 0.4, 0.2, { skip: 'back bottom' }) } }
  }) })
  L.part(name + '-far', { near: 240 }, (g) => { draw(g, false); for (const i of only) side(g, ring, i, () => { for (const q of list[i]) g.use(M.blackmarble, 0x5a5048).quad([q.x - q.w / 2, q.y, 0.03], [q.x + q.w / 2, q.y, 0.03], [q.x + q.w / 2, q.y + q.h + q.w * 0.35, 0.03], [q.x - q.w / 2, q.y + q.h + q.w * 0.35, 0.03]) }) })
  if (rise) roofing(L, name + '-roof', x0 - (axis === 'x' ? roof[0] : 0), z0 - (axis === 'z' ? roof[0] : 0), x1 + (axis === 'x' ? roof[1] : 0), z1 + (axis === 'z' ? roof[1] : 0), h, rise, { axis })
}

export default function build(m) {
  const L = new Local(m, 'sam', 0, 0.1, 0), G = groundOf('sampson')
  furniture(m, ['bed', 'blanket', 'blanket-back', 'brazier', 'jars0', 'jars1', 'tray', 'wall-lamp', 'chest', 'chair', 'bench-plain', 'desk'])
  ranges(m, L)
  court(m, L, G)
  ward(m, L)
  east(m, L)
  comforts(m, L, G)
  L.part('bank', { far: 900 }, (g) => bank(g, [[-36.5, -20], [-36.5, -33.6], [36.8, -33.6], [36.8, 7]], (x, z) => G(x, z) - 0.1, { D: 8, minimum: 0.35, floor: -0.2, foot: 0.8, earth: [M.dirt, 0xffffff] }))
  L.volume([-22, -0.4, 19.2], [22, 5, 31.6], 0.7)
  L.volume([-22, -0.4, -12.5], [22, 9.6, 19.6], 1)
  L.volume([22, -0.4, GATE - 2], [33.4, 4.8, GATE + 2], 0.8)
  L.zone('Hospital of Sampson', rect(-37, -34, 43, 32), -3, 16)
  L.stop('sampson', { title: 'Hospital of Sampson', x: 19.6, y: 0, z: 23.1, yaw: -PI / 2 - 0.09, pitch: -0.03, note: 'The oldest great hospital of the city, rebuilt by Justinian after the fire of 532. Part of a court was excavated; this ward and its furniture are conjecture after a hospital rule of 1136.' })
  L.stop('sampson-court', { title: 'Court of the hospital', x: 19.4, y: 0, z: 13.4, yaw: -PI / 2 + 0.35, pitch: 0.06, note: 'A hospital for the poor between the two great churches. A colonnaded court has been found here; the rest of the plan is conjecture.' })
  reach(m, /sam-(low|up|porch)|railing/, 700)
}

// ------------------------------------------------------------------ the three ranges

function ranges(m, L) {
  const upper = (x) => win(x, F + 1.5, 1.2, 1.5), low = (x) => win(x, 2.0, 1.15, 1.3), slit = (x, y = 2.6) => win(x, y, 0.75, 0.8)
  // West range with the ward; its long sides look on the town and on the court.
  const far = [-31, -26.8, 26.8, 31]
  block(L, 'west', [-X, ZC, X, Z1], [
    [...bays.filter((_, i) => i !== 6).map(low), door(bays[6], 1.9, 2.8, { open: 1.45, hood: true }), ...far.map((x) => slit(x)), ...[...bays, ...far].map(upper)],
    [slit(25.5), upper(22.7), upper(25.5), upper(28.3)],
    [...bays.filter((_, i) => i !== 2 && i !== 6).map((x) => win(x, 1.9, 1.05, 1.1)), door(bays[2], 1.5, 2.6, { open: 1.45 }), door(bays[6], 1.9, 2.8, { open: 1.45 }), ...bays.map((x, i) => (i % 3 === 1 ? { ...door(x, 1.2, 2.2), y: F } : win(x, F + 1.1, 0.95, 1.0)))],
    [slit(25.5), upper(22.7), upper(25.5), upper(28.3)],
  ], { axis: 'x', rise: 2.6, strips: [0, 1, 3], foot: 3.6, skins: { 2: PLASTER }, eaves: [0], bare: { 1: 1, 3: 0 } })
  L.part('west-steps', { far: 300, solid: true, shadow: false }, (g) => { g.use(M.marble, 0xe6dfd0); for (const [i, e] of [2.4, 2.8, 3.2].entries()) g.box(bays[6], -0.16 * i - (i === 2 ? 1.5 : 0.17), Z1 + 0.02 + e / 2 - 0.7, 3.6 + i * 0.8, i === 2 ? 1.5 : 0.17, e - 0.9, { bevel: 0.012, skip: 'bottom' }) })
  const zs = [-10.6, -6.6, -2.6, 1.4, 5.4, 9.4], rooms = [-9.8, -5.6, -1.4, 2.8, 7]
  // Range along the street with the gate, and the one towards Hagia Irene.
  block(L, 'south', [XC, Z0, X, ZC], [
    null,
    [{ x: GATE, y: -0.03, w: 2.6, h: 2.83, arch: 1, gate: true }, ...zs.map((z) => slit(z, 2.9)), ...[...zs, 13.4, 17.4].map(upper)],
    [slit(27.75), upper(25.4), upper(30.1)],
    [{ x: GATE, y: -0.03, w: 2.6, h: 2.83, arch: 1, gate: true }, ...rooms.map((z, i) => (i % 2 ? door(z, 1.3, 2.4) : win(z, 1.9, 1.05, 1.1))), door(11, 1.2, 2.3), ...[...rooms, 11, 15].map((z, i) => (i % 3 === 0 ? { ...door(z, 1.2, 2.2), y: F } : win(z, F + 1.1, 0.95, 1.0)))],
  ], { only: [1, 2, 3], strips: [1, 2], roof: [0, 5.7], skins: { 3: PLASTER }, foot: 2.4, eaves: [1], bare: { 1: 0 } })
  block(L, 'north', [-X, Z0, -XC, ZC], [
    null,
    [...[-9.8, -5.6, -1.4].map((z, i) => (i % 2 ? door(z, 1.3, 2.4) : win(z, 1.9, 1.05, 1.1))), door(13.2, 1.4, 2.5), win(16.6, 1.9, 1.05, 1.1), ...[...rooms, 11, 15].map((z, i) => (i % 3 === 0 ? { ...door(z, 1.2, 2.2), y: F } : win(z, F + 1.1, 0.95, 1.0)))],
    [slit(-27.75), upper(-25.4), upper(-30.1)],
    [...[...zs, 13.4, 17.4].map((z) => slit(z, 2.6)), ...[...zs, 13.4, 17.4].map(upper)],
  ], { only: [1, 2, 3], strips: [2, 3], roof: [0, 5.7], skins: { 1: PLASTER }, foot: 2, eaves: [3], bare: { 3: 1 } })
  L.part('ranges-band', { far: 160 }, (g) => { const o = { closed: false }; band(g, [[-XC, Z0], [-X, Z0], [-X, Z1], [X, Z1], [X, Z0], [XC, Z0]].reverse().reverse(), F - 0.15, 0.22, o) })
  // Gate passage: barrel vault, benches, leaves folded back.
  const a = GATE - 1.7, b = GATE + 1.7
  L.part('gate', { far: 90, solid: true }, (g) => {
    g.use(...PLASTER).at(XC + 0.8, 0, a, () => g.wall(X - XC - 1.6, -0.3, 3.05, 0.4)).at(X - 0.8, 0, b, PI, () => g.wall(X - XC - 1.6, -0.3, 3.05, 0.4))
    for (const s of [-1, 1]) g.at((XC + X) / 2, 0, GATE + s * 1.42, () => bench(g, 5.4))
    g.use(M.marblefloor, 0xe9dfce).prism(rect(XC - 0.05, a - 0.02, X + 0.05, b + 0.02), -0.7, 0)
  })
  L.part('gate-vault', { far: 90 }, (g) => {
    g.use(M.fresco, 0xefe3cb).at((XC + X) / 2, 3.02 - 0.3, GATE, PI / 2, () => g.barrel(0, 0.0, 0, 1.7, X - XC - 1.5, { seg: 18 }))
    for (const [x, y] of [[XC + 0.85, 0], [X - 0.85, PI]]) g.at(x, 0, GATE, y + PI / 2, () => g.use(...PLASTER).shape([[-1.75, 0], [1.75, 0], [1.75, 4.6], [-1.75, 4.6]], [[[-1.3, 0.001], [1.3, 0.001], [1.3, 2.8], ...Array.from({ length: 15 }, (_, i) => [1.3 * cos(((i + 1) * PI) / 16), 2.8 + 1.3 * sin(((i + 1) * PI) / 16)]), [-1.3, 2.8]]], (u, v) => [u, v, 0]))
    g.at(X - 0.75, 0, GATE, -PI / 2, () => P.doors(g, 2.56, 2.8, { open: 1.5, mat: M.planks, tint: 0xb08a62 }))
  })
  C.hangingLamp(m, 'sam-glass', 1.3)
  L.instance('sam-glass', (XC + X) / 2, 2.95, GATE), L.lamp((XC + X) / 2, 3.0, GATE, 2)
  // Porch on the street side, reached over a paved strip
  C.slimColumn(m, 'sam-porch', { h: 3.2, r: 0.17, shaft: M.proconnesian, cap: 0.4 })
  for (const s of [-1, 1]) L.instance('sam-porch', 36.4, 0, GATE + s * 1.95)
  L.part('porch', { far: 420 }, (g) => {
    g.use(M.timber, 0xe0bc92)
    for (const s of [-1, 1]) g.box(35.05, 3.2, GATE + s * 1.95, 3.4, 0.3, 0.28, { bevel: 0.02 })
    g.box(36.4, 3.2, GATE, 0.3, 0.3, 4.2, { bevel: 0.02 })
    for (const s of [-1, 1]) { const e = 2.5, q = [[37, 3.42, GATE + s * e], [X, 3.42, GATE + s * e], [X, 4.62, GATE], [37, 4.62, GATE]]; g.use(M.planks, 0xc4a582).poly(s > 0 ? q : q.reverse()) }
    g.use(M.planks, 0xd0b08a).at(36.52, 0, GATE, PI / 2, () => g.poly([[-2.1, 3.5, 0], [2.1, 3.5, 0], [0, 4.5, 0]]))
    g.use(M.gilt, 0xf4dcaa).at(36.56, 3.72, GATE, PI / 2, () => P.cross(g, 0.5))
  })
  roofing(L, 'porch-roof', X, GATE - 2.1, 36.7, GATE + 2.1, 3.55, 1.0, { axis: 'x', over: 0.35 })
  L.part('forecourt', { far: 400, solid: true, shadow: false }, (g) => g.use(M.paving, 0xf1e9da).prism(rect(X - 0.05, GATE - 2.7, 43.6, GATE + 2.7), -1, 0))
}

// ------------------------------------------------------------------ the court

function court(m, L, G) {
  const x0 = -XC, x1 = XC, UP = 2.35
  C.slimColumn(m, 'sam-low', { h: 2.6, r: 0.19, shaft: M.proconnesian, kind: 'impost', cap: 0.38 })
  C.slimColumn(m, 'sam-up', { h: UP, r: 0.15, shaft: M.marble, kind: 'ionic', cap: 0.3 })
  const o = { x0, z0: Z0, x1, z1: ZC, depth: D, bays: [10, 8], sides: [0, 1, 3] }
  const gaps = { 0: [[bays[2], 1.5], [bays[6], 1.9]], 1: [[-5.6, 1.3], [13.2, 1.4]], 3: [[GATE, 2.7], [-5.6, 1.3], [2.8, 1.3], [11, 1.2]] }
  cloister(L, 'lower', { ...o, h: 2.6, column: 'sam-low', roofing: false, dado: 'plain', gaps })
  cloister(L.sub('up', 0, F, 0), 'upper', { ...o, h: UP, column: 'sam-up', arches: false, rise: 0.95, dado: false })
  portico(L.sub('ep', x0 + D, 0, Z0, 0), 'pt', { len: x1 - x0 - 2 * D, depth: D, bays: 10, h: 2.6, column: 'sam-low', rise: 0.95, ends: [false, false], dado: false, far: 700 })
  L.part('imposts', { far: 420 }, (g) => {
    g.use(M.marble, 0xf0e9da)
    // Corner stones of the upper cornice, which ends open in the gallery otherwise
    for (const q of [-1, 1]) { const cx = q * (x1 - D), cz = ZC - D; g.box(cx - q * 0.16, F + UP + 0.68, cz, 0.97, 0.29, 0.64).box(cx, F + UP + 0.68, cz - 0.16, 0.64, 0.285, 0.97) }
    const at = new Map()
    for (let i = 0; i <= 10; i++) for (const z of [Z0 + D, ZC - D]) { const x = x0 + D + i * 3.6; at.set(x.toFixed(2) + z, [x, z]) }
    for (let i = 0; i <= 8; i++) for (const x of [x0 + D, x1 - D]) { const z = ZC - D - i * 3.5625; at.set(x.toFixed(2) + z, [x, z]) }
    for (const [x, z] of at.values()) g.lathe([[0.27, 2.52], [0.31, 2.53], [0.365, 2.59], [0.38, 2.605], [0.38, 2.66], [0, 2.66]].map(([r, y]) => [r * Math.SQRT2, y]), { x, z, seg: 4, start: PI / 4, crease: 0.05 })
  })
  // Gallery floor on three sides, with the opening of the stair in the north side
  const xa = x0 + D + 0.31, xb = x1 - D - 0.31, za = ZC - D - 0.31, sx = x0 + 1.42, s0 = 0.32, s1 = 7.0, n = 31, rise = F / n, run = 0.28
  L.part('gallery', { far: 420, solid: true }, (g) => {
    g.use(M.planks, 0xc2a68a)
    for (const r of [[x0, za, x1, ZC], [xb, Z0, x1, za], [sx, Z0, xa, za], [x0, Z0, sx, s0], [x0, s1, sx, za]]) g.prism(rect(...r), F - 0.2, F, { bottom: true })
  })
  L.part('gallery-beams', { far: 60 }, (g) => {
    g.use(M.timber, 0xe0bc92)
    for (let x = x0 + 0.5; x < x1; x += 1.2) g.box(x, F - 0.4, (za + ZC) / 2, 0.16, 0.2, ZC - za, { skip: 'top front back' })
    for (let z = Z0 + 0.5; z < za - 0.3; z += 1.2) { g.box((xb + x1) / 2, F - 0.4, z, x1 - xb, 0.2, 0.16, { skip: 'top left right' }); const w = z > s0 && z < s1 ? xa - sx : xa - x0; g.box(xa - w / 2, F - 0.4, z, w, 0.2, 0.16, { skip: 'top left right' }) }
  })
  L.part('gallery-stair', { far: 160, solid: true }, (g) => {
    g.use(M.planks, 0xd8b894).at((x0 + sx) / 2, 0, s0 + n * run, () => g.stairs(0, 0, 0, 1.36, n, rise, run, { bevel: 0.01 }))
    g.use(M.timber, 0xe0bc92)
    for (let i = 0; i <= 8; i++) { const q = i / 8, z = lerp(s0 + n * run, s0, q); g.box(sx - 0.02, F * q, z, 0.06, 0.95, 0.06) }
    g.at(sx - 0.02, F / 2 + 0.93, s0 + (n * run) / 2, 0, () => g.box(0, 0, 0, 0.08, 0.07, Math.hypot(F, n * run)), { pitch: Math.atan2(F, n * run) })
  })
  const y = F, c = 0.0
  railing(L, [[[sx + 0.06, s0 + 0.5], [sx + 0.06, s1], y], [[x0 + 0.05, s1], [sx, s1], y], [[x0 + 0.1, Z0 + 0.1], [xa - 0.3, Z0 + 0.1], y], [[xb + 0.3, Z0 + 0.1], [x1 - 0.1, Z0 + 0.1], y]], { h: 0.95, every: 1.8 })
  // Slabs between the columns of the gallery
  const run2 = []
  for (let i = 0; i < 10; i++) run2.push([[x0 + D + i * 3.6 + 0.2, ZC - D], [x0 + D + (i + 1) * 3.6 - 0.2, ZC - D], y])
  for (let i = 0; i < 8; i++) for (const x of [x0 + D, x1 - D]) run2.push([[x, ZC - D - i * 3.5625 - 0.2], [x, ZC - D - (i + 1) * 3.5625 + 0.2], y])
  railing(L, run2, { h: 0.95, every: 1.8 })
  L.part('paving', { far: 420, solid: true, shadow: false }, (g) => {
    const e = 0.36
    g.use(M.marblefloor, 0xe9dfce).prism(rect(x0 - 0.02, Z0 - 0.02, x1 + 0.02, ZC + 0.02), -0.6, 0, { holes: [rect(x0 + D + e, Z0 + D + e, x1 - D - e, ZC - D - e)] })
    g.use(M.paving, 0xe9e0d0).prism(rect(x0 + D + e, Z0 + D + e, x1 - D - e, ZC - D - e), -0.7, -0.15)
  })
  // Herb beds round the well, plane trees, drying lines
  const zc = (Z0 + ZC) / 2
  parterre(L, 0, -0.15, zc, 23, 15, { path: 4.6, seed: 2, flowers: [0xe9e2d6, 0x8a7ab0, 0xd8c37a, 0xc9d8b4] })
  L.part('well', { far: 160, solid: true }, (g) => g.at(0, -0.15, zc, () => {
    g.use(M.marble, 0xe9e0d0).prism(Array.from({ length: 8 }, (_, i) => [1.75 * sin((i * PI) / 4 + PI / 8), 1.75 * cos((i * PI) / 4 + PI / 8)]), -0.4, 0.14)
    g.at(0, 0.14, 0, () => C.wellhead(g, 0.62, 0.85))
    g.use(M.timber, 0xe0bc92)
    for (const s of [-1, 1]) { g.box(s * 0.95, 0.14, 0, 0.14, 2.2, 0.14, { bevel: 0.012 }); g.at(s * 0.95, 1.6, 0, 0, () => g.box(0, 0, 0, 0.08, 0.7, 0.08), { pitch: 0.5 }) }
    g.box(0, 2.3, 0, 2.3, 0.14, 0.16, { bevel: 0.012 })
    g.at(0, 1.9, 0, PI / 2, () => g.cyl(0, 0, -0.8, 0.09, 1.6, { seg: 12 }), { pitch: PI / 2 })
    g.use(M.reed, 0xd8c8a0).tube([[0.1, 1.95, 0.09], [0.1, 1.15, 0.09]], 0.014, { seg: 5 })
    g.use(M.planks, 0xc09a70).lathe([[0.11, 0.0], [0.15, 0.3], [0.13, 0.3], [0.1, 0.03]], { x: 0.1, y: 0.86, z: 0.09, seg: 12 })
  }))
  L.part('lines', { far: 70 }, (g) => { for (const [x, z, w] of [[14.6, zc - 6.4, 5.2], [14.6, zc + 1.6, 5.2]]) g.at(x, -0.15, z, PI / 2 + 0.03, () => {
    for (const s of [-1, 1]) g.use(M.timber, 0xe0bc92).box((s * w) / 2, 0, 0, 0.09, 2.0, 0.09)
    g.use(M.reed, 0xe8dcc0).tube(Array.from({ length: 9 }, (_, i) => [lerp(-w / 2, w / 2, i / 8), 1.94 - 0.1 * sin((i * PI) / 8), 0]), 0.008, { seg: 4, caps: false })
    for (const [u, l, t] of [[-1.5, 1.5, 0xf6efdf], [0.25, 1.3, 0xf1e6cf], [1.75, 0.9, 0xe9dcc4]]) for (const f of [false, true]) g.use(M.cloth, t).surf(10, 8, (a, b) => { const q = u + (a - 0.5) * l, e = 1 - b; return [q, 1.88 - 0.09 * sin(((q + w / 2) / w) * PI) - e * 1.25, 0.05 * sin(a * 9 + u) * e + 0.05 * e * e + (f ? -0.004 : 0)] }, { flip: f, uv: (a, b) => [a * l, b * 1.25] })
  }) })
  L.part('court-benches', { far: 60, solid: true }, (g) => { for (const [x, z, a] of [[-16.6, 2, PI / 2], [-16.6, 9, PI / 2], [6, 13.6, PI], [-8, 13.6, PI], [16.7, 10.5, -PI / 2]]) g.at(x, -0.15, z, a, () => bench(g, 2.1)) })
  m.extra('trees', [['plane', -14.7, 12.6, 7], ['plane', 14.7, -6.2, 6.5], ['fig', -14.8, -6.4, 4], ['laurel', 9.6, 8.4, 4], ['laurel', -9.6, -1.9, 3.6], ['cypress', 38.6, 11.4, 9], ['cypress', 38.6, 20.6, 10], ...[[-31, 5], [-18.5, 6.2], [-7, 4.6], [5.5, 5.4], [17, 6], [28.5, 4.8]].map(([x, h], i) => [i % 3 === 1 ? 'cypress' : 'olive', x, -38 + (i % 2), i % 3 === 1 ? h + 4 : h, G(x, -41.6) - 0.1])])
}

// ------------------------------------------------------------------ the ward

function ward(m, L) {
  const x0 = -21, x1 = 21, z0 = ZC + 0.9, z1 = Z1 - 0.9, h = 4.62, zm = (z0 + z1) / 2, box = [x0, z0, x1, z1]
  C.slimColumn(m, 'sam-ward', { h: 3.75, r: 0.19, shaft: M.proconnesian, kind: 'impost', cap: 0.4, interior: true })
  for (let i = 1; i < 10; i++) L.instance('sam-ward', x0 + i * BAY, 0, zm)
  L.part('ward-ends', { far: 60, solid: true }, (g) => { g.use(...PLASTER).at(x1, 0, z0 - 0.05, -PI / 2, () => g.wall(z1 - z0 + 0.1, -0.3, F, 0.5)).at(x0, 0, z1 + 0.05, PI / 2, () => g.wall(z1 - z0 + 0.1, -0.3, F, 0.5)) })
  L.part('ward-floor', { interior: true, solid: true, shadow: false }, (g) => { g.use(M.marblefloor, 0xe6dac6).prism(rect(x0 - 0.1, ZC - 0.02, x1 + 0.1, Z1 - 0.1), -0.4, 0) })
  L.part('ward', { interior: true }, (g) => {
    g.use(M.planks, 0xc4a582).quad([x0, h, z1], [x0, h, z0], [x1, h, z0], [x1, h, z1])
    g.use(M.timber, 0xecc89c).box(0, 3.75, zm, x1 - x0, 0.34, 0.36, { bevel: 0.02, skip: 'left right' })
    for (let i = 0; i <= 40; i++) g.box(x0 + (i * (x1 - x0)) / 40, h - 0.24, zm, 0.17, 0.24, z1 - z0, { bevel: 0.01, skip: 'top front back' })
    // Lids so that nothing is seen above the ceiling
    const strips = (l) => { Mural.strip(g, 0, l, 3.68, 0.3, 'scroll', { m }) }
    const holes = [bays.map((x, i) => (i === 6 ? { x: x1 - x, y: 0, w: 1.9, h: 2.8 } : { x: x1 - x, y: 2.0, w: 1.15, h: 1.3, arch: 1 })), [], bays.map((x, i) => (i === 2 ? { x: x - x0, y: 0, w: 1.5, h: 2.6 } : i === 6 ? { x: x - x0, y: 0, w: 1.9, h: 2.8 } : { x: x - x0, y: 1.9, w: 1.05, h: 1.1, arch: 1 })), []]
    const at = [[x1, z1, PI, x1 - x0], [x1, z0, -PI / 2, z1 - z0], [x0, z0, 0, x1 - x0], [x0, z1, PI / 2, z1 - z0]]
    at.forEach(([x, z, a, len], i) => g.at(x, 0, z, a, () => { paintedWall(g, len, h, holes[i], { dado: 1.1, foot: 0xa8604a, field: 0xf0e6d2 }); for (const o of holes[i]) if (!o.y) doorcase(g, o, 0.02, { t: 0.2 }); if (i % 2 === 0) strips(len) }))
    // East end: a painted cross in an arch above a shelf with a lamp
    g.at(x1 - 0.004, 0, zm, -PI / 2, () => {
      const arc = (r, y0) => [[-r, y0], [r, y0], ...Array.from({ length: 17 }, (_, i) => [r * cos((i * PI) / 16), 2.7 + r * sin((i * PI) / 16)])]
      for (const [r, y0, z, t] of [[1.02, 1.42, 0.012, 0x8c3a2e], [0.95, 1.49, 0.016, 0xf0e2c4], [0.91, 1.53, 0.02, 0x3f5f7a]]) g.use(M.fresco, t).poly(arc(r, y0).map(([x, y]) => [x, y, z]))
      g.at(0, 1.62, 0.03, () => { g.use(M.fresco, 0xe8c26a); const w = 0.07, c = 0.95; for (const [u, v, a, b] of [[-w, 0, w, 1.6], [-0.5, c - w, 0.5, c + w]]) g.quad([u, v, 0], [a, v, 0], [a, b, 0], [u, b, 0]); for (const [x, y] of [[-0.5, c], [0.5, c], [0, 1.6], [0, 0]]) g.poly(Array.from({ length: 12 }, (_, i) => [x + 0.11 * cos((i * PI) / 6), y + 0.11 * sin((i * PI) / 6), 0.002])) })
      g.use(...JAMB).box(0, 1.28, 0, 2.2, 0.09, 0.5, { bevel: 0.02 })
    })
  })
  // Hearth with a hood at the other end
  L.part('hearth', { interior: true, solid: true }, (g) => g.at(x0, 0, zm, PI / 2, () => {
    g.use(M.brick, 0xf0d3bc).box(0, 0, 0.55, 2.3, 0.55, 1.1, { bevel: 0.01 })
    g.use(M.limestone, 0xe0d4c0).box(0, 0.55, 0.57, 2.4, 0.08, 1.18, { bevel: 0.015 })
    for (const s of [-1, 1]) g.use(M.brick, 0xe6c6ae).box(s * 1.0, 0.63, 0.3, 0.3, 1.2, 0.6, { bevel: 0.01 })
    g.use(M.timber, 0xe0bc92).box(0, 1.83, 0.62, 2.5, 0.2, 0.2, { bevel: 0.015 })
    const hood = [[[-1.2, 2.0, 0.7], [1.2, 2.0, 0.7], [0.45, 4.6, 0.3], [-0.45, 4.6, 0.3]], [[1.2, 2.0, 0.7], [1.2, 2.0, 0], [0.45, 4.6, 0], [0.45, 4.6, 0.3]], [[-1.2, 2.0, 0], [-1.2, 2.0, 0.7], [-0.45, 4.6, 0.3], [-0.45, 4.6, 0]]]
    for (const q of hood) g.use(M.plaster, 0xeadcc4).poly(q)
    g.use(M.wetstone, 0x4a443e).quad([-0.85, 0.64, 0.02], [0.85, 0.64, 0.02], [0.85, 2.0, 0.02], [-0.85, 2.0, 0.02])
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.34 * Math.sqrt(i / 26), hot = (i * 7) % 5 < 2; g.use(hot ? M.flame : M.wetstone, hot ? 0xc03a10 : 0x5a5450).at(r * sin(a), 0.63, 0.5 + r * cos(a) * 0.7, a, () => g.box(0, 0, 0, 0.09, 0.06, 0.07, { bevel: 0.01 })) }
    for (const [a, y] of [[0.3, 0.7], [-0.5, 0.72], [1.4, 0.74]]) g.use(M.timber, 0x9a8468).at(0, y, 0.5, a, () => g.cyl(0, 0, -0.3, 0.04, 0.6, { seg: 7 }), { pitch: PI / 2 })
    g.use(M.iron, 0xb0a090).tube([[-0.6, 0.63, 0.75], [-0.6, 1.15, 0.75], [0.6, 1.15, 0.75], [0.6, 0.63, 0.75]], 0.015, { seg: 6 })
    g.use(M.bronze, 0xe8cf9e).lathe([[0.02, 0], [0.13, 0.03], [0.17, 0.13], [0.14, 0.22], [0.16, 0.24]], { x: 0.15, y: 0.86, z: 0.75, seg: 18 })
  }))
  L.lamp(x0 + 0.7, 1.0, zm, 5, [1, 0.45, 0.18])
  // Beds with the head to the wall, two to a bay, in some bays a table or shelves instead
  const tints = [0x9a5a4c, 0x6d7d58, 0x5f7488, 0xb08a58, 0x8a6a78, 0xc0a888]
  let k = 0
  const bed = (x, s) => {
    const z = s > 0 ? z1 - 1.06 : z0 + 1.06, a = s > 0 ? PI : 0
    L.instance('bed', x, 0, z, a)
    L.instance(k % 4 === 1 ? 'blanket-back' : 'blanket', x, 0, z, a, { tint: tints[(k * 5 + (s > 0 ? 2 : 0)) % 6] })
    k++
  }
  bays.forEach((x, i) => {
    for (const s of [-1, 1]) {
      const wall = s > 0 ? z1 : z0, a = s > 0 ? PI : 0
      if ((s < 0 && i === 2) || i === 6) continue
      if (s < 0 && (i === 1 || i === 7)) { L.instance('jars' + (i % 2), x - 1.15, 0, wall - 0.0, a), L.instance('jars0', x + 1.15, 0, wall, a); continue }
      if (s < 0 && i === 5) { L.instance('tray', x, 0, wall + 0.5, 0), L.instance('chair', x + 1.25, 0, wall + 0.6, 0.4); continue }
      if (i === 9 || i === 0) { bed(x + (i ? -0.9 : 0.9), s); L.instance('chest', x + (i ? 1.0 : -1.0), 0, wall - s * 0.32, a); continue }
      bed(x - 1.0, s), bed(x + 1.0, s)
      if (i % 2) L.instance('bench-plain', x, 0, wall - s * 1.0, PI / 2, { scale: [0.5, 1, 0.8] })
    }
  })
  L.instance('desk', -13.4, 0, zm - 1.3, 0.15), L.instance('chair', -13.3, 0, zm - 0.65, PI + 0.1)
  L.instance('brazier', 4.2 * 3.5, 0, zm), L.lamp(4.2 * 3.5, 0.8, zm, 2.5, [1, 0.45, 0.18])
  L.instance('brazier', -4.2 * 1.5, 0, zm), L.lamp(-4.2 * 1.5, 0.8, zm, 2.5, [1, 0.45, 0.18])
  P.polykandelon(m, 'sam-lamp6', { r: 0.36, n: 6, drop: 0.98 })
  for (const i of [-4, -2, 0, 2, 4]) P.placeLamp(L, 'sam-lamp6', i * BAY, 2.75, zm, { n: 7 })
  for (const x of [-10.5, 0, 10.5]) for (const s of [-1, 1]) { const z = s > 0 ? z1 : z0; if (s < 0 && abs(x + 8.4) < 1) continue; L.instance('wall-lamp', x + 2.1, 1.75, z, s > 0 ? PI : 0); L.lamp(x + 2.1, 1.85, z - s * 0.35, 1.3) }
  // Curtains gathered at the columns
  L.part('curtains', { interior: true }, (g) => { for (const [x, t] of [[-8.4, 0xd8c8a4], [8.4, 0xc9a890]]) {
    g.use(M.iron, 0xb0a090).tube([[x, 2.55, z0], [x, 2.55, zm - 0.25]], 0.012, { seg: 6 }).tube([[x, 2.55, zm + 0.25], [x, 2.55, z1]], 0.012, { seg: 6 })
    for (const s of [-1, 1]) for (const f of [false, true]) g.use(M.cloth, t).surf(44, 6, (u, v) => { const w = lerp(0.5, 0.78, v), e = u * PI * 14; return [x + 0.055 * sin(e) * (0.7 + 0.3 * v) + (f ? 0.004 : 0), lerp(0.12, 2.54, v), zm + s * (0.32 + u * w)] }, { flip: f !== s > 0, uv: (u, v) => [u * 2.2, v * 2.4] })
  } })
}

// ------------------------------------------------------------------ chapel, bath, kitchens

function east(m, L) {
  // Chapel whose west front stands in the east portico
  church(L.sub('chapel', 0, 0, -21.6, 0), { name: 'chp', c: 2.4, s: 0.6, a: 2.0, e: 1.3, hc: 4.4, narthex: 2.1, t: 0.8, drumH: 2.1, shell: true, floorDrop: 0.6 })
  L.part('east-wall', { far: 700, solid: true }, (g) => {
    for (const [a, b, d] of [[-XC, -5.6, [-16.5, -9.6]], [5.6, XC, [9.4, 16.5]]]) {
      g.use(...PLASTER).wallBetween([a, Z0 - 0.02], [b, Z0 - 0.02], -1, 7.4, 0.55, d.map((x) => ({ x: x - a, y: -0.03, w: 1.3, h: 2.43, back: false, depth: 0.3 })))
    }
  })
  // Wall over the front of the chapel, up to the roof of the portico.
  L.part('east-lintel', { far: 420 }, (g) => g.use(...PLASTER).wallBetween([-5.65, Z0 + 0.1], [5.65, Z0 + 0.1], 5.42, 0.96, 0.4, []))
  L.part('east-trim', { far: 120 }, (g) => { g.use(...STONE).box(-13.8, 6.4, Z0 - 0.3, 16.4, 0.1, 0.7).box(13.8, 6.4, Z0 - 0.3, 16.4, 0.1, 0.7) })
  for (const x of [-16.5, -9.6, 9.4, 16.5]) L.instance(doorPiece(m, { w: 1.3, h: 2.43 }, 0.44), x, 0, Z0 - 0.02)
  // Kitchens and stores towards Hagia Irene
  const slit = (x, y = 2.4) => win(x, y, 0.8, 0.8)
  L.part('kitchen-joint', { far: 700, solid: true }, (g) => g.use(...SKIN).box(-X + 0.36, -2, Z0 - 0.1, 0.66, 7.1, 0.34, { skip: 'top bottom' }))
  block(L, 'kitchen', [-X, -25.4, -14, Z0 - 0.25], [null, [slit(-19)], [-31, -27, -23, -18].map((x) => slit(x)).concat([door(-20.5, 1.4, 2.4)]), [slit(-22), slit(-17)]], { h: 5.2, axis: 'x', rise: 2.6, only: [1, 2, 3], t: 0.7, foot: 2, eaves: [2] })
  L.part('chimneys', { far: 700 }, (g) => { for (const [x, z] of [[-29, -21], [-24, -21]]) { g.use(M.brick, 0xecd0ba).box(x, -0.4, z, 1.0, 9.2, 1.0); for (const s of [-1, 1]) for (const q of [-1, 1]) g.box(x + s * 0.42, 8.8, z + q * 0.42, 0.16, 0.45, 0.16); g.use(M.rooftile).lathe([[0.95, 0], [0, 0.55]], { x, y: 9.22, z, seg: 4, start: PI / 4, crease: 0.1 }) } })
  // Bath: a large and two small rooms under lead domes, the furnace behind
  block(L, 'bath', [19.4, -31.4, X, Z0 - 0.02], [null, [-28.6, -24.6, -19.8, -15.8].map((z) => win(z, 3.0, 1.1, 1.2)), [win(23.4, 3.0, 1.1, 1.2), win(29.6, 3.0, 1.1, 1.2)], [win(-28.6, 3.4, 0.9, 1.0)]], { h: 6.4, rise: 0, only: [1, 2, 3], strips: [1, 2], foot: 2 })
  block(L, 'bath2', [9.6, -29.4, 19.4, -17.4], [[], null, [win(12, 2.8, 0.9, 1), win(17, 2.8, 0.9, 1)], [win(-26, 2.8, 0.9, 1), win(-20.6, 2.8, 0.9, 1)]], { h: 4.9, rise: 0, only: [0, 2, 3], foot: 2 })
  for (const [lod, near, far] of [[2, 0, 60], [1, 60, 400], [0, 400, 1e9]]) L.part('bath-roofs' + lod, { near, ...(far < 1e9 ? { far } : {}) }, (g) => {
    const flat = (x0, z0, x1, z1, y, xs, zs, r, t) => {
      const e = 0.32
      g.use(M.lead, 0xc4cad0).prism(rect(x0 - e, z0 - e, x1 + e, z1 + e), y, y + 0.14, { bottom: true })
      for (const x of xs) for (const z of zs) {
        g.use(M.brick, 0xe9c9b0).lathe([[r + 0.35, y + 0.1], [r + 0.35, y + t]], { x, z, seg: lod ? 32 : 12 })
        domeSkin(g, x, y + t, z, r + 0.32, { rise: 0.72, seg: 32, rows: 8, ribs: 16, lod, finial: false })
        // Round glasses in the dome
        if (lod > 0) for (const [k, el] of [[8, 0.55], [5, 0.98]]) for (let i = 0; i < k; i++) { const a = (i * 2 * PI) / k + el, R = r + 0.34, q = R * cos(el), h = R * 0.72 * sin(el); g.at(x + q * sin(a), y + t + h, z + q * cos(a), a, () => { g.use(M.lead, 0xa8b0b8).cyl(0, -0.05, 0, 0.24, 0.16, { seg: lod > 1 ? 14 : 7 }); g.use(M.window, 0xb8c4b8).lathe([[0.19, 0.115], [0, 0.17]], { seg: lod > 1 ? 12 : 6 }) }, { pitch: PI / 2 - Math.atan2(sin(el) , cos(el) * 0.72) }) }
      }
    }
    flat(19.4, -31.4, X, Z0 - 0.02, 6.4, [26.45], [-27.0, -18.0], 3.6, 0.7)
    flat(9.6, -29.4, 19.4, -17.4, 4.9, [14.4], [-26.2, -20.6], 2.2, 0.5)
  })
  L.part('furnace', { far: 700, solid: true }, (g) => { g.use(M.brick, 0xecd0ba).box(12.4, -0.6, -30.5, 3.4, 3.0, 2.2, { skip: 'bottom' }).box(12.4, 2.4, -30.7, 1.0, 6.0, 1.0); g.use(M.lead, 0xc4cad0).box(12.4, 2.4, -30.4, 3.8, 0.12, 2.5); g.use(M.limestone, 0xe0d4c0).box(12.4, 8.4, -30.7, 1.2, 0.18, 1.2) })
}

/** Things of daily use in the porticoes, by the gate and before the street front. */
function comforts(m, L, G) {
  L.part('comforts', { far: 160, solid: true }, (g) => {
    // Pits with a kerb round the two cypresses before the gate.
    for (const z of [11.4, 20.6]) g.at(38.6, G(38.6, z) - 0.1, z, 0, () => {
      for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.use(M.ashlar, 0xd8ccb8).box(0, -0.4, 0.72, 1.62, 0.62, 0.18, { bevel: 0.02 }))
      g.use(M.soil).quad([-0.64, 0.14, 0.64], [0.64, 0.14, 0.64], [0.64, 0.14, -0.64], [-0.64, 0.14, -0.64])
    })
    for (const s of [-1, 1]) put(m, g, Fit.wallBench(m, 2.4), X + 0.45, 0, GATE + s * 1.55 - s * 0.05, PI / 2 + 0, { scale: [0.36, 1, 1] })
    // Benches for those who wait, jars with cups, lamps between the columns.
    for (const x of [-15.2, -11.2, 0, 12.6]) put(m, g, Fit.wallBench(m, 2.4), x, 0, ZC - 0.04, PI)
    for (const z of [-7.7, 4.9]) put(m, g, Fit.wallBench(m, 2.4), XC - 0.04, 0, z, -PI / 2)
    for (const z of [-7.7, 0.8, 9.4]) put(m, g, Fit.wallBench(m, 2.4), -XC + 0.04, 0, z, PI / 2)
    Fit.curtain(m, g, 1.66, 2.96, { x: 0, z: -12.9 - 0.62 }) // closes the door of the chapel, which has no interior
    for (const x of [-4.9, 4.9]) put(m, g, Fit.wallBench(m, 1.8), x, 0, -12.9 + 0.42, 0)
    put(m, g, Fit.jars(m), 5.4, 0, ZC - 0.7, PI); put(m, g, Fit.jars(m), -XC + 0.8, 0, -11.6, 0.5); put(m, g, Fit.cleaning(m), 10.2, 0, ZC - 0.06, PI); put(m, g, Fit.cleaning(m), XC - 0.06, 0, 8.7, -PI / 2)
    for (const x of [-14.4, -7.2, 0, 7.2, 14.4]) { put(m, g, 'sam-glass', x, 3.0, ZC - D / 2, 0, { lamps: false }); put(m, g, 'sam-glass', x, 3.0, Z0 + D / 2, 0, { lamps: false }) }
    for (const z of [-6.5, 3.2, 12.8]) for (const s of [-1, 1]) put(m, g, 'sam-glass', s * (XC - D / 2), 3.0, z, 0, { lamps: false })
    for (const [x, z] of [[-15.2, -6.6], [15.2, 13.2], [-15.2, 13.2], [15.2, -6.6]]) put(m, g, Fit.drain(m), x, -0.146, z)
  })
}
