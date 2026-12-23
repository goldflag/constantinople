// The Chalke, the "Bronze Gate" of the Great Palace, facing the Augustaion. Justinian rebuilt it after 532; Procopius (Buildings I.10) describes a
// rectangular hall with four piers, eight arches, a central dome and vaults to either side, marble walls with green, Spartan and fiery
// red stone, and mosaics on the ceiling: Belisarius' victories, Justinian and Theodora rejoicing among the senate. Mango (The Brazen
// House, 1959) sets out the evidence; no part survives. The icon of Christ over the door was restored in 843 (figure of the monk Lazaros).
// The chapel of Christ Chalkites was rebuilt by John I Tzimiskes about 971 on a raised platform beside the gate. Conjecture:
// all dimensions, the façade. Local frame: +Z = towards the Augustaion, floor y = 0 (32 m), way out to the palace at −Z.
import { M } from '../kit/materials.js'
import { PI, cos, sin } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Local, archBands, band, railing, reach, rect, side, slab, terraceStair, walls } from './palace/lib.js'
import { church } from './palace/church.js'
import { crown, cylinder } from './palace/pictures.js'
import * as I from './palace/icons.js'
import { drawSculpture } from './imperial/sculpture.js'
import { weld } from './palace/weld.js'

// Side of a barrel vault along local Z, standing on its springing: px to the right of the viewer, py up the curve.
const vaultSide = (r, y, z, q) => (px, py, l) => [q * (r - l) * cos(py / r), y + (r - l) * sin(py / r), z + q * px]
const court = [0x8c3f3a, 0x5f7f9f, 0xd9d2c4, 0x7f8f62, 0xe6ddc8, 0xa3703a, 0x6a5a86]

function ceilingMosaic(g, put, { c, H, hs, hd, drumH, n }) {
  put(crown(c, hd + drumH, 1), (sh) => {
    const r = c * 0.9
    sh.ellipse(0x7c2620, 0, 0, r, r, 0, 64).ellipse(I.LIGHT, 0, 0, r * 0.96, r * 0.96, 0, 64).ellipse(0x24396e, 0, 0, r * 0.88, r * 0.88, 0, 64)
    for (let k = 1; k < 5; k++) for (let i = 0; i < k * 7; i++) { const a = ((i + k * 0.37) / (k * 7)) * PI * 2, q = r * 0.17 * k + r * 0.06; sh.ellipse(I.LIGHT, q * cos(a), q * sin(a), 0.055, 0.055, 0, 7) }
    sh.limb(I.LIGHT, [[0, -r * 0.42, 0.11], [0, r * 0.42, 0.11]], { curve: false }).limb(I.LIGHT, [[-r * 0.3, r * 0.12, 0.11], [r * 0.3, r * 0.12, 0.11]], { curve: false })
  }, { R: c, tol: 0.007 })
  for (let i = 0; i < n; i++) put(cylinder(c - 0.02, ((i + 0.5) * 2 * PI) / n, hd + 0.3), (sh) => sh.at(0, 0, drumH * 0.8, () => I.saint(sh, { holy: false, attribute: '', mantle: court[i % 7], beard: i % 3 ? 0x5a3a26 : 0, old: i % 4 === 0 })), { R: c, round: true, tol: 0.007 })
  const RP = c * Math.SQRT2
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
    put((px, py, l) => { const el = 0.6 + py / RP, az = PI / 4 - px / (RP * cos(el)), r = RP - l; return [r * cos(el) * sin(az), hs + r * sin(el), r * cos(el) * cos(az)] }, (sh) => sh.at(0, 0, c * 0.52, () => I.angel(sh, { robe: 0xe6ddc8 })), { R: RP, lift: 0.02, per: 0.0004, tol: 0.006 })
    const len = H - c, z = c + len / 2, h = 2.7
    for (const q of [-1, 1]) put(vaultSide(c - 0.01, hs, z, q), (sh) => {
      I.gemBand(sh, -len / 2 + 0.1, len / 2 - 0.1, 0.12, 0.2, { base: k % 2 ? 0x8a2a25 : 0x2f4f8f })
      const ruler = k === 1 || k === 3, count = 5
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * (len / count) * 0.93
        sh.at(x, 0.4, i === 2 && ruler ? h * 1.08 : h, () => {
          if (i === 2 && ruler) I.emperor(sh, { woman: q < 0, gift: q < 0 ? 'purse' : 'cross' })
          else if (ruler) I.saint(sh, { holy: false, attribute: '', mantle: court[(i + k * 2 + (q > 0 ? 3 : 0)) % 7], robe: 0xe9e4d6, female: q < 0, long: q < 0, beard: q < 0 || i % 2 ? 0 : 0x5a3a26 })
          else I.soldier(sh, { tunic: [0x4e6a8a, 0x8c3f3a, 0xa3703a, 0x5f7a52][(i + k) % 4], cloak: [0x7c2620, 0x35557a, 0x8a6a2c][(i + k * 2 + (q > 0 ? 1 : 0)) % 3], sign: (i + (q > 0 ? 1 : 0)) % 2, shield: i % 2 ? 0x2f4f8f : 0x7c2620, helmet: i !== 2, beard: i % 3 === 1 ? 0x5a3a26 : 0, hair: [0x5a3a24, 0x7a5230, 0x33221a][i % 3] })
        }, { flip: q > 0 && i % 2 === 0 })
      }
      if (ruler) sh.text(0x7c2620, q > 0 ? 'ΙΟΥΣΤΙΝΙΑΝΟΣ' : 'ΘΕΟΔΩΡΑ', q > 0 ? -1.35 : -0.75, h + 0.75, 0.24, 0.04)
      I.vine(sh, -len / 2 + 0.1, len / 2 - 0.1, h + 1.35, 0.24, { stem: 0x3d6a45, leaf: 0x6f9a56 })
    }, { R: c, lift: 0.014, per: 0.0004, round: 'y', tol: 0.0045 })
  })
}

export default function build(m) {
  const L = new Local(m, 'chalke')
  const G = church(L, {
    name: 'ch', c: 4.8, s: 1.5, a: 3.3, e: 0, hc: 8.4, narthex: 0, t: 1.3, drumH: 2.5, floorDrop: 0.6, gate: ceilingMosaic, corner: false,
    skin: [M.bands, 0xf2e0cd], roofMat: [M.bronze, 0xc9a884], drumOut: [M.brick, 0xe9c9b0],
  })
  const Z = G.ZW, dw = 4.8 * 0.72, dh = 8.4 * 0.72
  // ---------------------------------------------------------------- the icon over the door
  L.part('icon', { far: 260 }, (g) => g.at(0, 0, Z, () => {
    const y = 7.35, w = 1.9, h = 2.75
    g.use(M.marble, 0xf2ebdc).box(0, y - 0.28, 0.14, w + 1.1, 0.28, 0.46, { bevel: 0.03 })
    for (const x of [-1, 1]) { g.use(M.porphyry).cyl(x * (w / 2 + 0.24), y + 0.12, 0.26, 0.11, h - 0.3, { seg: 14 }); g.at(x * (w / 2 + 0.24), y + h - 0.2, 0.26, () => P.capital(g, 0.1, 0.32, 'corinthian', M.marble, 1)); g.use(M.marble, 0xf2ebdc).box(x * (w / 2 + 0.24), y, 0.26, 0.32, 0.12, 0.3, { bevel: 0.02 }) }
    g.use(M.marble, 0xf2ebdc).box(0, y + h + 0.12, 0.16, w + 1.0, 0.26, 0.5, { bevel: 0.03 })
    g.at(0, y + h + 0.38, 0.04, () => g.prismY([[-w / 2 - 0.55, 0], [w / 2 + 0.55, 0], [0, 0.72]], 0.44))
    g.at(0, y + h + 1.08, 0.2, () => P.cross(g, 0.6))
    g.use(M.goldmosaic, 0xf4f4ff).box(0, y, 0.04, w, h + 0.1, 0.06, { skip: 'back' })
    const sh = new I.Sheet()
    sh.at(0, 0.12, h * 0.98, () => I.saint(sh, { robe: 0x7c3f52, mantle: 0x33508c, hair: 0x5a3a22, beard: 0x5a3a22, long: true, attribute: 'book' }))
    I.halo(sh, 0, 0.12 + h * 0.98 * 0.905, 0.3, { christ: true })
    sh.at(0, 0.12, h * 0.98, () => I.face(sh, 0, 0.905, 0.11, { hair: 0x5a3a22, beard: 0x5a3a22, long: true }))
    sh.text(0x7c2620, 'ΙΣ', -0.78, 2.15, 0.2, 0.034).text(0x7c2620, 'ΧΣ', 0.5, 2.15, 0.2, 0.034)
    I.lay(g, sh, (x, q, l) => [x, y + 0.05 + q, 0.072 + l], { step: 1 })
    // Lamp that burns before it.
    g.use(M.bronze).tube([[0, y - 0.1, 0.36], [0, y - 0.1, 0.95], [0, y - 0.3, 1.0]], 0.025, { seg: 6 })
    g.use(M.gilt, 0xffe6b8).lathe([[0, 0], [0.09, 0.08], [0.11, 0.22]], { x: 0, y: y - 0.62, z: 1.0, seg: 12 })
    g.use(M.flame).at(0, y - 0.42, 1.0, () => g.lathe([[0, 0], [0.03, 0.05], [0, 0.16]], { seg: 6 }))
  }))
  L.lamp(0, 6.9, Z + 1.0, 1)
  // ---------------------------------------------------------------- marble front: dado, half columns, inscription band
  const base = [M.marble, 0xf0e9da]
  for (const [lod, near, far] of [[0, 0, 26], [1, 26, 110], [2, 110, 500]]) L.part('front' + lod, { near, far }, (g) => side(g, [[-G.X, Z], [G.X, Z]], 0, (len) => {
    for (const q of [-1, 1]) for (const x of [2.7, 6.4]) {
      const u = G.X + q * x
      g.use(...base).box(u, 0, 0.45, 1.0, 1.1, 0.95, { bevel: 0.03 })
      g.at(u, 1.1, 0.5, () => { g.use(x < 4 ? M.porphyry : M.verde).cyl(0, 0.24, 0, 0.32, 4.6, { seg: [24, 14, 8][lod], top: 0.28 }); g.use(...base).lathe([[0.42, 0], [0.44, 0.08], [0.36, 0.13], [0.4, 0.2], [0.32, 0.26]], { seg: [24, 14, 8][lod] }); g.at(0, 4.8, 0, () => P.capital(g, 0.29, 0.72, 'corinthian', M.marble, lod)); g.use(...base).box(0, 5.52, 0, 0.95, 0.24, 0.9, { bevel: 0.03 }) })
    }
    for (const q of [-1, 1]) {
      const a = G.X + q * 2.05, b = G.X + q * 7.1, [u, v] = q > 0 ? [a, b] : [b, a]
      g.use(...base).box((u + v) / 2, 6.86, 0.42, v - u, 0.22, 0.9)
      g.sweep(P.prof('cornice', 0.32, 0.34), [[u, 0], [u, 0.88], [v, 0.88], [v, 0]].reverse(), { y: 7.08, flip: true })
    }
  }))
  // Bronze statues on the columns: antique philosophers and orators stood in the gate.
  for (const [i, x, name] of [[0, -6.4, 'orator'], [1, -2.75, 'senator'], [2, 2.75, 'matron'], [3, 6.4, 'emperor']]) for (const [lod, near, far] of [[0, 0, 22], [1, 22, 90], [2, 90, 420]]) L.part(`statue${i}-${lod}`, { near, far }, (g) => g.use(M.bronze, 0xb48a60).at(x, 7.42, Z + 0.5, 0, () => drawSculpture(g, name, lod), { scale: 1.05 }))
  // ---------------------------------------------------------------- steps to the square and to the palace
  L.part('steps', { far: 400, solid: true, shadow: false }, (g) => {
    slab(g, rect(-13, Z - 0.3, 13, 11.95), -0.6, 0.075, M.marblefloor, 0xe9e1d2) // a low step up from the hall: the ground of the square is a little higher here
    // three low steps up to the square, each just above the ground that rises beneath it
    for (const [a, b, y] of [[11.9, 13.3, 0.165], [13.28, 13.68, 0.285], [13.66, 14.6, 0.4]]) g.use(M.marble, 0xe6dfd0).box(0, -0.4, (a + b) / 2, 26, 0.4 + y, b - a, { bevel: 0.015, skip: 'bottom back' })
    slab(g, rect(-13, -14.2, 13, -Z + 0.3), -0.8, 0, M.paving, 0xf1e9da)
  })
  // ---------------------------------------------------------------- chapel of Christ Chalkites on its platform
  const C = L.sub('chapel', -21.6, 5.0, -1.5, -PI / 2)
  const K = church(C, { name: 'kap', c: 1.9, s: 0.55, a: 1.5, e: 1.2, hc: 3.5, narthex: 2.0, t: 0.7, drumH: 1.7, doors: 1, floorDrop: 0.2, shell: true, skin: [M.bands, 0xf0dcc8] })
  C.part('doors', { far: 160 }, (g) => g.at(0, 0, K.ZW - 0.35, () => P.doors(g, 1.9 * 0.7, 3.5 * 0.68, { open: 0, mat: M.bronze, tint: 0xd9b27a })))
  const x0 = -30.6, x1 = -14.0, z0 = -7.4, z1 = 4.4
  L.part('platform', { far: 1200, solid: true }, (g) => {
    slab(g, rect(x0, z0, x1, z1), 4.6, 5.0, M.paving, 0xf1e9da)
    const r = rect(x0, z0, x1, z1)
    walls(g.use(M.ashlar, 0xefe5d5), r, -2.2, 6.9, 0.9, [
      [0, 1, 2].map((i) => ({ x: 2.7 + i * 5.55, y: 0, w: 3.2, h: 2.3, arch: 1, back: false, depth: 1.0 })), [], [0, 1, 2].map((i) => ({ x: 2.7 + i * 5.55, y: -1.6, w: 3.2, h: 3.6, arch: 1, back: false, depth: 1.0 })), [0, 1].map((i) => ({ x: 3.2 + i * 5.4, y: -1.2, w: 3.2, h: 3.2, arch: 1, back: false, depth: 1.0 }))])
  })
  L.part('platform-trim', { far: 200 }, (g) => { band(g, rect(x0, z0, x1, z1), 4.62, 0.4, { kind: 'cornice', out: 0.34 }); side(g, rect(x0, z0, x1, z1), 0, () => archBands(g, [0, 1, 2].map((i) => ({ x: 2.7 + i * 5.55, y: 0, w: 3.2, h: 2.3, arch: 1 })), { w: 0.36 })) })
  // Marble stair up from the square along the front of the platform.
  L.part('platform-stair', { far: 700, solid: true }, (g) => g.at(-24.4, 0, z1 + 1.5, -PI / 2, () => terraceStair(g, 0, 0, 0, 2.8, 5.0, { rise: 5 / 30, run: 0.3, landing: 40, deep: 1.6 })))
  L.part('platform-landing', { far: 700, solid: true }, (g) => { slab(g, rect(-15.6, z1 - 0.05, -13.0, z1 + 2.9), -1.6, 5.0, M.ashlar, 0xefe5d5) })
  railing(L, [[[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], 5], [[x0 + 0.2, z0 + 0.2], [x0 + 0.2, z1 - 0.2], 5], [[x0 + 0.2, z1 - 0.2], [-15.7, z1 - 0.2], 5], [[-13.2, z1], [-13.2, z1 + 2.8], 5], [[-14.2, z0 + 0.2], [-14.2, z1], 5], [[-15.6, z1 + 2.75], [-13.1, z1 + 2.75], 5]])
  // ---------------------------------------------------------------- walls that tie the gate to its neighbours
  L.part('wings', { far: 1200, solid: true }, (g) => {
    g.use(M.bands, 0xf0dcc8)
    for (const q of [-1, 1]) g.wallBetween(q > 0 ? [G.X - 0.2, 2.2] : [-14.3, 2.2], q > 0 ? [13.4, 2.2] : [-G.X + 0.2, 2.2], -1, 8.4, 1.1, [])
  })
  L.part('wings-trim', { far: 200 }, (g) => { for (const q of [-1, 1]) band(g, q > 0 ? [[G.X, 2.2], [13.4, 2.2]] : [[-14.3, 2.2], [-G.X, 2.2]], 7.3, 0.36, { kind: 'cornice', out: 0.3, closed: false }) })
  reach(m, /railing|lamp|crown/, 500)
  L.zone('Chalke Gate', rect(-13, -13, 13, 13), -2, 26)
  L.stop('chalke', { title: 'The Chalke Gate', x: 3, y: 0.4, z: 27, yaw: 0.05, pitch: 0.14, note: 'The bronze-doored entrance of the Great Palace. The icon of Christ above it was taken down in the Iconoclast disputes and restored in 843.' })
  L.stop('chalke-inside', { title: 'Inside the Chalke', x: 0, y: 0, z: 6.5, yaw: 0, pitch: 0.42, note: 'Procopius describes the ceiling mosaic: Belisarius returning with captured cities, Justinian and Theodora rejoicing among the senators.' })
  weld(m)
}
