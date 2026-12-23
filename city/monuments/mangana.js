// The Mangana: imperial house and arsenal below the old acropolis, about 1000. Closed off from the streets, seen best from the sea.
//
// Known: Basil I (867–886) built an imperial house here and gave it estates; the name comes from the store of war engines (mangana) that had
// stood on the spot. Demangel and Mamboury dug along the shore in 1921–23 (Le quartier des Manganes, 1939) and found long vaulted
// substructures with piers on the slope behind the sea wall. St George of the Mangana with its palace buildings came only under
// Constantine IX (1042–55) and is therefore left out.
// Conjecture: everything above the vaults. The seaward front follows the loggia of the Boukoleon, the arsenal common sense: stores, smithy,
// carpenters' shed and a machine under construction round a yard.
// Frame: +Z faces the sea, x along the shore, y = 0 the terrace. The ground falls by 7 m on the sea side and rises by 5 m behind.
import { PI, TAU, abs, cos, lerp, max, min, random, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as W from './churches/ruin.js'
import * as Y from './churches/court.js'
import { amphora, barrel } from './fabric/props.js'
import { beam as timber, chimney } from './fabric/parts.js'
import { groundOf } from './palace/ground.js'
import { Local } from './palace/lib.js'
import { hang, picture, wallFields } from './palace/murals.js'
import { BLUE, CRIMSON, furnish } from './palace/court.js'
const { M, P, put } = L

const WALL = [M.bands, 0xefe0cc], BRICK = [M.brick, 0xf0dac8], PLASTER = [M.plasterWorn, 0xf0dcc4], INNER = [M.plaster, 0xefe3cd], RUB = [M.rubble, 0xeedfca]
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
const land = groundOf('mangana')
const X = 52, FRONT = 29, BACK = -28.4, FOOT = 33.7, PITCH = 8
const way = (x) => max(land(max(-X, min(X, x)), FOOT), land(max(-X, min(X, x)), 32.05)) + 0.07 // paved way along the foot of the vaults, on the highest ground across it (the slope of the terrain begins at z = 32)

// The house by the sea: tower, loggia of two storeys, wing with a taller tower.
const S1 = 5.2, S2 = 11.2, S3 = 15.6, Z0 = 8, ZL = 23.4, ZS = 28
const TOWER = { x0: -13, x1: -4, z0: 15, z1: ZS, h: 17.6 }, LOGGIA = { x0: -4, x1: 36 }, WING = { x0: 36, x1: 51, z0: Z0, z1: ZS }, BELV = { x0: 38.5, x1: 48.5, z0: 17.5, z1: ZS, y: 17.2, h: 4.6 }

export default function build(m) {
  L.slimColumn(m, 'mg-col', { h: 3.4, r: 0.26, shaft: M.proconnesian, cap: 0.66, kind: 'byzantine' })
  L.slimColumn(m, 'mg-pier', { h: 2.9, r: 0.23, shaft: M.limestone, kind: 'impost', cap: 0.34 })
  L.slimColumn(m, 'mg-slim', { h: 2.5, r: 0.13, shaft: M.verde, cap: 0.3, kind: 'byzantine' })
  substructure(m)
  terrace(m)
  house(m)
  loggia(m)
  court(m)
  arsenal(m)
  garden(m)
  skyline(m)
  // Seats, laurels and painted pictures in the loggia; gear of the guard and the workmen in the yard.
  const A = new Local(m, 'mg'), out = { interior: false, near: 13, far: 90 }
  for (const [x, n] of [[4, 'urn'], [8.1, 'wreath'], [12, 'peacock'], [17.4, 'urn'], [22.6, 'urn'], [28, 'peacock'], [31.9, 'wreath'], [36, 'basket']]) if (x < 35.5) m.instance(picture(m, n), LOGGIA.x0 + x, 2.0, ZL + 0.018, 0)
  for (const [x, c] of [[-1.9, BLUE], [4.2, CRIMSON], [27.8, CRIMSON], [33.9, BLUE]]) furnish(A, 'settle', x, 0.014, ZL + 0.42, 0, { ...out, far: 60, cloth: c })
  for (const x of [-3.2, 13.6, 18.4, 35.2]) furnish(A, 'tub', x, 0.014, ZS - 1.0, 0, out)
  // painted fields on the court side of the wall between yard and house
  let places = []
  const CW = A.sub('cw', -13.49, 0, 7.8, PI / 2)
  CW.part('fields', { far: 90, shadow: false }, (g) => { places = wallFields(m, g, 35, 4.9, { bay: 5, seed: 4, high: false, pics: ['urn', 'basket', 'wreath'], doors: [{ a: 10.8, b: 14.8, y: 0, h: 4.6 }] }) })
  hang(CW, places)
  furnish(A, 'wellhead', 33.5, 0.012, -4.5, 0, out), furnish(A, 'jars', 42.9, 0.012, 2.6, -PI / 2, out)
  for (const [x, z, y] of [[-18.5, -3.4, -0.6], [-20.6, -4.4, -0.5]]) furnish(A, 'armsRack', x, 0, z, y, out)
  skylineTubs(m)
  m.hole([[-53.4, 22], [53.4, 22], [53.4, FOOT], [-53.4, FOOT]])
  m.volume([-14, -0.8, 7], [37, 12, 30.5], 0.9)
  m.zone('Palace of the Mangana', L.rect(-X, BACK, X, 30), -1)
  m.zone('Foot of the Mangana terrace', L.rect(-X, 21.5, X, 36), -11, -1.2)
  m.stop('arsenal', { title: 'Mangana, the arsenal', x: -40, y: 0, z: -2.5, yaw: -1.0, pitch: 0.02, note: 'The quarter was named after the war engines (mangana) stored here. Emperor Basil I added an imperial house in the 9th century.' })
  m.stop('loggia', { title: 'Mangana, the loggia', x: -1.5, y: 0, z: 25.4, yaw: 1.85, pitch: 0.02, note: 'Vaulted substructures were excavated on this slope in 1921–23. The palace above them is conjecture, modelled on other seaside palaces.' })
  m.stop('foot', { title: 'Mangana, foot of the terrace', x: -20, y: way(-20), z: 32.6, yaw: 0.75, pitch: 0.14, note: 'Vaults like these carried the palace terrace above the sea wall. Their number and size are estimated.' })
}

const skylineTubs = (m) => plant(m, [-3.2, 13.6, 18.4, 35.2].map((x) => ['laurel', x, ZS - 1.0, 2.3, 0.43]))
/** Dark room behind a grille, so that closed storeys need no inside. */
const dark = (g, list, z) => { const q = g.solid; g.solid = false; g.use(M.plaster, 0x2b221b); for (const o of list) { const w = o.w / 2 + 0.1, t = o.y + o.h + (o.arch ? w : 0.1); g.quad([o.x - w, o.y - 0.1, z], [o.x + w, o.y - 0.1, z], [o.x + w, t, z], [o.x - w, t, z]) } g.solid = q }
/** Trees for the engine: adds to the list, as Y.grow does (m.extra alone would replace it). */
const plant = (m, list) => m.extra('trees', [...(m.more.trees ?? []), ...list])
/** Baulk along its longest side, with the grain running that way. Same arguments as g.box. */
const baulk = (g, x, y, z, w, h, d) => { const c = y + h / 2; g.collider(() => g.box(x, y, z, w, h, d)); w > d ? timber(g, [x - w / 2, c, z], [x + w / 2, c, z], d, h) : timber(g, [x, c, z - d / 2], [x, c, z + d / 2], w, h); return g }
/** L.house with plain wooden doors. Doors carry leaf: angle of the leaves. */
function hut(m, name, o) {
  const plain = Object.fromEntries(Object.entries(o.open).map(([k, l]) => [k, l.map((q) => (q.y < 0.3 ? { ...q, leaf: false } : q))]))
  L.house(m, name, { ...o, open: plain })
  L.shell(m, name + '-doors', { far: 220, end: 221, solid: false }, (g) => { if (!g.level) for (const [k, l] of Object.entries(o.open)) L.face(g, k, { n: o.x0, s: o.x1, e: o.z0, w: o.z1 }[k], k === 'n' || k === 's' ? o.z0 : o.x0, k === 'n' || k === 's' ? o.z1 : o.x1, () => {
    for (const q of l) if (q.y < 0.3 && q.leaf !== undefined && q.leaf !== false) g.at(q.x, 0, 0, () => {
      L.leaves(m, g, q.w, q.h, -0.32, q.leaf, { tint: 0xa58a68 })
      if (!q.arch) return
      const f = g.solid; g.solid = false
      g.use(M.planks, 0xa58a68).shape(Array.from({ length: 13 }, (_, i) => [(q.w / 2) * cos((i / 12) * PI), q.h + (q.w / 2) * q.arch * sin((i / 12) * PI)]), [], (a, b) => [a, b, -0.36])
      timber(g.use(M.timber, 0xc9b090), [-q.w / 2, q.h + 0.05, -0.3], [q.w / 2, q.h + 0.05, -0.3], 0.16, 0.14)
      g.solid = f
    })
  }) })
}
/** Storeys of a wall seen from outside: rows [{ y, h, sill, w, wh, n | at, steps, two }], doors [{ x, w, h }] in the lowest one. */
function storeys(m, g, l, rows, { wall = WALL, t = 0.9, doors = [], back = INNER } = {}) {
  rows.forEach((r, k) => {
    const xs = r.at ?? Array.from({ length: r.n }, (_, i) => ((i + 0.5) * l) / r.n), free = xs.filter((x) => k || !doors.some((d) => abs(d.x - x) < d.w / 2 + r.w / 2 + 0.7))
    const wins = free.map((x) => win(x, r.sill, r.w, r.wh))
    g.use(...(r.wall ?? wall))
    L.facade(m, g, { len: l, y: r.y, h: r.h, t, openings: k ? [] : doors.map((d) => ({ x: d.x, y: r.y, w: d.w, h: d.h, arch: d.arch ?? 0 })), mats: { back, reveal: r.wall ?? wall }, bays: wins.map((o) => ({ x: o.x, w: o.w + (r.wide ?? 0.9), y: r.sill - 0.75, h: o.h + 0.75, steps: r.steps ?? 1, windows: [o] })) })
    if (!g.level) dark(g, wins, -t + 0.12)
    const q = g.solid
    g.solid = false
    if (k) g.use(M.marble, 0xd9cfbd).sweep(g.level === 2 ? [[0, 0], [0.18, 0.14], [0.18, 0.26]] : P.prof('string', 0.24, 0.22), [[0, 0], [l, 0]], { y: r.y - 0.12, caps: false })
    g.solid = q
  })
}
/** Block with four walls. sides: { n, s, e, w } → { rows, doors }. */
function block(m, g, R, h, sides, o = {}) {
  for (const s of ['n', 's', 'e', 'w']) {
    const q = sides[s]
    if (!q) continue
    const along = s === 'n' || s === 's'
    L.face(g, s, { n: R.x0, s: R.x1, e: R.z0, w: R.z1 }[s], along ? R.z0 : R.x0, along ? R.z1 : R.x1, (l) => {
      storeys(m, g, l, q.rows, { ...o, doors: q.doors?.(l) })
      const f = g.solid
      g.solid = false
      if (h) L.eaves(m, g, [[0, 0], [l, 0]], h - 0.34, { rows: 2 })
      g.solid = f
    })
  }
}
/** Hipped roof over a rectangle. */
function hip(m, name, { x0, z0, x1, z1 }, y, k = 0.42, tint = 0xf2e2d2) {
  const e = 0.42, a = x0 - e, b = x1 + e, c = z0 - e, d = z1 + e, w = min(b - a, d - c) / 2, t = y + w * k, u = y + 0.04
  const A = b - a > d - c ? [[a + w, t, (c + d) / 2], [b - w, t, (c + d) / 2]] : [[(a + b) / 2, t, c + w], [(a + b) / 2, t, d - w]]
  const long = b - a > d - c
  L.roof(m, name, long ? [
    [[a, u, d], [b, u, d], A[1], A[0]], [[b, u, c], [a, u, c], A[0], A[1]], [[b, u, d], [b, u, c], A[1], A[1]], [[a, u, c], [a, u, d], A[0], A[0]],
  ] : [
    [[b, u, d], [b, u, c], A[0], A[1]], [[a, u, c], [a, u, d], A[1], A[0]], [[a, u, d], [b, u, d], A[1], A[1]], [[b, u, c], [a, u, c], A[0], A[0]],
  ], { tint, far: 1500, ridges: [[A[0], A[1]], ...[[a, u, c], [b, u, c], [b, u, d], [a, u, d]].map((p) => [p, Math.hypot(p[0] - A[0][0], p[2] - A[0][2]) < Math.hypot(p[0] - A[1][0], p[2] - A[1][2]) ? A[0] : A[1]])] })
}

function substructure(m) {
  const n = 13, xc = (i) => -X + (i + 0.5) * PITCH, shut = { 2: 1, 5: 1, 6: 1, 9: 1, 11: 1 }, spring = -3.0, D = 7
  L.shell(m, 'vaults', { far: 320, end: 1500 }, (g) => {
    // Front with an arch to every bay, buttresses between them.
    const list = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * PITCH, y: -9, w: 5.2, h: 9 + spring, arch: 0.8 }))
    L.face(g, 'w', FRONT, -X, X, (l) => {
      g.use(...WALL)
      L.facade(m, g, { len: l, y: -9, h: 9, t: 1.3, openings: list, mats: { back: RUB, reveal: BRICK }, seg: 16 })
      const q = g.solid
      g.solid = false
      if (g.level !== 2) for (const o of list) L.voussoirs(g, o, { w: 0.62, hood: true, d: 0.14 })
      g.use(M.marble, 0xd9cfbd).sweep(g.level === 2 ? [[0, 0], [0.24, 0.2], [0.24, 0.34]] : P.prof('string', 0.34, 0.3), [[0, 0], [l, 0]], { y: -0.34, caps: false })
      g.solid = q
      for (let i = 0; i <= n; i++) g.collidable(() => {
        const x = i * PITCH, w = 1.7
        g.use(...WALL).box(x, -9, 0.95, w, 6.4, 1.9, { bevel: g.level === 2 ? 0 : 0.03, skip: 'bottom back' }).box(x, -2.6, 0.45, w - 0.3, 1.5, 0.9, { bevel: g.level === 2 ? 0 : 0.02, skip: 'bottom back' })
        for (const [y, z, z2, up, b] of [[-2.6, 1.98, 0.86, 0.7, w], [-1.1, 0.96, 0, 0.6, w - 0.3]]) g.use(M.limestone, 0xd9ccb4).quad([x - b / 2 - 0.06, y, z], [x + b / 2 + 0.06, y, z], [x + b / 2 + 0.06, y + up, z2], [x - b / 2 - 0.06, y + up, z2]).tri([x + b / 2 + 0.06, y, z], [x + b / 2 + 0.06, y, z2], [x + b / 2 + 0.06, y + up, z2]).tri([x - b / 2 - 0.06, y, z2], [x - b / 2 - 0.06, y, z], [x - b / 2 - 0.06, y + up, z2]).quad([x - b / 2 - 0.06, y - 0.12, z], [x + b / 2 + 0.06, y - 0.12, z], [x + b / 2 + 0.06, y, z], [x - b / 2 - 0.06, y, z])
      })
    })
    if (g.level === 2) { g.use(M.plaster, 0x2b221b).quad([-X, -9, FRONT - 1.4], [X, -9, FRONT - 1.4], [X, -0.6, FRONT - 1.4], [-X, -0.6, FRONT - 1.4]) }
    // The vaults behind.
    else for (let i = 0; i < n; i++) g.at(xc(i), 0, 0, () => {
      const y = way(xc(i)) + 0.02, z1 = FRONT - 1.25, z0 = z1 - D + 0.6, w = 2.95, up = 2.35
      if (shut[i]) return g.at(-2.6, 0, FRONT - 0.7, () => {
        const o = [{ x: 1.5, y: -9, w: 1.3, h: 9 + y + 2.1, arch: 0.4 }, win(3.7, y + 1.7, 0.8, 0.7)]
        g.use(...BRICK).wall(5.2, -9, 0, 0.6, o, { topline: [[0, spring], ...Array.from({ length: 15 }, (_, k) => [2.6 - 2.6 * cos((k / 14) * PI), spring + 2.08 * sin((k / 14) * PI)]).slice(1, -1), [5.2, spring]], caps: false })
        if (g.level) return
        L.voussoirs(g, { ...o[0] }, { w: 0.28 }); dark(g, [o[1]], -0.5)
        g.at(1.5, y - 0.02, 0, () => L.leaves(m, g, 1.3, 2.12, -0.3, 0))
        L.glaze(m, g, [o[1]], -0.3, { cell: 0.2 })
      })
      g.use(M.gravel, 0xd9ccb8).quad([-w, y, z1 + 1.3], [w, y, z1 + 1.3], [w, y, z0], [-w, y, z0])
      g.use(...RUB).quad([-w, y - 0.1, z1], [-w, y - 0.1, z0], [-w, spring, z0], [-w, spring, z1]).quad([w, y - 0.1, z0], [w, y - 0.1, z1], [w, spring, z1], [w, spring, z0])
      g.use(...BRICK).barrel(0, spring, (z0 + z1) / 2, w, z1 - z0, { seg: g.level ? 8 : 16, rise: up / w })
      g.use(...RUB).shape([[-w, y - 0.1], [w, y - 0.1], [w, spring], ...Array.from({ length: 13 }, (_, k) => [w * cos(((k + 1) / 14) * PI), spring + up * sin(((k + 1) / 14) * PI)]), [-w, spring]], [], (a, b) => [a, b, z0])
    })
    // Heavy corners at both ends.
    for (const s of [-1, 1]) {
      const x = s * 52.7
      g.use(...WALL).box(x, -9.4, 27.9, 3.2, 10.3, 12.6, { bevel: g.level === 2 ? 0 : 0.04, skip: 'bottom' })
      g.use(M.limestone, 0xd9ccb4).box(x, 0.9, 27.9, 3.5, 0.16, 12.9, { bevel: 0.02 })
    }
  })
  // Paved way in front, on the natural ground.
  m.part('way', { far: 900, solid: true }, (g) => {
    g.use(M.paving, 0xd6c8b2).surf(60, 5, (u, v) => { const x = lerp(-51.2, 51.2, u), z = lerp(FOOT + 1.1, FRONT - 1.3, v); return [x, z > FOOT ? lerp(way(x) - 0.02, land(x, z) - 0.05, (z - FOOT) / 1.1) : way(x) - 0.02, z] })
  })
  // What is kept in the vaults.
  m.part('stored', { far: 120 }, (g) => {
    const r = random(12)
    m.proto('mg-jar', [{ far: 22, build: (h) => amphora(h, 0, 0.62) }, { far: 110, build: (h) => amphora(h, 1, 0.62) }], { shadow: 1 })
    m.proto('mg-barrel', [{ far: 22, build: (h) => barrel(h, 0, 0.36, 1.0) }, { far: 160, build: (h) => barrel(h, 1, 0.36, 1.0) }], { shadow: 1 })
    for (let i = 0; i < n; i++) if (!shut[i]) {
      const y = way(xc(i)) + 0.02
      if (i % 3 === 0) for (let k = 0; k < 30; k++) put(m, g, 'mg-jar', xc(i) - 2.5 + (k % 6) * 0.45 + r.range(-0.04, 0.04), y, 22.7 + ((k / 6) | 0) * 0.45, r() * 6, { tint: L.shadeOf(0xffffff, r.range(0.8, 1)) })
      else if (i % 3 === 1) for (let k = 0; k < 10; k++) put(m, g, 'mg-barrel', xc(i) + 2.3 - ((k / 5) | 0) * 0.78, y, 22.9 + (k % 5) * 0.8, r() * 6)
      else for (let k = 0; k < 9; k++) baulk(g.use(M.timber, [0xcbb291, 0xb39c7c, 0xd9c4a4][k % 3]), xc(i) - 1.2 + (k % 4) * 0.34 + ((k / 4) | 0) * 0.1, y + ((k / 4) | 0) * 0.27, 25, 0.3, 0.26, 5)
    }
  })
}

function terrace(m) {
  m.part('terrace-floor', { solid: true, far: 1400 }, (g) => {
    const q = (x0, z0, x1, z1, id, tint, y = 0) => g.use(id, tint).quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0])
    q(-X, BACK, -13, 8.6, M.gravel, 0xd9cbb4)
    q(-X, 8.6, -13, FRONT + 0.1, M.gravel, 0xd6c6aa)
    q(-13, BACK, X, Z0, M.paving, 0xdccfba)
    q(-13, Z0, X, FRONT + 0.1, M.paving, 0xdccfba)
  })
  // Parapet towards the sea, side walls, gate to the street with its steps.
  L.shell(m, 'enclosure', { far: 320, end: 1500 }, (g) => {
    g.collidable(() => {
      g.use(...WALL).box(-32.6, 0, FRONT - 0.3, 37.2, 0.85, 0.5, { bevel: 0.02, skip: 'bottom' }).box(19.3, 0, FRONT - 0.2, 64.4, 0.7, 0.34, { bevel: 0.02, skip: 'bottom' })
      g.use(M.marble, 0xe2d8c6).box(-32.6, 0.85, FRONT - 0.3, 37.3, 0.13, 0.66, { bevel: 0.02 }).box(19.3, 0.7, FRONT - 0.2, 64.4, 0.12, 0.5, { bevel: 0.02 })
    })
    L.face(g, 'n', -X, BACK, 22, (l) => { // the side towards the street from the acropolis
      const x = -5 - BACK, H = 5.2, gate = [{ x, y: -4, w: 3.4, h: 6.6, arch: 1 }]
      g.use(...WALL)
      L.facade(m, g, { len: l, y: -4, h: H + 4, t: 0.9, openings: gate, mats: { back: RUB }, bays: [5, 11.5, 34, 41, 47].map((q) => ({ x: q, w: 4, y: 0.6, h: 1.9, steps: 1, windows: [] })) })
      if (g.level) return
      const f = g.solid
      g.solid = false
      L.voussoirs(g, gate[0], { w: 0.5, hood: true })
      g.at(x, 0, 0, () => L.leaves(m, g, 3.4, 2.6, -0.45, 1.45))
      g.solid = f
    })
    // Gate tower over the entrance.
    g.at(-X, 0, -5, () => { for (const s of [-1, 1]) g.collidable(() => g.use(...WALL).box(-0.5, -4, s * 3, 1.6, 11, 2, { bevel: g.level === 2 ? 0 : 0.03, skip: 'bottom' })); g.use(...WALL).box(-0.5, 5.1, 0, 1.6, 1.9, 4.1, { bevel: 0, skip: '' }) })
    for (const [s, q, a, b, d] of [['s', X, BACK, 22, []], ['e', BACK - 0.2, -X, X, []]]) L.face(g, s, q, a, b, (l) => { const k = Math.round(l / 7); g.use(...WALL); L.facade(m, g, { len: l, y: -2, h: 7.2, t: 0.8, openings: d, mats: { back: RUB }, bays: Array.from({ length: k }, (_, i) => ({ x: ((i + 0.5) * l) / k, w: 4.4, y: 0.4, h: 2.2, steps: 1, windows: [] })) }) })
    const f = g.solid
    g.solid = false
    const cap = (a, b, y) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, P2 = (p, o, h) => [p[0] + nx * o, y + h, p[1] + nz * o]; g.use(M.rooftile, 0xeedccc).tiles(P2(b, -0.55, 0), P2(a, -0.55, 0), P2(a, 0, 0.26), P2(b, 0, 0.26), { relief: 0 }).tiles(P2(a, 0.55, 0), P2(b, 0.55, 0), P2(b, 0, 0.26), P2(a, 0, 0.26), { relief: 0 }) }
    cap([-X + 0.45, BACK], [-X + 0.45, -8], 5.22); cap([-X + 0.45, -2], [-X + 0.45, 22], 5.22); cap([X - 0.4, BACK], [X - 0.4, 22], 5.22); cap([-X, BACK + 0.2], [X, BACK + 0.2], 5.22)
    g.solid = f
  })
  hip(m, 'gate-roof', { x0: -53.4, x1: -51.6, z0: -9, z1: -1 }, 7.0, 0.5)
  m.part('street-steps', { solid: true, far: 500 }, (g) => {
    const y0 = min(land(-X - 7.2, -5), land(-X - 7.2, -3), land(-X - 7.2, -7)) - 0.06, n = 18, rise = -y0 / n
    g.at(-X - 7.2, y0, -5, -PI / 2, () => g.use(M.limestone, 0xdccfb9).stairs(0, 0, 0, 4.2, n, rise, 0.36, { side: true, bevel: 0.014 }))
    for (const s of [-1, 1]) g.use(...WALL).prism([[-X - 7, -5 + s * 2.1], [-X - 0.4, -5 + s * 2.1], [-X - 0.4, -5 + s * 2.6], [-X - 7, -5 + s * 2.6]].slice()[s > 0 ? 'slice' : 'reverse'](), -5, 0.3)
    g.use(M.limestone, 0xdccfb9).quad([-X - 0.75, 0, -2.9], [-X + 0.2, 0, -2.9], [-X + 0.2, 0, -7.1], [-X - 0.75, 0, -7.1])
  })
}

function house(m) {
  const low = { y: 0, h: S1, sill: 1.7, w: 1.1, wh: 1.5 }, mid = { y: S1, h: S2 - S1, sill: S1 + 1.3, w: 1.35, wh: 2.4 }, top = { y: S2, h: S3 - S2, sill: S2 + 1.1, w: 1.1, wh: 1.5 }
  // Main body behind the loggia, with a passage from the court to the sea.
  L.shell(m, 'body', { far: 260, end: 1500 }, (g) => {
    block(m, g, { x0: LOGGIA.x0, x1: LOGGIA.x1, z0: Z0, z1: ZS }, S3, {
      e: { rows: [{ ...low, n: 9 }, { ...mid, n: 9 }, { ...top, n: 9 }], doors: (l) => [{ x: l / 2, w: 2.6, h: 2.9, arch: 1 }] },
    })
    for (const [q, k] of [['n', LOGGIA.x0 + 0.02], ['s', LOGGIA.x1 - 0.02]]) L.face(g, q, k, Z0, ZS, (l) => { g.use(...WALL).wall(l, S2 - 4, 0, 0.8, [], { topline: [[0, S3], [l / 2, S3 + 4.4], [l, S3]], mats: { back: INNER }, caps: false }); if (g.level !== 2) L.voussoirs(g, { x: l / 2, y: S3, w: 2.4, h: 1.2, arch: 1 }, { w: 0.34 }) })
    // Attic over the loggia: pairs of windows, painted plaster as in the houses of the rich.
    L.face(g, 'w', ZS, LOGGIA.x0, LOGGIA.x1, (l) => {
      storeys(m, g, l, [{ y: S2, h: S3 - S2, sill: S2 + 1.1, w: 1.0, wh: 1.5, wide: 0.5, at: Array.from({ length: 10 }, (_, i) => [i * 4 + 1.35, i * 4 + 2.65]).flat() }], {})
      const f = g.solid
      g.solid = false
      g.use(M.marble, 0xd9cfbd).sweep(P.prof('cornice', 0.34, 0.34), [[0, 0], [l, 0]], { y: S2 - 0.2, caps: false })
      L.eaves(m, g, [[0, 0], [l, 0]], S3 - 0.34, { rows: 2 })
      g.solid = f
    })
  })
  L.roofOver(m, 'body-roof', 'x', LOGGIA.x0, Z0, LOGGIA.x1, ZS, S3, 4.4, { tint: 0xf2e2d2 })
  // West tower: open below, three storeys above.
  L.shell(m, 'west-tower', { far: 260, end: 1500 }, (g) => {
    const up = [{ y: S2, h: 6.4, sill: S2 + 1.5, w: 1.3, wh: 2.6, n: 3 }], porch = (z) => (l) => [{ x: z(l), w: 2.3, h: 2.5, arch: 1 }]
    block(m, g, TOWER, TOWER.h, {
      n: { rows: [{ ...low, at: [3.4] }, { ...mid, n: 4 }, ...up], doors: porch(() => 25.7 - TOWER.z0) },
      s: { rows: [{ ...low, at: [] }, { ...mid, at: [] }, { ...up[0], n: 3 }], doors: porch(() => ZS - 25.7) },
      w: { rows: [{ ...low, n: 2, w: 1.3, wh: 1.7 }, { ...mid, n: 3 }, ...up] },
      e: { rows: [{ ...low, n: 2 }, { ...mid, n: 3 }, ...up], doors: () => [] },
    })
    if (g.level === 2) return
    g.use(M.planks, 0xb4946f).quad([TOWER.x0, S1 - 0.1, TOWER.z0], [TOWER.x1, S1 - 0.1, TOWER.z0], [TOWER.x1, S1 - 0.1, ZS], [TOWER.x0, S1 - 0.1, ZS])
    g.use(...INNER).quad([TOWER.x0, 0, 22.6], [TOWER.x1, 0, 22.6], [TOWER.x1, S1, 22.6], [TOWER.x0, S1, 22.6])
    g.collider(() => g.box(-8.5, 0, 22.3, 9, S1, 0.5))
  })
  hip(m, 'west-roof', TOWER, TOWER.h, 0.5)
  // Low wing beside it.
  hut(m, 'west-wing', { x0: -13, x1: -4, z0: Z0, z1: 15.2, h: 8.4, floors: [4.2], wall: WALL, inner: INNER, roof: 'n', rise: 1.6, open: { n: [win(1.9, 1.6, 0.9, 1.1), win(5.1, 1.6, 0.9, 1.1), win(1.9, 5.4, 0.9, 1.2), win(5.1, 5.4, 0.9, 1.2)], e: [win(2.4, 5.4, 0.9, 1.2), win(6.4, 5.4, 0.9, 1.2), { x: 6.6, y: 0, w: 1.2, h: 2.2, leaf: 0 }] } })
  // East wing and the belvedere, highest point of the house.
  L.shell(m, 'east-wing', { far: 260, end: 1500 }, (g) => {
    block(m, g, WING, S2, {
      n: { rows: [{ ...low, at: [] }, { ...mid, at: [] }], doors: (l) => [{ x: 25.7 - Z0, w: 2.3, h: 2.5, arch: 1 }] },
      s: { rows: [{ ...low, n: 5 }, { ...mid, n: 5 }] }, w: { rows: [{ ...low, n: 4 }, { ...mid, n: 5, w: 1.5 }] }, e: { rows: [{ ...low, n: 4 }, { ...mid, n: 4 }], doors: (l) => [{ x: l / 2, w: 1.5, h: 2.5 }] },
    })
    const T = [{ y: S2, h: BELV.y - S2, sill: S2 + 1.5, w: 1.3, wh: 2.6, n: 3 }]
    block(m, g, BELV, BELV.y, { n: { rows: T }, s: { rows: T }, e: { rows: T }, w: { rows: T } })
    // Open room on top: three arches a side on slim columns between corner piers.
    const { x0, x1, z0, z1, y, h } = BELV
    for (const s of ['n', 's', 'e', 'w']) L.face(g, s, { n: x0, s: x1, e: z0, w: z1 }[s], s === 'n' || s === 's' ? z0 : x0, s === 'n' || s === 's' ? z1 : x1, (l) => {
      const w = (l - 2) / 3, list = [0, 1, 2].map((i) => ({ x: 1 + (i + 0.5) * w, y: y + 0.95, w: w - 0.36, h: 2.0, arch: 0.8 }))
      g.use(...BRICK).wall(l, y, h, 0.6, list, { mats: { back: INNER }, seg: g.level ? 6 : 14 })
      const f = g.solid
      g.solid = false
      if (g.level !== 2) for (const o of list) L.voussoirs(g, o, { w: 0.34, hood: true })
      if (!g.level) for (const i of [0, 1, 2, 3]) for (const e of [-1, 1]) if ((i || e > 0) && (i < 3 || e < 0)) put(m, g, 'mg-slim', 1 + i * w + e * 0.05, y + 0.95, 0.02, 0, { scale: [1, 0.8, 1], solid: false })
      g.use(M.marble, 0xe2d8c6).box(l / 2, y + 0.83, -0.3, l + 0.1, 0.12, 0.8, { bevel: 0.02 })
      L.eaves(m, g, [[0, 0], [l, 0]], y + h - 0.34, { rows: 2 })
      g.solid = f
    })
    if (g.level === 2) return
    g.use(M.planks, 0xb4946f).quad([x0, y + h - 0.05, z0], [x1, y + h - 0.05, z0], [x1, y + h - 0.05, z1], [x0, y + h - 0.05, z1])
    g.use(M.paving, 0xdccfba).quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0])
    // Porch under the wing at the end of the loggia.
    g.use(M.planks, 0xb4946f).quad([WING.x0, S1 - 0.1, 22], [WING.x1, S1 - 0.1, 22], [WING.x1, S1 - 0.1, ZS], [WING.x0, S1 - 0.1, ZS])
    g.use(...INNER).quad([WING.x0, 0, 22.8], [WING.x1, 0, 22.8], [WING.x1, S1, 22.8], [WING.x0, S1, 22.8]).quad([44, 0, ZS], [44, 0, 22.8], [44, S1, 22.8], [44, S1, ZS])
    g.collider(() => { g.box(43.5, 0, 22.5, 15, S1, 0.5); g.box(44.2, 0, 25.4, 0.4, S1, 5) })
  })
  hip(m, 'wing-roof-s', { x0: WING.x0, x1: WING.x1, z0: Z0, z1: BELV.z0 }, S2, 0.4)
  m.part('wing-lead', { far: 1200 }, (g) => { const y = S2 + 0.02; for (const [a, b] of [[WING.x0 - 0.3, BELV.x0], [BELV.x1, WING.x1 + 0.3]]) g.use(M.lead, 0xe2e0da).quad([a, y, ZS + 0.3], [b, y, ZS + 0.3], [b, y + 0.1, BELV.z0], [a, y + 0.1, BELV.z0]) })
  hip(m, 'belvedere-roof', BELV, BELV.y + BELV.h, 0.62)
  m.part('finials', { far: 700 }, (g) => { for (const [x, z, y] of [[(BELV.x0 + BELV.x1) / 2, (BELV.z0 + BELV.z1) / 2, BELV.y + BELV.h + 3.3], [-8.5, 21.5, TOWER.h + 2.4]]) g.use(M.bronze, 0xd9b27a).lathe([[0.16, 0], [0.24, 0.2], [0.1, 0.42], [0.18, 0.6], [0.04, 0.85], [0.02, 1.5]], { x, y, z, seg: 10 }) })
}

/** Two storeys of arcades towards the sea. The lower one can be walked. */
function loggia(m) {
  const door = L.piece(m, 'mg-door', { far: 24, plain: 220, solid: false, coarse: false }, (g) => (g.level ? g.use(M.bronze, 0x8f7048).box(0, 0, 0, 1.3, 2.4, 0.08, { bevel: 0 }) : P.doors(g, 1.3, 2.4, { open: 0, tint: 0xa8825c })))
  const slab = L.piece(m, 'mg-slab', { far: 40, plain: 260, solid: false, coarse: false }, (g) => (g.level ? g.use(M.marble, 0xe6ddcd).box(0, 0, 0, 2, 0.93, 0.18, { bevel: 0 }) : P.parapet(g, 2, { h: 0.93, every: 2 })))
  const { x0, x1 } = LOGGIA, l = x1 - x0, n = 10, w = l / n
  L.shell(m, 'loggia', { far: 260, end: 1500 }, (g) => {
    L.face(g, 'w', ZS, x0, x1, () => {
      const a = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * w, y: 3.4, w: w - 0.5, h: 0.03, arch: 0.74 })), b = Array.from({ length: 2 * n }, (_, i) => ({ x: ((i + 0.5) * w) / 2, y: S1 + 3.45, w: w / 2 - 0.26, h: 0.02, arch: 1 })), q = g.solid
      g.solid = false
      g.use(...BRICK).wall(l, 3.4, S1 - 3.4, 0.6, a, { mats: { back: INNER }, seg: g.level ? 6 : 14 }).wall(l, S1 + 3.45, S2 - S1 - 3.45, 0.5, b, { mats: { back: INNER }, seg: g.level ? 5 : 10 })
      if (g.level !== 2) { for (const o of a) L.voussoirs(g, o, { w: 0.36, hood: true }); for (const o of b) L.voussoirs(g, o, { w: 0.2 }) }
      if (g.level) { g.use(M.proconnesian); for (let i = 1; i < n; i++) g.box(i * w, 0, -0.3, 0.5, 3.4, 0.5, { bevel: 0 }); for (let i = 1; i < 2 * n; i++) g.box((i * w) / 2, S1 + 0.95, -0.25, 0.24, 2.5, 0.24, { bevel: 0 }) }
      for (let i = 1; i < n; i++) put(m, g, 'mg-col', i * w, 0, -0.3, 0, { solid: true })
      for (let i = 1; i < 2 * n; i++) put(m, g, 'mg-slim', (i * w) / 2, S1 + 0.95, -0.25, 0, { solid: false })
      for (const e of [0, l]) { g.collidable(() => g.use(...BRICK).box(e + (e ? -0.2 : 0.2), 0, -0.3, 0.42, 3.42, 0.6, { bevel: 0 })); g.box(e + (e ? -0.1 : 0.1), S1 + 0.9, -0.25, 0.22, 2.6, 0.5, { bevel: 0 }) }
      // Carved slabs between the columns of the upper floor.
      if (g.level) g.use(M.marble, 0xe6ddcd).box(l / 2, S1, -0.25, l, 0.95, 0.2, { bevel: 0 })
      else for (let i = 0; i < 2 * n; i++) put(m, g, slab, ((i + 0.5) * w) / 2, S1 + 0.02, -0.25)
      g.use(M.marble, 0xd9cfbd).sweep(g.level === 2 ? [[0, 0], [0.24, 0.2], [0.24, 0.34]] : P.prof('cornice', 0.32, 0.32), [[0, 0], [l, 0]], { y: S1 - 0.24, caps: false })
      g.solid = q
    })
    if (g.level === 2) { g.use(M.plaster, 0x4a3c30).quad([x0, 0, ZL + 2], [x1, 0, ZL + 2], [x1, S2, ZL + 2], [x0, S2, ZL + 2]); return }
    // Wall behind with doors, both ceilings, the ends.
    L.face(g, 'w', ZL, x0, x1, () => {
      const mid = l / 2, doors = [{ x: mid, y: 0, w: 2.6, h: 2.9, arch: 1 }], blind = [6, 14, 26, 34], wins = [2, 10, 30, 38].map((x) => win(x, 1.6, 1.2, 1.4)), ups = [4, 12, 20, 28, 36]
      const colour = [M.plaster, 0xe2b98f]
      g.use(...colour).wall(l, 0, S1, 0.6, [...doors, ...wins], { mats: { back: INNER, reveal: INNER } }).wall(l, S1, S2 - S1, 0.6, [2, 8, 16, 24, 32, 38].map((x) => win(x, S1 + 1.4, 1.2, 1.7)), { mats: { back: INNER, reveal: INNER } })
      if (g.level) return
      dark(g, wins, -0.5); dark(g, [2, 8, 16, 24, 32, 38].map((x) => win(x, S1 + 1.4, 1.2, 1.7)), -0.5)
      L.glaze(m, g, wins, -0.25); L.glaze(m, g, [2, 8, 16, 24, 32, 38].map((x) => win(x, S1 + 1.4, 1.2, 1.7)), -0.25)
      for (const x of blind) g.at(x, 0, 0, () => { L.doorframe(g, 1.3, 2.4, { depth: 0.3, f: 0.24 }); put(m, g, door, 0, 0, 0.03) })
      for (const x of ups) g.at(x, S1, 0, () => { L.doorframe(g, 1.2, 2.3, { depth: 0.3, f: 0.22 }); put(m, g, door, 0, 0, 0.03, 0, { scale: [0.92, 0.96, 1] }) })
      const holes = [{ x0: mid - 1.5, x1: mid + 1.5, y0: 0, y1: 1.5 }, ...blind.map((x) => ({ x0: x - 0.95, x1: x + 0.95, y0: 0, y1: 1.5 }))]
      L.revet(g, l, 0, 1.45, holes, { seed: 3, plinth: 0.2, rows: [{ h: 1.0, w: 1.0, mats: [M.proconnesian] }, { h: 0.25, w: 1.5, mats: [M.rosso] }] })
      const f = g.solid
      g.solid = false
      g.use(M.plaster, 0x8f3f30); for (const y of [4.45, 1.5]) g.quad([0, y, 0.004], [l, y, 0.004], [l, y + 0.12, 0.004], [0, y + 0.12, 0.004])
      L.voussoirs(g, doors[0], { w: 0.3 })
      g.solid = f
    })
    for (const [y, z] of [[S1 - 0.08, ZS - 0.3], [S2 - 0.12, ZS - 0.2]]) {
      g.use(M.planks, 0xb4946f).quad([x0, y, ZL], [x1, y, ZL], [x1, y, z], [x0, y, z])
      if (!g.level) for (let i = 1; i < 40; i++) timber(g.use(M.timber, 0xe0c8a4), [x0 + i, y - 0.13, ZL], [x0 + i, y - 0.13, z], 0.18, 0.22, { ends: false })
    }
    g.use(M.marblefloor, 0xd9cfbd).quad([x0, S1, ZS - 0.1], [x1, S1, ZS - 0.1], [x1, S1, ZL], [x0, S1, ZL])
    g.use(...WALL).quad([x1 - 0.02, S1, ZS], [x1 - 0.02, S1, ZL], [x1 - 0.02, S2, ZL], [x1 - 0.02, S2, ZS])
  })
  m.part('loggia-floor', { far: 90, interior: true }, (g) => {
    L.slabFloor(g, x0, ZL, x1, ZS - 0.02, 0.012, { a: 1.5, b: 0.95, tint: 0xdfd6c6, vary: 0.2 })
    L.slabFloor(g, 14.7, Z0, 17.3, ZL, 0.012, { a: 1.3, b: 0.9, tint: 0xd6cab6, vary: 0.2 })
    L.hangingLamp(m, 'mg-lamp', 0.9)
    for (const x of [2, 10, 22, 30]) { put(m, g, 'mg-lamp', x, 3.3, 25.6); L.lampAt(m, g, x, 3.3, 25.6, 5) }
    for (const z of [11.5, 19.5]) { put(m, g, 'mg-lamp', 16, 3.05, z); L.lampAt(m, g, 16, 3.05, z, 6) }
    for (const x of [10, 22]) g.collidable(() => g.use(M.marble, 0xe6dccb).box(x, 0, ZL + 0.42, 2.6, 0.44, 0.5, { bevel: 0.03 }))
  })
  // Passage through the house.
  m.part('passage', { interior: true, solid: true }, (g) => {
    const z0 = Z0 + 0.85, z1 = ZL - 0.55, r = 1.3
    g.use(...INNER).quad([16 - r, 0, z1], [16 - r, 0, z0], [16 - r, 2.9, z0], [16 - r, 2.9, z1]).quad([16 + r, 0, z0], [16 + r, 0, z1], [16 + r, 2.9, z1], [16 + r, 2.9, z0]).barrel(16, 2.9, (z0 + z1) / 2, r, z1 - z0 + 0.1, { seg: 16 })
    g.solid = false
    for (const s of [-1, 1]) g.at(16 + s * r, 0, s > 0 ? z0 : z1, (-s * PI) / 2, () => L.revet(g, z1 - z0, 0, 1.5, [], { seed: 8 + s, plinth: 0.2, rows: [{ h: 1.05, w: 1, mats: [M.proconnesian] }, { h: 0.25, w: 1.5, mats: [M.verde] }] }))
  })
}

/** Court of the house: hall with a covered walk, servants' range, fountain, trees in tubs. */
function court(m) {
  hut(m, 'hall', { x0: 0, x1: 34, z0: BACK + 0.6, z1: -17.5, h: 8.6, t: 0.8, wall: WALL, inner: INNER, roof: 'x', rise: 2.9, open: { w: [{ x: 17, y: 0, w: 2, h: 3.1, leaf: 0 }, ...[3, 8, 26, 31].map((x) => win(x, 1.7, 1.2, 1.4)), ...[3, 8, 12.6, 17, 21.4, 26, 31].map((x) => win(x, 6, 1.1, 1))], n: [win(5.4, 5.4, 1.2, 1.4)], s: [win(5.4, 5.4, 1.2, 1.4)] } })
  Y.stoa(m, 'hall-walk', { side: 'w', X: -13.4, a: 0, b: 34, d: 4.05, h: 3.4, col: 'mg-col', bay: 3.4, wall: BRICK })
  hut(m, 'kitchens', { x0: 43.8, x1: 51.1, z0: BACK + 0.6, z1: 6, h: 6.6, floors: [3.2], wall: RUB, inner: [M.plaster, 0xd9cbb4], roof: 'z', open: { n: Array.from({ length: 6 }, (_, i) => [i % 2 ? { x: 3 + i * 5.6, y: 0, w: 1.2, h: 2.1, leaf: 0 } : win(3 + i * 5.6, 1.4, 0.9, 1), win(3 + i * 5.6, 4.3, 0.9, 1)]).flat(), w: [win(3.6, 4.3, 0.9, 1)] } })
  m.part('court-paving', { far: 160 }, (g) => { L.slabFloor(g, -11.8, -13.3, 43.6, Z0, 0.012, { a: 2.1, b: 1.25, tint: 0xb9ad99, vary: 0.24, tilt: 0.006 }) })
  m.part('court-things', { far: 260 }, (g) => {
    g.at(16, 0, -5, () => L.phiale(m, g, { r: 2.4, h: 3.2, shaft: M.verde }))
    for (const [x, z] of [[4, -10], [28, -10], [4, 2.5], [28, 2.5]]) g.collidable(() => { g.use(M.marble, 0xe2d8c6).box(x, 0, z, 1.5, 0.6, 1.5, { bevel: 0.03 }); g.use(M.soil).quad([x - 0.6, 0.605, z + 0.6], [x + 0.6, 0.605, z + 0.6], [x + 0.6, 0.605, z - 0.6], [x - 0.6, 0.605, z - 0.6]) })
    for (const x of [8, 24]) g.collidable(() => g.use(M.marble, 0xe6dccb).box(x, 0, 5.9, 2.4, 0.44, 0.5, { bevel: 0.03 }))
  })
  plant(m, [['orange', 4, -10, 3.4, 0.6], ['orange', 28, -10, 3.6, 0.6], ['laurel', 4, 2.5, 3.6, 0.6], ['laurel', 28, 2.5, 3.4, 0.6], ['cypress', 39, -14, 11], ['cypress', 39, -4, 12], ['plane', 38.6, -23, 11]])
}

/** Yard of the arsenal: stores, smithy, open shed, wall towards the house. */
function arsenal(m) {
  const yard = [M.rubble, 0xeadbc6], wash = [M.plaster, 0xdccdb6]
  hut(m, 'stores', { x0: -X + 0.95, x1: -15, z0: BACK + 0.6, z1: -20, h: 7.4, t: 0.7, floors: [4], wall: WALL, inner: wash, roof: 'x', rise: 2, open: { w: [...Array.from({ length: 6 }, (_, i) => ({ x: 3.4 + i * 5.8, y: 0, w: 2.4, h: 1.9, arch: 1, leaf: i === 2 ? 1.4 : 0 })), ...Array.from({ length: 12 }, (_, i) => win(2 + i * 2.9, 4.9, 0.8, 0.9))], s: [win(4.2, 5, 1, 1)] } })
  hut(m, 'fletchers', { x0: -X + 0.95, x1: -44.4, z0: -19.8, z1: -9.4, h: 4.4, wall: yard, inner: wash, roof: 'n', rise: 1.5, open: { s: [{ x: 2.2, y: 0, w: 1.3, h: 2.1, leaf: 0 }, win(5, 1.3, 1, 0.9), { x: 8, y: 0, w: 1.3, h: 2.1, leaf: 0 }] } })
  hut(m, 'smithy', { x0: -X + 0.95, x1: -43.6, z0: -0.6, z1: 8.6, h: 4.8, wall: yard, inner: [M.plaster, 0x8f8478], roof: 'z', open: { s: [{ x: 2.6, y: 0, w: 2.2, h: 2, arch: 1, leaf: false }, { x: 6.6, y: 0, w: 2.2, h: 2, arch: 1, leaf: false }], e: [win(3.6, 2.2, 0.8, 0.8)], w: [win(3.6, 2.2, 0.8, 0.8)] } })
  Y.stoa(m, 'shed', { side: 'e', X: 3.3, a: -42.6, b: -20.4, d: 5.35, h: 2.9, col: 'mg-pier', bay: 3.7, wall: [M.brick, 0xe6d2c0], inner: wash, floor: [M.gravel, 0xcfc0a8] })
  // Wall between yard and terrace garden, and the inner wall with the gate to the house.
  Y.walls(m, 'yard-wall', { x0: -43.6, z0: 0, x1: -12.6, z1: 9.3, h: 5, t: 0.6, wall: RUB, skip: 'ns' + 'e', gates: { w: [{ x: 28.1, w: 1.5, h: 2.3 }] }, porch: false })
  L.shell(m, 'inner-gate', { far: 260, end: 1400 }, (g) => L.face(g, 'n', -14.6, BACK + 0.6, 9.3, (l) => {
    const x = -5 - BACK - 0.6, o = [{ x, y: 0, w: 2.8, h: 2.7, arch: 1 }]
    g.use(...WALL)
    L.facade(m, g, { len: l, y: 0, h: 5.4, t: 1.1, openings: o, mats: { back: INNER }, bays: [13.5, 32].map((q) => ({ x: q, w: 4.4, y: 0.5, h: 2.2, steps: 1, windows: [] })) })
    const f = g.solid
    g.solid = false
    L.voussoirs(g, o[0], { w: 0.44, hood: true })
    L.eaves(m, g, [[0, 0], [l, 0]], 5.06, { rows: 1 })
    g.use(M.rooftile, 0xeedccc).tiles([0, 5.42, 0.4], [l, 5.42, 0.4], [l, 5.8, -0.55], [0, 5.8, -0.55], { relief: g.level ? 0 : 1 }).tiles([l, 5.42, -1.5], [0, 5.42, -1.5], [0, 5.8, -0.55], [l, 5.8, -0.55], { relief: g.level ? 0 : 1 })
    if (!g.level) g.at(x, 0, 0, () => L.leaves(m, g, 2.8, 2.7, -0.5, 1.45))
    g.solid = f
  }))
  m.part('chimneys', { far: 400 }, (g) => { for (const z of [1.8, 6.2]) chimney(g, 0, -49.6, 6.2, z, { h: 1.5, w: 0.9 }) })
  things(m)
}
/** Trebuchet worked by ropes, being put together; timber, shot, wheels, shields. */
function things(m) {
  const OAK = [0xcdb590, 0xb89d78, 0xd9c5a3]
  m.part('engine', { far: 300, solid: true }, (g) => g.at(-31, 0, -7, 0.5, () => {
    const beam = (a, b, r = 0.13, t = 0) => g.use(M.timber, OAK[t]).tube([a, b], r, { seg: 7 })
    g.solid = true
    for (const s of [-1, 1]) {
      baulk(g.use(M.timber, OAK[0]), 0, 0, s * 1.5, 6.4, 0.32, 0.32)
      beam([-2.3, 0.25, s * 1.5], [0, 5.2, s * 0.85]); beam([2.3, 0.25, s * 1.5], [0, 5.2, s * 0.85]); beam([-1.3, 2.4, s * 1.24], [1.3, 2.4, s * 1.24], 0.09, 1)
      g.use(M.iron, 0x8a8078).box(0, 4.95, s * 0.85, 0.42, 0.5, 0.3, { bevel: 0.02 })
    }
    for (const x of [-2.9, 0, 2.9]) baulk(g.use(M.timber, OAK[1]), x, 0.05, 0, 0.3, 0.3, 3.4)
    beam([0, 5.15, -1.15], [0, 5.15, 1.15], 0.14, 1)
    g.solid = false
    // Throwing arm, lashed from three poles, with sling; pulling ropes at the short end.
    for (const [y, z] of [[0, 0.07], [0, -0.07], [0.12, 0]]) g.use(M.timber, OAK[2]).tube([[2.3, 6.3 + y, z], [0, 5.35 + y, z], [-5.6, 2.9 + y, z]], 0.085, { seg: 7, end: 0.05 })
    for (let i = 0; i < 9; i++) { const t = i / 8, x = lerp(2, -5.2, t), y = x > 0 ? lerp(5.4, 6.3, x / 2.3) : lerp(5.4, 3, -x / 5.6); g.at(x, y + 0.03, 0, 0, () => g.use(M.cloth, 0xcbb487).lathe([[0.17, -0.12], [0.185, 0], [0.17, 0.12]], { seg: 10 }), { roll: x > 0 ? -1.18 : -1.13 }) }
    for (let i = 0; i < 8; i++) g.use(M.cloth, 0xc9b48a).tube([[2.3, 6.25, (i - 3.5) * 0.12], [2.7 + 0.2 * sin(i), 3.4, (i - 3.5) * 0.28], [2.9 + 0.3 * sin(i * 2), 0.4, (i - 3.5) * 0.34], [3.0 + 0.35 * sin(i * 2), 0.03, (i - 3.5) * 0.36], [3.5 + 0.3 * sin(i * 3), 0.02, (i - 3.5) * 0.42]], 0.018, { seg: 4 }) // the loose ends lie on the ground
    for (const z of [-0.12, 0.12]) g.use(M.cloth, 0xc9b48a).tube([[-5.6, 2.95, z * 0.3], [-5.1, 1.2, z], [-4.4, 0.25, z * 2]], 0.02, { seg: 4 })
    g.use(M.limestone, 0xe2d8c6).ball(-4.4, 0.3, 0, 0.24, { seg: 12 })
  }))
  m.part('yard-things', { far: 220, solid: true }, (g) => {
    const r = random(31)
    // Stone shot in heaps.
    m.proto('mg-shot', [{ far: 26, build: (h) => h.use(M.limestone, 0xe6dccb).ball(0, 0.2, 0, 0.2, { seg: 10 }) }, { far: 200, build: (h) => h.use(M.limestone, 0xe6dccb).ball(0, 0.2, 0, 0.2, { seg: 5 }) }], { shadow: 1 })
    for (const [x, z, n] of [[-24.5, -12, 5], [-21.8, -12.2, 4], [-39.5, -15.6, 5], [-36.8, -15.8, 4]]) { g.collider(() => g.box(x, 0, z, n * 0.4, 0.8, n * 0.4)); for (let k = 0; k < n; k++) for (let i = 0; i < n - k; i++) for (let j = 0; j < n - k; j++) put(m, g, 'mg-shot', x + (i - (n - k - 1) / 2) * 0.4, k * 0.29, z + (j - (n - k - 1) / 2) * 0.4, r() * 6, { tint: L.shadeOf(0xffffff, r.range(0.82, 1)), solid: false }) }
    // Seasoning timber on bearers.
    for (const [x, z, a] of [[-19, -2.4, 0.06], [-38.6, 0.4, 1.5]]) g.at(x, 0, z, a, () => { for (const q of [-1.8, 1.8]) baulk(g.use(M.timber, OAK[1]), 0, 0, q, 2, 0.2, 0.2); for (let k = 0; k < 4; k++) for (let i = 0; i < 5 - (k >> 1); i++) baulk(g.use(M.timber, OAK[(i + k) % 3]), -0.8 + i * 0.38 + r.range(-0.03, 0.03), 0.2 + k * 0.32, r.range(-0.2, 0.2), 0.34, 0.3, 5.4 + r.range(-0.3, 0.3)) })
    // Spare wheels against the stores, shields and spears in a rack.
    for (const x of [-32.4, -31.1]) g.at(x, 0.62, -19.6, 0, () => { g.solid = false; g.use(M.timber, OAK[0]).lathe([[0.62, -0.05], [0.62, 0.05], [0.52, 0.05], [0.52, -0.05], [0.62, -0.05]], { seg: 22 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * PI; g.tube([[0.55 * cos(a), 0, 0.55 * sin(a)], [-0.55 * cos(a), 0, -0.55 * sin(a)]], 0.035, { seg: 5 }) } g.lathe([[0.1, -0.12], [0.11, 0.12]], { seg: 10 }); g.solid = true }, { pitch: PI / 2 - 0.16 })
    g.at(-20, 0, -19.5, () => {
      for (const s of [-1.9, 1.9]) g.use(M.timber, OAK[1]).box(s, 0, 0, 0.12, 1.5, 0.12, { bevel: 0 })
      for (const y of [0.35, 1.35]) g.box(0, y, 0, 3.9, 0.1, 0.1, { bevel: 0 })
      g.solid = false
      for (let i = 0; i < 6; i++) g.at(-1.55 + i * 0.62, 0.85, 0.16, 0, () => { const c = [0x8f3b30, 0x35587a, 0xb98a3c][i % 3]; g.use(M.planks, c).lathe([[0.42, 0], [0.4, 0.03], [0.1, 0.09], [0, 0.1]], { seg: 20 }); g.use(M.iron, 0xc9c2b8).lathe([[0.1, 0.085], [0.07, 0.14], [0, 0.16]], { seg: 12 }).lathe([[0.44, -0.01], [0.44, 0.035], [0.39, 0.045]], { seg: 20 }) }, { pitch: PI / 2 - 0.12 })
      for (let i = 0; i < 9; i++) { const x = -1.7 + i * 0.42; g.use(M.timber, OAK[2]).tube([[x, 0, 0.3], [x + 0.04, 2.6, -0.2]], 0.016, { seg: 5 }); g.use(M.iron, 0xc9c2b8).tube([[x + 0.04, 2.58, -0.2], [x + 0.045, 2.78, -0.24]], 0.026, { seg: 4, end: 0.002 }) }
      g.solid = true
    })
    // Anvil and water trough before the smithy.
    g.at(-41.6, 0, 3.4, () => { g.use(M.timber, OAK[1]).cyl(0, 0, 0, 0.27, 0.55, { seg: 14 }); g.use(M.iron, 0x9a938a).box(0, 0.55, 0, 0.5, 0.2, 0.2, { bevel: 0.02 }) })
    g.use(M.marble, 0xd6cbb8).box(-42.2, 0, 6, 0.8, 0.55, 1.9, { bevel: 0.03 })
    for (const [x, z] of [[-23, 1.6], [-23.8, 2], [-22.4, 2.3]]) put(m, g, 'mg-barrel', x, 0, z)
    // Forge inside: hearth with a hood.
    for (const z of [1.8, 6.2]) { g.use(M.brick, 0xb9a090).box(-49.7, 0, z, 1.5, 0.85, 1.6, { bevel: 0.02 }); g.use(M.flame, 0xff8a3a).ball(-49.6, 0.84, z, 0.3, 0.06, { seg: 8 }); L.lampAt(m, g, -49.2, 1.1, z, 14) }
  })
}

function garden(m) {
  const beds = [[-49, 13, -41, 17.4, 'greens'], [-39, 13, -31, 17.4, 'leeks'], [-49, 21, -41, 25.4, 'vines'], [-39, 21, -31, 25.4, 'greens'], [-25.4, 13, -16.6, 17.4, 'vines'], [-25.4, 21, -16.6, 25.4, 'leeks']]
  m.part('garden', { far: 260 }, (g) => {
    for (const [a, b, c, d] of beds) Y.bed(g, a, b, c, d)
    const q = (x0, z0, x1, z1) => g.use(M.paving, 0xddd0ba).quad([x0, 0.014, z1], [x1, 0.014, z1], [x1, 0.014, z0], [x0, 0.014, z0])
    q(-50, 18.4, -13, 20); q(-29.4, 10.6, -27, 28.4); q(-50, 26.4, -13, 28.4)
    g.at(-28.2, 0, 19.2, () => { // basin at the crossing
      g.collidable(() => g.use(M.marble, 0xe6dccb).lathe([[1.9, 0], [1.9, 0.5], [1.96, 0.52], [1.96, 0.62], [1.62, 0.62], [1.62, 0.12], [0, 0.12]], { seg: 28 }))
      g.use(M.marble, 0xeee5d5).lathe([[0.3, 0.12], [0.2, 0.5], [0.16, 0.95], [0.7, 1.12], [0.74, 1.18], [0.62, 1.16], [0, 1.08]], { seg: 22 })
      g.use(M.blackmarble, 0x4a6a66).lathe([[1.62, 0.5], [0, 0.501]], { seg: 24 })
    })
    for (const x of [-45, -35, -21]) g.collidable(() => g.use(M.marble, 0xe6dccb).box(x, 0, 28.1, 2.2, 0.44, 0.45, { bevel: 0.03 }))
    const k = W.weeds(m)
    W.sow(m, g, [-X + 1, 9.5, -13, 28.6], 40, (x, z) => (beds.some(([a, b, c, d]) => x > a - 0.3 && x < c + 0.3 && z > b - 0.3 && z < d + 0.3) ? null : 0.01), 5, k)
    W.sow(m, g, [-X + 1, -8, -16, 6], 26, () => 0.01, 6, [k[1], k[2]])
  })
  plant(m, [['cypress', -50.4, 19.2, 10], ['cypress', -50.4, 11.4, 11], ['fig', -30.3, 11.2, 4], ['orange', -30.2, 26.2, 3.6], ['orange', -26.2, 26.2, 3.4], ['pomegranate', -26.2, 12, 3], ['olive', -40, 11.2, 3.8], ['olive', -15.4, 12.2, 4], ['cypress', -14.4, 9.9, 9]])
  for (const [a, b, c, d, kind] of beds) Y.grow(m, a, b, c, d, kind)
  const iv = [1, 2].map((s) => W.ivy(m, 2.6, 3, s))
  m.part('ivy', { far: 240, shadow: false }, (g) => { for (const [i, x, y] of [[0, -32.9, -2.5], [1, 0.8, -2.4], [1, 39.4, -2.5]]) put(m, g, iv[i], x, y, FRONT - 0.68) })
}

function skyline(m) {
  m.part('far', { near: 1500 }, (g) => {
    const box = (R, y0, y1, top = M.rooftile) => { g.use(M.bands, 0xe4d7c6).box((R.x0 + R.x1) / 2, y0, (R.z0 + R.z1) / 2, R.x1 - R.x0, y1 - y0, R.z1 - R.z0, { bevel: 0, skip: 'top bottom' }); const w = min(R.x1 - R.x0, R.z1 - R.z0) / 2, lx = R.x1 - R.x0 > R.z1 - R.z0, k = y1 + w * 0.45, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, a = lx ? [R.x0 + w, k, cz] : [cx, k, R.z0 + w], b = lx ? [R.x1 - w, k, cz] : [cx, k, R.z1 - w]; g.use(top, 0xf2e2d2); const c = [[R.x0, y1, R.z1], [R.x1, y1, R.z1], [R.x1, y1, R.z0], [R.x0, y1, R.z0]]; lx ? g.quad(c[0], c[1], b, a).tri(c[1], c[2], b).quad(c[2], c[3], a, b).tri(c[3], c[0], a) : g.tri(c[0], c[1], b).quad(c[1], c[2], a, b).tri(c[2], c[3], a).quad(c[3], c[0], b, a) }
    g.use(M.bands, 0xe4d7c6).box(0, -9, 0.2, 2 * X, 9, 57.6, { bevel: 0, skip: 'bottom' })
    box({ ...LOGGIA, z0: Z0, z1: ZS }, 0, S3); box(TOWER, 0, TOWER.h); box(WING, 0, S2); box(BELV, S2, BELV.y + BELV.h)
    box({ x0: 0, x1: 34, z0: BACK, z1: -13.5 }, 0, 8); box({ x0: 43.8, x1: 51, z0: BACK, z1: 6 }, 0, 6.6); box({ x0: -51, x1: -15, z0: BACK, z1: -20 }, 0, 7.4); box({ x0: -51, x1: -43.6, z0: -0.6, z1: 8.6 }, 0, 4.8)
    for (let i = 0; i < 13; i++) g.use(M.plaster, 0x4a3c30).quad([-X + i * PITCH + 1.6, -7.5, 29.1], [-X + i * PITCH + 6.4, -7.5, 29.1], [-X + i * PITCH + 6.4, -1.6, 29.1], [-X + i * PITCH + 1.6, -1.6, 29.1])
  })
}
void [TAU, PLASTER]
