// Church of the Holy Apostles, rebuilt by Justinian and dedicated in 550, restored in the later 9th and 10th centuries.
// Nothing of it stands (Fatih mosque, 1463–70, is on the site). Sources and choices:
//  - Procopius, Buildings I.4.9–24: cross plan, arms "enclosed on either side by rows of columns standing above and below",
//    western arm longer than the eastern, sanctuary in the middle, central dome with windows seeming to float, four equal domes over the arms.
//  - Constantine of Rhodes (c. 940) and Nikolaos Mesarites (c. 1200): four-legged piers, two storeys of columns, Pantokrator in the central dome,
//    Ascension in the south, Pentecost in the west, imperial tombs in the rotunda of Constantine and the cruciform heroon of Justinian.
//  - San Marco, Venice, a declared copy, and St John at Ephesus give the bay system, pier type and proportions (domes about 14 m).
//  - Windows under all five domes follow the 12th-century miniatures (Kokkinobaphos homilies) and Krautheimer's dating to the 10th century.
// Dimensions are therefore reasoned, not measured. Local frame: −Z east, −X north.
import { M } from '../kit/materials.js'
import { PI, TAU, abs, cos, hypot, lerp, max, min, sin, sqrt } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import * as L from './churches/lib.js'
import * as A from './churches/paint.js'

const B = 7, K = 4.4, IN = B + K, OUT = IN + 1.4 // half bay, pier, inner and outer face of the side walls
const C = B + K + B // distance between dome centres
const END = C + B // inner line of the end arch
const G = 7.6, S = 14, TOP = 17.5, R0 = 8.4 // gallery floor, springing of the great vaults, wall top beside the arches, outer vault radius
const MASON = [M.bands, 0xf6eadb], BRICK = [M.brick, 0xf0dccc], GOLD = [M.goldmosaic, 0xffffff]
const crownLine = (len, c) => {
  const a = Math.asin((TOP - S) / R0), l = [[0, TOP]]
  for (let i = 0; i <= 20; i++) { const t = PI - a - ((PI - 2 * a) * i) / 20; l.push([c + R0 * cos(t), S + R0 * sin(t)]) }
  l.push([len, TOP])
  return l
}

export default function build(m, site) {
  for (const [n, shaft] of [['nave-verde', M.verde], ['nave-white', M.proconnesian]]) L.column(m, n, { h: 5.6, r: 0.33, shaft, kind: 'composite', impost: 0.34, interior: true })
  for (const [n, shaft] of [['gallery-rosso', M.rosso], ['gallery-white', M.proconnesian]]) L.column(m, n, { h: 4.4, r: 0.25, shaft, kind: 'impost', interior: true })
  P.polykandelon(m, 'ring-lamp', { r: 0.62, n: 12, drop: 3.1 })
  P.polykandelon(m, 'choros', { r: 1.9, n: 24, drop: 15 })
  L.hangingLamp(m, 'glass-lamp', 2.2)
  L.candlestick(m)
  parts(m)
  ;['east', 'north', 'west', 'south'].forEach((name, q) => arm(m, name, (q * PI) / 2, q === 2 ? 8.4 : 4.4))
  centre(m)
  narthex(m)
  atrium(m)
  constantine(m)
  justinian(m)
  stoa(m)
  mass(m)

  m.volume([-32, -1, -31.6], [32, 36, 43], 1.15)
  m.volume([-12.5, -1, -63.5], [12.5, 24, -32], 1.1)
  m.volume([TX - 8.6, -1, TZ - 8.6], [TX + 8.6, 17, TZ + 8.6], 0.9)
  const cross = [[-13, -32], [13, -32], [13, -13], [32, -13], [32, 13], [13, 13], [13, 42], [-13, 42], [-13, 13], [-32, 13], [-32, -13], [-13, -13]]
  m.zone('Church of the Holy Apostles', cross)
  m.zone('Mausoleum of Constantine', L.arcPts(0, -51, 14, 0, TAU, 16).slice(0, 16))
  m.zone('Mausoleum of Justinian', L.rect(TX - 9, TZ - 9, TX + 9, TZ + 9))
  m.zone('Atrium of the Holy Apostles', L.rect(-21, 42, 21, 78))
  m.stop('west', { title: 'Holy Apostles, atrium', x: 5, y: 0, z: 70, yaw: -0.1, pitch: 0.18, note: 'Justinian and Theodora rebuilt this church as a cross with five domes, dedicated in 550. San Marco in Venice was modelled on it.' })
  m.stop('nave', { title: 'Holy Apostles, the nave', x: 0, y: 0, z: 23.5, yaw: 0, pitch: 0.2, note: 'The altar stands under the central dome, where the four arms meet. Relics of the apostles Andrew, Luke and Timothy lay beneath it.' })
  m.stop('crossing', { title: 'Under the arms of the cross', x: 14.5, y: 0, z: 3.6, yaw: -1.15, pitch: 0.42, note: 'Two storeys of columns line every arm. Writers of the 10th century counted them and described the mosaics above.' })
  m.stop('gallery', { title: 'The gallery', x: -9.2, y: G, z: 17.5, yaw: 0.95, pitch: 0.02, note: 'The galleries run all the way round the building behind the upper columns.' })
  m.stop('constantine', { title: 'Mausoleum of Constantine', x: 0, y: 0, z: -43.5, yaw: 0, pitch: 0.12, note: 'Emperors were buried here for almost seven centuries, from Constantine in 337 to Constantine VIII in 1028. The oldest sarcophagi are of porphyry.' })
}
const TX = -28, TZ = -28 // mausoleum of Justinian, in the north-east corner of the cross

// ---------------------------------------------------------------- the pieces every arm is made of

const win = (x, y, w, h) => ({ x, y, w, h, arch: 1 })
const hole = (o) => ({ x0: o.x - o.w / 2, x1: o.x + o.w / 2, y0: o.y, y1: o.y + o.h + o.w / 2 })
const PALE = [M.marble, 0xe8e0d2], E0 = END + K, F0 = E0 + 1.4
const LOW = [-4.55, 0, 4.55], lunette = (c, up = 0) => [win(c, 14.7 + up, 1.9, 3.1 - up), win(c - 2.9, 14.7 + up, 1.6, 1.9 - up * 0.7), win(c + 2.9, 14.7 + up, 1.6, 1.9 - up * 0.7)]
const UPPER = [{ h: 1.3, w: 1.1, mats: [M.rosso, M.proconnesian] }, { h: 3.4, w: 1.0, mats: [M.proconnesian, M.verde, M.proconnesian, M.giallo] }]

function parts(m) {
  const side = F0 - OUT
  for (const s of [-1, 1]) { // side wall of an arm, seen from outside, x = 0 at its left end
    const c = s > 0 ? C - OUT : F0 - C
    L.piece(m, 'side-wall' + s, {}, (g) => {
      const bays = (y, h, w, o) => LOW.map((d) => ({ x: c + d, w, y, h, steps: 2, windows: [win(c + d, ...o)] }))
      g.use(...MASON)
      L.facade(m, g, { len: side, y: 0, h: G, t: 1.4, mats: { back: PALE }, bays: bays(0.9, 4.6, 3.5, [2.5, 1.35, 2.0]) })
      g.use(...MASON)
      L.facade(m, g, { len: side, y: G, h: S - G, t: 1.4, mats: { back: PALE }, bays: bays(G + 0.6, 3.1, 3.3, [9.2, 1.45, 1.5]) })
      g.use(...MASON)
      L.facade(m, g, { len: side, y: S, h: 0, t: 1.4, topline: crownLine(side, c), mats: { back: GOLD }, bays: [{ x: c, w: 13.2, y: S + 0.35, h: 0.1, steps: 2, windows: lunette(c) }] })
      trim(m, g, side, c)
      buttress(g, s > 0 ? END + K / 2 - OUT : F0 - END - K / 2)
    })
    L.piece(m, 'side-marble' + s, { interior: true, shadow: false, plain: 0 }, (g) => { // x = 0 at the left end seen from inside
      const len = E0 - B, cc = s > 0 ? E0 - C : C - B
      L.revet(g, len, 0, 5.72, LOW.map((d) => hole(win(cc + d, 2.5, 1.35, 2.0))), { seed: 3 + s })
      L.revet(g, len, G, 12.4, LOW.map((d) => hole(win(cc + d, 9.2, 1.45, 1.5))), { seed: 7 + s, rows: UPPER })
      L.carvedCornice(g, [[0, 0.02], [len, 0.02]], 12.4, 0.3)
    })
  }
  L.piece(m, 'end-wall', {}, (g) => {
    const len = OUT * 2, c = OUT, door = { x: c, y: 0, w: 2.4, h: 4.2 }
    g.use(...MASON)
    L.facade(m, g, { len, y: 0, h: G, t: 1.4, openings: [door], mats: { back: PALE }, bays: [-5, 5].map((k) => ({ x: c + k, w: 3.5, y: 0.9, h: 4.6, windows: [win(c + k, 2.5, 1.35, 2.0)] })) })
    g.use(...MASON)
    L.facade(m, g, { len, y: G, h: S - G, t: 1.4, mats: { back: PALE }, bays: LOW.map((d) => ({ x: c + d, w: 3.3, y: G + 0.6, h: 3.1, windows: [win(c + d, 9.2, 1.45, 1.5)] })) })
    g.at(c, 0, 0, () => L.doorframe(g, door.w, door.h, { depth: 1.4, f: 0.36 }))
    L.voussoirs(g, { x: c, y: door.h + 0.7, w: 3.1, h: 0, arch: 0.7 }, { w: 0.42 })
    if (!g.level) g.at(c, 0, -0.75, () => P.doors(g, door.w, door.h, { open: 1.32, tint: 0xb99468 }))
    g.use(...MASON)
    L.facade(m, g, { len, y: S, h: 0, t: 1.4, topline: crownLine(len, c), mats: { back: GOLD }, bays: [{ x: c, w: 13.2, y: S + 0.35, h: 0.1, steps: 2, windows: lunette(c) }] })
    trim(m, g, len, c)
    for (const x of [c - IN + K / 2, c + IN - K / 2]) buttress(g, x)
  })
  L.piece(m, 'end-marble', { interior: true, shadow: false, plain: 0 }, (g) => {
    L.revet(g, IN * 2, 0, 5.72, [{ x0: IN - 1.56, x1: IN + 1.56, y0: 0, y1: 4.9 }, ...[-5, 5].map((k) => hole(win(IN + k, 2.5, 1.35, 2)))], { seed: 21 })
    L.revet(g, IN * 2, G, 12.4, LOW.map((d) => hole(win(IN + d, 9.2, 1.45, 1.5))), { seed: 27, rows: UPPER })
    L.carvedCornice(g, [[0, 0.02], [IN * 2, 0.02]], 12.4, 0.3)
  })
  // Lead terraces over the piers, vault backs rising through them, a square block under the drum.
  L.piece(m, 'arm-roof', { solid: false }, (g) => {
    g.use(M.lead)
    // Only over the corner piers: the vaults stand free between them.
    for (const [z0, z1] of [[-B, -C + 7.6], [-C - 7.6, -F0]]) terrace(g, z0, z1)
    const seg = g.level === 2 ? 8 : 24
    const back = (len, fn) => g.surf(seg, 1, (u, v) => { const a = 0.3 + (PI - 0.6) * u; return fn(R0 * cos(a), S + (R0 + 0.02) * sin(a), v * len) }, { uv: (u, v) => [v * len, u * 21] })
    for (const s of [-1, 1]) back(OUT - 7.6, (a, h, t) => [s * (OUT - t), h, -C + a * s])
    back(F0 - END + 1, (a, h, t) => [a, h, -F0 + t])
    back(3.6, (a, h, t) => [a, h, -10.6 + t])
    block(g, 0, -C)
  })
  L.piece(m, 'pier', { interior: true }, (g) => pier(m, g))
  L.piece(m, 'arcade', { interior: true }, (g) => arcade(m, g))
  const v = L.vaultBay(m, K - 0.7, 2, 0.92)
  L.piece(m, 'arm-deck', { interior: true, plain: 0 }, (g) => {
    g.use(M.marblefloor, 0xf0e8da)
    const deck = (a, b, c, d) => g.quad([a, G, d], [c, G, d], [c, G, b], [a, G, b])
    for (const s of [-1, 1]) deck(s > 0 ? B : -IN, -E0, s > 0 ? IN : -B, -B)
    deck(-B, -E0, B, -END)
    g.solid = false
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) L.put(m, g, v, s * (B + 0.7 + (K - 0.7) / 2), 5.72, -IN - 1 - i * 2)
    for (let i = 0; i < 7; i++) L.put(m, g, v, -6 + i * 2, 5.72, -END - 0.7 - (K - 0.7) / 2, PI / 2)
    g.use(...GOLD).quad([-B, 6.66, -E0], [B, 6.66, -E0], [B, 6.66, -END], [-B, 6.66, -END])
    for (const s of [-1, 1]) g.quad([s > 0 ? B : -IN, 6.66, -E0], [s > 0 ? IN : -B, 6.66, -E0], [s > 0 ? IN : -B, 6.66, -B], [s > 0 ? B : -IN, 6.66, -B])
    for (const s of [-1, 1]) for (const z of [-IN - 3, -END + 3]) { L.put(m, g, 'ring-lamp', s * 9.5, 3.5, z); L.lampAt(m, g, s * 9.5, 3.55, z, 16) }
  })
  L.piece(m, 'arm-floor', { interior: true, plain: 0, shadow: false }, (g) => {
    g.collider(() => g.quad([-IN, 0, -B], [IN, 0, -B], [IN, 0, -E0], [-IN, 0, -E0]))
    g.solid = false
    g.use(M.marblefloor, 0xe9e1d3).quad([-IN, -0.004, -B], [IN, -0.004, -B], [IN, -0.004, -E0], [-IN, -0.004, -E0])
    L.slabFloor(g, -B, -END, B, -IN, 0, { a: 2.3, b: 1.15 })
    for (const z of [-IN - 0.6, -END + 0.6]) g.use(M.verde).quad([-B, 0.006, z + 0.3], [B, 0.006, z + 0.3], [B, 0.006, z - 0.3], [-B, 0.006, z - 0.3])
    L.opusField(g, -4.2, -C - 4.2, 4.2, -C + 4.2, 0.004)
    L.opusField(g, -B, -IN + 0.1, B, -B - 0.1, 0.002, { roundel: false })
  })
  L.piece(m, 'arm-vaults', { interior: true, plain: 0 }, (g) => {
    g.collider(() => { g.quad([-IN, S + B, -E0], [IN, S + B, -E0], [IN, S + B, -END], [-IN, S + B, -END]); g.quad([-B, S + B, -IN], [B, S + B, -IN], [B, S + B, -B], [-B, S + B, -B]) })
    g.solid = false
    g.use(...GOLD)
    endVault(g, -IN, -B)
    endVault(g, -E0, -END)
    for (const s of [-1, 1]) g.surf(32, 2, (u, v) => [s * lerp(B, IN, v), S + B * sin(PI * u), -C - s * B * cos(PI * u)], { flip: true, uv: (u, v) => [v * K, u * PI * B] })
    g.pendentives(0, S, -C, B, { seg: 14 })
  })
  const drum = { r: B, n: 16, h: 5, t: 0.9, w: 1.0, sillY: 2.0, wh: 1.75, sides: 16, ripple: 0.42, outer: BRICK, ribs: 32, shell: 0.86, cross: 1.7 }
  L.piece(m, 'arm-drum', {}, (g) => L.drumDome(m, g, null, drum))
  L.piece(m, 'arm-dome', { interior: true, plain: 0 }, (g) => { L.drumDome(m, null, g, drum); g.solid = false; const c = new A.Painter(g, { map: drumMap(B, 0), edge: 0.45, q: 0.6, lift: 0.02 }); A.border(c, TAU * B, 5.02, 0.5, 'jewels') })
  for (const style of ['rosette', 'jewels']) L.piece(m, 'arc-' + style, { interior: true, plain: 0, shadow: false }, (g) => { const c = new A.Painter(g, { map: (u, v) => [-B * cos(u / B), B * sin(u / B), v], edge: 0.45, q: 0.6 }); A.border(c, PI * B, 0, 0.5, style) })
  L.piece(m, 'seraph', { interior: true, plain: 0, shadow: false }, (g) => {
    const R = B * Math.SQRT2, c = new A.Painter(g, { map: (u, v) => { const e = 0.36 + v / R, a = PI / 4 - u / (R * cos(e)); return [R * cos(e) * sin(a), R * sin(e), R * cos(e) * cos(a)] }, edge: 0.4, q: 0.8 })
    c.at(0, 0.55, 2.3, () => A.seraph(c))
  })
  cast.forEach((o, i) => {
    L.onDome(m, 'dome-saint-' + i, B, (c) => c.at(0, 0.62, 3.0, () => A.saint(c, { ...o, ground: 0 })))
    L.piece(m, 'arch-saint-' + i, { interior: true, plain: 0, shadow: false }, (g) => { const c = new A.Painter(g, { map: (u, v) => [B * cos(v / B), B * sin(v / B), u], q: 0.75 }); c.at(0, 0.7, 3.6, () => A.saint(c, o)) })
    L.piece(m, 'drum-saint-' + i, { interior: true, plain: 0, shadow: false }, (g) => { const c = new A.Painter(g, { map: drumMap(B, 0), edge: 0.45, q: 0.6, lift: 0.03 }); c.at(0, 2.7, 3.4, () => A.saint(c, { ...o, ground: 0 })) })
  })
}
const terrace = (g, z0, z1) => { const y = TOP + 0.02, x = 7.5; for (const s of [-1, 1]) s > 0 ? g.quad([x, y + 0.3, z0], [OUT, y, z0], [OUT, y, z1], [x, y + 0.3, z1]) : g.quad([-OUT, y, z0], [-x, y + 0.3, z0], [-x, y + 0.3, z1], [-OUT, y, z1]) }
/** Picture on the inside of a drum of radius r: u to the right, v up, centred on angle a (0 = +Z). */
const drumMap = (r, a) => (u, v) => { const t = a - u / r; return [r * sin(t), v, r * cos(t)] }
const endVault = (g, z0, z1) => g.surf(32, max(1, Math.round(abs(z1 - z0) / 4)), (u, v) => [B * cos(PI * u), S + B * sin(PI * u), lerp(z0, z1, v)], { flip: true, uv: (u, v) => [v * abs(z1 - z0), u * PI * B] })

const cast = [
  { kind: 'apostle', tunic: 0x8fa7ba, mantle: 0xc9a867, age: 0.85, beard: 'round' }, { kind: 'apostle', tunic: 0xb7c3c9, mantle: 0x7a3b45, hair: 0x4a2d1a, beard: 'long' },
  { kind: 'apostle', tunic: 0x7f95a8, mantle: 0xcfc5ae, age: 0.7, beard: 'long', book: false }, { kind: 'apostle', tunic: 0xa9b7a0, mantle: 0xa98350, beard: 'none', book: false },
  { kind: 'apostle', tunic: 0xd8d0bd, mantle: 0x55708c, age: 0.3 }, { kind: 'apostle', tunic: 0x9aa7b8, mantle: 0xb9b08e, hair: 0x6a4526, beard: 'short' },
  { kind: 'bishop', mantle: 0x8b5a4a, age: 0.9, beard: 'long' }, { kind: 'bishop', mantle: 0x6f7f5a, age: 0.6 },
]

// ---------------------------------------------------------------- one arm, built towards −Z

function arm(m, name, yaw, D) {
  const E = END + D, F = E + 1.4, west = name === 'west', q = ['east', 'north', 'west', 'south'].indexOf(name)
  const turn = (g, fn) => g.at(0, 0, 0, yaw, fn)
  // All repeated pieces of this arm. The part itself holds nothing else.
  m.part('arm-' + name, { far: 900 }, (g) => turn(g, () => {
    L.put(m, g, 'side-wall1', OUT, 0, -OUT, PI / 2)
    L.put(m, g, 'side-wall-1', -OUT, 0, -F0, -PI / 2)
    L.put(m, g, 'side-marble1', IN, 0, -E0, -PI / 2)
    L.put(m, g, 'side-marble-1', -IN, 0, -B, PI / 2)
    if (!west) { L.put(m, g, 'end-wall', OUT, 0, -F0, PI); L.put(m, g, 'end-marble', -IN, 0, -E0) }
    for (const n of ['arm-roof', 'arm-deck', 'arm-floor', 'arm-vaults']) L.put(m, g, n)
    L.put(m, g, 'pier', B + K / 2, 0, -B - K / 2, (q * PI) / 2)
    for (const s of [-1, 1]) for (let i = 0; i < (west ? 2 : 1); i++) L.put(m, g, 'pier', s * (B + K / 2), 0, -END - K / 2 - i * K, s > 0 ? 0 : PI)
    for (const [x, z, a] of [[B, -C, -PI / 2], [-B, -C, PI / 2], [0, -END, 0]]) L.put(m, g, 'arcade', x, 0, z, a)
    const y = S + B
    L.put(m, g, 'arm-drum', 0, y, -C)
    L.put(m, g, 'arm-dome', 0, y, -C)
    for (const z of [-B - 0.55, -END - 0.55]) L.put(m, g, 'arc-rosette', 0, S, z)
    L.put(m, g, 'arc-jewels', 0, S, -IN + 0.05)
    for (const s of [-1, 1]) L.put(m, g, 'arc-rosette', s * (B + (s > 0 ? 0.55 : 0.05)), S, -C, -PI / 2)
    for (let k = 0; k < 4; k++) L.put(m, g, 'seraph', 0, S, -C, (k * PI) / 2)
    for (let k = 0; k < 12; k++) L.put(m, g, 'dome-saint-' + ((k * 5 + q) % 6), 0, y + 5, -C, ((k + 0.5) / 12) * TAU)
    for (const s of [0, 1]) L.put(m, g, 'arch-saint-' + ((q * 3 + s) % 8), 0, S, -B - K / 2, s * PI)
    L.put(m, g, 'choros', 0, 11.5, -C, 0, { scale: [1, 1.05, 1] })
    L.lampAt(m, g, 0, 11.6, -C, 24)
    g.use(M.iron).tube([[0, y + 11.4, -C], [0, y + 12, -C]], 0.01)
  }))
  m.part('crown-' + name, { interior: true, shadow: false }, (g) => turn(g, () => crown(g, name)))
  if (!west) return
  // The longer western arm: 4 m more of vault, wall and roof, then the wall to the narthex.
  L.shell(m, 'west-shell', {}, (g) => turn(g, () => {
    for (const s of [-1, 1]) {
      const at = (fn) => (s > 0 ? g.at(OUT, 0, -F0, PI / 2, fn) : g.at(-OUT, 0, -F, -PI / 2, fn))
      at(() => {
        g.use(...MASON)
        L.facade(m, g, { len: F - F0, y: 0, h: TOP, t: 1.4, mats: { back: PALE }, bays: [{ x: 2, w: 2.6, y: 0.9, h: 4.8, windows: [win(2, 2.5, 1.2, 2)] }] })
        L.carvedCornice(g, [[0, 0], [F - F0, 0]], G - 0.1, 0.3, { caps: false })
        g.use(M.marble, 0xe6ddcc).sweep(P.prof('cornice', 0.42, 0.34), [[0, 0], [F - F0, 0]], { y: TOP - 0.22, caps: false })
      })
    }
    const len = OUT * 2, c = OUT
    g.at(OUT, 0, -F, PI, () => {
      g.use(...MASON)
      L.facade(m, g, { len, y: S, h: 0, t: 1.4, topline: crownLine(len, c), mats: { back: GOLD }, bays: [{ x: c, w: 13.2, y: S + 1.2, h: 0.1, steps: 2, windows: lunette(c, 1.4) }] })
      trim(m, g, len, c, true)
    })
    g.use(M.lead).surf(g.level ? 8 : 24, 1, (u, v) => { const a = 0.3 + (PI - 0.6) * u; return [R0 * cos(a), S + (R0 + 0.02) * sin(a), -F + v * 5] }, { uv: (u, v) => [v * 5, u * 21] })
    terrace(g, -F0, -F)
  }))
  const doors = [[0, 2.7, 4.7], [-4.7, 1.9, 3.6], [4.7, 1.9, 3.6], [-9.2, 1.6, 3.2], [9.2, 1.6, 3.2]].map(([d, w, h]) => ({ x: OUT + d, y: 0, w, h }))
  m.part('west-wall', { solid: true, interior: true }, (g) => turn(g, () => {
    g.at(OUT, 0, -F, PI, () => {
      const c = OUT, up = [...LOW.map((d) => ({ x: c + d, y: G, w: 3.2, h: 3.4, arch: 1 })), ...[-9.2, 9.2].map((d) => ({ x: c + d, y: G, w: 1.5, h: 2.9, arch: 1 }))]
      const mats = { front: PALE, back: PALE, reveal: M.marble }
      g.use(M.marble).wall(OUT * 2, 0, G, 1.4, doors, { mats })
      g.wall(OUT * 2, G, S - G, 1.4, up, { mats })
      g.solid = false
      for (const o of doors) { g.at(o.x, 0, 0, () => L.doorframe(g, o.w, o.h, { depth: 1.4 })); g.at(o.x, 0, -0.75, () => P.doors(g, o.w, o.h, { open: 1.32, tint: 0xb99468 })) }
      for (const d of LOW) g.at(c + d, G, -0.7, () => P.parapet(g, 3.2))
    })
    g.solid = false
    g.at(-IN, 0, -E, 0, () => L.revet(g, IN * 2, 0, 5.72, doors.map((o) => ({ x0: o.x - 1.4 - o.w / 2 - 0.32, x1: o.x - 1.4 + o.w / 2 + 0.32, y0: 0, y1: o.h + 0.55 })), { seed: 21 }))
    g.use(M.marblefloor, 0xe9e1d3)
    g.solid = true
    g.quad([-IN, 0, -E0], [IN, 0, -E0], [IN, 0, -E], [-IN, 0, -E])
    g.use(M.marblefloor, 0xf0e8da).quad([-IN, G, -E0], [IN, G, -E0], [IN, G, -E], [-IN, G, -E])
    g.solid = false
    const v = L.vaultBay(m, K - 0.7, 2, 0.92)
    for (let i = 0; i < 7; i++) L.put(m, g, v, -6 + i * 2, 5.72, -E0 - 1.9, PI / 2)
    g.use(...GOLD).quad([-IN, 6.66, -E], [IN, 6.66, -E], [IN, 6.66, -E0], [-IN, 6.66, -E0])
    endVault(g, -E, -E0)
    g.collider(() => g.quad([-IN, S + B, -E], [IN, S + B, -E], [IN, S + B, -E0], [-IN, S + B, -E0]))
  }))
}

/** What stands at the top of each dome. South: Ascension. West: Pentecost. East and north: a cross among stars. */
function crown(g, name) {
  const y = S + B + 5
  g.at(0, 0, -C, () => {
    const c = new A.Painter(g, { map: L.crownMap(B, y), edge: 0.36, q: 0.8 })
    if (name === 'south') {
      c.oval(0, 0, 1.75, 1.75, 0x35557f, { n: 60 }).oval(0, 0, 1.5, 1.5, 0x7fa0bd, { n: 60 })
      c.at(0, -1.25, 2.4, () => A.saint(c, { kind: 'apostle', tunic: 0xd6a244, mantle: 0xc48a3a, ground: 0, hair: 0x4a2d1a, book: false }))
      for (let k = 0; k < 4; k++) c.at(2.55 * sin(((k + 0.5) * PI) / 2), 2.55 * cos(((k + 0.5) * PI) / 2), 1.7, () => c.at(0, -0.5, 1, () => A.saint(c, { kind: 'angel', tunic: 0xd9d6cc, mantle: 0x9fb4c0, ground: 0 })), (-(k + 0.5) * PI) / 2 + PI)
    } else if (name === 'west') {
      c.oval(0, 0, 1.5, 1.5, 0x35557f, { n: 60 }).oval(0, 0, 1.32, 1.32, 0xd9d2bf, { n: 60 }).oval(0, 0, 1.1, 1.1, 0x5f86a8, { n: 60 })
      c.at(0, -0.85, 1.6, () => A.jewelCross(c))
      for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU; c.line([[1.5 * sin(a), 1.5 * cos(a)], [3.6 * sin(a), 3.6 * cos(a)]], 0.13, 0xe9e4d6); c.poly([[3.5, -0.09], [3.95, 0], [3.5, 0.09]].map(([r, t]) => [r * sin(a) + t * cos(a), r * cos(a) - t * sin(a)]), 0xb8372a) }
    } else {
      c.oval(0, 0, 2.5, 2.5, 0xa9312a, { n: 72 }).oval(0, 0, 2.35, 2.35, 0x27416b, { n: 72 })
      c.at(0, -2.0, 3.7, () => A.jewelCross(c))
      for (let k = 0; k < 46; k++) { const a = k * 2.39996, r = 0.75 + 1.5 * sqrt((k + 0.5) / 46); if (abs(r * sin(a)) > 0.3 && abs(r * cos(a)) > 0.5) c.oval(r * sin(a), r * cos(a), 0.055, 0.055, 'gold', { n: 6 }) }
    }
  })
}

/** Four-legged pier: 4.4 m square, centred, with passages through it on both floors, faced with marble. */
function pier(m, g) {
  const w = 1.5, face = [M.marble, 0xe6ded0], o = [{ x: K / 2, y: 0, w, h: 4.1, arch: 1 }, { x: K / 2, y: G, w, h: 2.9, arch: 1 }]
  g.collider(() => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) g.box((x * (K + w)) / 4, 0, (z * (K + w)) / 4, (K - w) / 2, S, (K - w) / 2)
    g.box(0, 5, 0, K, G - 5, K)
    g.box(0, 11.4, 0, K, S - 11.4, K)
  })
  g.solid = false
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.at(-K / 2, 0, K / 2, () => {
    g.use(M.marble).wall(K, 0, S, 1.45, o, { mats: { front: face, back: face, reveal: [M.proconnesian, 0xe6ded0] }, caps: false })
    const h = [{ x0: K / 2 - w / 2, x1: K / 2 + w / 2, y0: 0, y1: 4.85 }, { x0: K / 2 - w / 2, x1: K / 2 + w / 2, y0: G, y1: 11.25 }]
    L.revet(g, K, 0, 7.2, h, { seed: 40 + k * 7, rows: [{ h: 1.9, w: 0.75, mats: [M.verde, M.rosso] }, { h: 0.5, w: 1.45, mats: [M.giallo, M.porphyry] }, { h: 4.55, w: 0.75, mats: [M.proconnesian, M.rosso] }] })
    L.revet(g, K, G, S - 0.4, h, { seed: 80 + k * 5, rows: [{ h: 1.2, w: 0.75, mats: [M.rosso, M.verde] }, { h: 4.55, w: 0.75, mats: [M.proconnesian, M.verde] }] })
  }))
  for (const y of [5.0, 11.35]) g.use(...GOLD).quad([-0.8, y, -0.8], [0.8, y, -0.8], [0.8, y, 0.8], [-0.8, y, 0.8])
}
/** Two storeys of columns and arches filling a 14 m bay. Along X, centred, nave on +Z. */
function arcade(m, g) {
  const o = Array.from({ length: 7 }, (_, k) => ({ x: 1 + k * 2, y: 5.6, w: 1.6, h: 0.14, arch: 1 })), seg = g.level ? 6 : 14
  g.solid = false
  g.at(-B, 0, 0, () => {
    g.use(M.marble).wall(14, 5.6, G - 5.6, 0.7, o, { mats: { front: [M.carved, 0xf2eadb], back: PALE, reveal: [M.marble, 0xefe7d8] }, seg })
    g.wall(14, 12, S - 12, 0.5, o.map((q) => ({ ...q, y: 12 })), { mats: { front: [M.marble, 0xf0e8da], back: PALE, reveal: [M.marble, 0xefe7d8] }, seg })
    if (!g.level) {
      for (const q of o) {
        g.use(M.marble, 0xf4ecde)
        L.ringArch(g, q.x, 5.74, 0.035, 0.79, 0.11, 0.05, 14)
        L.ringArch(g, q.x, 12.14, 0.035, 0.79, 0.1, 0.05, 14)
      }
      for (let k = 0; k <= 7; k++) g.use(k % 2 ? M.porphyry : M.verde).at(min(max(k * 2, 0.32), 13.68), 13.15, 0.012, () => g.lathe([[0.3, 0], [0, 0.002]], { seg: 20 }), { pitch: PI / 2 })
    }
    for (let k = 1; k < 7; k++) {
      L.put(m, g, k % 2 ? 'nave-verde' : 'nave-white', k * 2, 0, -0.35)
      L.put(m, g, k % 2 ? 'gallery-white' : 'gallery-rosso', k * 2, G, -0.25)
    }
    for (const x of [0.09, 13.91]) for (const [y, h] of [[0, 5.6], [G, 4.4]]) g.use(M.proconnesian).box(x, y, -0.35, 0.2, h, 0.6, { bevel: 0 })
    for (let k = 0; k < 7; k++) L.put(m, g, rail(m), 1 + k * 2, G, -0.25)
  })
}
const rail = (m) => L.piece(m, 'gallery-rail', { interior: true, far: 60 }, (g) => (g.level ? g.use(M.marble, 0xf0e8da).box(0, 0, 0, 1.5, 1.05, 0.2) : P.parapet(g, 1.5, { h: 1.0, every: 3 })))
function buttress(g, x) {
  if (g.solid) g.collider(() => g.box(x, 0, 0.4, 2.2, 3, 0.8))
  const s = g.solid
  g.solid = false
  g.use(...MASON).box(x, 0, 0.4, 2.2, 15.4, 0.8, { skip: 'back' })
  g.use(M.lead).quad([x - 1.15, 15.35, 0.88], [x + 1.15, 15.35, 0.88], [x + 1.15, 16.6, 0], [x - 1.15, 16.6, 0])
  g.use(...MASON).tri([x - 1.1, 15.4, 0], [x - 1.1, 15.4, 0.8], [x - 1.1, 16.5, 0]).tri([x + 1.1, 15.4, 0.8], [x + 1.1, 15.4, 0], [x + 1.1, 16.5, 0])
  g.solid = s
}
/** String courses and the cornice that follows the great arches. */
function trim(m, g, len, c, west = false) {
  const solid = g.solid, coarse = g.level === 2
  g.solid = false
  const string = coarse ? [[0, 0], [0.2, 0.16], [0.2, 0.3], [0, 0.32]] : P.prof('string', 0.3), crown = coarse ? [[0, 0], [0.32, 0.25], [0.32, 0.42], [0, 0.43]] : P.prof('cornice', 0.42, 0.34)
  if (!west) { g.use(M.marble, 0xe2d9c8).sweep(string, [[0, 0], [len, 0]], { y: G - 0.1, caps: false }); if (!coarse) g.sweep(P.prof('base', 0.7, 0.35), [[0, 0], [len, 0]], { caps: false }) }
  g.use(M.marble, 0xe2d9c8).sweep(string, [[0, 0], [len, 0]], { y: S - 0.1, caps: false })
  const a = Math.asin((TOP - S) / R0), x = R0 * cos(a), seg = coarse ? 10 : 28
  g.use(M.marble, 0xe6ddcc)
  if (!coarse) g.arch(c, S, 0.02, R0 - 0.12, 0.4, 0.6, { seg, start: a, sweep: PI - 2 * a })
  g.arch(c, S, 0.02, R0 + 0.1, 0.2, 0.9, { seg, start: a, sweep: PI - 2 * a })
  for (const [p, q] of [[0, c - x], [c + x, len]]) g.sweep(crown, [[p, 0], [q, 0]], { y: TOP - 0.22, caps: false })
  g.solid = solid
}
/** Square masonry block from which a drum rises. */
function block(g, x, z) {
  const r = 8.2, t = S + R0 + 0.15
  g.at(x, 0, z, () => {
    g.use(...BRICK)
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.at(-r, 0, r, () => g.wall(2 * r, S, t - S, 0.3, [{ x: r, y: S, w: 2 * R0 - 0.06, h: 0.01, arch: 1 }], { seg: g.level === 2 ? 8 : 24, caps: false })))
    if (g.level !== 2) g.use(M.marble, 0xe2d9c8).sweep(P.prof('string', 0.3), L.ring(L.rect(-r, -r, r, r)), { y: t - 0.05, closed: true })
    g.use(M.lead)
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.quad([-r - 0.2, t + 0.25, r + 0.2], [r + 0.2, t + 0.25, r + 0.2], [6, t + 0.7, 6], [-6, t + 0.7, 6]))
  })
}

// ---------------------------------------------------------------- crossing

function centre(m) {
  const o = { y: S + B, r: B, n: 16, h: 8.2, t: 0.95, w: 1.15, sillY: 2.3, wh: 4.1, sides: 16, ripple: 0.45, outer: BRICK, ribs: 32, shell: 0.88, cross: 2.4, marbleShafts: true }
  L.shell(m, 'centre-drum', { solid: false }, (g) => { block(g, 0, 0); L.drumDome(m, g, null, o) })
  m.part('centre-dome', { interior: true }, (g) => {
    L.drumDome(m, null, g, o)
    g.use(...GOLD).pendentives(0, S, 0, B, { seg: 18 })
    const y = S + B + 8.2
    const crown = new A.Painter(g, { map: L.crownMap(B, y), edge: 0.4, q: 0.8 })
    crown.at(0, 0, 3.4, () => A.pantokrator(crown))
    const over = { 8: L.onDome(m, 'dome-virgin', B, (c) => c.at(0, 0.6, 2.9, () => A.saint(c, { kind: 'virgin', mantle: 0x3b2540, ground: 0 }))), 7: L.onDome(m, 'dome-angel', B, (c) => c.at(0, 0.6, 2.9, () => A.saint(c, { kind: 'angel', tunic: 0xd9d6cc, mantle: 0x9fb4c0, ground: 0 }))) }
    over[9] = over[7]
    const ornament = L.piece(m, 'drum-ornament', { interior: true, plain: 0, shadow: false }, (q) => { const c = new A.Painter(q, { map: drumMap(B, 0), edge: 0.5, lift: 0.03 }); c.at(-0.45, 3.2, 1, () => A.border(c, 0.9, 0, 0.5, 'rosette')).at(0, 4.1, 1.7, () => A.jewelCross(c)) })
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * TAU
      L.put(m, g, over[k] ?? 'dome-saint-' + ((k * 5) % 6), 0, y, 0, a)
      L.put(m, g, k % 2 ? 'drum-saint-' + ((((k - 1) / 2) * 3) % 8) : ornament, 0, S + B, 0, a)
    }
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      const R = B * Math.SQRT2
      const c = new A.Painter(g, { map: (u, v) => { const e = 0.33 + v / R, a = PI / 4 - u / (R * cos(e)); return [R * cos(e) * sin(a), S + R * sin(e), R * cos(e) * cos(a)] }, edge: 0.4 })
      c.at(0, 0.75, 1.55, () => A.medallion(c, { ...cast[k], field: 0x2f4f78 }))
    })
    const ring = new A.Painter(g, { map: drumMap(B, 0), edge: 0.45, q: 0.6, lift: 0.03 })
    A.border(ring, TAU * B, S + B + 0.05, 0.6, 'rosette')
    A.border(ring, TAU * B, S + B + 7.55, 0.6, 'scroll')
    g.collider(() => g.quad([-IN, S + B + 4, -IN], [IN, S + B + 4, -IN], [IN, S + B + 4, IN], [-IN, S + B + 4, IN]))
  })
  // Cornices round the whole cross-shaped nave.
  const path = [[B, -B], [B, -END], [-B, -END], [-B, -B], [-END, -B], [-END, B], [-B, B], [-B, END], [B, END], [B, B], [END, B], [END, -B]]
  m.part('nave-cornices', { interior: true }, (g) => {
    L.carvedCornice(g, L.ring(path, true), G - 0.42, 0.44, { out: 0.36, closed: true })
    L.carvedCornice(g, L.ring(path, true), S - 0.36, 0.44, { out: 0.4, closed: true })
  })
  m.part('sanctuary', { interior: true }, (g) => {
    g.collidable(() => g.use(M.marblefloor, 0xeee6d8).quad([-B, 0, B], [B, 0, B], [B, 0, -B], [-B, 0, -B]))
    L.opusField(g, -B, -B, B, B, 0.002, { roundel: false })
    const w = 5.1, h = 0.3
    g.collidable(() => g.use(M.marble, 0xefe7d8).box(0, 0, 0, w * 2, h, w * 2, { bevel: 0.03 }))
    const screen = L.piece(m, 'screen', { interior: true, plain: 0 }, (q) => { q.solid = false; L.templon(m, q, 2 * w - 0.4, { n: 6, h: 3.1, door: 1.4, shaft: M.verde, beam: M.gilt }); for (const x of [-3.6, -1.6, 1.6, 3.6]) { L.put(m, q, 'glass-lamp', x, 1.9, 0, 0, { scale: [1, 0.55, 1] }); L.lampAt(m, q, x, 1.9, 0, 1.5) } })
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => { g.collidable(() => g.use(M.marble, 0xefe7d8).box(0, 0, w + 0.18, 2.2, h / 2, 0.36, { bevel: 0.02 })); L.put(m, g, screen, 0, h, w - 0.2) })
    L.opusField(g, -w + 0.5, -w + 0.5, w - 0.5, w - 0.5, h + 0.002, { roundel: false, strip: 0.3 })
    g.at(0, h, 0, () => L.altar(m, g, { size: 3.4, h: 6, w: 1.9, d: 1.15, shaft: M.porphyry, clothTint: 0x7d2234 }))
    for (const x of [-1.5, 1.5]) for (const z of [-2.7, 2.7]) { L.put(m, g, 'candlestick', x, h, z); L.lampAt(m, g, x, h + 1.55, z, 2) }
    // Benches of the clergy with the bishop's seat east of the altar, pulpit to the west.
    g.at(0, 0, -8.6, () => { g.collidable(() => { for (let i = 0; i < 4; i++) g.use(M.marble, 0xeae2d2).box(0, 0, 0.5 - i * 0.45 - 0.45, 5.6 - i * 0.2, 0.36 * (i + 1), 0.95, { bevel: 0.02 }) }); g.use(M.marble, 0xf2ebdd).box(0, 1.44, -1.15, 1.0, 1.35, 0.2, { bevel: 0.03 }).box(0, 1.44, -0.8, 1, 0.42, 0.6, { bevel: 0.02 }) })
    g.at(0, 0, 13.6, () => L.ambo(m, g, { h: 2.1, r: 1.3 }))
  })
}

// ---------------------------------------------------------------- west: narthex, stairs, atrium

function narthex(m) {
  const z0 = END + 8.4 + 1.4, z1 = z0 + 5, z2 = z1 + 1.2 // 35.2, 40.2, 41.4
  const X = OUT, W = 19.2
  L.shell(m, 'narthex-shell', {}, (g) => {
    g.at(-X, 0, z2, () => {
      const c = X
      const doors = [[0, 2.8, 4.9], [-4.7, 2, 3.8], [4.7, 2, 3.8]].map(([d, w, h]) => ({ x: c + d, y: 0, w, h }))
      g.use(...MASON)
      L.facade(m, g, { len: X * 2, y: 0, h: G, t: 1.2, openings: doors, mats: { back: [M.marble, 0xe8e0d2] }, bays: [-9.4, 9.4].map((d) => ({ x: c + d, w: 3.6, y: 0.9, h: 4.4, windows: [win(c + d, 2.6, 1.5, 1.9)] })) })
      for (const o of doors) { g.at(o.x, 0, 0, () => L.doorframe(g, o.w, o.h, { depth: 1.2, f: 0.4 })); if (!g.level) g.at(o.x, 0, -0.6, () => P.doors(g, o.w, o.h, { open: 1.35, tint: 0xb99468, panels: 5 })) }
      g.use(...MASON)
      L.facade(m, g, { len: X * 2, y: G, h: S - G, t: 1.2, mats: { back: [M.marble, 0xe8e0d2] }, bays: [-9.4, -4.7, 0, 4.7, 9.4].map((d) => ({ x: c + d, w: 3.6, y: G + 0.6, h: 2.9, windows: [win(c + d - 0.72, 9.0, 1.1, 1.6), win(c + d + 0.72, 9.0, 1.1, 1.6)] })) })
      g.solid = false
      g.use(M.marble, 0xe2d9c8).sweep(P.prof('string', 0.3), [[0, 0], [X * 2, 0]], { y: G - 0.1 }).sweep(P.prof('cornice', 0.42, 0.34), [[0, 0], [X * 2, 0]], { y: S - 0.1 })
      g.solid = true
    })
    // Stair wings north and south.
    for (const s of [-1, 1]) {
      const a = s > 0 ? X : -W, b = s > 0 ? W : -X
      g.use(...MASON)
      const H = S + 0.4, o = [win((b - a) / 2, 3.2, 0.7, 1.3), win((b - a) / 2, 9.4, 0.9, 1.5)]
      g.at(a, 0, z2, () => { g.wall(b - a, 0, H, 0.7, o, { mats: { back: M.plasterWorn } }); L.glaze(m, g, o, -0.3); for (const q of o) L.voussoirs(g, q) })
      g.at(b, 0, z0 - 0.7, PI, () => g.wall(b - a, 0, H, 0.7, o, { mats: { back: M.plasterWorn } }) && L.glaze(m, g, o, -0.3))
      const e = z2 - z0 + 0.7
      if (s > 0) g.at(W, 0, z2, PI / 2, () => { g.wall(e, 0, H, 0.7, [win(e / 2, 6, 0.8, 1.4)], { mats: { back: M.plasterWorn } }); L.glaze(m, g, [win(e / 2, 6, 0.8, 1.4)], -0.3) })
      else g.at(-W, 0, z0 - 0.7, -PI / 2, () => { g.wall(e, 0, H, 0.7, [win(e / 2, 6, 0.8, 1.4)], { mats: { back: M.plasterWorn } }); L.glaze(m, g, [win(e / 2, 6, 0.8, 1.4)], -0.3) })
      // Wall towards the narthex with the doors at the foot and head of the stair.
      const doorA = { x: 0, y: 0, w: 1.15, h: 2.3 }
      const len = z1 - z0, foot = 0.75, head = len - 0.75
      const list = [{ ...doorA, x: s > 0 ? foot : len - foot }, { ...doorA, y: G, x: s > 0 ? head : len - head }]
      const face = { front: M.plasterWorn, back: [M.marble, 0xe8e0d2], reveal: M.marble }
      const wallAt = (fn) => (s > 0 ? g.at(X + 0.6, 0, z1, PI / 2, fn) : g.at(-X - 0.6, 0, z0, -PI / 2, fn))
      wallAt(() => { g.wall(len, 0, G, 0.6, [list[0]], { mats: face }); g.wall(len, G, S - G, 0.6, [list[1]], { mats: face }) })
      if (g.level) { g.use(M.lead); capRoof(g, a, b, z0, z2); continue }
      const w = 1.2, xa = s * (X + 0.62 + w / 2), xb = s * (W - 0.72 - w / 2), za = z1 - w / 2 - 0.04, zb = z0 + w / 2 + 0.04
      L.wellStair(g, [[xa, za], [xa, zb], [xb, zb], [xb, za]], w, 0, G, [9, 8, 9, 8, 9], { m })
      g.use(M.marblefloor).quad([a, 0, z2], [b, 0, z2], [b, 0, z0 - 0.7], [a, 0, z0 - 0.7])
      g.use(M.plaster, 0xeadfca).quad([a, S, z0 - 0.7], [b, S, z0 - 0.7], [b, S, z2], [a, S, z2])
      capRoof(g.use(M.lead), a, b, z0, z2)
    }
    g.use(M.lead).quad([-X, S + 0.45, z2 + 0.4], [X, S + 0.45, z2 + 0.4], [X, S + 2.2, z0], [-X, S + 2.2, z0])
  })
  m.part('narthex-inside', { interior: true, solid: true }, (g) => {
    g.use(M.marblefloor, 0xe9e1d3).quad([-X, 0, z2], [X, 0, z2], [X, 0, z0 - 1.4], [-X, 0, z0 - 1.4])
    g.use(M.marblefloor, 0xf0e8da).quad([-X, G, z1], [X, G, z1], [X, G, z0 - 1.4], [-X, G, z0 - 1.4])
    g.solid = false
    for (let i = 0; i < 5; i++) { const x = -X + (i + 0.5) * (2 * X / 5); L.opusField(g, x - 2.1, z0 + 0.4, x + 2.1, z1 - 0.4, 0.002) }
    const v = L.vaultBay(m, (2 * X) / 5, 5, 1.7)
    for (let i = 0; i < 5; i++) { const x = -X + (i + 0.5) * (2 * X / 5); L.put(m, g, v, x, 5.4, (z0 + z1) / 2); L.put(m, g, v, x, 12.0, (z0 + z1) / 2); L.put(m, g, 'glass-lamp', x, 3.6, (z0 + z1) / 2, 0, { scale: [1, 1.5, 1] }); L.lampAt(m, g, x, 3.6, (z0 + z1) / 2, 2) }
    g.use(...GOLD).quad([-X, 7.15, z0], [X, 7.15, z0], [X, 7.15, z1], [-X, 7.15, z1]).quad([-X, 13.75, z0], [X, 13.75, z0], [X, 13.75, z1], [-X, 13.75, z1])
    const hole = (d, w, h, f = 0.36) => ({ x0: X + d - w / 2 - f, x1: X + d + w / 2 + f, y0: 0, y1: h + 0.6 })
    g.at(-X, 0, z0, () => { L.revet(g, 2 * X, 0, 5.3, [hole(0, 2.7, 4.7), hole(-4.7, 1.9, 3.6), hole(4.7, 1.9, 3.6), hole(-9.2, 1.6, 3.2), hole(9.2, 1.6, 3.2)], { seed: 51 }); L.carvedCornice(g, [[0, 0.02], [2 * X, 0.02]], 5.3, 0.24) })
    g.at(X, 0, z1, PI, () => { L.revet(g, 2 * X, 0, 5.3, [hole(0, 2.8, 4.9), hole(-4.7, 2, 3.8), hole(4.7, 2, 3.8), ...[-9.4, 9.4].map((d) => ({ x0: X + d - 0.75, x1: X + d + 0.75, y0: 2.6, y1: 5.25 }))], { seed: 53 }); L.carvedCornice(g, [[0, 0.02], [2 * X, 0.02]], 5.3, 0.24) })
    // Mosaic over the royal door: Christ blessing.
    g.at(0, 5.62, z0 + 0.03, () => { const c = new A.Painter(g); c.poly(Array.from({ length: 19 }, (_, i) => [1.75 * cos((i / 18) * PI), 1.6 * sin((i / 18) * PI)]), 'gold'); c.at(0, 0.72, 0.68, () => A.pantokrator(c)); c.line(Array.from({ length: 19 }, (_, i) => [1.75 * cos((i / 18) * PI), 1.6 * sin((i / 18) * PI)]), 0.12, 0xa9312a) })
  })
}

const capRoof = (g, a, b, z0, z2) => {
  const x = (a + b) / 2, z = (z0 + z2) / 2, y = S + 0.4, t = y + 1.4
  g.quad([a - 0.3, y, z0 - 1], [a - 0.3, y, z2 + 0.3], [x, t, z], [x, t, z - 0.4]).quad([b + 0.3, y, z2 + 0.3], [b + 0.3, y, z0 - 1], [x, t, z - 0.4], [x, t, z])
  g.tri([a - 0.3, y, z2 + 0.3], [b + 0.3, y, z2 + 0.3], [x, t, z]).tri([b + 0.3, y, z0 - 1], [a - 0.3, y, z0 - 1], [x, t, z - 0.4])
}

function atrium(m) {
  const z0 = END + 8.4 + 1.4 + 6.2, z1 = z0 + 36, X = 20.6
  L.column(m, 'court', { h: 4.6, r: 0.29, shaft: M.proconnesian, kind: 'ionic', impost: 0.4 })
  m.part('court-floor', { solid: true, far: 1500 }, (g) => {
    g.use(M.paving, 0xf2ebdf).quad([-X, 0, z1], [X, 0, z1], [X, 0, z0 - 6.9], [-X, 0, z0 - 6.9])
    g.quad([-IN - 6, -0.02, z0], [IN + 6, -0.02, z0], [IN + 6, -0.02, -34], [-IN - 6, -0.02, -34]).quad([-36, -0.03, 17], [36, -0.03, 17], [36, -0.03, -17], [-36, -0.03, -17])
    g.use(M.marble, 0xdcd4c5)
    for (const [a, b, c, d] of [[-15.6, z0 + 5, 15.6, z0 + 5.4], [-15.6, z1 - 5.6, 15.6, z1 - 5.2]]) g.box((a + c) / 2, 0, (b + d) / 2, c - a, 0.14, d - b, { bevel: 0.02 })
    for (const s of [-1, 1]) g.box(s * 15.4, 0, (z0 + z1) / 2, 0.4, 0.14, z1 - z0 - 10.2, { bevel: 0.02 })
  })
  const line = [], step = 3.1
  for (let i = 0; i <= 10; i++) { const x = -15.4 + i * 3.08; line.push([x, z1 - 5.4]); if (abs(x) > 13.5 || true) line.push([x, z0 + 5.2]) }
  const nz = 8, dz = (z1 - z0 - 10.6) / nz
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) line.push([s * 15.4, z0 + 5.2 + i * dz])
  m.part('court-columns', { far: 1600 }, (g) => { for (const [x, z] of line) L.put(m, g, 'court', x, 0.14, z) })
  L.piece(m, 'court-bay', { solid: false }, (g) => { // one arch of the portico, 3.08 m, columns at both ends
    const w = 3.08, o = { x: w / 2, y: 4.74, w: w - 0.5, h: 0.1, arch: 1 }
    g.at(0, 0, 0.28, () => { g.use(...BRICK).wall(w, 4.74, 2.4, 0.56, [o], { caps: false, seg: g.level ? 5 : 12, mats: { back: [M.plaster, 0xeadfca] } }); L.voussoirs(g, o, { w: 0.24 }); L.eaves(m, g, [[0, 0], [w, 0]], 7.1, { rows: 1 }) })
  })
  m.part('court-arcade', { far: 900 }, (g) => {
    const x = 15.4, a = z0 + 5.2, b = z1 - 5.4
    const run = (p, q, n) => { const len = hypot(q[0] - p[0], q[1] - p[1]), w = len / n; g.at(p[0], 0, p[1], -Math.atan2(q[1] - p[1], q[0] - p[0]), () => { for (let i = 0; i < n; i++) L.put(m, g, 'court-bay', i * w, 0, 0, 0, { scale: [w / 3.08, 1, 1] }) }) }
    run([-x, a], [x, a], 10)
    run([x, b], [-x, b], 10)
    run([-x, b], [-x, a], nz)
    run([x, a], [x, b], nz)
    g.use(M.brick)
    for (const [cx, cz] of [[-x, a], [x, a], [-x, b], [x, b]]) g.box(cx, 4.74, cz, 0.56, 2.4, 0.56)
  })
  // Outer walls with a west gate.
  L.shell(m, 'court-walls', {}, (g) => {
    const wall = (p, q, o = []) => { g.use(...MASON).wallBetween(p, q, 0, 7, 0.8, o, { mats: { back: [M.plaster, 0xeadfca] } }) }
    const gate = [{ x: X, y: 0, w: 3.2, h: 3.4, arch: 1 }, { x: X - 9, y: 0, w: 1.8, h: 2.5, arch: 1 }, { x: X + 9, y: 0, w: 1.8, h: 2.5, arch: 1 }]
    wall([-X, z1], [X, z1], gate)
    wall([X, z1], [X, z0 - 6.2])
    wall([-X, z0 - 6.2], [-X, z1])
    g.at(-X, 0, z1, () => { for (const o of gate) L.voussoirs(g, o, { w: 0.45, hood: true }) })
    for (const s of [-1, 1]) wall(s > 0 ? [X, z0 - 6.2] : [-19.2, z0 - 6.2], s > 0 ? [19.2, z0 - 6.2] : [-X, z0 - 6.2])
  })
  const y = 7.35, o = X + 0.35
  L.roof(m, 'court-roof', [
    [[-o, y, z1 + 0.35], [o, y, z1 + 0.35], [15.2, y + 1.6, z1 - 2.6], [-15.2, y + 1.6, z1 - 2.6]],
    [[15, y - 0.05, z1 - 5.9], [-15, y - 0.05, z1 - 5.9], [-17.7, y + 1.6, z1 - 2.7], [17.7, y + 1.6, z1 - 2.7]],
    [[-15.05, y - 0.05, z0 + 5.8], [15.05, y - 0.05, z0 + 5.8], [15.05, y + 1.7, z0 + 0.1], [-15.05, y + 1.7, z0 + 0.1]],
    ...[-1, 1].flatMap((s) => (s > 0
      ? [[[o, y, z1 + 0.35], [o, y, z0 - 0.2], [17.7, y + 1.6, z0 - 0.2], [17.7, y + 1.6, z1 - 2.6]], [[14.9, y - 0.05, z0 + 0.1], [14.9, y - 0.05, z1 - 5.9], [17.7, y + 1.6, z1 - 2.7], [17.7, y + 1.6, z0 + 0.1]]]
      : [[[-o, y, z0 - 0.2], [-o, y, z1 + 0.35], [-17.7, y + 1.6, z1 - 2.6], [-17.7, y + 1.6, z0 - 0.2]], [[-14.9, y - 0.05, z1 - 5.9], [-14.9, y - 0.05, z0 + 0.1], [-17.7, y + 1.6, z0 + 0.1], [-17.7, y + 1.6, z1 - 2.7]]])),
  ], { near: 60 })
  m.part('court-ceiling', { interior: true }, (g) => {
    g.use(M.planks, 0xc2a888)
    for (const [a, b, c, d] of [[-X, z1 - 5.6, X, z1], [-X, z0, X, z0 + 5.4], [-X, z0, -15.2, z1], [15.2, z0, X, z1]]) g.quad([a, 7.1, b], [c, 7.1, b], [c, 7.1, d], [a, 7.1, d])
  })
  m.part('court-fountain', { far: 300 }, (g) => g.at(0, 0, (z0 + z1) / 2, () => { L.phiale(m, g, { r: 2.6, h: 3.4 }) }))
}

// ---------------------------------------------------------------- mausolea

function constantine(m) {
  const z = -51, r = 9.5, t = 3.2, H = 11.5, n = 8
  L.column(m, 'tomb-column', { h: 6.2, r: 0.38, shaft: M.porphyry, kind: 'corinthian', interior: true })
  const EF = END + 4.4 + 1.4, R = r + t, sw = 2 * R * Math.tan(PI / 16), w2 = 2 * r * Math.tan(PI / n), nw = 4.4, deep = 2.3
  L.piece(m, 'tomb-side', {}, (g) => { g.use(...MASON); L.facade(m, g, { len: sw, y: 0, h: H, t: 0.8, bays: [{ x: sw / 2, w: sw - 0.9, y: 1, h: 7.4, steps: 2 }] }); L.eaves(m, g, [[0, 0], [sw, 0]], H, { rows: 2 }) })
  L.piece(m, 'tomb-niche', { interior: true }, (g) => { // marble wall with a deep arched niche, seen from the centre
    const c = w2 / 2, y = 5, q = nw / 2
    g.use(...PALE).wall(w2, 0, H, 0.5, [{ x: c, y: 0, w: nw, h: y, arch: 1 }], { mats: { front: PALE, back: PALE, reveal: M.proconnesian }, caps: false, seg: 18 })
    g.solid = false
    g.use(M.proconnesian).quad([c - q, 0, -0.5], [c - q, 0, -deep], [c - q, y, -deep], [c - q, y, -0.5]).quad([c + q, 0, -deep], [c + q, 0, -0.5], [c + q, y, -0.5], [c + q, y, -deep])
    g.use(M.rosso).quad([c - q, 0, -deep], [c + q, 0, -deep], [c + q, y, -deep], [c - q, y, -deep])
    g.use(...GOLD).surf(20, 2, (u, v) => [c + q * cos(PI * u), y + q * sin(PI * u), -0.5 - v * (deep - 0.5)])
    g.shape(Array.from({ length: 19 }, (_, i) => [c + q * cos((i / 18) * PI), y + q * sin((i / 18) * PI)]), [], (a, b) => [a, b, -deep])
    L.revet(g, w2, 0, H - 0.6, [{ x0: c - q - 0.12, x1: c + q + 0.12, y0: 0, y1: y + q + 0.1 }], { seed: 71, rows: [{ h: 3, w: 0.8, mats: [M.verde, M.giallo] }, { h: 0.5, w: 1.4, mats: [M.porphyry] }, { h: 7.2, w: 0.8, mats: [M.proconnesian, M.rosso] }] })
    if (!g.level) { L.ringArch(g.use(M.marble, 0xf1e9da), c, y, 0.09, q, 0.22, 0.09, 22); const p = new A.Painter(g, { lift: -deep + 0.02 }); p.at(c, y + 0.15, 1.7, () => A.jewelCross(p)); for (const k of [-1, 1]) p.at(c + k * 1.15, y + 0.2, 1, () => { for (let i = 0; i < 5; i++) p.oval(k * (i % 2) * 0.25 - k * 0.1, i * 0.24, 0.05, 0.05, 0xe9e4d6, { n: 6 }) }) }
  })
  m.part('rotunda', { far: 900 }, (g) => g.at(0, 0, z, () => {
    for (let k = 1; k < 16; k++) g.at(0, 0, 0, (k / 16) * TAU, () => L.put(m, g, 'tomb-side', -sw / 2, 0, R))
    for (let k = 1; k < n; k++) g.at(0, 0, 0, (k / n) * TAU, () => L.put(m, g, 'tomb-niche', w2 / 2, 0, r, PI))
  }))
  L.shell(m, 'rotunda-door', {}, (g) => {
    const door = { x: sw / 2, y: 0, w: 2.6, h: 4.2, arch: 1 }
    g.at(0, 0, z, () => {
      g.use(...MASON)
      g.at(-sw / 2, 0, R, () => { L.facade(m, g, { len: sw, y: 0, h: H, t: 0.8, openings: [door] }); L.eaves(m, g, [[0, 0], [sw, 0]], H, { rows: 2 }) })
      if (g.level !== 2) g.at(w2 / 2, 0, r, PI, () => { g.use(...PALE).wall(w2, 0, H, t - 0.7, [{ ...door, x: w2 / 2 }], { mats: { front: PALE, back: PALE, reveal: M.proconnesian }, caps: false, seg: 18 }); L.revet(g, w2, 0, H - 0.6, [{ x0: w2 / 2 - 1.4, x1: w2 / 2 + 1.4, y0: 0, y1: 5.6 }], { seed: 75, rows: [{ h: 3, w: 0.8, mats: [M.verde, M.giallo] }, { h: 0.5, w: 1.4, mats: [M.porphyry] }, { h: 7.2, w: 0.8, mats: [M.proconnesian, M.rosso] }] }) })
    })
    // Passage from the church.
    g.use(...MASON)
    for (const s of [-1, 1]) { const zf = z + r + t - 0.4; s > 0 ? g.at(2.5, 0, zf, PI / 2, () => g.wall(zf + EF, 0, 6.4, 0.9, [{ x: 2.4, y: 2.4, w: 1, h: 1.5, arch: 1 }], { mats: { back: [M.marble, 0xe8e0d2] } })) : g.at(-2.5, 0, -EF, -PI / 2, () => g.wall(zf + EF, 0, 6.4, 0.9, [{ x: 2.4, y: 2.4, w: 1, h: 1.5, arch: 1 }], { mats: { back: [M.marble, 0xe8e0d2] } })) }
    const zf = z + r + t - 0.6
    g.use(...GOLD).barrel(0, 4.6, (zf - EF) / 2, 1.62, abs(zf + EF) + 0.4)
    g.use(M.lead).quad([-2.7, 6.4, zf], [-2.7, 6.4, -EF], [0, 7.6, -EF], [0, 7.6, zf].map((c) => c)).quad([2.7, 6.4, -EF], [2.7, 6.4, zf], [0, 7.6, zf], [0, 7.6, -EF])
    g.use(M.marblefloor).quad([-1.7, 0, -EF + 1.4], [1.7, 0, -EF + 1.4], [1.7, 0, z + r - 1], [-1.7, 0, z + r - 1])
  })
  const od = { z, y: H, r, n: 8, h: 3, t: 1.2, w: 1.3, sides: 0, sillY: 0.7, outer: MASON, ribs: 36, innerRise: 0.92, shell: 0.95, cross: 1.8, wh: 1.2 }
  L.shell(m, 'rotunda-dome', { solid: false }, (g) => {
    L.drumDome(m, g, null, od)
    g.use(M.lead).surf(g.level ? 16 : 48, 1, (u, v) => { const a = u * TAU, q = lerp(R + 0.55, r + 1.15, v); return [q * sin(a), H + 0.32 + v * 1.1, z + q * cos(a)] }, { uv: (u, v) => [u * TAU * R, v * 3] })
  })
  m.part('rotunda-dome-in', { interior: true }, (gi) => {
    L.drumDome(m, null, gi, od)
    gi.use(M.marble, 0xe8e0d2).lathe([[r - 0.02, 0], [r / cos(PI / 8) + 0.15, 0]], { y: H, z, seg: 48 })
    gi.at(0, 0, z, () => {
      const c = new A.Painter(gi, { map: L.crownMap(r, H + 3, 0.92), edge: 0.4 })
      c.oval(0, 0, 3, 3, 0xa9312a, { n: 72 }).oval(0, 0, 2.85, 2.85, 0x1f3a63, { n: 72 })
      c.at(0, -2.4, 4.4, () => A.jewelCross(c))
      for (let k = 0; k < 60; k++) { const a = k * 2.39996, q = 0.8 + 1.9 * sqrt((k + 0.5) / 60); if (abs(q * sin(a)) > 0.35 && abs(q * cos(a) - 0.33) > 0.35) c.oval(q * sin(a), q * cos(a), 0.06, 0.06, 'gold', { n: 6 }) }
      for (let k = 0; k < 8; k++) { const p = new A.Painter(gi, { map: L.domeMap(r, H + 3, ((k + 0.5) / 8) * TAU, 0.92), edge: 0.45, q: 0.6 }); p.at(0, 0.8, 3.6, () => A.saint(p, k % 2 ? { kind: 'apostle', ...cast[k % 6], ground: 0 } : { ...cast[k % 6], ground: 0 })) }
      const b = new A.Painter(gi, { map: (u, v) => { const a = -u / r; return [r * sin(a), H + v, r * cos(a)] }, edge: 0.6, lift: 0.03, q: 0.6 })
      A.border(b, TAU * r, 0.02, 0.55, 'rosette')
      L.carvedCornice(gi, L.ring(L.arcPts(0, 0, r / cos(PI / 8) , PI / 8, TAU + PI / 8, 8).slice(0, 8), true), H - 0.5, 0.5, { closed: true })
    })
  })
  m.part('rotunda-inside', { interior: true }, (g) => g.at(0, 0, z, () => {
    g.collidable(() => g.use(M.marblefloor, 0xe9e1d3).lathe([[r + 2.6, 0], [0, 0.001]], { seg: 48 }))
    g.use(M.verde).lathe([[6.6, 0.004], [6, 0.005]], { seg: 64 }).use(M.opus).lathe([[6, 0.004], [2.4, 0.005]], { seg: 64 }).use(M.marble).lathe([[2.4, 0.005], [2.1, 0.006]], { seg: 48 }).use(M.porphyry).lathe([[2.1, 0.005], [0, 0.006]], { seg: 48 })
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * TAU, q = r / cos(PI / n) - 0.75
      L.put(m, g, 'tomb-column', q * sin(a), 0, q * cos(a), a)
      g.at(0, 0, 0, a, () => { g.use(M.marble, 0xeee6d7).box(0, 6.2, q + 0.1, 1.3, 0.55, 1.5, { bevel: 0.02 }); L.carvedCornice(g, [[-0.65, q + 0.85], [-0.65, q - 0.65], [0.65, q - 0.65], [0.65, q + 0.85]], 6.7, 0.3, { flip: false }) })
      if (k) g.at(0, 0, 0, (k / n) * TAU, () => {
        const main = k === 4, mat = [0, M.porphyry, M.verde, M.porphyry, M.porphyry, M.porphyry, M.marble, M.porphyry][k]
        L.put(m, g, main ? L.sarcophagus(m, M.porphyry, { l: 3.3, w: 1.7, h: 1.9, lid: 1 }) : L.sarcophagus(m, mat), 0, 0, main ? r + 0.6 : r + 0.9)
        for (const s of [-1, 1]) if (main) { L.put(m, g, 'candlestick', s * 1.9, 0, r - 1.1); L.lampAt(m, g, s * 1.9, 1.5, r - 1.1, 8) }
        L.put(m, g, 'glass-lamp', 0, 3.6, r + 0.2, 0, { scale: [1, 1.5, 1] })
        L.lampAt(m, g, 0, 3.6, r + 0.2, main ? 20 : 12)
      })
    }
    L.put(m, g, 'choros', 0, 6.5, 0, 0, { scale: [1.1, 1.12, 1.1] })
    L.lampAt(m, g, 0, 6.6, 0, 90)
  }))
}

function justinian(m) {
  const a = 3.2, L1 = 7.2, H = 6.6, t = 0.9, W = 2 * (a + t) // half width of an arm, arm length, springing
  const at = (g, fn) => g.at(TX, 0, TZ, fn)
  const o = { x: TX, z: TZ, y: H + a, r: a, n: 8, h: 3.4, t: 0.7, sides: 8, ripple: 0.4, sillY: 1.2, outer: BRICK, cross: 1.2, ribs: 16 }
  L.shell(m, 'heroon', {}, (g) => {
    at(g, () => {
      for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
        const door = k === 0 // towards the west (+Z)
        g.at(-a - t, 0, L1 + t, () => {
          g.use(...MASON)
          L.facade(m, g, { len: W, y: 0, h: H, t, topline: L.roundTop(W, H + 0.4, 0.6, W - 0.6, a + 0.2, g.level ? 8 : 14), mats: { back: PALE }, openings: door ? [{ x: W / 2, y: 0, w: 1.8, h: 3 }] : [], bays: [{ x: W / 2, w: 5.4, y: door ? 4.6 : 0.8, h: door ? 1.6 : 5.3, windows: [win(W / 2, 5.2, 1.5, 1.6)] }] })
          if (door) g.at(W / 2, 0, 0, () => { L.doorframe(g, 1.8, 3, { depth: t }); if (!g.level) g.at(0, 0, -0.45, () => P.doors(g, 1.8, 3)) })
        })
        const p = L1 - a
        for (const s of [-1, 1]) s > 0 ? g.at(a + t, 0, L1 + t, PI / 2, () => g.use(...MASON).wall(p, 0, H + 0.4, t, [], { mats: { back: PALE } })) : g.at(-a - t, 0, a + t, -PI / 2, () => g.use(...MASON).wall(p, 0, H + 0.4, t, [], { mats: { back: PALE } }))
        const solid = g.solid
        g.solid = false
        if (g.level !== 2) g.use(...GOLD).barrel(0, H, (a + L1) / 2, a, L1 - a + 0.02, { seg: 20 })
        g.use(M.rooftile).surf(g.level ? 8 : 20, 1, (u, v) => { const e = PI * u; return [(a + 0.85) * cos(e), H + 0.4 + (a + 0.45) * sin(e), lerp(a, L1 + t + 0.2, v)] }, { uv: (u, v) => [v * 5, u * 11] })
        g.use(...BRICK).quad([-a - 0.6, H, a + 0.6], [a + 0.6, H, a + 0.6], [a + 0.6, H + a + 1.1, a + 0.6], [-a - 0.6, H + a + 1.1, a + 0.6])
        g.solid = solid
      })
      g.use(M.marblefloor)
      g.quad([-a, 0, L1 + t], [a, 0, L1 + t], [a, 0, -L1], [-a, 0, -L1]).quad([-L1, 0, a], [-a, 0, a], [-a, 0, -a], [-L1, 0, -a]).quad([a, 0, a], [L1, 0, a], [L1, 0, -a], [a, 0, -a])
      g.use(M.lead).quad([-a - 0.7, H + a + 1.1, a + 0.7], [a + 0.7, H + a + 1.1, a + 0.7], [a + 0.7, H + a + 1.1, -a - 0.7], [-a - 0.7, H + a + 1.1, -a - 0.7])
    })
    L.drumDome(m, g, null, o)
  })
  m.part('heroon-in', { interior: true }, (g) => {
    L.drumDome(m, null, g, o)
    at(g, () => {
      g.use(...GOLD).pendentives(0, H, 0, a, { seg: 12 })
      const c = new A.Painter(g, { map: L.crownMap(a, H + a + 3.4), edge: 0.3 })
      c.at(0, 0, 1.7, () => A.pantokrator(c))
      L.opusField(g, -a, -a, a, a, 0.003)
      const p = L1 - a, rows = [{ h: 2, w: 0.8, mats: [M.verde, M.rosso] }, { h: 4, w: 0.8, mats: [M.proconnesian, M.giallo] }]
      for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
        g.at(a, 0, a, -PI / 2, () => L.revet(g, p, 0, H - 0.36, [], { seed: 61 + k, rows }))
        g.at(-a, 0, L1, PI / 2, () => L.revet(g, p, 0, H - 0.36, [], { seed: 64 + k, rows }))
        g.at(a, 0, L1, PI, () => L.revet(g, 2 * a, 0, H - 0.36, [{ x0: a - 0.76, x1: a + 0.76, y0: 5.2, y1: 9 }, ...(k ? [] : [{ x0: a - 1.25, x1: a + 1.25, y0: 0, y1: 3.6 }])], { seed: 67 + k, rows }))
        if (!k) return
        L.put(m, g, k === 2 ? L.sarcophagus(m, M.porphyry, { l: 3.3, w: 1.7, h: 1.9, lid: 1 }) : L.sarcophagus(m, k === 1 ? M.verde : M.proconnesian), 0, 0, L1 - 1.7)
        L.put(m, g, 'glass-lamp', 0, 3.4, L1 - 1.7, 0, { scale: [1, 1.9, 1] })
        L.lampAt(m, g, 0, 3.4, L1 - 1.7, 8)
      })
      const q = [[a, a], [a, L1], [-a, L1], [-a, a], [-L1, a], [-L1, -a], [-a, -a], [-a, -L1], [a, -L1], [a, -a], [L1, -a], [L1, a]]
      L.carvedCornice(g, L.ring(q, true), H - 0.36, 0.36, { closed: true })
      L.put(m, g, 'ring-lamp', 0, 3.9, 0, 0, { scale: [1.3, 2.9, 1.3] })
      L.lampAt(m, g, 0, 4, 0, 24)
    })
  })
}

/** Portico with the tombs of later emperors in the south-east corner of the cross. */
function stoa(m) {
  L.column(m, 'stoa', { h: 4, r: 0.26, shaft: M.proconnesian, kind: 'corinthian' })
  const x = 27, z = -26, n = 6, w = 3, len = n * w, d = 4.6, y = 5.95
  L.shell(m, 'stoa', {}, (g) => g.at(x, 0, z, () => {
    const inner = [M.plaster, 0xe9dcc6]
    g.use(M.marblefloor).box(0, -0.2, 0, len + 0.8, 0.38, d + 0.8, { bevel: 0.03 })
    g.use(...MASON)
    g.at(len / 2 + 0.4, 0.18, -d / 2 - 0.5, PI, () => g.wall(len + 0.8, 0, y + 1.3, 0.6, [], { mats: { back: inner } }))
    const gable = [[0, 5.6], [d + 0.8, y + 1.25]]
    g.at(len / 2 + 0.4, 0.18, d / 2 + 0.3, PI / 2, () => g.wall(d + 0.8, 0, 0, 0.5, [], { topline: gable, mats: { back: inner } }))
    g.at(-len / 2 - 0.4, 0.18, -d / 2 - 0.5, -PI / 2, () => g.wall(d + 0.8, 0, 0, 0.5, [], { topline: [[0, y + 1.25], [d + 0.8, 5.6]], mats: { back: inner } }))
    for (let i = 1; i < n; i++) L.put(m, g, 'stoa', -len / 2 + i * w, 0.18, d / 2)
    g.solid = false
    g.use(M.marble, 0xe8dfce).box(0, 4.18, d / 2, len + 0.2, 0.5, 0.6)
    g.use(...BRICK).box(0, 4.68, d / 2, len + 0.2, 1.1, 0.5)
    L.carvedCornice(g, [[-len / 2 - 0.4, d / 2 + 0.3], [len / 2 + 0.4, d / 2 + 0.3]], 4.44, 0.24)
    L.eaves(m, g, [[-len / 2 - 0.4, d / 2 + 0.25], [len / 2 + 0.4, d / 2 + 0.25]], 5.66, { rows: 1 })
    g.use(M.planks, 0xc2a888).quad([-len / 2, 5.6, -d / 2], [len / 2, 5.6, -d / 2], [len / 2, 5.6, d / 2], [-len / 2, 5.6, d / 2])
    const list = [M.porphyry, M.porphyry, M.verde, M.porphyry, M.proconnesian, M.porphyry]
    for (let i = 0; i < n; i++) L.put(m, g, L.sarcophagus(m, list[i]), -len / 2 + (i + 0.5) * w, 0.18, -0.6, PI / 2, { scale: 0.92 })
  }))
  L.roof(m, 'stoa-roof', [[[x - len / 2 - 0.7, y, z + d / 2 + 0.75], [x + len / 2 + 0.7, y, z + d / 2 + 0.75], [x + len / 2 + 0.7, y + 1.5, z - d / 2 - 0.7], [x - len / 2 - 0.7, y + 1.5, z - d / 2 - 0.7]]])
}

/** Plain volumes for views from across the city. */
function mass(m) {
  m.part('far', { near: 1440 }, (g) => {
    const e = 0.06
    const box = (x, z, w, d, h, mat, tint) => g.use(mat, tint).box(x, 0, z, w - e, h, d - e, { skip: 'bottom' })
    box(0, 2, OUT * 2, 2 * 33.2, TOP, M.brick, 0xf2dcc8)
    box(0, 0, 62.4, OUT * 2, TOP, M.brick, 0xf2dcc8)
    g.use(M.lead).box(0, TOP - 0.05, 2, OUT * 2, 0.2, 66.4, { skip: 'bottom' }).box(0, TOP - 0.05, 0, 62.4, 0.2, OUT * 2, { skip: 'bottom' })
    const dome = (x, z, y, r, h) => { g.use(M.brick, 0xe2cbb8).lathe([[r + 0.8, 0], [r + 0.8, h]], { x, y, z, seg: 16 }); g.use(M.window, 0x9a9488).lathe([[r + 0.85, h * 0.4], [r + 0.85, h * 0.8]], { x, y, z, seg: 16 }); g.use(M.lead).dome(x, y + h, z, r + 1, { outside: true, seg: 16, rows: 5, rise: 0.92 }) }
    for (const [x, z, h] of [[0, 0, 8.2], [0, -C, 5], [0, C, 5], [C, 0, 5], [-C, 0, 5]]) {
      g.use(M.brick, 0xeed8c4).box(x, TOP, z, 16.4, 5, 16.4, { skip: 'bottom' })
      dome(x, z, S + B, B, h)
    }
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => { const F = k === 2 ? 35.2 : 31.2; g.use(M.lead).surf(12, 1, (u, v) => { const a = 0.42 + (PI - 0.84) * u; return [-R0 * cos(a), S + R0 * sin(a), -F + v * 8] }); g.use(M.brick, 0xf2dcc8).shape(Array.from({ length: 13 }, (_, i) => { const a = 0.42 + ((PI - 0.84) * i) / 12; return [R0 * cos(a), S + R0 * sin(a)] }), [], (a, b) => [-a, b, -F + 0.1]) })
    box(0, 38.3, 38.4, 6.2, 14.4, M.brick, 0xf2dcc8)
    g.use(M.brick, 0xf2dcc8).lathe([[12.7, 0], [12.7, 11.8], [10.7, 12.6], [10.7, 14.6]], { z: -51, seg: 20 })
    g.use(M.lead).dome(0, 14.6, -51, 10.9, { outside: true, seg: 20, rows: 5, rise: 0.85 })
    box(TX, TZ, 8.2, 16.2, 9, M.brick, 0xf2dcc8)
    box(TX, TZ, 16.2, 8.2, 9, M.brick, 0xf2dcc8)
    dome(TX, TZ, 9.8, 3.2, 3.4)
    g.use(M.rooftile)
    for (const [a, b, c, d] of [[-20.6, 41.4, -15, 77.4], [15, 41.4, 20.6, 77.4], [-20.6, 71.8, 20.6, 77.4]]) g.box((a + c) / 2, 0, (b + d) / 2, c - a, 8, d - b, { skip: 'bottom' })
  })
}
