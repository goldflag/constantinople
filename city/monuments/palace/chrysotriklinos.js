// The Chrysotriklinos, throne room of the lower palace: built by Justin II (565-578), finished by Tiberios II, its mosaics made
// again under Michael III after 856 (Anthologia Palatina I.106-107). Known from the Book of Ceremonies and Constantine VII's
// Life of Basil: an octagon with eight vaulted apses that open into each other, sixteen windows under the dome, the throne in the
// eastern apse below a mosaic of Christ enthroned, the Virgin over the western entrance, silver doors, a floor by Constantine VII with a
// porphyry disc, curtains in the arches, polykandela on a silver cornice, the Pentapyrgion of Theophilos.
// Size and proportions are conjecture (after Mango, Featherstone and Kostenec; compare San Vitale and Sergius and Bacchus).
// Local frame: −Z = east (throne), entrance at +Z.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, cos, hypot, lerp, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as I from './icons.js'
import { archBands, band, domeSkin, doorFrame, drum, revetment, ridge, sawtooth, tileSlope } from './lib.js'
import { CRIMSON, PURPLE, carpet, furnish, throne, velum } from './court.js'
import { peacock } from './murals.js'
import { archFace, conch, cylinder, crown, roundel } from './pictures.js'

const A = 8, SIDE = 2 * A * Math.tan(PI / 8), W = 2.45, SP = 5.6, R = 2.65, ZC = 9.6, RO = 3.4
/** Outline of the hall at floor level, a little inside its outer walls. */
export const footprint = () => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => [-1.45, -0.9, -0.45, 0, 0.45, 0.9, 1.45].map((f) => at(k, (RO - 0.3) * sin(f), ZC + (RO - 0.3) * cos(f))))
const at = (k, x, z) => { const a = (k * PI) / 4; return [x * cos(a) + z * sin(a), -x * sin(a) + z * cos(a)] }
const TOP = 9.2, DRUM = 4.2, DR = 8.05, EAVE = SP + 3.1
export const HALL_REACH = ZC + RO

export function chrysotriklinos(L, { doors = [0, 3] } = {}) {
  const gold = [M.goldmosaic, 0xe9efff], pale = [M.proconnesian, 0xf6efe2], m = L.m
  const eight = [0, 1, 2, 3, 4, 5, 6, 7]
  P.column(m, 'ct-jamb', { h: 5.35, r: 0.2, shaft: M.porphyry, kind: 'basket', cap: 0.6, base: 0.26, interior: true })
  P.column(m, 'ct-jamb2', { h: 5.35, r: 0.2, shaft: M.verde, kind: 'basket', cap: 0.6, base: 0.26, interior: true })
  const side8 = (g, k, fn) => g.at(0, 0, 0, (k * PI) / 4, () => fn(k))
  // ---------------------------------------------------------------- piers, apses
  const T0 = 8.42, T1 = 9.55, TH = 2.15 // passage from apse to apse
  L.part('piers', { interior: true, solid: true }, (g) => {
    for (const k of eight) {
      const n = k + 1
      const front = [at(k, W, A), at(k, SIDE / 2, A), at(n, -W, A)]
      g.use(...pale)
      g.prism([...front, at(n, -W, T0), at(k, W, T0)], 0, TH + 0.7, { top: false })
      g.prism([...front, at(n, -R, ZC), at(k, R, ZC)], TH + 0.7, SP - 0.45, { top: false, bottom: true })
      g.use(M.rosso, 0xf8e8de).prism([at(k, R, T1), at(n, -R, T1), at(n, -RO, 11.05), at(k, RO, 11.05)], 0, TH + 0.7, { top: false })
      // Little barrel over the passage.
      const a = at(k, W + 0.1, (T0 + T1) / 2), b = at(n, -W - 0.1, (T0 + T1) / 2), len = hypot(b[0] - a[0], b[1] - a[1])
      g.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, atan2(b[0] - a[0], b[1] - a[1]), () => g.use(...gold).barrel(0, TH - 0.05, 0, (T1 - T0) / 2, len + 0.04, { seg: 12 }))
    }
    for (const k of eight) side8(g, k, () => {
      const back = pale
      // Lunette and jambs of the arch facing the hall.
      g.at(-SIDE / 2, 0, ZC, () => g.use(M.brick, 0xdcb79c).wall(SIDE, SP - 0.5, TOP - SP + 0.5, ZC - A, [{ x: SIDE / 2, y: SP - 0.5, w: 2 * W, h: 0.5, arch: 1 }], { mats: { back: gold, reveal: gold }, seg: 28 }))
      // The arch runs straight on, the pier under it slants back towards the wider apse: the underside of what stands over.
      for (const s of [-1, 1]) { const p = [[s * (W - 0.01), SP - 0.5, A], [s * (R + 0.03), SP - 0.5, ZC], [s * (W - 0.01), SP - 0.5, ZC]]; g.use(...pale).poly(s > 0 ? p : p.reverse()) }
      const door = doors.includes(k), dead = k === 2 || k === 4
      const o = door ? [{ x: (PI / 2) * RO, y: 0, w: 2.1 * (RO / R), h: 3.2, arch: 0 }] : dead ? [] : [{ x: (PI / 2) * RO, y: 2.9, w: 1.7, h: 1.6, arch: 1 }]
      g.at(0, 0, ZC, () => {
        g.use(M.bands, 0xf0dcc8).curvedWall(RO, -PI / 2, PI / 2, -1, SP + 1, RO - R, o, { mats: { back, reveal: pale }, seg: 12, step: 0.35, caps: false })
        g.use(...gold).dome(0, SP, 0, R, { a0: -PI / 2, sweep: PI, seg: 28, rows: 14 })
        g.use(M.brick, 0xdcb79c).dome(0, SP, 0, RO - 0.1, { a0: -PI / 2, sweep: PI, seg: 16, rows: 8, outside: true })
      })
    })
  })
  L.part('jambs', { interior: true }, (g) => {
    for (const k of eight) side8(g, k, () => {
      for (const s of [-1, 1]) {
        // Marble on the pier faces towards the hall.
        const w = SIDE / 2 - W
        g.at(s > 0 ? SIDE / 2 : -W, 0, A - 0.012, PI, () => revetment(g, w, 0, [{ h: 0.35, mat: [M.marble, 0xe9e2d4], w: 2, frame: false }, { h: 1.25, mat: [M.verde], w: 1 }, { h: 2.5, mat: [M.proconnesian, 0xfaf4ea], w: 1 }, { h: 0.45, mat: [M.porphyry], w: 1 }, { h: 1.1, mat: [M.rosso], w: 1 }], [], { z: 0.01 }))
        // Return of the arch between hall and apse, above and beside the passage.
        g.at(s * (W + 0.0) , 0, s > 0 ? ZC : A + 0.42, (s * -PI) / 2, () => {})
      }
      // Marble in the apse: revetment bent to the curve.
      if (k !== 4 || true) g.at(0, 0, ZC, () => {
        const len = PI * R, door = doors.includes(k)
        const o = door ? [{ x: len / 2, y: 0, w: 2.1, h: 3.2 }] : k === 2 ? [{ x: len / 2, y: 0, w: 1.9, h: 3.1 }] : k === 4 ? [] : [{ x: len / 2, y: 2.9, w: 1.35, h: 1.6, arch: 1 }]
        g.warp(([x, y, z]) => { const a = PI / 2 - x / R; return [(R - z) * sin(a), y, (R - z) * cos(a)] }, 0.5, (q) => {
          revetment(q, len, 0, [{ h: 0.32, mat: [M.marble, 0xe9e2d4], w: 2, frame: false }, { h: 1.15, mat: k % 2 ? [M.porphyry] : [M.verde], w: 0.83 }, { h: 2.2, mat: k % 2 ? [M.proconnesian, 0xfaf4ea] : [M.rosso, 0xf8e8de], w: 0.83 }, { h: 0.4, mats: [[M.giallo], [M.porphyry], [M.verde]], w: 0.42 }, { h: 1.05, mat: [M.proconnesian, 0xf6efe2], w: 0.83 }], o, { z: 0.012, fillet: 'light' })
          q.use(M.marble, 0xf6f0e2).sweep(P.prof('cornice', 0.42, 0.26), [[0, 0], [len, 0]], { y: SP - 0.4, caps: false })
        })
      })
    })
    // Cornice of gilded silver running round the octagon, wide enough to walk on.
    const oc = eight.map((k) => at(k, SIDE / 2, A)).reverse()
    band(g, oc, SP - 0.42, 0.02, { tint: 0xf6f0e2 })
    band(g, oc, TOP - 0.55, 0.62, { kind: 'cornice', out: 0.5, mat: M.gilt, tint: 0xefe3cb })
    g.use(...gold).lathe([[DR + 0.9, TOP + 0.07], [DR - 0.02, TOP + 0.08]], { seg: 48, start: PI / 8 })
  })
  for (const k of eight) for (const s of [-1, 1]) {
    const [x, z] = at(k, s * (W - 0.22), A + 0.24)
    L.instance(k % 2 ? 'ct-jamb' : 'ct-jamb2', x, 0, z, (k * PI) / 4)
  }
  // ---------------------------------------------------------------- mosaics
  L.part('mosaics', { interior: true, shadow: false }, (g) => {
    const put = (map, fn, o) => { const s = new I.Sheet(); fn(s); I.lay(g, s, map, o) }
    const names = ['ΑΝΔΡΕΑΣ', 'ΠΑΥΛΟΣ', '', 'ΠΕΤΡΟΣ', 'ΙΩΑΝΝΗΣ']
    for (const k of eight) side8(g, k, () => {
      const base = conch(R, SP, ZC, 0)
      if (k === 4) {
        put(conch(R, SP, ZC, 0.02), (s) => {
          I.gemBand(s, -3.6, 3.6, 0.13, 0.2)
          s.at(0, 0.24, 3.25, () => I.enthroned(s))
          s.at(-0.0, 0, 1, () => { s.text(0x7c2620, 'ΙΣ', -1.05, 2.75, 0.26, 0.04).text(0x7c2620, 'ΧΣ', 0.72, 2.75, 0.26, 0.04) })
        }, { R, lift: 0.012 })
      } else if (k === 0) {
        // The Virgin over the entrance, with the emperor and the patriarch who renewed the hall.
        put(conch(R, SP, ZC, 0.02), (s) => {
          I.gemBand(s, -3.6, 3.6, 0.13, 0.2)
          s.at(0, 0.25, 2.6, () => I.virgin(s, { child: true }))
          s.at(-1.62, 0.25, 1.95, () => I.emperor(s, { gift: 'church' }))
          s.at(1.62, 0.25, 1.95, () => I.saint(s, { robe: 0xe9e4d8, mantle: 0xf0ead8, beard: 0xc9c2b2, hair: 0xb8b0a0, old: true }))
        }, { R, lift: 0.012 })
      } else {
        put(base, (s) => {
          I.gemBand(s, -3.6, 3.6, 0.13, 0.2, { base: k % 2 ? 0x2f4f8f : 0x8a2a25 })
          // Jewelled cross among vines on gold.
          for (const f of [-1, 1]) {
            I.vine(s, f > 0 ? 0.5 : -3.3, f > 0 ? 3.3 : -0.5, 0.36, 0.3), I.vine(s, f > 0 ? 0.95 : -2.3, f > 0 ? 2.3 : -0.95, 2.22, 0.34)
            if (k % 2) s.at(f * 1.35, 0.72, 1.12, () => peacock(s), { flip: f > 0 })
            else s.at(f * 1.5, 0.72, 1.0, () => I.beasts.stag(s), { flip: f > 0 })
          }
          s.fill(0x7c2620, [[-0.17, 0.35], [0.17, 0.35], [0.1, 2.75], [-0.1, 2.75]]).fill(I.LIGHT, [[-0.13, 0.38], [0.13, 0.38], [0.07, 2.7], [-0.07, 2.7]])
          s.fill(0x7c2620, [[-0.78, 1.62], [0.78, 1.62], [0.78, 1.98], [-0.78, 1.98]]).fill(I.LIGHT, [[-0.75, 1.66], [0.75, 1.66], [0.75, 1.94], [-0.75, 1.94]])
          for (let i = 0; i < 9; i++) s.ellipse([0x2f5f9f, 0x9c2a26, 0x2e7a56][i % 3], 0, 0.52 + i * 0.26, 0.05, 0.065, 0, 10)
          for (const x of [-0.6, -0.4, -0.2, 0.2, 0.4, 0.6]) s.ellipse([0x9c2a26, 0x2f5f9f][abs(round(x * 5)) % 2], x, 1.8, 0.05, 0.06, 0, 10)
        }, { R, lift: 0.012 })
      }
      // Jewelled edge of the great arch, and birds and rosettes in the spandrels.
      const r = W + 0.24
      put(archFace(r, 0, SP, A), (s) => I.gemBand(s, 0, PI * r, 0, 0.34, { base: k % 2 ? 0x8a2a25 : 0x2f4f8f }), { step: 0.4, lift: 0.006 })
      for (const q of [-1, 1]) put((px, py, l) => [q * 2.75 - px, 7.62 + py, A - l], (s) => { s.ellipse(0x8a2a25, 0, 0, 0.3).ellipse(I.LIGHT, 0, 0, 0.26).ellipse(0x2f4f8f, 0, 0, 0.21); for (let i = 0; i < 8; i++) s.at(0, 0, 0.18, () => s.blob(0xf2e8d0, [[0, 0.1], [0.24, 0.6], [0, 1], [-0.24, 0.6]], 3), { r: (i * PI) / 4 }); s.ellipse(0x9c2a26, 0, 0, 0.05) }, { step: 0.4, lift: 0.006 })
    })
    // Sixteen standing figures between the windows: apostles, martyrs and bishops.
    const robes = [[0xdfe6ea, 0xb9a27c], [0xc9d5df, 0x7f8f62], [0xe6dcc6, 0x8c6a8a], [0xd8dfe6, 0x9c6a4a], [0xe9e2d0, 0x5f7f9f], [0xd9cfc0, 0xa3483a]]
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) * TAU) / 16
      put(cylinder(DR, a, TOP + 0.62), (s) => s.at(0, 0, 2.75, () => {
        const [robe, mantle] = robes[(i * 5) % 6], old = i % 3 === 1
        I.saint(s, { robe, mantle, hair: old ? 0xbdb5a6 : [0x5a3a26, 0x6b4a30, 0x3d2a20][i % 3], beard: i % 4 === 2 ? 0 : old ? 0xcfc8b8 : 0x5a3a26, old, attribute: ['book', 'scroll', 'cross'][i % 3], name: names[i % 5] })
      }), { R: DR, round: true })
    }
    // Bands under and over the windows, and the crown of the dome.
    for (const [y, h, c] of [[TOP + 0.33, 0.3, 0x2f4f8f], [TOP + DRUM - 0.12, 0.34, 0x8a2a25]]) put(cylinder(DR, 0, y), (s) => I.gemBand(s, -PI * DR, PI * DR, 0, h, { base: c, step: 0.4 }), { R: DR, round: true })
    const rise = 0.9
    put(crown(DR, TOP + DRUM, rise, PI), (s) => {
      s.ellipse(0x8a2a25, 0, 0, 3.05, 3.05, 0, 72).ellipse(I.LIGHT, 0, 0, 2.95, 2.95, 0, 72).ellipse(0x24407c, 0, 0, 2.75, 2.75, 0, 72)
      for (let i = 0; i < 90; i++) { const q = 0.5 + 2.1 * ((i * 0.618034) % 1), a = i * 2.39996; if (abs(sin(2 * a)) < 0.3 && q < 2.3) continue; s.at(q * sin(a), q * cos(a), 0.075, () => { for (const t of [0, PI / 4]) s.fill(I.LIGHT, [[-1, 0], [0, -0.3], [1, 0], [0, 0.3]].map(([x, y]) => [x * cos(t * 2) - y * sin(t * 2), x * sin(t * 2) + y * cos(t * 2)])) }) }
      for (let i = 0; i < 4; i++) s.at(0, 0, 1, () => { s.fill(0x7c2620, [[-0.13, 0], [0.13, 0], [0.33, 2.3], [-0.33, 2.3]]).fill(I.LIGHT, [[-0.1, 0], [0.1, 0], [0.28, 2.25], [-0.28, 2.25]]); for (let j = 0; j < 5; j++) s.ellipse([0x2f5f9f, 0x9c2a26, 0x2e7a56][j % 3], 0, 0.42 + j * 0.42, 0.06 + j * 0.016, 0.1, 0, 10) }, { r: (i * PI) / 2 })
      s.ellipse(I.LIGHT, 0, 0, 0.3).ellipse(0x9c2a26, 0, 0, 0.2)
      for (let i = 0; i < 4; i++) s.at(0, 0, 1, () => s.at(0, 7.5, 3.9, () => I.angel(s, { robe: [0x6b2f5a, 0x2f4f7f][i % 2] }), { r: PI }), { r: (i * PI) / 2 + PI / 4 + PI / 16 })
      // Sixteen jewelled ribs with garlands between them.
      for (let i = 0; i < 16; i++) s.at(0, 0, 1, () => {
        s.fill(0x3f6b45, [[-0.09, 3.1], [0.09, 3.1], [0.26, 11.6], [-0.26, 11.6]]).fill(I.LIGHT, [[-0.045, 3.1], [0.045, 3.1], [0.12, 11.6], [-0.12, 11.6]])
        for (let j = 0; j < 14; j++) s.ellipse([0x9c2a26, 0x2f5f9f, 0xf2e8d0][j % 3], 0, 3.5 + j * 0.58, 0.05 + j * 0.006, 0.09, 0, 8)
      }, { r: (i * TAU) / 16 })
    }, { R: DR, lift: 0.02, per: 0.0005 })
  })
  // ---------------------------------------------------------------- drum, dome, roofs
  L.part('drum', { far: 900 }, (g) => drum(g, DR + 0.75, TOP - 0.2, DRUM + 0.2, 0.75, 16, { ww: 1.42, wy: 1.05, wh: 1.75, inner: gold }))
  L.part('dome-in', { interior: true }, (g) => { g.use(...gold).dome(0, TOP + DRUM, 0, DR, { rise: 0.9, seg: 64, rows: 20 }) })
  L.part('dome', { far: 260 }, (g) => domeSkin(g, 0, TOP + DRUM + 0.1, 0, DR + 0.55, { rise: 0.92, ribs: 32, seg: 64, rows: 16, lod: 2 }))
  L.part('dome-far', { near: 260 }, (g) => domeSkin(g, 0, TOP + DRUM + 0.1, 0, DR + 0.55, { rise: 0.92, lod: 0 }))
  L.collide((g) => g.lathe([[DR + 0.8, TOP], [DR + 0.8, TOP + DRUM], [DR * 0.7, TOP + DRUM + 5], [0, TOP + DRUM + 7.5]], { seg: 16 }))
  // One tiled ring climbs from the scalloped outline of the apses to the drum.
  const eave = []
  for (const k of eight) for (let i = 0; i <= 6; i++) { const a = lerp(-1.08, 1.08, i / 6); eave.push(at(k, (RO + 0.32) * sin(a), ZC + (RO + 0.32) * cos(a))) }
  const roofs = (lod) => (g) => {
    const n = eave.length, r = DR + 0.7, up = (p) => { const l = hypot(...p); return [(p[0] / l) * r, (p[1] / l) * r] }
    const y0 = EAVE - 0.02, y1 = TOP + 0.66
    for (let i = 0; i < n; i++) {
      const a = eave[i], b = eave[(i + 1) % n], c = up(b), d = up(a)
      tileSlope(g, [a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], lod)
      if (lod === 2) ridge(g, [a[0], y0 + 0.06, a[1]], [d[0], y1 + 0.06, d[1]], 1, i % 7 === 0 || i % 7 === 6 ? 0.14 : 0.1)
    }
  }
  L.part('roof', { far: 70 }, roofs(2))
  L.part('roof-mid', { near: 70, far: 500 }, roofs(1))
  L.part('roof-far', { near: 500 }, roofs(0))
  // Straight portals in front of the two doors.
  L.part('portals', { far: 900, solid: true }, (g) => {
    for (const k of doors) side8(g, k, () => {
      const w = 4.4, z = ZC + RO + 0.48
      g.at(-w / 2, 0, z, () => g.use(M.bands, 0xf0dcc8).wall(w, -1, 6.1, 1.5, [{ x: w / 2, y: -1, w: 2.1, h: 4.2 }], { mats: { reveal: [M.marble, 0xefe7d8] } }))
      sawtooth(g, [[-w / 2, z - 1.5], [-w / 2, z], [w / 2, z], [w / 2, z - 1.5]], 4.9, { closed: false })
      tileSlope(g, [-w / 2 - 0.2, 5.24, z + 0.24], [w / 2 + 0.2, 5.24, z + 0.24], [w / 2 + 0.2, 5.8, z - 1.6], [-w / 2 - 0.2, 5.8, z - 1.6], 1)
      g.use(M.marble, 0xe9e2d4).box(0, -1, z - 0.7, 2.1, 1.0, 1.7)
    })
  })
  // Outer wall above the conch springing, with arches of brick, eaves and the outer mass between apses.
  L.part('outside', { far: 900 }, (g) => {
    for (const k of eight) side8(g, k, () => g.at(0, 0, ZC, () => g.use(M.bands, 0xf0dcc8).curvedWall(RO, -PI / 2, PI / 2, SP, EAVE - SP, 0.4, [], { step: 0.6, caps: false })))
    for (const k of eight) g.use(M.bands, 0xead2bc).prism([at(k, RO - 0.1, ZC), at(k + 1, -RO + 0.1, ZC), at(k + 1, -RO, 11.14), at(k, RO, 11.14)], -1, EAVE, { top: false })
  })
  L.part('outside-trim', { far: 110 }, (g) => {
    for (const k of eight) side8(g, k, () => g.at(0, 0, ZC, () => {
      const ring = Array.from({ length: 17 }, (_, i) => { const a = -PI / 2 + (i * PI) / 16; return [RO * sin(a), RO * cos(a)] })
      sawtooth(g, ring, EAVE - 0.36, { closed: false })
      for (const f of [-0.85, 0, 0.85]) g.at(RO * sin(f), 0, RO * cos(f), f, () => { g.use(M.brick, 0xd9ad92).prismY([[-0.5, 5.75], [0.5, 5.75], [0.5, 7.1], ...Array.from({ length: 7 }, (_, i) => [0.5 * cos((i * PI) / 7), 7.1 + 0.5 * sin((i * PI) / 7)]), [-0.5, 7.1]], 0.05); g.use(M.brick, 0xf0cdb4).arch(0, 7.1, 0, 0.5, 0.2, 0.14, { seg: 10 }) })
      band(g, ring, 5.0, 0.2, { closed: false })
      if (doors.includes(k)) return
      if (k !== 2 && k !== 4) g.at(0, 0, RO, () => { const o = [{ x: 0, y: 2.9, w: 1.72, h: 1.6, arch: 1 }]; archBands(g, o, { double: true }); P.glazing(g, o[0], -0.35, { bars: 1 }) })
      // Shallow niches either side of the window.
      for (const f of [-0.95, 0.95]) g.at(RO * sin(f), 0, RO * cos(f), f, () => { g.use(M.brick, 0xe0b79c).prismY([[-0.42, 0.9], [0.42, 0.9], [0.42, 4.1], ...Array.from({ length: 7 }, (_, i) => [0.42 * cos((i * PI) / 7), 4.1 + 0.42 * sin((i * PI) / 7)]), [-0.42, 4.1]], 0.05) })
    }))
  })
  // ---------------------------------------------------------------- floor
  L.part('floor', { interior: true, solid: true, shadow: false }, (g) => {
    const ring = eight.flatMap((k) => [at(k, -RO, ZC), ...[-0.9, -0.45, 0, 0.45, 0.9].map((f) => at(k, RO * sin(f * 1.2), ZC + RO * cos(f * 1.2) - 0.2)), at(k, RO, ZC)])
    g.use(M.marblefloor, 0xf4ecdd).prism(ring, -1, 0)
  })
  L.part('floor-inlay', { interior: true, shadow: false }, (g) => {
    // Constantine VII's floor: a porphyry disc rimmed with silver in a wreath of coloured marbles.
    roundel(g, 0, 0, [[4.7, M.verde], [4.45, M.marble], [4.3, M.opus], [3.05, M.marble], [2.9, M.rosso], [2.2, M.silver, 0xffffff], [2.05, M.marble], [1.95, M.silver, 0xffffff], [1.85, M.porphyry]], 0.004, 72)
    for (const k of eight) {
      side8(g, k, () => {
        roundel(g, 0, 3.67, [[0.5, M.marble], [0.44, k % 2 ? M.porphyry : M.verde], [0.2, M.giallo]], 0.007, 28)
        // Panels before each arch and a threshold of verde antico.
        const y = 0.004, z0 = 5.1, z1 = 7.75, h = (z) => z * Math.tan(PI / 8) - 0.22
        const p = (s, z, d = 0) => [s * (h(z) - d), y + (d ? 0.003 : 0), z]
        g.use(M.verde).poly([p(-1, z1), p(1, z1), p(1, z0), p(-1, z0)])
        g.use(k % 2 ? M.proconnesian : M.opus).poly([p(-1, z1 - 0.16, 0.16), p(1, z1 - 0.16, 0.16), p(1, z0 + 0.16, 0.16), p(-1, z0 + 0.16, 0.16)])
        g.use(M.porphyry).quad([-W, y, ZC - 0.2], [W, y, ZC - 0.2], [W, y, A + 0.35], [-W, y, A + 0.35])
        g.use(M.opus).lathe([[R - 0.1, y], [1.0, y]], { z: ZC, start: -PI / 2, sweep: PI, seg: 20 })
        g.use(M.giallo).lathe([[0.94, y], [0, y]], { z: ZC, start: -PI / 2, sweep: PI, seg: 20 })
      })
    }
  })
  // ---------------------------------------------------------------- doors, curtains
  L.part('doors', { interior: true }, (g) => {
    for (const k of doors) side8(g, k, () => {
      const o = { x: 0, w: 2.1, h: 3.2 }
      doorFrame(g, o, ZC + R - 0.1, { t: 0.3, flip: true, hood: true, out: 0.2 })
      doorFrame(g, o, ZC + RO + 0.5, { t: 0.36 })
      g.at(0, 0, ZC + RO - 0.1, () => P.doors(g, 2.1, 3.2, { open: 1.42, mat: M.gilt, tint: 0xe4e0d6 }))
    })
    // Silver doors to the imperial bedchamber in the south apse, shut.
    side8(g, 2, () => { doorFrame(g, { x: 0, w: 1.9, h: 3.1 }, ZC + R - 0.14, { t: 0.3, flip: true, out: 0.2 }); g.at(0, 0, ZC + R - 0.02, () => P.doors(g, 1.9, 3.1, { open: 0, mat: M.silver, tint: 0xffffff })) })
    for (const k of eight) side8(g, k, () => {
      // Rods and curtains of purple silk in the arches; the throne apse keeps its curtain fully open.
      g.use(M.gilt, 0xf0d9a4).tube([[-W, 4.55, A + 0.62], [W, 4.55, A + 0.62]], 0.03, { seg: 8 })
      for (let i = 0; i <= 8; i++) g.use(M.gilt, 0xf0d9a4).at(-W + 0.35 + (i * (2 * W - 0.7)) / 8, 4.55, A + 0.62, () => g.lathe([[0.045, -0.02], [0.06, 0], [0.045, 0.02], [0.03, 0]], { seg: 8 }))
    })
  })
  for (const [n, c] of [['a', PURPLE], ['b', CRIMSON]]) m.proto('ct-velum-' + n, [[9, 0], [80, 1]].map(([far, lod]) => ({ far, build: (g) => { for (const s of [-1, 1]) velum(g, s * (W - 0.4), s * 0.22, 4.5, { tint: c, mode: 'tied', tie: 0.4, folds: 9, lod, rod: false, seed: 6 + s, spots: lod ? 0 : 2 }) } })), { interior: true })
  for (const k of eight) { const [x, z] = at(k, 0, A + 0.62); L.instance('ct-velum-' + (k % 2 ? 'b' : 'a'), x, 0, z, (k * PI) / 4) }
  // Stools and benches of the court, candlesticks beside the throne and the doors.
  const near = (k, kind, x, z, yaw, o) => { const [a, b] = at(k, x, z); furnish(L, kind, a, 0, b, (k * PI) / 4 + yaw, { near: 9, ...o }) }
  for (const q of [-1, 1]) { near(4, 'candelabrum', q * 1.45, 7.6, 0, { h: 1.75, light: 1.8 }); near(0, 'candelabrum', q * 3.0, 7.55, 0, { h: 1.75, light: 1.4 }); near(4, 'standard', q * 2.95, 7.5, PI, { h: 3.4, tint: PURPLE }) }
  near(6, 'settle', 0, 11.75, PI, { cloth: CRIMSON }); for (const k of [2, 6]) near(k, 'brazier', 0, 7.2, 0, {})
  for (const q of [-1, 1]) near(1, 'faldstool', q * 1.35, ZC + 0.9, q * -PI / 2, { cloth: PURPLE })
  // ---------------------------------------------------------------- throne, Pentapyrgion, organ, table
  L.part('throne', { interior: true, solid: false }, (g) => side8(g, 4, () => {
    g.collidable(() => { for (let i = 0; i < 3; i++) g.use(i === 2 ? M.porphyry : M.marble, i === 2 ? 0xffffff : 0xf4eddf).box(0, i * 0.17, 10.35 + i * 0.16, 3.9 - i * 0.5, 0.17, 2.7 - i * 0.3, { bevel: 0.02 }) })
    g.at(0, 0.51, 9.98, PI / 2, () => carpet(g, 1.1, 1.7, { y: 0.012 }))
    g.at(0, 0.51, 10.95, PI, () => throne(g, 0, { w: 1.62, d: 0.86, cloth: PURPLE }))
    g.collider(() => g.box(0, 0.4, 10.95, 1.7, 1.4, 1.0))
  }))
  const pentapyrgion = (g) => {
    // Cabinet of gold with five towers in which crowns and vessels were shown.
    const gilt = [M.gilt, 0xfbe0a6], w = 3.1, d = 0.95
    g.use(...gilt).box(0, 0, 0, w, 0.24, d, { bevel: 0.025 }).box(0, 0.24, 0, w - 0.16, 0.62, d - 0.14, { bevel: 0.02 }).box(0, 0.86, 0, w, 0.1, d, { bevel: 0.025 })
    for (let i = 0; i < 5; i++) g.use(M.cloth, 0x7a2432).box(-1.2 + i * 0.6, 0.36, d / 2 - 0.075, 0.42, 0.38, 0.02).use(...gilt).box(-1.2 + i * 0.6, 0.5, d / 2 - 0.05, 0.1, 0.1, 0.05, { bevel: 0.02 })
    const tower = (x, z, r, h, y = 0.96) => {
      g.use(...gilt).lathe([[r * 1.12, 0], [r * 1.12, 0.05], [r, 0.08], [r, h - 0.1], [r * 1.15, h - 0.04], [r * 1.15, h]], { x, y, z, seg: 8, start: PI / 8, crease: 0.1 })
      g.lathe([[r * 1.18, 0], [r * 0.75, r * 0.9], [r * 0.16, r * 2.1], [r * 0.2, r * 2.3], [0, r * 2.6]], { x, y: y + h, z, seg: 8, start: PI / 8, crease: 0.1 })
      for (let j = 0; j < 8; j++) g.at(x, y, z, (j * PI) / 4, () => { const o = r * cos(PI / 8) + 0.004, q = r * 0.24; for (const v of [0.2, 0.58]) g.use(M.blackmarble, 0x6a5a48).poly([[-q, h * v, o], [q, h * v, o], [q, h * (v + 0.2), o], [0, h * (v + 0.28), o], [-q, h * (v + 0.2), o]]) })
    }
    // Two shelves of arched niches between the towers.
    for (const y of [0.96, 1.72]) {
      const n = 6, L = w - 0.5
      g.at(-L / 2, y, d / 2 - 0.12, () => g.use(...gilt).wall(L, 0, 0.76, 0.06, Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * L) / n, y: 0.04, w: 0.3, h: 0.36, arch: 1 })), { seg: 8 }))
      g.use(M.cloth, 0x5a1c2e).quad([-L / 2, y, -0.1], [L / 2, y, -0.1], [L / 2, y + 0.76, -0.1], [-L / 2, y + 0.76, -0.1])
      g.use(...gilt).box(0, y - 0.02, 0.1, L, 0.04, 0.56)
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + ((i + 0.5) * L) / n, k = (i + (y > 1.5 ? 1 : 0)) % 3
        g.use(M.gilt, k === 1 ? 0xeceae2 : 0xffe9b4)
        if (k === 0) g.lathe([[0.05, 0], [0.055, 0.015], [0.02, 0.05], [0.02, 0.1], [0.085, 0.17], [0.09, 0.26], [0.08, 0.26], [0.07, 0.18], [0, 0.13]], { x, y: y + 0.03, z: 0.14, seg: 14 })
        else if (k === 1) g.lathe([[0.045, 0], [0.05, 0.02], [0.09, 0.1], [0.1, 0.18], [0.05, 0.27], [0.035, 0.32], [0.055, 0.36]], { x, y: y + 0.03, z: 0.14, seg: 14 })
        else { g.lathe([[0.1, 0], [0.11, 0.05], [0.1, 0.1]], { x, y: y + 0.06, z: 0.14, seg: 16 }); for (let j = 0; j < 8; j++) g.use([M.rosso, M.verde][j % 2]).ball(x + 0.108 * sin((j * PI) / 4), y + 0.11, 0.14 + 0.108 * cos((j * PI) / 4), 0.016, { seg: 6 }) }
      }
    }
    g.use(...gilt).box(0, 2.48, 0, w - 0.3, 0.1, d - 0.1, { bevel: 0.02 })
    for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) tower(s * (w / 2 - 0.16), z, 0.17, 2.0)
    tower(0, 0, 0.34, 0.72, 2.56)
    g.collider(() => g.box(0, 0, 0, w, 2.6, d))
  }
  const greatOrgan = (g) => {
    // Table organ with gilded pipes and paired bellows.
    g.use(M.gilt, 0xf6dba2).box(0, 0, 0, 1.7, 0.85, 0.8, { bevel: 0.03 }).box(0, 0.85, 0, 1.85, 0.12, 0.92, { bevel: 0.03 })
    for (const r of [0, 1]) for (let i = 0; i < 13; i++) { const h = 1.45 - i * 0.075 - r * 0.12, x = -0.74 + i * 0.123; g.use(M.gilt, r ? 0xf0ead8 : 0xffe6ac).lathe([[0.022, 0], [0.045, 0.09], [0.045, h], [0.052, h + 0.02]], { x, y: 0.97, z: 0.12 - r * 0.16, seg: 10 }) }
    g.use(M.gilt, 0xf6dba2).box(0, 1.55, 0.2, 1.7, 0.06, 0.05).at(0, 0.97, 0.36, () => { for (let i = 0; i < 13; i++) g.use(M.marble, 0xf6efdc).box(-0.72 + i * 0.12, 0, 0, 0.1, 0.03, 0.2, { bevel: 0.006 }) })
    g.collider(() => g.box(0, 0, 0, 1.8, 2, 0.9))
  }
  L.part('pentapyrgion', { interior: true }, (g) => {
    side8(g, 5, () => g.at(0, 0, ZC + 1.35, PI, () => pentapyrgion(g)))
    side8(g, 3 + 3 * 0 + 4, () => g.at(1.0, 0, ZC + 1.2, PI, () => greatOrgan(g)))
    side8(g, 1, () => {
      // Folding table with silver plate.
      g.at(0, 0, ZC + 0.9, () => { g.use(M.gilt, 0xf6dba2).lathe([[0.95, 0], [1.0, 0.03], [1.0, 0.07], [0.94, 0.09], [0, 0.09]], { y: 0.76, seg: 36 }); for (let i = 0; i < 4; i++) g.at(0, 0, 0, (i * PI) / 2 + 0.4, () => g.tube([[0, 0, 0.62], [0, 0.3, 0.5], [0, 0.55, 0.62], [0, 0.77, 0.7]], 0.035, { seg: 8 })); for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; g.use(M.gilt, 0xeceae2).lathe([[0.05, 0], [0.13, 0.015], [0.16, 0.035], [0.12, 0.02], [0, 0.015]], { x: 0.68 * sin(a), y: 0.85, z: 0.68 * cos(a), seg: 18 }) } g.use(M.gilt, 0xffe6ac).lathe([[0.1, 0], [0.12, 0.02], [0.04, 0.08], [0.04, 0.16], [0.2, 0.26], [0.24, 0.36], [0.22, 0.36], [0.17, 0.27], [0, 0.22]], { y: 0.85, seg: 24 }); g.collider(() => g.cyl(0, 0, 0, 0.95, 0.9, { seg: 10 })) })
    })
  })
  // ---------------------------------------------------------------- light
  P.polykandelon(m, 'ct-crown', { r: 1.7, n: 24, drop: 13.6 })
  P.polykandelon(m, 'ct-arch', { r: 0.45, n: 8, drop: 2.35 })
  P.polykandelon(m, 'ct-apse', { r: 0.34, n: 6, drop: 3.4 })
  P.placeLamp(L, 'ct-crown', 0, 6.4, 0, { n: 24 })
  for (const k of eight) {
    const [x, z] = at(k, 0, A - 0.1), [a, b] = at(k, 0, ZC + 0.6)
    P.placeLamp(L, 'ct-arch', x, 5.6, z, { n: 8, yaw: (k * PI) / 4 })
    P.placeLamp(L, 'ct-apse', a, 4.2, b, { n: 6 })
  }
  L.volume([-13.6, -0.5, -13.6], [13.6, 21.5, 13.6], 0.9)
  L.zone('Chrysotriklinos', Array.from({ length: 16 }, (_, i) => [13.2 * sin((i * TAU) / 16), 13.2 * cos((i * TAU) / 16)]), -1, 22)
  L.stop('chrysotriklinos', { title: 'The Chrysotriklinos', x: 0, y: 0, z: 5.6, yaw: 0, pitch: 0.16, note: 'The Golden Hall was the daily throne room of the emperors. Christ enthroned looked down from the eastern apse, directly above the emperor.' })
  L.stop('pentapyrgion', { title: 'The Pentapyrgion', x: -3.2, y: 0, z: -3.4, yaw: -0.8, pitch: 0.02, note: 'This gold cabinet with five towers, made for Theophilos in the ninth century, displayed crowns and vessels at receptions.' })
}
const { round } = Math
