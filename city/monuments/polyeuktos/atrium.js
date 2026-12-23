// Forecourt with covered walks on three sides, gate to the street, fountain, and a small baptistery to the north. Excavated: pavement, foundations
// of a building north of the court (baptistery or part of Juliana's palace). The rest is conjecture. y = 0 is the pavement.
import { PI, random } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import * as W from '../churches/ruin.js'
import * as Y from '../churches/court.js'
import * as Fit from '../churches/fittings.js'
import * as Mural from '../churches/murals.js'
import { BRICK, INNER, MASON } from './dims.js'
import { STAIR } from './outside.js'
const { M, P, put } = L
const X = 17, Z0 = 24.4, Z1 = 57.6, H = 6.9
const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })

export default function atrium(m) {
  P.column(m, 'po-col', { h: 3.9, r: 0.27, shaft: M.proconnesian, kind: 'polyeuktos', impost: 0.25 })
  Y.portico(m, 'atrium-walk', { x0: -X + 0.9, z0: Z0 + 0.05, x1: X - 0.9, z1: Z1 - 0.9, d: 4, h: 3.9, col: 'po-col', bay: 3.46, sides: 'nsw', inner: INNER })
  walkRoofs(m)
  L.shell(m, 'atrium-walls', { far: 300 }, (g) => {
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? X : -X, Z0, Z1, (l) => {
      const door = s === 'n' ? [{ x: 16.4, y: 0, w: 1.5, h: 2.7 }] : []
      g.use(...MASON)
      L.facade(m, g, { len: l, ends: false, y: -0.3, h: H + 0.3, t: 0.9, openings: door.map((o) => ({ ...o, y: -0.3, h: 3 })), mats: { back: INNER }, bays: [3, 7.6, 12.2, 20.6, 25.2, 29.8].map((x) => ({ x, w: 2.7, y: 0.4, h: 3.1, steps: 1, windows: (x * 10) % 3 < 1 ? [] : [win(x, 2.3, 1.1, 1.2)] })) })
      for (const o of door) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: 0.9, f: 0.24 }); L.leaves(m, g, o.w, o.h, -0.5, 0) })
    })
    L.face(g, 'w', Z1, -X, X, (l) => {
      const c = l / 2, doors = [{ x: c, y: 0, w: 3, h: 4.3 }, ...[-6.4, 6.4].map((d) => ({ x: c + d, y: 0, w: 1.7, h: 3 }))]
      g.use(...MASON)
      L.facade(m, g, { len: l, ends: false, y: -0.3, h: H + 0.3, t: 0.9, openings: doors.map((o) => ({ ...o, y: -0.3, h: o.h + 0.3 })), mats: { back: INNER, reveal: MASON }, bays: [-14, -10.4, 10.4, 14].map((d) => ({ x: c + d, w: 2.7, y: 0.4, h: 3.1, steps: 2, windows: [win(c + d, 2.3, 1.2, 1.2)] })) })
      for (const o of doors) g.at(o.x, 0, 0, () => { L.doorframe(g, o.w, o.h, { depth: 0.9, f: o.w > 2 ? 0.46 : 0.28 }); L.leaves(m, g, o.w, o.h, -0.55, 1.45) })
      const q = g.solid
      g.solid = false
      if (g.level !== 2) for (const o of doors) L.voussoirs(g, { x: o.x, y: o.y, w: o.w + 0.5, h: o.h + 0.75, arch: 0.35 }, { w: 0.4, hood: true })
      g.solid = q
    })
    const q = g.solid
    g.solid = false
    // Coping of tiles on the walls.
    g.use(M.rooftile, 0xeedccc)
    const relief = g.level ? 0 : 1, yy = H + 0.02
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = Z0 + ((Z1 - Z0) * i) / 3, b = Z0 + ((Z1 - Z0) * (i + 1)) / 3, o = s * (X + 0.2), k = s * (X - 1.15), t = s * (X - 0.45); s > 0 ? g.tiles([o, yy, b], [o, yy, a], [t, yy + 0.34, a], [t, yy + 0.34, b], { relief }).tiles([k, yy, a], [k, yy, b], [t, yy + 0.34, b], [t, yy + 0.34, a], { relief }) : g.tiles([o, yy, a], [o, yy, b], [t, yy + 0.34, b], [t, yy + 0.34, a], { relief }).tiles([k, yy, b], [k, yy, a], [t, yy + 0.34, a], [t, yy + 0.34, b], { relief }) }
    for (let i = 0; i < 3; i++) { const a = -X + (2 * X * i) / 3, b = -X + (2 * X * (i + 1)) / 3; g.tiles([a, yy, Z1 + 0.2], [b, yy, Z1 + 0.2], [b, yy + 0.34, Z1 - 0.45], [a, yy + 0.34, Z1 - 0.45], { relief }).tiles([b, yy, Z1 - 1.15], [a, yy, Z1 - 1.15], [a, yy + 0.34, Z1 - 0.45], [b, yy + 0.34, Z1 - 0.45], { relief }) }
    g.solid = q
  })
  m.part('atrium-floor', { solid: true, far: 1300 }, (g) => {
    g.use(M.paving, 0xe6dac8).quad([-X + 0.4, -0.02, Z1 + 1.8], [X - 0.4, -0.02, Z1 + 1.8], [X - 0.4, -0.02, Z0 - 0.4], [-X + 0.4, -0.02, Z0 - 0.4])
    for (const s of [-1, 1]) g.quad([s * 21.4 - 4.4, -0.03, Z1 - 1], [s * 21.4 + 4.4, -0.03, Z1 - 1], [s * 21.4 + 4.4, -0.03, Z0], [s * 21.4 - 4.4, -0.03, Z0])
    g.solid = false
    const r = 11.6
    L.slabFloor(g, -r, Z0 + 0.1, r, Z1 - 5.2, 0, { a: 1.9, b: 1.1, tint: 0xd3c8b4, vary: 0.24, tilt: 0.006 })
    for (const s of [-1, 1]) g.use(M.opusfloor, 0xe6dac6).quad([s * 14.1 - 1.9, 0.012, Z1 - 1], [s * 14.1 + 1.9, 0.012, Z1 - 1], [s * 14.1 + 1.9, 0.012, Z0 + 0.1], [s * 14.1 - 1.9, 0.012, Z0 + 0.1])
    g.quad([-12.2, 0.012, Z1 - 1], [12.2, 0.012, Z1 - 1], [12.2, 0.012, Z1 - 4.7], [-12.2, 0.012, Z1 - 4.7])
  })
  m.part('atrium-things', { far: 260 }, (g) => {
    g.at(0, 0, 41.8, () => L.phiale(m, g, { r: 2.5, h: 3.3, shaft: M.verde }))
    for (const s of [-1, 1]) { g.collidable(() => { g.use(M.marble, 0xe2d8c6).box(s * 9.4, 0, 33.6, 1.3, 0.14, 1.3, { bevel: 0.02 }).box(s * 9.4, 0.14, 33.6, 0.95, 1.05, 0.95, { bevel: 0.03 }) }); put(m, g, 'po-col', s * 9.4, 1.19, 33.6, 0, { scale: [1.1, 0.95, 1.1] }); g.at(s * 9.4, 1.19 + 3.9 * 0.95 - 0.02, 33.6, () => { g.use(M.marble, 0xe2d8c6).box(0, 0, 0, 0.62, 0.2, 0.62, { bevel: 0.03 }); g.use(M.bronze).lathe([[0.2, 0.2], [0.2, 0.25], [0.11, 0.3], [0.07, 0.38], [0.15, 0.48], [0.16, 0.56], [0.1, 0.65], [0.15, 0.665], [0.15, 0.69], [0, 0.69]], { seg: 20 }); g.at(0, 0.685, 0, () => P.cross(g, 1.1, { mat: M.bronze })) }) }
    const k = W.weeds(m), r = random(6)
    W.sow(m, g, [-11.4, Z0 + 8, 11.4, 52], 46, (x, z) => (Math.abs(x) < 2 || Math.hypot(x, z - 41.8) < 3.3 ? null : 0), 8, [k[2], k[2], k[1]])
    W.sow(m, g, [STAIR + 1.1, Z0 + 0.1, 11.8, Z0 + 0.6], 14, () => 0, 9)
    W.sow(m, g, [-11.8, Z0 + 0.1, -STAIR - 1.1, Z0 + 0.6], 14, () => 0, 10)
    void r
  })
  // Painted dado, benches, lamps and drains in the walks.
  m.part('atrium-paint', { interior: true, far: 160 }, (g) => {
    const x = X - 0.9, z = Z1 - 0.9, dado = (side, at, a, b) => L.face(g, side, at, a, b, (l) => {
      const n = Math.max(1, Math.round(l / 3.4)), w = l / n
      for (let i = 0; i < n; i++) g.at(i * w, 0, 0, 0, () => Mural.field(g, w, 0.14, 1.75, [], { sky: [0x9a5a48, 0x8d8a74, 0xb8986a][(i * 5 + (side === 'e' ? 1 : 0)) % 3], earth: 0x4a2c26, split: 0.13 }))
      Mural.strip(g, 0, l, 1.86, 0.3, 'scroll', { m })
    })
    dado('n', x, Z0 + 0.1, z)
    dado('s', -x, Z0 + 0.1, Z0 + 15.5); dado('s', -x, Z0 + 17.4, z)
    for (const s of [-1, 1]) for (const [a, b] of [[2.1, 5.2], [7.6, x]]) dado('e', z, s > 0 ? a : -b, s > 0 ? b : -a)
  })
  L.hangingLamp(m, 'glass-lamp', 1.3)
  m.part('atrium-goods', { far: 200 }, (g) => {
    const x = X - 0.9, z = Z1 - 0.9, set = (n, ...a) => put(m, g, n, ...a)
    for (const s of [-1, 1]) {
      for (const q of [28.6, 36.2, 46, 52.6]) set(Fit.wallBench(m, 2.4), s * (x - 0.03), 0, q, (-s * PI) / 2)
      for (const q of [27.8, 34.8, 41.7, 48.6]) { set('glass-lamp', s * 14.1, 3.3, q, 0, { scale: [1, 1.7, 1], solid: false }); L.lampAt(m, g, s * 14.1, 3.3, q, 1.2) }
      set(Fit.wallBench(m, 2.4), s * 11.6, 0, z - 0.03, PI)
      for (const q of [31, 50.6]) set(Fit.drain(m), s * 10.3, 0.008, q)
      g.collidable(() => g.at(s * 6.8, 0, 50.9, PI, () => g.use(M.marble, 0xe0d5c2).box(0, 0.34, 0, 2.4, 0.13, 0.52, { bevel: 0.025 }).box(-0.85, -0.02, 0, 0.26, 0.37, 0.44).box(0.85, -0.02, 0, 0.26, 0.37, 0.44)))
    }
    set(Fit.jars(m), -14.9, 0, z - 0.6, PI); set(Fit.cleaning(m), 15, 0, z - 0.06, PI); set(Fit.bench(m, 1.6), 14.6, 0, 26.2, PI / 2 + 0.05)
  })
  baptistery(m)
  m.extra('trees', [['cypress', 21.4, 30, 11], ['cypress', 21.8, 36.2, 12.5], ['cypress', 21.2, 42.6, 10], ['fig', 21.6, 49, 4.6], ['olive', 20.8, 54, 4], ['fruit', -21.2, 28.6, 4.2], ['pomegranate', -23.4, 31.4, 2.8], ['cypress', -21.4, 52.6, 11], ['fig', -23.4, 55.4, 4]])
}
/** Small domed building beside the court. Closed. */
function baptistery(m) {
  const x = -21.55, z = 41, a = 3.95, h = 5.4
  L.shell(m, 'baptistery', { far: 260 }, (g) => g.at(x, 0, z, 0, () => {
    for (const s of ['n', 's', 'e', 'w']) L.face(g, s, s === 's' || s === 'w' ? a : -a, -a, a, (l) => {
      const door = s === 's' ? [{ x: a, y: -0.3, w: 1.4, h: 2.8 }] : []
      g.use(...MASON)
      L.facade(m, g, { len: l, ends: false, y: -0.3, h: h + 0.3, t: 0.8, openings: door, mats: { back: INNER }, bays: door.length ? [{ x: a, w: 5.2, y: 3.1, h: 0.1, arch: 0.6, steps: 1, windows: [win(a, 3.3, 1.2, 0.5)] }] : [{ x: a, w: 5.4, y: 0.4, h: 2, arch: 0.8, steps: 2, windows: [win(a, 1.8, 1.3, 1.3)] }] })
      const q = g.solid
      g.solid = false
      L.eaves(m, g, [[0, 0], [l, 0]], h - 0.34, { rows: 1 })
      if (door.length) g.at(a, 0, 0, () => { L.doorframe(g, 1.4, 2.5, { depth: 0.8, f: 0.26 }); L.leaves(m, g, 1.4, 2.5, -0.4, 0) })
      g.solid = q
    })
    g.solid = false
    const e = a + 0.35, y = h + 0.06, k = 2.9, up = 1.0
    for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i * PI) / 2, () => { const c = [[-e, y, e], [e, y, e], [k * 0.9, y + up, k * 0.9], [-k * 0.9, y + up, k * 0.9]]; g.use(M.rooftile, 0xf2e2d2).tiles(...c, { relief: g.level ? 0 : 1 }); if (g.level !== 2) L.boards(g, c) })
    L.drumDome(m, g, null, { y: h + 0.5, r: 2.6, n: 8, h: 2.3, t: 0.55, outer: BRICK, cap: [M.rooftile, 0xf2e2d2], cross: 0.9, shell: 0.75 })
  }))
}
/** Tiles of the walks. The ones that Y.portico lays along the long sides face down, so all three slopes are laid here instead. */
function walkRoofs(m) {
  m.parts = m.parts.filter((p) => !p.name.startsWith('atrium-walk-roof'))
  const x = X - 0.9, z = Z1 - 0.9, X1 = x - 4, zc = z - 4, top = 3.9 + 1.55, e = top + 0.16, up = 4 * 0.32, o = 0.5, z0 = Z0 + 0.05
  L.roof(m, 'walk-tiles', [
    [[X1 - o, e - 0.1, z0], [X1 - o, e - 0.1, zc - o], [x, e + up, z], [x, e + up, z0]],
    [[-X1 + o, e - 0.1, zc - o], [-X1 + o, e - 0.1, z0], [-x, e + up, z0], [-x, e + up, z]],
    [[X1 - o, e - 0.1, zc - o], [-X1 + o, e - 0.1, zc - o], [-x, e + up, z], [x, e + up, z]],
  ], { far: 1200, tint: 0xf4e6d8 })
}
