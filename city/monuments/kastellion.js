// The Kastellion of Galata with the great chain across the Golden Horn, and the ruins of the enclosure of the suburb (Sykai, called
// Justinianopolis after 528). Local +X looks to the water, +Z inland along the shore.
// Sources: A. Berger, Untersuchungen zu den Patria (1988) 688f.; R. Guilland, La chaîne de la Corne d'Or, EEBS 25 (1955) 88–120;
// N. Atik / Yeraltı Camii (basement with 54 piers, surviving); Theophanes a. 717 (chain); Leo Diakonos V.2 (969: floats of wood).
// Known: place, rough plan, chain on wooden floats. Conjecture: elevation, winch, number of links, course of the old enclosure.
import { M } from '../kit/materials.js'
import { PI, abs, cos, hypot, lerp, max, min, random, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { merlon } from './walls/towers.js'
import { RING, STONE, bandRows, face, outline, reveal, weather } from './walls/masonry.js'
import { blocks, GREY } from './walls/marble.js'
import { bar, wallFace } from './walls/quays.js'
import { repaint } from './forums/cistern-skin.js'
import { riprap } from './walls/shore.js'
import { geo, ground } from './walls/place.js'
import { heap, n1, ruin } from './walls/ruins.js'
import { plants, tidy } from './walls/parts.js'
import { beam, log } from './forums/timber.js'

const LOW = { x0: -11, x1: 11, z0: -7, z1: 20, top: 9.6 }, KEEP = { x0: -11, x1: 11, z0: -20, z1: -6.8, top: 19.4 }, PORT = { z: -13.2, w: 3.2, h: 2.4, y: -0.6 }
const sides = ({ x0, x1, z0, z1 }) => [
  { k: 'back', at: [x0, z1], yaw: 0, len: x1 - x0 }, { k: 'sea', at: [x1, z1], yaw: PI / 2, len: z1 - z0 }, { k: 'front', at: [x1, z0], yaw: PI, len: x1 - x0 }, { k: 'city', at: [x0, z0], yaw: -PI / 2, len: z1 - z0 },
]
const win = (x, y, w = 1, h = 1.6) => ({ x, y, w, h, arch: 1 })

function mass(g, box, L, seed, holes) {
  sides(box).forEach((s, i) => g.at(s.at[0], 0, s.at[1], s.yaw, () => {
    const H = holes(s), rows = bandRows(-4.2, box.top, { top: box.top, first: 1, stone: 1.6, courses: 5, tint: 0xf0e7d8 })
    // Battered foot
    face(g, { x0: 0, x1: s.len, rows, holes: L > 1 ? [] : H, cols: L ? 40 : 2.4, ledge: !L, u0: seed + i * 3, tone: L < 2 ? weather({ foot: -0.5, top: box.top, seed: seed + i, damp: 1.4 }) : null, arcs: L ? 6 : 16, patches: L < 2 ? [{ x0: s.len * 0.12, x1: s.len * 0.3, y0: 2.4, y1: 5.2, mat: M.rubble, tint: 0xe6dccb }] : [] })
    if (L < 2) { g.use(M.limestone, 0xddd4c3); g.at(0, box.top - 0.24, 0, 0, () => g.sweep(P.prof('string', 0.26, 0.18), [[-0.18, 0], [s.len + 0.18, 0]])) }
    for (const o of L < 2 ? H : []) {
      g.use(M.limestone, 0xe3dac8, 0.95, 0.55)
      reveal(g, o, 1.2, { ground: -99, seg: L ? 6 : 16 })
      g.use(M.limestone, 0x14110e, 1, 0.08).shape(outline(o, L ? 6 : 16), [], (a, b) => [a, b, -1.2])
      if (o.w > 0.6 && o.arch) g.use(M.brick, 0xf0ddcc).arch(o.x, o.y + o.h, RING, o.w / 2, o.w > 2 ? 0.55 : 0.36, 0.045, { seg: L ? 6 : 16 })
      if (!L && o.w > 0.6 && o.w < 2) g.use(M.limestone, 0xe9e1d0).box(o.x, o.y - 0.16, 0, o.w + 0.5, 0.16, 0.34, { bevel: 0.02 })
    }
    const n = Math.round(s.len / 2.15), w = s.len / n, r = random(i)
    g.use(M.ashlar, STONE, 0.95).box(s.len / 2, box.top, -0.32, s.len, 0.95, 0.64, { skip: 'bottom' })
    for (let k = 0; k < n; k++) merlon(g, (k + 0.5) * w, box.top + 0.93, -0.32, 1.35, 0.95, 0.64, L, r)
  }))
  g.use(M.paving, 0xd4cab9).quad([box.x0, box.top + 0.02, box.z1], [box.x1, box.top + 0.02, box.z1], [box.x1, box.top + 0.02, box.z0], [box.x0, box.top + 0.02, box.z0])
}
/** Holes of a side; the doors and the opening for the chain are drawn separately. */
const lowHoles = ({ k, len }) => (k === 'sea' ? [4, 9.5, 15, 20.5].map((x) => win(x, 5.4, 0.42, 1.2)) : k === 'city' ? [win(4, 5.4, 0.42, 1.2), { x: 13, y: -0.4, w: 3, h: 3.2, arch: 1 }, win(20, 5.4, 0.42, 1.2)] : k === 'back' ? [4, 11, 18].map((x) => win(x, 5.4, 0.42, 1.2)) : [])
const keepHoles = ({ k, len }) => (k === 'sea' ? [{ x: len / 2, y: PORT.y, w: PORT.w, h: PORT.h, arch: 1 }, ...[3, len / 2, len - 3].map((x) => win(x, 14.6)), ...[3, len - 3].map((x) => win(x, 8.4, 0.42, 1.3))] : k === 'back' ? [5, 11, 17].map((x) => win(x, 14.6)) : [3.5, len / 2, len - 3.5].flatMap((x) => [win(x, 14.6), win(x, 7.6, 0.42, 1.3)]))

/** Links of one stretch between two floats and the float itself. Local X runs along the chain, y = 0 the water. */
const SPAN = 7.4, QY = 0.16
function floats(m, dy) {
  const links = (g, n, y, seg, r) => { for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = (u - 0.5) * SPAN, s = SPAN / n, a = i % 2 ? PI / 2 : 0; g.at(x, y(u), 0, 0, () => g.tube(Array.from({ length: seg }, (_, k) => { const q = (2 * PI * k) / seg, X = cos(q) * s * 0.62, Y = sin(q) * 0.17; return a ? [X, 0, Y] : [X, Y, 0] }), r, { seg: seg > 8 ? 6 : 4, closed: true }), { roll: (y(u + 0.01) - y(u - 0.01)) / 0.02 / SPAN }) } }
  const sag = (u) => 0.72 - 0.62 * (1 - (2 * u - 1) ** 2) ** 0.8
  const raft = (g, L) => {
    const from = g.b.pos.length / 3
    // Three trunks lying across the chain, bound with iron
    for (const z of [-0.72, 0, 0.72]) g.use(M.timber, z ? 0x97826a : 0xa8927a, 0.82).tube([[-SPAN / 2 + z, 0.1, -2.1], [-SPAN / 2 + z, 0.1, 2.1]], 0.34, { seg: [12, 7, 5][L] })
    if (L < 2) g.use(M.iron, 0x5a4636)
    if (L < 2) for (const z of [-1.3, 1.3]) g.box(-SPAN / 2, 0.42, z, 2.3, 0.05, 0.12)
    if (L < 2) { g.use(M.timber, 0x8a745c); bar(g, [-SPAN / 2 - 1, 0.54, 0], [-SPAN / 2 + 1, 0.54, 0], 0.5, 0.24, { bevel: L ? 0 : 0.03 }) }
    if (L < 2) for (const z of [-0.72, 0, 0.72]) for (const e of [-1, 1]) g.use(M.timber, 0xb59c7c, 0.9).at(-SPAN / 2 + z, 0.1, e * 2.105, e > 0 ? 0 : PI, () => g.poly(Array.from({ length: L ? 7 : 12 }, (_, i, n = L ? 7 : 12) => [0.335 * cos((i * 2 * PI) / n), 0.335 * sin((i * 2 * PI) / n), 0])))
    if (!L) repaint(g, from, (x, y) => { const k = lerp(0.42, 1, min(1, max(0, (y + 0.05) / 0.35))); return [k, k * lerp(1.12, 1, k), k * lerp(0.8, 1, k), 1] })
  }
  const build = (L, chain = true) => (g) => g.at(0, dy, 0, 0, () => { raft(g, L); if (chain) { g.use(M.iron, 0x5e4a3c, 0.85); if (L < 2) links(g, L ? 8 : 15, sag, L ? 6 : 14, L ? 0.05 : 0.055); else for (let i = 0; i < 4; i++) g.tube([[(i / 4 - 0.5) * SPAN, sag(i / 4), 0], [((i + 1) / 4 - 0.5) * SPAN, sag((i + 1) / 4), 0]], 0.09, { seg: 4 }) } })
  m.proto('float', [{ far: 45, build: build(0) }, { far: 220, build: build(1) }, { far: 1100, build: build(2) }], { shadow: 1 })
  m.proto('raft', [{ far: 60, build: build(0, false) }, { far: 300, build: build(1, false) }], { shadow: 1 })
  // Bare chain going down to the bed where ships pass.
  m.proto('chain', [{ far: 60, build: (g) => { g.use(M.iron, 0x5e4a3c, 0.85); links(g, 15, () => 0, 14, 0.055) } }, { far: 300, build: (g) => { g.use(M.iron, 0x5e4a3c, 0.85); links(g, 8, () => 0, 6, 0.05) } }], { shadow: 1 })
}

/** Chain of iron links along points [x, z, y]. */
function links(g, way) {
  let i = 0
  const len = way.slice(1).map((b, k) => hypot(b[0] - way[k][0], b[1] - way[k][1], b[2] - way[k][2])), total = len.reduce((a, b) => a + b, 0), n = Math.round(total / 0.5)
  for (let k = 0, at = 0, s = 0; k < n; k++) {
    const d = ((k + 0.5) / n) * total
    while (d > at + len[s] && s < len.length - 1) at += len[s++]
    const a = way[s], b = way[s + 1], u = (d - at) / len[s], t = [0, 1, 2].map((c) => (b[c] - a[c]) / len[s]), flat = i++ % 2
    g.at(lerp(a[0], b[0], u), lerp(a[2], b[2], u), lerp(a[1], b[1], u), Math.atan2(t[0], t[1]), () => g.tube(Array.from({ length: 14 }, (_, q) => { const f = (2 * PI * q) / 14; return flat ? [sin(f) * 0.17, 0, cos(f) * 0.32] : [0, sin(f) * 0.17, cos(f) * 0.32] }), 0.055, { seg: 6, closed: true }), { pitch: -Math.asin(t[2]) })
  }
}

export default function build(m, site) {
  const c = cos(site.yaw), n = sin(site.yaw), sea = -site.y, H = ground(), here = (x, z) => H(site.x + x * c + z * n, site.z - x * n + z * c) - site.y
  const local = ([x, z]) => [(x - site.x) * c - (z - site.z) * n, (x - site.x) * n + (z - site.z) * c]
  floats(m, sea)
  const A = local([100, -872]), B = [11 + 9.6 + SPAN / 2, PORT.z], len = hypot(B[0] - A[0], B[1] - A[1]), N = Math.round(len / SPAN), rnd = random(8)
  const span = (i) => {
    const u = (i + 0.5) / N, bow = 13 * 4 * u * (1 - u), dx = (B[0] - A[0]) / len, dz = (B[1] - A[1]) / len, slope = Math.atan((13 * 4 * (1 - 2 * u)) / len)
    return { x: lerp(A[0], B[0], u) - dz * bow, z: lerp(A[1], B[1], u) + dx * bow, yaw: Math.atan2(-dz, dx) - slope, w: (u - 0.27) * len }
  }
  // The floats end where the water gets too shallow to carry them; from there the chain lies on the beach.
  let last = N - 1
  while (last > 4 && here(span(last).x, span(last).z) > sea - 0.5) last--
  const shoreEnd = (() => { const o = span(last + 1), x = o.x - (cos(o.yaw) * SPAN) / 2, z = o.z + (sin(o.yaw) * SPAN) / 2; return [x, z, max(here(x, z) + 0.3, sea) + 0.6] })()
  const body = (L) => (g) => {
    mass(g, LOW, L, 3, lowHoles)
    mass(g, KEEP, L, 9, keepHoles)
    // Quay in front of the keep, where the chain comes ashore
    g.use(M.paving, 0xd6ccbb).quad([11, QY - 0.012, 2.3], [18.3, QY - 0.012, 2.3], [18.3, QY - 0.012, -23.3], [11, QY - 0.012, -23.3]).quad([11, QY, 3], [6, QY - 0.9, 9], [16, QY - 0.9, 9], [19, QY, 3])
    g.at(0, sea, 0, 0, () => {
      wallFace(g, [19, 3], [19, -24], 1, 0, -3.5, QY - sea, L, 71)
      wallFace(g, [11, 3], [18.9, 3], 0, 1, -3.5, QY - sea, L, 72)
      wallFace(g, [18.9, -24], [0, -24], 0, -1, -3.5, QY - sea, L, 73)
    })
    g.use(M.paving, 0xd6ccbb).quad([0, QY - 0.012, -20], [11, QY - 0.012, -20], [11, QY - 0.012, -23.3], [0, QY - 0.012, -23.3])
  }
  m.part('castle-near', { far: 90 }, body(0))
  m.part('castle-mid', { near: 90, far: 420 }, body(1))
  m.part('castle-far', { near: 420 }, body(2))
  m.part('details', { far: 170 }, (g) => {
    // Gate on the land side
    g.at(LOW.x0, -0.35, 6, -PI / 2, () => { g.at(0, 0, -0.55, 0, () => P.doors(g, 2.9, 3.2, { open: 0, mat: M.planks, tint: 0x8d775c })); g.use(M.marble, 0xece4d6).box(-1.65, 0, 0.06, 0.32, 3.2, 0.34, { bevel: 0.02 }).box(1.65, 0, 0.06, 0.32, 3.2, 0.34, { bevel: 0.02 }); g.at(0, 5.6, 0.03, 0, () => P.cross(g, 1.1, { mat: M.marble, tint: 0xeee7da, t: 0.08 })) })
    // Opening for the chain: iron grating and the bollard stone the chain runs over
    g.at(11, 0, PORT.z, PI / 2, () => {
      g.use(M.iron, 0x5a4636)
      for (const x of [-1.2, -0.6, 0.6, 1.2]) g.box(x, PORT.y, -0.7, 0.07, 3.6, 0.07)
      for (const y of [0.6, 1.7, 2.6]) g.box(0, y, -0.7, 3.1, 0.07, 0.05)
      // Two worn blocks with the chain in a groove between them, brown from its rust
      for (const e of [-1, 1]) g.use(M.limestone, e < 0 ? 0xbdb6a7 : 0xaea797).box(e * 0.62, QY - 0.05, 4.6, 0.66, 0.92, 1.5 + e * 0.08, { bevel: 0.07 })
      g.use(M.limestone, 0x9a7a5c, 0.95).box(0, QY - 0.05, 4.6, 0.62, 0.72, 1.42, { bevel: 0.05 })
    })
    // The chain: out of the vault, over the stone, down the quay and over the beach to the last float
    g.use(M.iron, 0x5e4a3c, 0.85)
    const X = (d) => [11 + d, PORT.z], E = shoreEnd, way = [[...X(-0.6), 0.75], [...X(1.4), 0.6], [...X(3.9), QY + 0.8], [...X(5.3), QY + 0.8], [...X(7.2), QY + 0.12], [...X(8.0), QY + 0.1], [...X(8.28), QY - 0.12], [...X(8.5), here(19.5, PORT.z) + 0.35]]
    for (let i = 1; i <= 14; i++) { const u = i / 14, x = lerp(19.8, E[0], u), z = lerp(PORT.z, E[1], u) + 0.42 * sin(u * 9) * (1 - u) * u * 3; way.push([x, z, i > 12 ? lerp(max(here(x, z), sea - 0.6) + 0.08, E[2], (i - 12) / 2) : here(x, z) + 0.06]) }
    links(g, way)
    // Windlass on the quay
    g.at(14.6, QY - 0.03, -5.2, PI / 2, () => {
      g.use(M.timber, 0x927c62)
      for (const x of [-1.5, 1.5]) g.box(x, 0, 0, 0.3, 1.5, 0.45, { bevel: 0.03 }) && beam(g, [x, 0, -0.95], [x, 0, 0.95], 0.36, 0.24, { bevel: 0.03 })
      g.at(-1.7, 1.15, 0, () => log(g, 0, 0, 0, 0.27, 3.4, { seg: 18 }), { roll: -PI / 2 })
      for (const x of [-0.9, 0.9]) for (let k = 0; k < 4; k++) g.at(x, 1.15, 0, () => g.box(0, 0.2, 0, 0.09, 1.0, 0.09, { bevel: 0.01 }), { pitch: 0.4 + (k * PI) / 2 })
      // Three layers of rope on the drum, its end leading to the stone where the chain runs out
      g.use(M.reed, 0xa88c60)
      for (let q = 0; q < 2; q++) g.tube(Array.from({ length: 13 * 12 - q * 40 }, (_, k) => { const a = (k * PI) / 6, R0 = 0.297 + q * 0.05; return [-0.42 + q * 0.12 + (k / 12) * 0.058, 1.15 + R0 * sin(a), R0 * cos(a)] }), 0.028, { seg: 5 })
      g.tube([[0.2, 1.47, 0], [1.4, 1.2, 0.35], [3.4, 0.62, 0.8], [6.3, 0.72, 1.0], [7.4, 0.86, 1.0]], 0.028, { seg: 5 })
    })
  })
  // ------------------------------------------------ chain
  for (let i = 0; i <= last; i++) {
    const { x, z, yaw, w } = span(i)
    // The fairway: 58 m near the city, where the slack chain lies deep enough for ships.
    if (abs(w) < 29) { if (abs(w) > 22) m.instance('chain', x, sea - 0.4 - (29 - abs(w)) * 0.22, z, yaw); continue }
    m.instance('float', x, (rnd() - 0.5) * 0.08, z, yaw + (rnd() - 0.5) * 0.05, { pitch: (rnd() - 0.5) * 0.06 })
  }
  { const o = span(last + 1); m.instance('raft', o.x, shoreEnd[2] - 0.66 - sea, o.z, o.yaw, { pitch: 0.05, roll: 0.04 }) } // the last float has run aground
  // Pier at the Tower of Eugenius that carries the city end.
  const E = local([100, -870.5]), face1 = Math.atan2(B[0] - A[0], B[1] - A[1])
  m.part('eugenius', { far: 900 }, (g) => g.at(E[0], sea, E[1], face1, () => {
    for (const [x, z, a, l] of [[-2.2, 2.4, 0, 4.4], [2.2, 2.4, PI / 2, 5], [-2.2, -2.6, -PI / 2, 5]]) g.at(x, 0, z, a, () => blocks(g, l, -4, 2.3, { L: 0, seed: 90 + l, tints: GREY, foot: 0, soil: 2.4 }))
    g.use(M.paving, 0xd6ccbb).quad([-2.2, 2.3, 2.4], [2.2, 2.3, 2.4], [2.2, 2.3, -2.6], [-2.2, 2.3, -2.6])
    g.use(M.marble, 0xcfc6b6).box(0, 2.3, 1.2, 1.5, 0.8, 1.3, { bevel: 0.06 })
    g.use(M.iron, 0x5e4a3c, 0.85).tube([[0, 2.9, -2.4], [0, 3.15, 1.2], [0, 2.4, 2.7], [0, 0.6, 4.6]], 0.13, { seg: 8 })
  }))
  // ------------------------------------------------ old enclosure of the suburb
  suburb(m, local, H, site)
  riprap(m)
  for (let i = 0; i < 6; i++) { const z = 23.5 + i * 5.6; let x = 8; while (x < 40 && here(x, z) > sea + 0.3) x += 0.5; if (x < 40 && x > 12 && z > 14) m.instance('riprap' + (i % 3), x, sea + 0.25, z, PI / 2) }
  m.collide((g) => {
    for (const q of [LOW, KEEP]) g.box((q.x0 + q.x1) / 2, -4, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.top + 6, q.z1 - q.z0)
    g.box(15, sea - 3, -10.5, 8, QY - sea + 3, 27)
    g.box(5.5, sea - 3, -22, 11, QY - sea + 3, 4)
    g.quad([11, QY, 3], [6, QY - 0.9, 9], [16, QY - 0.9, 9], [19, QY, 3])
    g.box(15.6, QY, PORT.z, 1.5, 0.75, 1.7)
    g.box(14.6, QY, -5.2, 1.9, 1.5, 3.4)
    g.at(E[0], sea, E[1], face1, () => g.box(0, -4, -0.1, 4.4, 6.3, 5))
  })
  m.stop('kastellion', { title: 'Kastellion of Galata', x: 17.2, y: QY + 0.02, z: 1.2, yaw: 0.1, pitch: 0.1, note: 'From this castle the great iron chain ran to the Tower of Eugenius in the city. Wooden floats kept its links at the surface. It is first recorded in the Arab siege of 717.' })
  m.zone('Kastellion of Galata', [[-16, -26], [22, -26], [22, 26], [-16, 26]])
  tidy(m)
}
/**
 * What was left of the enclosure of Sykai (Justinianopolis) about 1000. Justinian rebuilt its walls and theatre in 528 (Malalas 18.4, Chronicon
 * Paschale); after the sieges of 626 and 717 only the castle is mentioned, and the Genoese later walled a different area. That the old wall was
 * by then a broken quarry of stone is conjecture, and so is every stretch that stands here.
 */
function suburb(m, local, H, site) {
  const ring = geo().walls.galata.line ?? geo().walls.galata, LEN = 11, T = 2.1, rnd = random(528), FAR = [60, 260, 1500]
  const proto = (name, build) => m.proto(name, FAR.map((far, L) => ({ far, build: (g) => build(g, L) })), { shadow: 1 })
  const TALL = [{ h: 5.6, low: 0.45, facing: 0.5, seed: 12 }, { h: 4.4, low: 0.3, facing: 0.4, seed: 29 }, { h: 6.4, low: 0.25, facing: 0.55, seed: 44 }], LOW = [{ h: 2, low: 0.25, facing: 0.35, seed: 64 }, { h: 1.3, low: 0.3, facing: 0.3, seed: 75 }]
  TALL.forEach((o, i) => proto('gr-tall' + i, (g, L) => ruin(g, L, { ...o, t: T })))
  LOW.forEach((o, i) => proto('gr-low' + i, (g, L) => ruin(g, L, { ...o, t: T })))
  // Three broken sides of a square tower, open towards the suburb. Local +Z outwards.
  proto('gr-stub', (g, L) => { g.at(0, 0, 5.6, 0, () => ruin(g, L, { len: 7.4, h: 7.2, low: 0.4, t: 1.3, seed: 86 })); for (const s of [-1, 1]) g.at(s * 3.05, 0, 2.9, PI / 2, () => ruin(g, L, { len: 4.8, h: 6, low: 0.4, t: 1.2, seed: 93 + s })) })
  for (let i = 0; i < 2; i++) proto('gr-heap' + i, (g, L) => heap(g, L, 8 + i * 6))
  plants(m, { far: 60 })

  // Nothing stands near a street, the castle and its yard, or the jetties of the shore (harbours.js).
  const clear = [[-548, -1530, 26], [-452, -1528, 20]], mid = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0])
  for (const s of geo().streets) for (let i = 1; i < s.points.length; i++) { const [a, b] = [s.points[i - 1], s.points[i]]; if (b[1] < -1400 && b[0] < 0 && b[0] > -1100) for (let k = 0; k <= 4; k++) clear.push([lerp(a[0], b[0], k / 4), lerp(a[1], b[1], k / 4), (s.width ?? 6) / 2 + 4]) }
  const h = ([x, z]) => H(x, z) - site.y, solids = [], tints = [0xffffff, 0xf4ecdd, 0xe9dfcd]
  let c = 0
  for (let e = 0; e + 1 < ring.length; e++) {
    const A = ring[e], B = ring[e + 1], l = hypot(B[0] - A[0], B[1] - A[1]), n = max(1, Math.round(l / LEN))
    if (l < 1) continue
    const d = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], out = (A[0] + B[0] - 2 * mid[0]) * -d[1] + (A[1] + B[1] - 2 * mid[1]) * d[0] > 0 ? [-d[1], d[0]] : [d[1], -d[0]]
    for (let i = 0; i < n; i++, c++) {
      const at = (t, o = 0) => [lerp(A[0], B[0], (i + t) / n) + out[0] * o, lerp(A[1], B[1], (i + t) / n) + out[1] * o], [w0, w1] = [at(0), at(1)], p = local(w0), q = local(w1), low = min(H(...w0), H(...w1))
      if (low < 0.9 || clear.some(([x, z, r]) => [0, 0.25, 0.5, 0.75, 1].some((t) => { const o = at(t); return hypot(o[0] - x, o[1] - z) < r }))) continue
      if ([p, q].some(([x, z]) => x > -30 && x < 34 && z > -40 && z < 40)) continue
      // Down by the water the stones were carried off first.
      const k = 0.42 * n1(c * 0.19, 6) + 0.58 * n1(c * 0.62, 11) - (low < 5 ? 0.07 : 0), ya = h(w0), yb = h(w1), L = hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L, sx = L / LEN, slope = (yb - ya) / LEN, flip = rnd.chance(0.5) ? -1 : 1
      const place = (name) => m.protos.get(name).instances.push({ m: [flip * dx * sx, 0, -flip * dz, (p[0] + q[0]) / 2, flip * slope, 1, 0, (ya + yb) / 2, flip * dz * sx, 0, flip * dx, (p[1] + q[1]) / 2], tint: rnd.pick(tints) })
      const spot = (t, o) => { const w = at(t, o), v = local(w); return [v[0], h(w), v[1]] }, along = Math.atan2(-dz, dx)
      if (k > 0.57) { const j = rnd.int(3); place('gr-tall' + j); solids.push([p, q, ya, yb, TALL[j].h * 0.72, T]) } else if (k > 0.46) { const j = rnd.int(2); place('gr-low' + j); solids.push([p, q, ya, yb, LOW[j].h * 0.8, T]) }
      if (k > 0.58 && c % 3 === 0) { const v = local(at(0.5, 0.8)), f = local(at(0.5, 6)), y = min(h(at(0.5, 1)), h(at(0.5, 6))) + 0.1; m.instance('gr-stub', v[0], y, v[1], Math.atan2(f[0] - v[0], f[1] - v[1])); solids.push([local(at(0.17, 6.4)), local(at(0.83, 6.4)), y, y, 4.6, 1.4]) }
      if (k > 0.4 && k < 0.7) for (const o of rnd.chance(0.5) ? [2.3] : [-2.2, 2.6]) if (rnd.chance(0.65)) { const v = spot(rnd(), o); m.instance('gr-heap' + rnd.int(2), v[0], v[1] - 0.08, v[2], along + rnd.range(-0.5, 0.5), { scale: rnd.range(0.65, 1.1) }) }
      if (k < 0.4) continue
      for (let j = 0; j < 11; j++) { const v = spot(rnd(), (rnd.chance(0.5) ? 1 : -1) * rnd.range(1.1, 3.2)); m.instance(rnd.chance(0.6) ? 'tuft-dry' : 'tuft-green', v[0], v[1] - 0.02, v[2], rnd() * 6, { scale: rnd.range(0.7, 1.5) }) }
      for (let j = 0; j < 2; j++) if (rnd.chance(0.55)) { const v = spot(rnd(), (rnd.chance(0.5) ? 1 : -1) * rnd.range(1.3, 2.4)); m.instance('shrub', v[0], v[1] + 0.1, v[2], rnd() * 6, { scale: rnd.range(1.3, 2.8) }) }
      if (k > 0.6) for (const f of [1, -1]) if (rnd.chance(0.6)) { const v = spot(rnd.range(0.15, 0.85), f * (T / 2 + 0.03)), o = local(at(0.5, f * 9)), z = local(at(0.5, 0)); m.instance('ivy', v[0], v[1] - 0.1, v[2], Math.atan2(o[0] - z[0], o[1] - z[1]), { scale: rnd.range(0.9, 1.5) }) }
    }
  }
  m.collide((g) => solids.forEach(([a, b, ya, yb, up, t]) => {
    const l = hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * (t / 2), nz = ((b[0] - a[0]) / l) * (t / 2), v = (p, s, y) => [p[0] + s * nx, y, p[1] + s * nz]
    for (const s of [1, -1]) g.quad(v(a, s, ya - 1), v(b, s, yb - 1), v(b, s, yb + up), v(a, s, ya + up))
    g.quad(v(a, 1, ya + up), v(b, 1, yb + up), v(b, -1, yb + up), v(a, -1, ya + up))
    for (const [p, y] of [[a, ya], [b, yb]]) g.quad(v(p, 1, y - 1), v(p, -1, y - 1), v(p, -1, y + up), v(p, 1, y + up))
  }))
}
