// Palace of Blachernae before the Komnenoi: three reception halls of the 5th–6th century on a walled terrace above the shrine, with an open gallery towards the Golden Horn.
import { PI, max } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as Y from './churches/court.js'
import { rotunda } from './churches/round.js'
import { Local } from './palace/lib.js'
import { hang, wallFields } from './palace/murals.js'
import { BLUE, CRIMSON, GREEN, PURPLE, carpet, furnish, velum } from './palace/court.js'
const { M, P, put } = L
const WALL = [M.bands, 0xf4e7d5], BRICK = [M.brick, 0xf2dfcf], INNER = [M.plaster, 0xfaf0de]
const win = (x, y, w = 1, h = 1.5) => ({ x, y, w, h, arch: 1 })

export default function build(m) {
  L.column(m, 'bp-col', { h: 3.3, r: 0.23, shaft: M.proconnesian, kind: 'byzantine', impost: 0.2 })
  terrace(m)
  hall(m, { id: 'anastasius', x0: -41, x1: -13, z0: -14, z1: -1.5, n: 7, enter: true })
  hall(m, { id: 'danubius', x0: 13, x1: 41, z0: -14, z1: -2.5, n: 7 })
  // Octagonal hall between them.
  const o = rotunda(m, { id: 'okeanos', r: 4.3, n: 8, a: 2.2, h: 3.7, columns: [M.verde, M.giallo], wall: BRICK, inner: INNER, vault: [M.mosaic, 0x9fbcc4], reveal: [M.marble, 0xeee6d7], paint: null, centre: 'spring', apse: 0, doorSide: 0, roof: [M.rooftile, 0xffffff], lamps: 1.4, drum: { cross: 0 } })
  const f = L.frame(m, { z: -5.2, tag: 'okeanos-' })
  L.shell(f, 'shell', {}, o.shell)
  f.part('inside', { interior: true }, o.inside)
  f.part('things', { interior: true }, o.furnish)
  f.part('sky', { near: 1400 }, o.sky)
  f.volume(...o.box, 0.6)
  Y.stoa(m, 'gallery-w', { side: 'e', X: -18.6, a: -41, b: -9.5, d: 4.6, h: 3.3, col: 'bp-col', wall: BRICK, bay: 3.2 })
  Y.stoa(m, 'gallery-e', { side: 'e', X: -18.6, a: 9.5, b: 41, d: 4.6, h: 3.3, col: 'bp-col', wall: BRICK, bay: 3.2 })
  court(m)
  m.zone('Palace of Blachernae', [[-46, -24.5], [46, -24.5], [46, 24.5], [-46, 24.5]])
  m.stop('terrace', { title: 'Blachernae palace, the terrace', x: 3.5, y: 0, z: -21, yaw: -0.5, pitch: 0.0, note: 'Emperors stayed here when they came to the shrine below. The great palace of the Komnenoi was built later on the same hill.' })
  m.stop('court', { title: 'Blachernae palace, the court', x: 4, y: 0, z: 18, yaw: -0.16, pitch: 0.08, note: 'Three halls are named in the sources: Anastasiakos, Okeanos and Danoubios. Nothing of them has been found, so their shape and place are guesses.' })
  m.stop('hall', { title: 'Hall of Anastasius', x: -15.6, y: 0, z: -7.6, yaw: -PI / 2, pitch: 0.06, note: 'Emperor Anastasius added this hall around 500. The furnishing is modelled on descriptions of other palace halls.' })
}
/** Terrace with its retaining wall on arches. */
function terrace(m) {
  const X = 45, z0 = -23.4, z1 = 23.6, b = -7.5
  L.shell(m, 'terrace-wall', {}, (g) => {
    for (const [s, q, a, c] of [['e', z0, -X, X], ['n', -X, z0, z1], ['s', X, z0, z1]]) L.face(g, s, q, a, c, (l) => {
      const n = max(1, Math.round(l / 5.6)), w = l / n
      g.use(...WALL)
      L.facade(m, g, { len: l, y: b, h: -b + 0.02, t: 1.1, mats: { back: WALL }, bays: Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * w, w: w - 1.7, y: b, h: -b - 1.1 - (w - 1.7) / 2, steps: 1, windows: [] })) })
      const f = g.solid
      g.solid = false
      g.use(M.marble, 0xdfd5c3).sweep(P.prof('string', 0.3), [[0, 0], [l, 0]], { y: -0.28, caps: false })
      g.solid = f
      if (s === 'e') g.at(0, 0, -0.25, () => { for (let i = 0; i < n; i++) { g.use(...WALL).box((i + 0.5) * w, 0, 0, w - 0.02, 0.92, 0.42, { bevel: 0 }); g.use(M.marble, 0xe6dccb).box((i + 0.5) * w, 0.92, 0, w, 0.12, 0.56, { bevel: 0.015 }) } })
    })
  })
  m.part('ground', { solid: true, far: 1500 }, (g) => { g.use(M.paving, 0xeadfcd).quad([-X, -0.02, 23.6], [X, -0.02, 23.6], [X, -0.02, z0], [-X, -0.02, z0]) })
}
/** Two-storey hall of n bays, long axis along x, doors to the gallery (−Z) and to the court (+Z). */
function hall(m, { id, x0, x1, z0, z1, n, enter = false }) {
  const h = 8.4, t = 0.75, G = 5.4, w = (x1 - x0) / n, mid = (n - 1) / 2
  const far = { far: 120, plain: 320, coarse: false }
  const bay = L.piece(m, 'bp-bay', far, (g) => {
    g.use(...BRICK)
    L.facade(m, g, { len: w, y: G, h: h - G, t, mats: { back: INNER }, bays: [{ x: w / 2, w: w - 0.9, y: G + 0.4, h: 0.9, steps: 2, windows: [win(w / 2 - 0.6, G + 0.7, 0.72, 1.0), win(w / 2 + 0.6, G + 0.7, 0.72, 1.0)] }] })
  })
  const low = L.piece(m, 'bp-low', far, (g) => { g.use(...WALL); L.facade(m, g, { len: w, y: 0, h: G, t, mats: { back: INNER }, bays: [{ x: w / 2, w: w - 0.9, y: 0.5, h: G - 0.9 - (w - 0.9) / 2, steps: 2, windows: [win(w / 2, 1.6, 1.2, 1.7)] }] }) })
  const open = L.piece(m, `bp-open-${enter}`, far, (g) => { const d = { x: w / 2, y: 0, w: 1.6, h: 3 }; g.use(...WALL); L.facade(m, g, { len: w, y: 0, h: G, t, openings: [d], mats: { back: INNER } }); g.at(d.x, 0, 0, () => { L.doorframe(g, d.w, d.h, { depth: t }); L.leaves(m, g, d.w, d.h, -t * 0.55, enter ? 1.35 : 0) }) })
  L.shell(m, `${id}-walls`, {}, (g) => {
    const long = (s) => L.face(g, s, s === 'e' ? z0 : z1, x0, x1, (l) => {
      for (let i = 0; i < n; i++) { put(m, g, bay, i * w); put(m, g, i === mid || (s === 'e' && (i === 1 || i === n - 2)) ? open : low, i * w) }
      const q = g.solid
      g.solid = false
      if (g.level) { g.use(...WALL).wall(l, 0, h, t, [], { mats: { back: INNER } }); for (let i = 0; i < n; i++) L.darkWindows(g, [win((i + 0.5) * w, G + 0.7, 1.9, 1), ...(i !== mid ? [win((i + 0.5) * w, 1.6, 1.2, 1.7)] : [])]) }
      L.eaves(m, g, [[0, 0], [l, 0]], h - 0.34, { rows: 2 })
      g.solid = q
    })
    long('e')
    long('w')
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? x1 : x0, z0, z1, (l) => { g.use(...WALL); L.facade(m, g, { len: l, y: 0, h: 0, t, topline: [[0, h], [l / 2, h + 2.6], [l, h]], mats: { back: INNER }, bays: [0.22, 0.5, 0.78].map((k) => ({ x: k * l, w: 2.7, y: 0.5, h: 5.6 + (k === 0.5 ? 1 : 0), steps: 2, windows: [win(k * l, 1.8, 1.2, 1.8), win(k * l, G + 0.2, 1.1, 1.2 + (k === 0.5 ? 0.6 : 0))] })) }) })
    if (g.level !== 2) g.use(M.planks, 0xb4946f).quad([x0, h - 0.06, z0], [x1, h - 0.06, z0], [x1, h - 0.06, z1], [x0, h - 0.06, z1])
  })
  L.roofOver(m, `${id}-roof`, 'x', x0, z0, x1, z1, h, 2.6)
  if (!enter) return
  const a = x0 + t, b = x1 - t, c = z0 + t, d = z1 - t, zc = (c + d) / 2, xc = (x0 + x1) / 2
  P.polykandelon(m, 'bp-ring', { r: 0.85, n: 12, drop: h - 4 })
  L.slimColumn(m, 'bp-couch', { h: 2.6, r: 0.09, shaft: M.porphyry, cap: 0.26, interior: true })
  m.part(`${id}-in`, { interior: true }, (g) => {
    g.collidable(() => g.use(M.marblefloor, 0xe4dac9).quad([a, 0.0, d], [b, 0.0, d], [b, 0.0, c], [a, 0.0, c]))
    L.slabFloor(g, a, c, b, d, 0.006, { a: 1.7, b: 1 })
    for (let i = -1; i <= 1; i++) L.opusField(g, xc + i * 7.6 - 3.1, zc - 3.1, xc + i * 7.6 + 3.1, zc + 3.1, 0.01)
    const rows = [{ h: 1.6, w: 1.05, mats: [M.proconnesian, M.verde, M.rosso, M.proconnesian] }]
    for (const [s, X, p, q, holes] of [['s', a, c, d, []], ['n', b, c, d, []], ['e', d, a, b, [mid]], ['w', c, a, b, [mid, 1, n - 2]]]) L.face(g, s, X, p, q, (l) => {
      const at = (i) => { const x = (s === 'e' ? n - 1 - i : i) * w + w / 2 - t; return { x0: x - 1.12, x1: x + 1.12, y0: 0, y1: 2 } }
      const wins = s === 'e' || s === 'w' ? Array.from({ length: n }, (_, i) => i).filter((i) => !holes.includes(i)).map((i) => { const x = (s === 'e' ? n - 1 - i : i) * w + w / 2 - t; return { x0: x - 0.62, x1: x + 0.62, y0: 1.58, y1: 2 } }) : []
      L.revet(g, l, 0, 1.98, [...holes.map(at), ...wins], { seed: 4, rows })
    })
    g.use(M.timber, 0xd8bd9c)
    for (let i = 0; i <= 20; i++) g.box(a + 0.3 + (i * (b - a - 0.6)) / 20, h - 0.4, zc, 0.22, 0.32, d - c, { bevel: 0 })
    // Throne under a canopy at the far end, benches along the wall.
    g.at(a + 1.4, 0, zc, PI / 2, () => {
      g.collidable(() => g.use(M.marble, 0xeae1d1).box(0, 0, 0.1, 4.4, 0.17, 2.6, { bevel: 0.02 }).use(M.porphyry).box(0, 0.17, -0.1, 3.2, 0.17, 2, { bevel: 0.02 }))
      for (const x of [-1.35, 1.35]) for (const z of [-0.95, 0.75]) put(m, g, 'bp-couch', x, 0.34, z)
      g.use(M.gilt, 0xe0c08a).box(0, 2.94, -0.1, 3.0, 0.2, 2.0, { bevel: 0.02 })
      g.use(M.cloth, 0x7d2f4d).box(0, 3.14, -0.1, 2.8, 0.1, 1.8, { bevel: 0.03 })
      g.at(0, 0.34, -1.02, () => velum(g, -1.32, 1.32, 2.52, { tint: PURPLE, back: false, rod: false, spots: 5 }))
    })
    for (const x of [-9, 0, 9]) { put(m, g, 'bp-ring', xc + x, 3.7, zc); L.lampAt(m, g, xc + x, 3.8, zc, 6) }
    g.collider(() => g.quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]))
  })
  // Furniture and painted walls: conjecture after the halls of the Great Palace.
  const A = new Local(m, 'bph'), out = { near: 13, far: 60 }
  furnish(A, 'throne', a + 1.35, 0.34, zc, PI / 2, { ...out, cloth: PURPLE })
  for (const q of [-1, 1]) {
    furnish(A, 'candelabrum', a + 3.3, 0.17, zc + q * 1.8, 0, out), furnish(A, 'standard', a + 0.5, 0, zc + q * 2.75, PI / 2, { ...out, h: 3.6 }), furnish(A, 'faldstool', a + 4.6, 0, zc + q * 2.9, PI / 2 + q * 0.5, { ...out, cloth: CRIMSON })
    furnish(A, 'brazier', xc + q * 4.6, 0, zc, 0, out), furnish(A, 'candelabrum', b - 0.9, 0, zc + q * 4.6, 0, out)
  }
  for (const [x, z, yaw, cloth] of [[xc - 5.9, d - 0.4, PI, BLUE], [xc + 5.9, d - 0.4, PI, BLUE], [xc - 4, c + 0.4, 0, BLUE], [xc + 4, c + 0.4, 0, BLUE]]) furnish(A, 'settle', x, 0, z, yaw, { ...out, cloth })
  furnish(A, 'chest', b - 0.5, 0, zc, -PI / 2, out)
  m.part(`${id}-carpets`, { interior: true, shadow: false }, (g) => { for (const x of [a + 6.2, xc + 2.4]) g.at(x, 0.012, zc, PI / 2, () => carpet(g, 1.9, 5.4, { lod: 1, field: x < xc ? 0x7c2230 : 0x2c3f66, other: x < xc ? 0x2c3f66 : 0x8a5a2a })) })
  // Fields between the windows, a frieze above them, garlands under the upper windows.
  const seen = [], W0 = x0 + w / 2, L6 = (n - 1) * w, win0 = (k, holes) => ({ a: k * w - 0.95, b: k * w + 0.95, y: 0, h: holes ? 3.6 : 4.1 }), frames = [
    [W0, c, 0, L6, w, [0, 1, 2, 3, 4, 5, 6].map((k) => win0(k, 0)), ['basket', 'urn', 'wreath']],
    [W0 + L6, d, PI, L6, w, [0, 1, 2, 3, 4, 5, 6].map((k) => win0(k, 0)), ['urn', 'wreath', 'basket']],
    [a, z0 + (z1 - z0) * 0.78, PI / 2, (z1 - z0) * 0.56, (z1 - z0) * 0.28, [], ['urn']],
    [b, z0 + (z1 - z0) * 0.22, -PI / 2, (z1 - z0) * 0.56, (z1 - z0) * 0.28, [], ['urn']]]
  m.part(`${id}-paint`, { interior: true, shadow: false }, (g) => frames.forEach(([x, z, yaw, len, bay, doors, pics], i) => g.at(x, 0, z, yaw, () => seen.push(wallFields(m, g, len, 5.2, { dado: false, y0: 2.3, gap: 1.12, bay, doors: doors.filter((q) => q.b > 0.2 && q.a < len - 0.2).map((q) => ({ ...q, a: Math.max(q.a, 0), b: Math.min(q.b, len), h: Math.min(q.h, 4.1) })), pics, high: i < 2, seed: i + 2 })))))
  frames.forEach(([x, z, yaw], i) => hang(A.sub('p' + i, x, 0, z, yaw), seen[i]))
  // Curtains inside the doors.
  for (const [lod, near, far] of [[2, 0, 50]]) m.part(`${id}-vela`, { near, far, interior: true }, (g) => { for (const [X, Z, yaw] of [[xc, d - 0.06, PI], [xc, c + 0.06, 0], [x0 + 1.5 * w, c + 0.06, 0], [x1 - 1.5 * w, c + 0.06, 0]]) g.at(X, 0, Z, yaw, () => { for (const q of [-1, 1]) velum(g, q * 1.12, q * 0.05, 2.95, { tint: X === xc ? PURPLE : GREEN, mode: 'tied', lod, back: false, seed: q + 3 }) }) })
  m.volume([x0 - 1.1, -1, -19.8], [x1 + 1.1, h + 3.4, z1 + 1.1], 0.7)
}
function court(m) {
  const X = 45
  Y.walls(m, 'court-wall', { x0: -X, z0: -3, x1: X, z1: 23.6, h: 3.6, t: 0.6, wall: WALL, skip: 'e', gates: { w: [{ x: X, w: 2.8, h: 2.85 }] } })
  const rub = [M.rubble, 0xefe1cc]
  m.part('cells', { far: 1000 }, (g) => { Y.cells(m, g, 'w', 23, -42, 9, rub, 4); Y.cells(m, g, 'w', 23, 14, 7, rub, 4) })
  L.house(m, 'kitchen', { x0: 33.5, x1: 44.3, z0: 3, z1: 14, h: 4.6, wall: rub, inner: [M.plaster, 0xd9cbb4], roof: 'z', open: { n: [{ x: 5.5, y: 0, w: 1.3, h: 2.2, leaf: 0 }, win(2.6, 1.7, 0.7, 0.9), win(8.4, 1.7, 0.7, 0.9)], e: [win(3, 1.8, 0.7, 0.9), win(7.6, 1.8, 0.7, 0.9)] } })
  L.house(m, 'guard', { x0: -44.3, x1: -36, z0: 2.5, z1: 14, h: 6.4, floors: [3.1], wall: WALL, inner: [M.plaster, 0xd9cbb4], roof: 'z', open: { s: [{ x: 5.7, y: 0, w: 1.2, h: 2.2, leaf: 0 }, win(2.4, 1.6, 0.7, 0.9), win(9, 1.6, 0.7, 0.9), win(2.4, 4.2, 0.8, 1), win(5.7, 4.2, 0.8, 1), win(9, 4.2, 0.8, 1)], e: [win(4, 4.2, 0.8, 1)], w: [win(4, 4.2, 0.8, 1)] } })
  m.part('court-things', { far: 260 }, (g) => {
    g.at(0, 0, 10.5, () => L.phiale(m, g, { r: 2.2, h: 3 }))
    for (const s of [-1, 1]) { Y.bed(g, s > 0 ? 7 : -18, 6, s > 0 ? 18 : -7, 9.4); Y.bed(g, s > 0 ? 7 : -18, 11.8, s > 0 ? 18 : -7, 15.2) }
    for (const x of [-30, -24, 24, 30]) g.collidable(() => g.use(M.marble, 0xe3d9c7).box(x, 0, -21.6, 2.4, 0.44, 0.5, { bevel: 0.03 }))
  })
  const A = new Local(m, 'bpc'), out = { interior: false, near: 13, far: 90 }
  furnish(A, 'armsRack', -35.6, 0, 5, PI / 2, out), furnish(A, 'armsRack', -35.6, 0, 11.6, PI / 2, out)
  furnish(A, 'jars', 32.6, 0, 5.2, -PI / 2, out), furnish(A, 'jars', 32.6, 0, 11.8, -PI / 2, out), furnish(A, 'wellhead', 29.4, 0, 12.6, 0, out)
  for (const q of [-1, 1]) furnish(A, 'drain', q * 5, 0, 10.6, 0, { ...out, far: 45, solid: false })
  m.extra('trees', [['cypress', -21, 4, 10], ['cypress', 21, 4, 11], ['cypress', -21, 17, 10], ['cypress', 21, 17, 9], ['orange', -30, 9, 4], ['orange', 28, 9, 4], ['laurel', -5.4, 17, 4], ['laurel', 5.4, 17, 4]])
  for (const s of [-1, 1]) { Y.grow(m, s > 0 ? 7 : -18, 6, s > 0 ? 18 : -7, 9.4); Y.grow(m, s > 0 ? 7 : -18, 11.8, s > 0 ? 18 : -7, 15.2) }
}
