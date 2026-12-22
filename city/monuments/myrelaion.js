// Myrelaion: the church of Romanos I (about 922) on its vaulted substructure, beside his palace on top of a huge late antique rotunda.
import { PI, TAU, cos, hypot, sin, sqrt } from '../kit/geom.js'
import * as L from './churches/lib.js'
import { build as church } from './churches/cross.js'
const { M, P, put } = L
const BRICK = [M.brick, 0xf2ddcb], OLD = [M.bands, 0xeadcc6], INNER = [M.plaster, 0xeee2cc]
const T = 4.4, CX = -1, CZ = 37, R = 20.9, RI = 14.8

export default function build(m) {
  const f = L.frame(m, { y: T, z: 2, tag: 'upper-' })
  const c = church(f, {
    id: 'myr', r: 1.95, b: 1.65, e: 1.7, d: 2.3, h: 3.75, t: 0.8, wall: BRICK, inner: [M.plaster, 0xf0e4cf], vault: [M.goldmosaic, 0xf4e8d4], paint: M.mosaic, conch: [M.goldmosaic, 0xffffff], shafts: [M.proconnesian], buttress: 0.44, sideDoor: null,
    drum: { n: 8, h: 2.5, lobes: 8, outer: BRICK, ripple: 0.26, cross: 1 }, dado: [{ h: 1.1, w: 0.95, mats: [M.proconnesian, M.rosso, M.proconnesian, M.verde] }], cloth: 0x6b2f5a, templon: { shaft: M.proconnesian }, apseWin: { y: 1.9, w: 0.95, h: 1.5 },
  })
  base(m, c)
  rotunda(m)
  cistern(m)
  palace(m)
  m.zone('Myrelaion', [[-12, -14], [12, -14], [12, 17], [-12, 17]])
  m.zone('Church of the Myrelaion', L.rect(-6, -8, 6, 11), T - 0.5, T + 20)
  m.zone('Palace of Romanos Lekapenos', L.arcPts(CX, CZ, R + 1, 0, TAU, 20), T - 0.6)
  m.stop('street', { title: 'The Myrelaion', x: 12.6, y: 0, z: -9.6, yaw: -2.32, pitch: 0.2, note: 'Emperor Romanos Lekapenos built this small brick church beside his house about 922 and was buried here with his family.' })
  m.stop('nave', { title: 'Myrelaion, under the dome', x: 0.5, y: T, z: 5.2, yaw: -0.05, pitch: 0.2, note: 'The dome is folded like an umbrella over eight windows. The marble and mosaic that once covered the walls are lost, so their design is a guess.' })
  m.stop('terrace', { title: 'The palace terrace', x: 7.4, y: T, z: 17.2, yaw: -2.56, pitch: 0.12, note: 'The palace stood on a round building of about 400, 42 metres across. Its halls were filled with columns to make a cistern.' })
  m.stop('cistern', { title: 'The rotunda cistern', x: 11.2, y: 0, z: CZ, yaw: -PI / 2, pitch: 0.02, note: 'About seventy reused columns carry the brick vaults. It is one of the few places where the old rotunda can still be entered.' })
}

/** Substructure under church and terrace, with buttresses, and the stair from the street. */
function base(m, c) {
  const X = c.XO + 0.3, z0 = c.EO + 2 - 0.3, z1 = 11.2, zT = 18.8, XT = 9
  L.shell(m, 'base', {}, (g) => {
    const bays = (l, n, door = -1) => Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * l) / n, w: l / n - 0.95, y: 0, h: T - 0.9 - (l / n - 0.95) / 2, steps: 1, windows: i === door ? [] : [{ x: ((i + 0.5) * l) / n, y: 1.5, w: 0.5, h: 0.9, arch: 1 }] }))
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? X : -X, z0, z1, (l) => { g.use(...BRICK); L.facade(m, g, { len: l, y: 0, h: T, t: 0.9, bays: bays(l, 5) }); if (g.level < 2) for (let i = 1; i < 5; i++) g.use(...BRICK).lathe([[0.42, 0], [0.42, T]], { x: (i * l) / 5, seg: g.level ? 6 : 14, start: -PI / 2, sweep: PI }) })
    L.face(g, 'e', z0, -X, X, (l) => { g.use(...BRICK); L.facade(m, g, { len: l, y: 0, h: T, t: 0.9 }) })
    for (const [x, r] of [[0, c.ra + 0.95], [-c.xs, 1.45], [c.xs, 1.45]]) g.use(...BRICK).lathe([[r / cos(PI / 6), 0], [r / cos(PI / 6), T - 0.25], [r / cos(PI / 6) - 0.12, T]], { x, z: z0, seg: 3, start: PI / 2, sweep: PI, crease: 0 })
    // Terrace block between church and palace.
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? XT : -XT, z1, zT, (l) => { g.use(...OLD); L.facade(m, g, { len: l, y: 0, h: T, t: 0.9, bays: [{ x: l * 0.42, w: 3, y: 0, h: T - 2.6, steps: 1, windows: [] }] }) })
    for (const s of [-1, 1]) L.face(g, 'e', z1, s > 0 ? X - 0.9 : -XT, s > 0 ? XT : -X + 0.9, (l) => g.use(...OLD).wall(l, 0, T, 0.9))
  })
  m.part('terrace', { solid: true, far: 1500 }, (g) => {
    g.use(M.marblefloor, 0xd8ccb8).quad([-XT, T, zT], [XT, T, zT], [XT, T, z1], [-XT, T, z1]).quad([-X, T, z1], [X, T, z1], [X, T, c.ZN + 1.9], [-X, T, c.ZN + 1.9])
    g.use(M.marble, 0xe0d6c4)
    for (const s of [-1, 1]) g.quad([s > 0 ? c.XO : -X, T - 0.01, z1], [s > 0 ? X : -c.XO, T - 0.01, z1], [s > 0 ? X : -c.XO, T - 0.01, z0], [s > 0 ? c.XO : -X, T - 0.01, z0])
    g.use(M.paving, 0xe4d8c4).quad([-10.6, -0.01, 14], [13.4, -0.01, 14], [13.4, -0.01, -12.6], [-10.6, -0.01, -12.6])
    // Stair along the south side.
    const n = 25, run = 0.3, x = X + 0.44 + 1.05
    g.at(x, 0, z1 + 0.05 - n * run, PI, () => g.use(M.marble, 0xd6cbb8).stairs(0, 0, 0, 1.9, n, T / n, run))
    const a = z1 - n * run
    for (const [px, w] of [[x + 1.1, 0.3]]) g.at(px, 0, 0, -PI / 2, () => g.use(M.marble, 0xdcd2c0).prismY([[a, 0], [z1, 0], [z1, T + 0.95], [a, 0.95]], w))
  })
  m.part('terrace-rail', { far: 300, solid: true }, (g) => { for (const [x0, za, x1, zb] of [[XT - 0.2, z1 + 0.1, XT - 0.2, zT], [-XT + 0.2, z1, -XT + 0.2, zT], [-XT, z1 + 0.15, -X, z1 + 0.15]]) { const l = hypot(x1 - x0, zb - za); g.at((x0 + x1) / 2, T, (za + zb) / 2, x0 === x1 ? PI / 2 : 0, () => P.parapet(g, l, { h: 1.0 })) } })
}

function rotunda(m) {
  const door = { x: (PI / 2) * R, y: 0, w: 1.5, h: 2.5, arch: 0.6 }, gap = 0.45
  L.shell(m, 'rotunda', {}, (g) => g.at(CX, 0, CZ, () => {
    const low = g.level === 2
    g.use(...OLD).curvedWall(R, 0, TAU, -0.2, T + 0.2, R - RI, low ? [] : [door], { step: low ? 6 : 2.6, mats: { front: OLD, back: [M.plasterWorn, 0xbfb09a], reveal: [M.ashlar, 0xddd2bd] }, seg: 8 })
    if (low) return
    const q = g.solid
    g.solid = false
    // Big ashlar pilasters and a worn string course of the first building.
    for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; if (Math.abs(a - PI) > gap) g.at(0, 0, 0, a, () => g.use(M.ashlar, 0xe0d5c0).box(0, -0.1, R + 0.02, 1.15, T - 0.35, 0.5, { bevel: 0.02 })) }
    g.use(M.marble, 0xd9cebb).lathe([[R, T - 0.42], [R + 0.3, T - 0.3], [R + 0.36, T - 0.12], [R + 0.36, T], [R - 0.4, T]], { seg: 96 })
    g.solid = q
    g.at(0, 0, 0, PI / 2, () => g.at(0, 0, R + 0.02, () => { L.voussoirs(g, { ...door, x: 0 }, { w: 0.4, z: 0.05 }) }))
  }))
  m.part('rotunda-top', { solid: true, far: 1500 }, (g) => g.at(CX, 0, CZ, () => {
    g.use(M.paving, 0xe6dac5).lathe([[R - 0.02, T], [0, T + 0.0005]], { seg: 64 })
    g.use(...OLD).curvedWall(R, PI + gap, PI * 3 - gap, T, 0.95, 0.45, [], { step: 2.2 })
    g.use(M.marble, 0xe0d6c4).curvedWall(R + 0.08, PI + gap, PI * 3 - gap, T + 0.95, 0.12, 0.6, [], { step: 2.2 })
  }))
}

/** The hall of columns inside the old rotunda, half full of water. */
function cistern(m) {
  const s = 3.3, y0 = -1.6, h = 3.7, top = y0 + h
  m.hole(L.arcPts(CX, CZ, RI + 0.1, 0, TAU, 40).slice(0, 40))
  L.slimColumn(m, 'cistern-shaft', { h, r: 0.24, shaft: M.proconnesian, tint: 0xd5ccbb, kind: 'impost', interior: true, cap: 0.5 })
  const bay = L.vaultBay(m, s, s, 1.55, [M.brick, 0xd9c2ae], 6)
  m.part('cistern', { interior: true, solid: true }, (g) => g.at(CX, 0, CZ, () => {
    g.use(M.plaster, 0x9c8f7a).lathe([[RI + 0.1, y0], [0, y0 + 0.001]], { seg: 40 })
    g.use(M.plasterWorn, 0xb9aa93).curvedWall(RI + 0.02, 0, TAU, y0, 0 - y0, 0.02, [], { step: 1.5, mats: { back: [M.plasterWorn, 0xb9aa93] } })
    const n = 5, r = RI - 0.5
    g.solid = false
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = (i + 0.5) * s, z = (j + 0.5) * s
      if (hypot(x, z) < r) put(m, g, 'cistern-shaft', x, y0, z, 0, { tint: [0xffffff, 0xe6dccb, 0xd0dcc4][(i * 7 + j * 3 + 50) % 3] })
      if (hypot(i * s, j * s) < RI + 2.2) put(m, g, bay, i * s, top, j * s)
    }
    g.use(M.brick, 0xcbb5a2).quad([-RI, T - 0.3, -RI], [RI, T - 0.3, -RI], [RI, T - 0.3, RI], [-RI, T - 0.3, RI])
    // Landing inside the door and a plank walk to the middle.
    g.solid = true
    g.use(M.ashlar, 0xcfc3ae).box(RI - 1.0, y0, 0, 2.4, -y0, 3.4, { bevel: 0.02 })
    g.use(M.planks, 0xa58c70)
    for (let i = 0; i < 44; i++) g.box(RI - 2.35 - i * 0.29, -0.07, 0.02 * sin(i * 3), 0.27, 0.06, 1.25 + 0.05 * sin(i * 7), { bevel: 0.006 })
    g.use(M.timber, 0xbda68a)
    for (const q of [-0.48, 0.48]) g.box(RI - 8.6, -0.22, q, 12.8, 0.15, 0.14, { bevel: 0 })
    for (let i = 0; i < 5; i++) for (const q of [-0.48, 0.48]) g.box(RI - 3.2 - i * 2.8, y0, q, 0.14, -y0 - 0.2, 0.14, { bevel: 0 })
    g.solid = false
    // Clay lamps on brackets.
    for (const [x, z] of [[RI - 1.2, 1.4], [s * 2 + 1.65, 1.15], [s + 1.65, -1.15], [1.65, 1.15], [-1.65, -1.15], [1.65, -s - 1.4], [1.65, s + 1.4], [-s * 2 - 1.65, 1.6]]) { put(m, g, 'glass-lamp', x, 1.35, z, 0, { scale: [1.4, 0.9, 1.4] }); L.lampAt(m, g, x, 1.35, z, 14) }
  }))
  L.hangingLamp(m, 'glass-lamp', 2.2)
  m.extra('water', [{ poly: L.arcPts(CX, CZ, RI + 0.05, 0, TAU, 40).slice(0, 40), y: -0.75, ripple: 0.25, drips: true }])
  m.volume([CX - RI - 1.4, y0 - 0.6, CZ - RI - 1.4], [CX + R + 1.2, T - 0.05, CZ + RI + 1.4], 0.8)
}

/** The house of Romanos: a hall on two floors with an arcade facing the church. */
function palace(m) {
  const x0 = -15, x1 = 13, z0 = 33.4, z1 = 50, H = 8.6, G = 4.7, t = 0.7, zp = 29.6, n = 8, w = (x1 - x0) / n
  L.column(m, 'palace-col', { h: 3.3, r: 0.23, shaft: M.verde, kind: 'corinthian', impost: 0.2 })
  P.polykandelon(m, 'hall-ring', { r: 0.8, n: 12, drop: H - 3.7 })
  const win = (x, y, ww = 0.9, h = 1.4) => ({ x, y, w: ww, h, arch: 1 })
  const bay = L.piece(m, 'palace-bay', { far: 120, plain: 320, coarse: false }, (g) => { // front wall above the portico, one arch wide
    g.use(...BRICK)
    L.facade(m, g, { len: w, y: G + 0.7, h: H - G - 0.7, t, mats: { back: INNER }, bays: [{ x: w / 2, w: w - 0.8, y: G + 1.0, h: 1.0, steps: 2, windows: [win(w / 2 - 0.62, G + 1.3, 0.75, 1.1), win(w / 2 + 0.62, G + 1.3, 0.75, 1.1)] }] })
  })
  const side = L.piece(m, 'palace-side', { far: 120, plain: 320, coarse: false }, (g) => {
    const l = (z1 - z0) / 5
    g.use(...BRICK)
    L.facade(m, g, { len: l, y: 0, h: H, t, mats: { back: INNER }, bays: [{ x: l / 2, w: l - 0.8, y: 0.4, h: H - 2.4 - (l - 0.8) / 2, steps: 2, windows: [win(l / 2, 1.6), win(l / 2, G + 1.1)] }] })
  })
  const f = L.frame(m, { y: T, tag: 'palace-' })
  L.shell(f, 'walls', {}, (g) => {
    L.face(g, 'e', z0, x0, x1, (l) => {
      const d = [{ x: l / 2, y: 0, w: 2, h: 3.3 }, { x: l / 2 - 2 * w, y: 0, w: 1.3, h: 2.6 }, { x: l / 2 + 2 * w, y: 0, w: 1.3, h: 2.6 }]
      g.use(...INNER)
      L.facade(m, g, { len: l, y: 0, h: G + 0.7, t, openings: d, mats: { front: INNER, back: INNER } })
      for (const q of d) g.at(q.x, 0, 0, () => { L.doorframe(g, q.w, q.h, { depth: t }); if (!g.level) g.at(0, 0, -0.4, () => P.doors(g, q.w, q.h, { open: 1.35, tint: 0xa9805a })) })
      if (g.level === 2) { g.use(...BRICK).wall(l, G + 0.7, H - G - 0.7, t); for (let i = 0; i < n; i++) L.darkWindows(g, [win((i + 0.5) * w, G + 1.3, 1.5, 1.1)]) } else for (let i = 0; i < n; i++) put(m, g, bay, i * w, 0, 0)
      if (g.level === 1) g.use(...BRICK).wall(l, G + 0.7, H - G - 0.7, t)
      const q = g.solid
      g.solid = false
      L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 2 })
      g.solid = q
    })
    for (const [s, X, a, b] of [['n', x0, z0, z1], ['s', x1, z0, z1]]) L.face(g, s, X, a, b, (l) => { if (g.level) { g.use(...BRICK).wall(l, 0, H, t); for (let i = 0; i < 5; i++) L.darkWindows(g, [win(((i + 0.5) * l) / 5, 1.6), win(((i + 0.5) * l) / 5, G + 1.1)]) } else for (let i = 0; i < 5; i++) put(m, g, side, (i * l) / 5, 0, 0); const q = g.solid; g.solid = false; L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 2 }); g.solid = q })
    L.face(g, 'w', z1, x0, x1, (l) => { g.use(...BRICK); L.facade(m, g, { len: l, y: 0, h: H, t, mats: { back: INNER }, bays: [0.5, 2.5, 5.5, 7.5].map((i) => ({ x: (i * l) / 8, w: 2.4, y: 0.4, h: H - 3.6, steps: 1, windows: [win((i * l) / 8, 1.6), win((i * l) / 8, G + 1.1)] })) }); const q = g.solid; g.solid = false; L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 2 }); g.solid = q })
    // Portico.
    L.face(g, 'e', zp, x0, x1, (l) => {
      const list = Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * w, y: 3.3, w: w - 0.5, h: 0.03, arch: 0.8 })), q = g.solid
      g.solid = false
      g.use(...BRICK).wall(l, 3.3, 1.75, 0.55, list, { mats: { back: INNER }, seg: g.level ? 6 : 14 })
      for (const o of list) L.voussoirs(g, o, { w: 0.3, hood: true })
      for (let i = 0; i <= n; i++) if (i % n) put(m, g, 'palace-col', i * w, 0, -0.27)
      L.eaves(m, g, [[0, 0], [l, 0]], 4.75, { rows: 1 })
      g.solid = q
      for (const x of [0.28, l - 0.28]) g.use(...BRICK).box(x, 0, -0.28, 0.56, 3.3, 0.56, { bevel: 0.01 })
    })
    if (g.level === 2) return
    g.use(M.planks, 0xb89a78).quad([x0, 5.1, zp], [x1, 5.1, zp], [x1, 5.5, z0], [x0, 5.5, z0])
    g.use(...INNER).quad([x0, H - 0.1, z0], [x1, H - 0.1, z0], [x1, H - 0.1, z1], [x0, H - 0.1, z1])
    for (const s of ['n', 's']) L.face(g, s, s === 's' ? x1 : x0, zp, z0, (l) => g.use(...BRICK).wall(l, 0, 0, 0.5, [{ x: l / 2, y: 0, w: 1.8, h: 2.8, arch: 1 }], { topline: s === 's' ? [[0, 5.5], [l, 5.05]] : [[0, 5.05], [l, 5.5]], mats: { back: INNER } }))
  })
  L.roofOver(f, 'roof', 'x', x0, z0, x1, z1, H, 2.9)
  L.shell(f, 'gables', { solid: false }, (g) => { for (const s of ['n', 's']) L.face(g, s, s === 's' ? x1 : x0, z0, z1, (l) => g.use(...BRICK).wall(l, H, 0, 0.5, [], { topline: [[0, H], [l / 2, H + 2.9], [l, H]] })) })
  L.roof(f, 'portico-roof', [[[x1 + 0.3, 5.1, zp - 0.35], [x0 - 0.3, 5.1, zp - 0.35], [x0 - 0.3, 5.62, z0 + 0.02], [x1 + 0.3, 5.62, z0 + 0.02]]])
  f.part('hall', { interior: true }, (g) => {
    const a = x0 + t, b = x1 - t, c = z0 + t, d = z1 - t, xm = (x0 + x1) / 2
    g.collidable(() => g.use(M.marblefloor, 0xe4dac9).quad([a, 0.01, d], [b, 0.01, d], [b, 0.01, zp], [a, 0.01, zp]))
    L.slabFloor(g, a, c, b, d, 0.012, { a: 1.8, b: 1 })
    for (let i = -1; i <= 1; i++) L.opusField(g, xm + i * 7.6 - 3, (c + d) / 2 - 3, xm + i * 7.6 + 3, (c + d) / 2 + 3, 0.014)
    for (const [s, X, p, q, holes] of [['s', a, c, d, []], ['n', b, c, d, []], ['e', d, a, b, []], ['w', c, a, b, [[xm, 1.35], [xm - 2 * w, 0.95], [xm + 2 * w, 0.95]]]]) L.face(g, s, X, p, q, (l) => { L.revet(g, l, 0, 1.55, holes.map(([z, ww]) => ({ x0: z - p - ww, x1: z - p + ww, y0: 0, y1: 2 })), { seed: 3, rows: [{ h: 1.2, w: 1.1, mats: [M.verde, M.proconnesian, M.rosso, M.proconnesian] }] }); if (!holes.length) L.carvedCornice(g, [[0, 0.02], [l, 0.02]], 1.55, 0.14, { caps: false }) })
    // Two rows of posts with a beam ceiling, couches along the walls, a throne on two steps.
    g.use(M.timber, 0xd8bd9c)
    for (let i = 0; i <= 18; i++) g.box(a + 0.3 + (i * (b - a - 0.6)) / 18, H - 0.42, (c + d) / 2, 0.24, 0.3, d - c, { bevel: 0 })
    g.collidable(() => { g.use(M.marble, 0xe9e0d0).box(xm, 0, d - 1.5, 5, 0.18, 3, { bevel: 0.02 }).box(xm, 0.18, d - 1.1, 3.4, 0.18, 2.2, { bevel: 0.02 }); g.use(M.gilt, 0xe8c891).box(xm, 0.36, d - 0.9, 1.3, 0.45, 0.7, { bevel: 0.03 }).box(xm, 0.8, d - 0.55, 1.3, 1.2, 0.12, { bevel: 0.03 }) })
    g.use(M.cloth, 0x7b2d58).box(xm, 0.81, d - 0.92, 1.1, 0.12, 0.6, { bevel: 0.04 })
    for (const s of [-1, 1]) g.collidable(() => { g.use(M.planks, 0xa9825f).box(xm + s * 9, 0, d - 0.6, 6, 0.42, 0.75, { bevel: 0.02 }); g.use(M.cloth, 0xb0483a).box(xm + s * 9, 0.42, d - 0.6, 5.9, 0.1, 0.72, { bevel: 0.03 }) })
    for (const x of [-9, 0, 9]) { put(m, g, 'hall-ring', xm + x, 3.6, (c + d) / 2); L.lampAt(m, g, xm + x, 3.7, (c + d) / 2, 7) }
  })
  m.volume([x0 - 1.1, T - 0.3, zp - 1.1], [x1 + 1.1, T + H + 1, z1 + 1.1], 0.6)
  m.part('sky', { near: 1440 }, (g) => {
    g.use(...OLD).lathe([[R, 0], [R, T + 1]], { x: CX, z: CZ, seg: 18 })
    g.use(M.paving, 0xe6dac5).lathe([[R, T + 1], [0, T + 1.01]], { x: CX, z: CZ, seg: 18 })
    g.use(...BRICK).box((x0 + x1) / 2, T, (z0 + z1) / 2, x1 - x0, H, z1 - z0, { bevel: 0, skip: 'top bottom' }).box(0, 0, 2, 11, T, 16, { bevel: 0, skip: 'bottom' }).box(0, 0, 15, 18, T, 8, { bevel: 0, skip: 'bottom' })
    const y = T + H, c = (z0 + z1) / 2
    g.use(M.rooftile).quad([x0, y, z1], [x1, y, z1], [x1, y + 2.9, c], [x0, y + 2.9, c]).quad([x1, y, z0], [x0, y, z0], [x0, y + 2.9, c], [x1, y + 2.9, c])
    g.use(...BRICK).tri([x1, y, z1], [x1, y, z0], [x1, y + 2.9, c]).tri([x0, y, z0], [x0, y, z1], [x0, y + 2.9, c])
  })
  void sqrt
}
