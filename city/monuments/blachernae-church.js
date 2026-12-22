// Theotokos of Blachernae about 1000: long timber-roofed basilica with side arms, the round chapel of the robe (Soros) and the holy bath.
import { PI, cos, lerp, max, sin } from '../kit/geom.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'
import * as Y from './churches/court.js'
import { basilica, furnish } from './churches/basilica.js'
import { rotunda, spring } from './churches/round.js'
const { M, P, put } = L
const WALL = [M.bands, 0xf6ead9], BRICK = [M.brick, 0xf0dccc], INNER = [M.plaster, 0xf3e6cf]

export default function build(m) {
  const o = {
    id: 'bl', nw: 6, aw: 4.3, z0: -26, z1: 22, n: 11, col: { h: 5.2, r: 0.36, shafts: [M.verde], kind: 'corinthian' }, clear: 3.4, narthex: 4.6, porch: 'doors', wall: WALL, inner: INNER, upper: [M.goldmosaic, 0xf2e4c8], spandrel: [M.mosaic, 0xd9c496], floor: 'opus',
    apse: { r: 4.4, sides: 3, h: 6.9 }, synthronon: 2, door: [2.2, 3.7], arms: { s: [8, 9], n: [2, 3] },
    ceiling: (g, y, k) => ceiling(g, y, k, -26, 22),
    conch: (g, c, r) => {
      c.at(0, 0.7, 4.7, () => A.saint(c, { kind: 'virgin', name: null, mantle: 0x3b2540 }))
      for (const s of [-1, 1]) c.at(s * 2.9, 0.6, 3.9, () => A.saint(c, { kind: 'angel', tunic: 0xd9d6cc, mantle: s < 0 ? 0x9fb4c0 : 0xc9a9a0 }))
      c.at(-r * 1.5, 0.05, 1, () => A.border(c, r * 3, 0, 0.45, 'jewels'))
    },
  }
  const k = basilica(m, o)
  furnish(m, o, k, { d: 6, templon: { shaft: M.verde, n: 6 }, ambo: -8, lamps: 4, altar: { shaft: M.gilt } })
  saints(m, o, k)
  arms(m, k)
  chapels(m, k)
  court(m, k)
  m.volume([-20.6, -1, k.ZE - k.r - 2.2], [20.6, k.top + 1, k.Z2 + 1.3], 0.8)
  m.zone('Church of the Mother of God at Blachernae', L.rect(-19.5, k.ZE - 6, 19.5, k.Z2))
  m.zone('Blachernae, the court', L.rect(-15, k.Z2, 15, 48))
  m.zone('Soros chapel, Blachernae', L.arcPts(41, 16, 8.4, 0, PI * 2, 16))
  m.zone('Holy bath of Blachernae', L.arcPts(41, 33.5, 7.4, 0, PI * 2, 16))
  m.stop('court', { title: 'Blachernae, the court', x: 4.6, y: 0, z: 42.2, yaw: -0.14, pitch: 0.12, note: 'Empress Pulcheria founded this shrine of the Virgin about 450. Justin II added the two side arms around 570.' })
  m.stop('nave', { title: 'Blachernae, the nave', x: 0.8, y: 0, z: 20.4, yaw: -0.04, pitch: 0.08, note: 'Visitors describe green columns and a gilded ceiling. The church burned down in 1070 and again in 1434, so everything here is a reconstruction from texts.' })
  m.stop('soros', { title: 'The chapel of the robe', x: 35.1, y: 0, z: 16, yaw: 1.57, pitch: 0.06, note: 'This round chapel kept the robe of the Virgin, the protector of the city. It was carried along the walls in times of siege.' })
  m.stop('bath', { title: 'The holy bath', x: 36.1, y: 0, z: 33.5, yaw: 1.57, pitch: 0.02, note: 'The emperor bathed here with his court on certain Fridays. The spring still flows in the church on the site today.' })
}
/** Flat wooden ceiling in square coffers, painted and partly gilded. */
function ceiling(g, y, k, z0, z1) {
  g.use(M.planks, 0x8f3f34).quad([-k, y, z0], [k, y, z0], [k, y, z1], [-k, y, z1])
  const nx = 6, nz = 24, dx = (2 * k) / nx, dz = (z1 - z0) / nz
  g.use(M.gilt, 0xe9cf9d)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) g.at(-k + (i + 0.5) * dx, y - 0.02, z0 + (j + 0.5) * dz, 0, () => g.lathe([[0, -0.05], [0.12, -0.03], [0.34, 0]], { seg: 8 }))
  g.use(M.timber, 0xe2b980)
  for (let i = 0; i <= nx; i++) g.box(-k + i * dx, y - 0.26, (z0 + z1) / 2, 0.24, 0.26, z1 - z0, { bevel: 0 })
  for (let j = 0; j <= nz; j++) g.box(0, y - 0.22, z0 + j * dz, 2 * k, 0.22, 0.18, { bevel: 0 })
  g.use(M.gilt, 0xe0c08a)
  for (let i = 0; i <= nx; i++) g.box(-k + i * dx, y - 0.275, (z0 + z1) / 2, 0.1, 0.02, z1 - z0, { bevel: 0 })
}
function saints(m, o, k) {
  m.part('nave-mosaic', { interior: true, shadow: false }, (g) => {
    const len = o.z1 - o.z0
    for (const q of [-1, 1]) g.at(q * (o.nw - 0.34), 0, q > 0 ? o.z0 : o.z1, q > 0 ? -PI / 2 : PI / 2, () => {
      const c = new A.Painter(g, { q: 0.6, lift: 0.012 })
      A.border(c, len, k.HL - 0.42, 0.45, 'scroll')
    })
  })
  const kinds = [['apostle', 0xb5654a], ['bishop', 0xd9cfc0], ['apostle', 0x5f7d8c], ['warrior', 0x9b3a35], ['monk', 0x5c4532]]
  kinds.forEach(([kind, mantle], i) => L.piece(m, 'nave-saint-' + i, { interior: true, plain: 0, shadow: false }, (g) => { const c = new A.Painter(g, { q: 0.7, lift: 0.014 }); c.at(0, 0, 2.0, () => A.saint(c, { kind, mantle, name: null, ground: 0, age: (i * 0.37) % 1, beard: i % 2 ? 'long' : 'round' })) }))
  m.part('nave-saints', { interior: true }, (g) => { for (const q of [-1, 1]) for (let i = 1; i <= o.n; i++) put(m, g, 'nave-saint-' + ((i + (q > 0 ? 2 : 0)) % 5), q * (o.nw - 0.34), k.HL + 0.45, o.z0 + i * k.s, q > 0 ? -PI / 2 : PI / 2) })
}
/** The two side arms added under Justin II. */
function arms(m, k) {
  const z0 = -18.7, z1 = -9.3, X = 19.2, t = 0.8, H = k.HA, up = 2.2
  const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
  L.shell(m, 'arms', {}, (g) => {
    for (const q of [-1, 1]) {
      const [a, b] = q > 0 ? [k.XO - 0.05, X] : [-X, -k.XO + 0.05]
      L.face(g, q > 0 ? 's' : 'n', q * X, z0, z1, (l) => { g.use(...WALL); L.facade(m, g, { len: l, y: 0, h: 0, t, topline: [[0, H], [l / 2, H + up], [l, H]], mats: { back: INNER }, bays: [-1, 0, 1].map((i) => ({ x: l / 2 + i * 2.7, w: 2.3, y: 0.6, h: 3.9 + (i ? 0 : 0.8), steps: 2, windows: [win(l / 2 + i * 2.7, 2.3, 1.1, 2 + (i ? 0 : 0.8))] })) }) })
      for (const [s, Z] of [['e', z0], ['w', z1]]) L.face(g, s, Z, a, b, (l) => { g.use(...WALL); L.facade(m, g, { len: l, y: 0, h: H, t, mats: { back: INNER }, bays: [1.9, l - 1.9].map((x) => ({ x, w: 2.3, y: 0.6, h: 3.9, steps: 2, windows: [win(x, 2.3, 1.05, 1.9)] })) }); const f = g.solid; g.solid = false; L.eaves(m, g, [[0, 0], [l, 0]], H - 0.34, { rows: 2 }); g.solid = f })
    }
  })
  for (const q of [-1, 1]) L.roofOver(m, 'arm-roof' + q, 'x', q > 0 ? k.XO - 2.2 : -X, z0, q > 0 ? X : -k.XO + 2.2, z1, H, up)
  m.part('arms-in', { interior: true }, (g) => {
    for (const q of [-1, 1]) {
      const [a, b] = q > 0 ? [k.X - 0.02, X - t] : [-X + t, -k.X + 0.02], c = (z0 + z1) / 2
      g.collidable(() => g.use(M.marblefloor, 0xe2d9ca).quad([a, -0.004, z1 - t], [b, -0.004, z1 - t], [b, -0.004, z0 + t], [a, -0.004, z0 + t]))
      L.slabFloor(g, q > 0 ? k.XO : -X + t, z0 + t, q > 0 ? X - t : -k.XO, z1 - t, 0, { a: 1.6, b: 1 })
      g.use(M.planks, 0xa98058).quad([a, H - 0.05, z0], [b, H - 0.05, z0], [b, H - 0.05, z1], [a, H - 0.05, z1])
      g.use(M.timber, 0xd8bd9c)
      for (let i = 0; i <= 7; i++) g.box(lerp(q > 0 ? k.XO : -X + t, q > 0 ? X - t : -k.XO, i / 7), H - 0.33, c, 0.22, 0.28, z1 - z0 - t, { bevel: 0 })
      L.face(g, q > 0 ? 'n' : 's', q * (X - t), z0 + t, z1 - t, (l) => { L.revet(g, l, 0, 2.1, [], { seed: 9, rows: [{ h: 1.8, w: 0.95, mats: [M.verde, M.proconnesian, M.rosso] }] }); L.carvedCornice(g, [[0, 0.02], [l, 0.02]], 2.1, 0.15, { caps: false }) })
      put(m, g, 'glass-lamp', q * 15.6, 2.8, c, 0, { scale: [1.5, 1.6, 1.5] }); L.lampAt(m, g, q * 15.6, 2.8, c, 2)
      g.collider(() => g.quad([a, H + 0.3, z0], [b, H + 0.3, z0], [b, H + 0.3, z1], [a, H + 0.3, z1]))
    }
  })
}
/** Soros and bath with the covered way that joins them to the church. */
function chapels(m, k) {
  const S = L.frame(m, { x: 41, z: 16, tag: 'soros-' }), B = L.frame(m, { x: 41, z: 33.5, tag: 'bath-' })
  const s = rotunda(m, { id: 'soros', r: 4.1, n: 8, a: 2.1, h: 3.6, columns: [M.verde, M.porphyry], wall: WALL, inner: [M.plaster, 0xf3e6cf], vault: [M.goldmosaic, 0xfff4e0], reveal: [M.marble, 0xeee6d7], paint: M.mosaic, conch: [M.goldmosaic, 0xffffff], centre: 'shrine', doorSide: 6, roof: [M.lead, 0xffffff], apse: 1.7, lamps: 1.6 })
  const b = rotunda(m, { id: 'bath', r: 3.3, n: 8, a: 1.9, h: 2.9, wall: BRICK, inner: [M.marble, 0xe9e1d1], vault: [M.mosaic, 0xa9bdb4], pictures: false, centre: 'spring', doorSide: 6, apse: 0, roof: [M.rooftile, 0xffffff], floorMat: M.marblefloor, drum: { cross: 0.8 }, lamps: 1.4 })
  for (const [f, c] of [[S, s], [B, b]]) {
    L.shell(f, 'shell', {}, c.shell)
    f.part('inside', { interior: true }, c.inside)
    f.part('things', { interior: true }, c.furnish)
    f.part('sky', { near: 1440 }, c.sky)
    f.volume(...c.box, 0.6)
  }
  L.slimColumn(m, 'way-col', { h: 3.0, r: 0.17, shaft: M.proconnesian, kind: 'impost', cap: 0.38 })
  const x0 = k.XO + 0.1, x1 = 41 - s.ap - 0.1, zw = 16, w = 1.7, n = 6
  m.part('way', { far: 260 }, (g) => {
    for (const q of [-1, 1]) {
      for (let i = 0; i <= n; i++) if (!(q > 0 && i === n - 1)) put(m, g, 'way-col', lerp(x0 + 0.5, x1 - 0.5, i / n), 0, zw + q * w)
      g.use(M.timber, 0xd6bd9b).box((x0 + x1) / 2, 3.0, zw + q * w, x1 - x0, 0.26, 0.26, { bevel: 0.01 })
    }
    for (let i = 0; i <= 12; i++) g.box(lerp(x0 + 0.3, x1 - 0.3, i / 12), 3.2, zw, 0.14, 0.18, 2 * w + 0.5, { bevel: 0 })
    g.use(M.planks, 0xb39473).quad([x0, 4.2, zw], [x1, 4.2, zw], [x1, 3.22, zw + w + 0.4], [x0, 3.22, zw + w + 0.4]).quad([x0, 3.22, zw - w - 0.4], [x1, 3.22, zw - w - 0.4], [x1, 4.2, zw], [x0, 4.2, zw])
  })
  L.roofOver(m, 'way-roof', 'x', x0, zw - w, x1, zw + w, 3.45, 0.85, { over: 0.35 })
  m.part('south-ground', { solid: true, far: 900 }, (g) => {
    g.use(M.paving, 0xe8dcc8).quad([k.XO, -0.03, 24], [34, -0.03, 24], [34, -0.03, 9.5], [k.XO, -0.03, 9.5]).quad([28, -0.03, 42], [48.6, -0.03, 42], [48.6, -0.03, 24], [28, -0.03, 24])
  })
  void spring; void max; void cos; void sin
}
function court(m, k) {
  const X = 14.6, z0 = k.Z2, z1 = 47.4, rub = WALL
  L.slimColumn(m, 'bl-court', { h: 3.5, r: 0.2, shaft: M.proconnesian, cap: 0.6 })
  Y.walls(m, 'court-wall', { x0: -X, z0: z0 - 0.4, x1: X, z1, h: 6.2, t: 0.6, wall: rub, skip: 'e', close: k.XO - 0.2, porch: false, gates: { w: [{ x: X, w: 2.6, h: 3.2 }], s: [{ x: z1 - 34, w: 1.7, h: 2.5 }] } })
  Y.portico(m, 'court-walk', { x0: -X + 0.6, x1: X - 0.6, z0, z1: z1 - 0.6, d: 3.4, h: 3.5, col: 'bl-court', sides: 'nsw', skip: ([x, , z]) => (Math.abs(x) < 1 && z > 40) })
  m.part('court-ground', { solid: true, far: 1200 }, (g) => { g.use(M.paving, 0xeadfcd).quad([-X, 0, z1 + 1.4], [X, 0, z1 + 1.4], [X, 0, z0 - 0.4], [-X, 0, z0 - 0.4]) })
  m.part('court-things', { far: 240 }, (g) => { g.at(0, 0, 37, () => L.phiale(m, g, { r: 1.9, h: 2.8 })); g.at(-7, 0, z0 + 2.2, 0, () => L.semantron(g)) })
}
