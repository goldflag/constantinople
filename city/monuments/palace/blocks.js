// Repeated pieces for the buildings between the great halls of the palace (palace-grounds): two-storey ranges, arcaded galleries, terrace walls, plain halls,
// domed chapels, kiosks and the wall of 969. Every piece is a prototype with three levels; beyond 400 m a few merged boxes take over.
// Exteriors only. Pieces reach 5 m below their floor so that they can stand on sloping ground.
import { M } from '../../kit/materials.js'
import { PI, abs, atan2, ceil, floor, hypot, max, min, round, cos, sin } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { archBands, band, domeSkin, rect, ridge, roof, sawtooth, tileSlope } from './lib.js'
import { height } from './ground.js'
import * as I from './icons.js'
import { picture } from './murals.js'

export const NEAR = 34, MID = 120, FAR = 400, FOOT = 5
const DARK = [M.brick, 0x241c17], SKIN = [M.bands, 0xf0dcc8], WALL = [M.plaster, 0xf0e0c8]
const niche = (x, y, w, h, arch = 1) => ({ x, y, w, h, arch, back: false, depth: 0.3, mat: DARK })
const lods = (m, name, build, far) => m.protos.has(name) || m.proto(name, [{ far: NEAR, build: (g) => build(g, 2) }, { far: MID, build: (g) => build(g, 1) }, { far: FAR, build: (g) => build(g, 0) }, ...(far ? [{ build: far }] : [])], { shadow: 1 })
/** Plain block with a shed roof (gallery) or a hipped one, for pieces that people walk through: drawn only beyond FAR. */
const shed = (w) => (g) => { const H = 4.6, e = 4.2; g.use(...SKIN).quad([w / 2, -FOOT, -2.5], [-w / 2, -FOOT, -2.5], [-w / 2, H + 0.6, -2.5], [w / 2, H + 0.6, -2.5]).quad([-w / 2, -FOOT, 2.2], [w / 2, -FOOT, 2.2], [w / 2, 0.9, 2.2], [-w / 2, 0.9, 2.2]); g.use(M.plaster, 0xb9a48c).quad([-w / 2, 0.9, 2.0], [w / 2, 0.9, 2.0], [w / 2, e, 2.0], [-w / 2, e, 2.0]); g.use(M.rooftile).quad([-w / 2, e, 2.7], [w / 2, e, 2.7], [w / 2, H + 0.7, -2.6], [-w / 2, H + 0.7, -2.6]) }
const tent = (w, h, rise, foot) => (g) => { const X = w / 2, r = rect(-X, -X, X, X); g.use(...SKIN).prism(r, foot, h, { top: false }); g.use(M.rooftile); r.forEach((a, i) => { const b = r[(i + 1) % 4]; g.poly([[a[0], h, a[1]], [b[0], h, b[1]], [0, h + rise, 0]]) }) }
/** Wall along +X from x = 0, front +Z at z = 0, with windows as dark recesses (level 2, 1) or flat dark panes (0). */
function face(g, len, h, skin, ops, lod, o = {}) {
  if (lod) g.use(...skin).wall(len, -FOOT, h + FOOT, 0.5, ops, { seg: lod > 1 ? 8 : 4, mats: { reveal: [M.brick, 0xf0cdb4] }, caps: false, ...o })
  else {
    g.use(...skin).quad([0, -FOOT, 0], [len, -FOOT, 0], [len, h, 0], [0, h, 0])
    g.use(...DARK)
    for (const q of ops) g.quad([q.x - q.w / 2, q.y, 0.02], [q.x + q.w / 2, q.y, 0.02], [q.x + q.w / 2, q.y + q.h + (q.arch ? q.w * 0.4 : 0), 0.02], [q.x - q.w / 2, q.y + q.h + (q.arch ? q.w * 0.4 : 0), 0.02])
  }
}

export const RANGE = { w: 6, d: 8.4, h: 7.2, rise: 1.75 }
/** Slice of a two-storey range, 6 m long, centred; front at +Z. kind 0 windows, 1 arcade below, 2 stores with doors. */
function rangeSlice(kind) {
  return (g, lod) => {
    const { w, d, h, rise } = RANGE, skin = [SKIN, [M.brick, 0xf0d3bc], WALL][kind], up = [niche(1.6, 4.5, 0.95, 1.2), niche(4.4, 4.5, 0.95, 1.2)]
    const low = kind === 1 ? [niche(1.5, 0, 2.2, 2.1), niche(4.5, 0, 2.2, 2.1)] : kind === 2 ? [niche(3, 0, 2.1, 2.7, 0)] : [niche(1.6, 1.1, 0.95, 1.3), niche(4.4, 0, 1.3, 2.4, 0)]
    g.at(-w / 2, 0, d / 2, () => { face(g, w, h, skin, [...low, ...up], lod); if (lod) { archBands(g, [...low, ...up].filter((q) => q.arch), { w: 0.24, seg: lod > 1 ? 10 : 5, sill: lod > 1 }); if (lod > 1) { band(g, [[0, 0], [w, 0]], 3.75, 0.2, { closed: false }); for (const q of low.filter((v) => !v.arch)) g.use(M.marble, 0xe9e2d4).box(q.x, q.h, 0.03, q.w + 0.7, 0.32, 0.2, { bevel: 0.02 }) } } })
    g.at(w / 2, 0, -d / 2, PI, () => { const o = [niche(1.6, 4.5, 0.8, 1.0), niche(4.4, 4.5, 0.8, 1.0), niche(3, 1.2, 0.8, 0.9)]; face(g, w, h, skin, o, lod); if (lod > 1) archBands(g, o, { w: 0.22, seg: 8 }) })
    if (lod > 1) for (const s of [1, -1]) g.at(0, 0, 0, s > 0 ? 0 : PI, () => sawtooth(g, [[-w / 2, d / 2], [w / 2, d / 2]], h - 0.32, { closed: false }))
    // Roof: ridge along X.
    const v = 0.45, e = h - (v * rise) / (d / 2) + 0.1, t = h + rise + 0.1, D = d / 2 + v
    for (const s of [1, -1]) g.at(0, 0, 0, s > 0 ? 0 : PI, () => slope(g, w, e, t, D, lod))
  }
}
const slope = (g, w, e, t, D, lod) => { tileSlope(g, [-w / 2, e, D], [w / 2, e, D], [w / 2, t, 0], [-w / 2, t, 0], lod > 1 ? 1 : 0); if (lod) g.use(M.timber, 0xb79a7c).quad([-w / 2, e - 0.1, D], [w / 2, e - 0.1, D], [w / 2, e, D], [-w / 2, e, D]).quad([-w / 2, e - 0.1, D], [-w / 2, e, D - 0.5], [w / 2, e, D - 0.5], [w / 2, e - 0.1, D]); if (lod > 1) ridge(g, [-w / 2, t + 0.03, 0], [w / 2, t + 0.03, 0], 1) }

export function register(m) {
  for (const k of [0, 1, 2]) lods(m, 'pg-range' + k, rangeSlice(k))
  // End of a range, facing +X at x = 0.
  lods(m, 'pg-end', (g, lod) => {
    const { d, h, rise } = RANGE
    g.at(0, 0, d / 2, PI / 2, () => {
      const o = [niche(d / 2, 4.6, 1.0, 1.3)]
      if (lod) { g.use(...SKIN).wall(d, -FOOT, h + FOOT, 0.5, o, { topline: [[0, h], [d / 2, h + rise], [d, h]], seg: 6, mats: { reveal: [M.brick, 0xf0cdb4] } }); archBands(g, o, { w: 0.24, seg: 8 }) } else g.use(...SKIN).poly([[0, -FOOT, 0], [d, -FOOT, 0], [d, h, 0], [d / 2, h + rise, 0], [0, h, 0]])
    })
  })
  // Bay of a covered gallery, 4 m along X, walked at z −2…1.6; back wall at −Z… open arcade at +Z. Floor y = 0.
  lods(m, 'pg-gal', (g, lod) => gallery(g, 4, lod, 0), shed(4))
  m.proto('pg-gal-far', [{ far: FAR, build: (g) => g.use(M.bands).poly([[0, 1, 0], [0.01, 1, 0], [0, 1.01, 0]]) }, { build: shed(1) }], { shadow: 0 })
  // Corner room of a gallery.
  lods(m, 'pg-corner', (g, lod) => {
    const w = 5.6, h = 5.6
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.at(-w / 2, 0, w / 2, () => { g.use(...SKIN).wall(w, -FOOT, h + FOOT, 0.55, [{ x: w / 2, y: 0, w: 3.7, h: 2.55, arch: 0.6 }], { seg: lod > 1 ? 12 : 5, caps: false, mats: { back: WALL, reveal: [M.brick, 0xf0cdb4] } }); if (lod > 1) { archBands(g, [{ x: w / 2, y: 0, w: 3.7, h: 2.55, arch: 0.6 }], { w: 0.26, sill: false }); sawtooth(g, [[0, 0], [w, 0]], h - 0.34, { closed: false }) } }))
    g.use(M.paving, 0xe9e1d2).box(0, -0.4, 0, w - 0.2, 0.4, w - 0.2, { skip: 'bottom' })
    roof(g, -w / 2, -w / 2, w / 2, w / 2, h, 1.35, { kind: 'hip', lod: lod > 1 ? 1 : 0, soffit: lod > 0 })
  }, tent(5.6, 5.5, 1.35, -FOOT))
  // Terrace wall, 5 m along X, top at y = 0, face +Z.
  lods(m, 'pg-terrace', (g, lod) => {
    const o = lod ? [{ x: 2.5, y: -4.4, w: 3.5, h: 2.2, arch: 1, back: false, depth: 0.3 }] : []
    g.at(-2.5, 0, 0, () => {
      if (lod) g.use(...SKIN).wall(5, -6.5, 6.5, 0.6, o, { seg: lod > 1 ? 12 : 6, caps: false, mats: { reveal: [M.brick, 0xf0cdb4] } })
      else g.use(...SKIN).quad([0, -6.5, 0], [5, -6.5, 0], [5, 0, 0], [0, 0, 0])
      if (lod > 1) archBands(g, o, { w: 0.34, sill: false })
      if (lod) for (const x of [0, 5]) g.use(M.ashlar, 0xe9dfcf).prismY([[x - 0.35, -6.5], [x + 0.35, -6.5], [x + 0.35, -0.7], [x - 0.35, -0.7]], 1.1)
      g.use(M.marble, 0xdfd6c6).box(2.5, -0.02, -0.1, 5, 0.2, 0.75, { skip: lod ? 'left right' : 'left right bottom' })
      if (lod) g.use(M.ashlar, 0xeae0d0).box(2.5, 0.18, -0.2, 5, 0.75, 0.32, { skip: 'left right bottom' })
    })
  })
  // Low garden wall, 4 m, with coping.
  lods(m, 'pg-low', (g, lod) => { g.use(M.rubble, 0xeaddc8).box(0, -FOOT, 0, 4, FOOT + 2.1, 0.5, { skip: 'left right bottom' }); g.use(M.terracotta, 0xd9a78a).at(0, 2.1, 0, PI / 2, () => g.prismY([[-0.38, 0], [0.38, 0], [0, 0.22]], 4)); if (lod > 1) g.use(M.brick, 0xe9c9b0).box(0, 1.2, 0, 4, 0.16, 0.54, { skip: 'left right' }) })
  // Hall 11 × 20 m with an apse at −Z, door at +Z.
  lods(m, 'pg-hall', (g, lod) => {
    const X = 6, Z = 10.5, h = 8.4, rise = 2.5, r = rect(-X, -Z, X, Z), t = lod > 1 ? 1 : 0
    r.forEach((a, i) => {
      const b = r[(i + 1) % 4], len = hypot(b[0] - a[0], b[1] - a[1]), end = i % 2 === 0
      const o = end ? (i ? [] : [niche(X, 0, 2.2, 3.6, 0), niche(X - 3.2, 5.2, 1.2, 1.5), niche(X, 5.6, 1.3, 1.7), niche(X + 3.2, 5.2, 1.2, 1.5)]) : [0, 1, 2, 3, 4].map((k) => niche(2.1 + k * 4.2, 4.6, 1.4, 1.8))
      g.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => {
        const top = end ? [[0, h], [X, h + rise], [2 * X, h]] : null
        if (lod || end) { if (lod) g.use(...SKIN).wall(len, -FOOT, h + FOOT, 0.6, o, { topline: top, seg: lod > 1 ? 10 : 4, mats: { reveal: [M.brick, 0xf0cdb4] } }); else { g.use(...SKIN).poly([[0, -FOOT, 0], [len, -FOOT, 0], [len, h, 0], [X, h + rise, 0], [0, h, 0]]); face(g, 0.001, 0, SKIN, o, 0) } } else face(g, len, h, SKIN, o, 0)
        if (lod > 1) { archBands(g, o.filter((q) => q.arch), { w: 0.28 }); if (!end) sawtooth(g, [[0, 0], [len, 0]], h - 0.34, { closed: false }); if (i === 0) g.use(M.marble, 0xe9e2d4).box(X, 3.6, 0.05, 3.1, 0.4, 0.3, { bevel: 0.03 }); for (let k = 0; k <= round(len / 4.2); k++) if (!o.some((q) => abs(q.x - (k * len) / round(len / 4.2)) < 1.2)) g.use(M.brick, 0xe9c9b0).box(min(len - 0.35, max(0.35, (k * len) / round(len / 4.2))), -1, 0.03, 0.65, h + 0.5, 0.2, { skip: 'back bottom' }) }
      })
    })
    const arc = { z: -Z, start: PI / 2, sweep: PI, seg: lod ? 10 : 5, crease: lod ? 0.6 : 0.1 }
    g.use(...SKIN).lathe([[3.6, -FOOT], [3.6, 6.3]], arc).use(M.rooftile).lathe([[4, 6.25], [0, 8.1]], arc)
    roof(g, -X, -Z, X, Z, h, rise, { lod: t, soffit: lod > 0 })
  })
  // Domed chapel, 8 m square with an apse at −Z.
  lods(m, 'pg-chapel', (g, lod) => {
    const X = 4, h = 6.4, o = [niche(4, 0, 1.5, 2.8, 0), niche(4, 4.1, 1.1, 1.0)], s = [niche(2, 2.2, 0.8, 1.4), niche(6, 2.2, 0.8, 1.4), niche(4, 4.1, 1.1, 1.0)]
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.at(-X, 0, X, () => { const q = k === 0 ? o : k === 2 ? [] : s; face(g, 8, h, SKIN, q, lod); if (lod > 1) { archBands(g, q.filter((v) => v.arch), { w: 0.24, seg: 8 }); sawtooth(g, [[0, 0], [8, 0]], h - 0.34, { closed: false }) } }))
    const arc = { z: -X, start: PI / 2, sweep: PI, seg: lod ? 8 : 4, crease: 0.1 }
    g.use(...SKIN).lathe([[2, -FOOT], [2, 4.6]], arc).use(M.lead, 0xc4cad0).lathe([[2.3, 4.6], [0, 5.9]], arc)
    g.use(M.lead, 0xc4cad0).lathe([[6.1, h], [2.6, h + 1.1]], { seg: 4, start: PI / 4, crease: 0.1 })
    g.use(M.brick, 0xe9c9b0).lathe([[2.75, h + 0.4], [2.75, h + 2.9]], { seg: 8, start: PI / 8, crease: 0.1 })
    if (lod) for (let k = 0; k < 8; k++) g.at(0, 0, 0, (k * PI) / 4, () => g.use(...DARK).quad([-0.4, h + 1.2, 2.58], [0.4, h + 1.2, 2.58], [0.4, h + 2.4, 2.58], [-0.4, h + 2.4, 2.58]))
    domeSkin(g, 0, h + 2.95, 0, 2.95, { rise: 0.9, lod: lod > 1 ? 1 : 0, seg: 20, rows: 6, finial: lod > 0 })
  })
  // Theophilos's Sigma (half-round portico, open to +Z, centre of the curve at the origin) in front of his three-apsed hall.
  lods(m, 'pg-triconch', (g, lod) => {
    const half = { start: PI / 2, sweep: PI, seg: [8, 16, 36][lod], crease: lod > 1 ? 0.6 : 0.2 }, h = 9.8, X = 6.2, zc = -19
    g.use(M.marblefloor, 0xe6ddcd).lathe([[13.2, -FOOT], [13.2, 0.02], [0, 0.02]], half)
    g.use(M.marble, 0xf0eadd).lathe([[9.2, 4.1], [9.82, 4.1], [9.82, 4.4], [9.95, 4.55], [9.05, 4.55], [9.2, 4.4], [9.2, 4.1]].reverse(), half)
    g.use(...SKIN).lathe([[13.2, -FOOT], [13.2, 6.1]], half).use(M.plaster, 0xf2e6d2).lathe([[12.6, 6.1], [12.6, 0]], half)
    // Its wall was faced with marbles of many colours (Theophanes Continuatus III.42).
    if (!lod) g.use(M.proconnesian, 0xf0e6d6).lathe([[12.58, 4.4], [12.58, 0]], half)
    else {
      const k = lod > 1 ? 18 : 9, on = (r, y1, y0, u0, u1, mat, tint = 0xffffff) => g.use(mat, tint).lathe([[r, y1], [r, y0]], { start: PI / 2 + u0, sweep: u1 - u0, seg: 3 })
      g.use(M.proconnesian, 0xf4ead8).lathe([[12.58, 5.2], [12.58, 0]], half)
      for (let i = 0; i < k; i++) {
        const u = (i * PI) / k, v = ((i + 1) * PI) / k, e = 0.018
        on(12.565, 2.7, 0.42, u + e, v - e, [M.verde, M.rosso, M.porphyry][i % 3])
        if (lod > 1) on(12.55, 2.3, 0.82, u + e * 2.6, v - e * 2.6, i % 3 === 1 ? M.giallo : M.proconnesian), on(12.565, 3.7, 3.05, u + e, v - e, i % 2 ? M.giallo : M.rosso)
      }
      if (lod > 1) for (const [y, h] of [[0, 0.3], [2.82, 0.14], [3.8, 0.16]]) g.use(M.marble, 0xf4ecdd).lathe([[12.6, y + h], [12.5, y + h], [12.48, y + h * 0.6], [12.52, y], [12.6, y]], half)
    }
    g.use(M.rooftile).lathe([[13.4, 6.15], [8.8, 4.62]], half).use(M.planks, 0xa88d70).lathe([[8.8, 4.55], [13.2, 6.0]], half)
    for (const s of [-1, 1]) g.use(...SKIN).at(s * 11.2, 0, 0, () => g.poly([[-s * 1.4, 4.5, 0], [s * 2, 4.5, 0], [s * 2, 6.1, 0]].map(([x, y, z]) => [x, y, z])[s > 0 ? 'slice' : 'reverse']())).box(s * 12.9, -FOOT, -0.3, 0.6, FOOT + 6.1, 0.6)
    // The hall: square centre, three conches, roofs of gilded bronze.
    const r = rect(-X, zc - X, X, zc + X)
    r.forEach((a, i) => { const b = r[(i + 1) % 4]; g.at(a[0], 0, a[1], -atan2(b[1] - a[1], b[0] - a[0]), () => { const o = [niche(X - 3, 7.4, 1.4, 1.1), niche(X + 3, 7.4, 1.4, 1.1), niche(X, 7.4, 1.4, 1.1)]; face(g, 2 * X, h, SKIN, o, lod); if (lod > 1) { archBands(g, o, { w: 0.26 }); sawtooth(g, [[0, 0], [2 * X, 0]], h - 0.34, { closed: false }) } }) })
    for (const k of [1, 2, 3]) g.at(0, 0, zc, (k * PI) / 2, () => {
      const arc = { z: X, start: -PI / 2, sweep: PI, seg: [6, 10, 20][lod], crease: lod ? 0.6 : 0.1 }
      g.use(...SKIN).lathe([[4.5, -FOOT], [4.5, 6.4]], arc).use(M.gilt, 0xd8bd86).lathe([[4.85, 6.35], [3.4, 7.6], [0, 8.6]], arc)
      if (lod) for (const a of [-0.9, 0, 0.9]) g.at(4.52 * sin(a), 0, X + 4.52 * cos(a), a, () => g.use(...DARK).quad([-0.5, 3.4, 0], [0.5, 3.4, 0], [0.5, 5.2, 0], [-0.5, 5.2, 0]))
    })
    g.use(M.gilt, 0xd8bd86).lathe([[(X + 0.5) * 1.4142, h], [0, h + 3]], { z: zc, seg: 4, start: PI / 4, crease: 0.1 })
    if (lod) g.use(M.marble, 0xe9e2d4).lathe([[(X + 0.1) * 1.4142, h - 0.25], [(X + 0.45) * 1.4142, h]], { z: zc, seg: 4, start: PI / 4, crease: 0.1 })
    // Three doors of the hall in the wall of the Sigma (one bronze, two of ivory in the source).
    for (const a of [-0.36, 0, 0.36]) g.at(0, 0, 0, PI + a, () => { const w = a ? 1.6 : 2.4, y = a ? 3 : 3.8; g.use(a ? M.marble : M.bronze, a ? 0xe8dcc0 : 0xcba878).box(0, 0, 12.5, w, y, 0.12, { skip: 'bottom' }); if (lod) { g.use(M.marble, 0xf0e9da).box(0, y, 12.42, w + 0.7, 0.32, 0.3); for (const s of [-1, 1]) g.box(s * (w / 2 + 0.17), 0, 12.42, 0.34, y, 0.26) } })
  })
  // Its fifteen columns of Dokimian marble.
  lods(m, 'pg-sigma-col', (g, lod) => { g.use(M.marble, 0xf2e4e2).cyl(0, 0.2, 0, 0.23, 3.5, { seg: [6, 9, 18][lod], top: 0.2 }); if (lod) { g.use(M.marble, 0xf2ede2).box(0, 0, 0, 0.62, 0.2, 0.62); g.at(0, 3.66, 0, () => P.capital(g, 0.21, 0.42, lod > 1 ? 'corinthian' : 'ionic', M.marble, lod > 1 ? 1 : 2)) } })
  // Garden kiosk on four marble columns.
  lods(m, 'pg-kiosk', (g, lod) => {
    g.use(M.marble, 0xe6dfd0).box(0, -FOOT, 0, 5, FOOT + 0.3, 5, { bevel: lod > 1 ? 0.02 : 0 })
    for (const x of [-1, 1]) for (const z of [-1, 1]) { g.use(M.proconnesian).cyl(x * 1.9, 0.3, z * 1.9, 0.17, lod ? 2.5 : 2.85, { seg: lod > 1 ? 14 : 6, top: 0.15 }); if (lod) g.at(x * 1.9, 2.75, z * 1.9, () => P.capital(g, 0.15, 0.34, 'ionic', M.marble, lod > 1 ? 1 : 2)) }
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.at(-2.2, 0, 2.2, () => { g.use(M.brick, 0xf0d3bc).wall(4.4, 3.1, 1.75, 0.5, [{ x: 2.2, y: 3.1, w: 3.2, h: 0.02, arch: 0.72 }], { seg: lod > 1 ? 12 : 5, caps: false }) }))
    roof(g, -2.2, -2.2, 2.2, 2.2, 4.85, 1.2, { kind: 'hip', lod: lod > 1 ? 1 : 0, soffit: lod > 0 })
  }, tent(4.6, 4.8, 1.2, 3.1))
  // Wall of Nikephoros II: 8 m along X, outer face +Z, walk at y = 0, and its square tower.
  lods(m, 'pg-wall', (g, lod) => {
    const h = 7.8, o = [M.bands, 0xe2d2be]
    g.at(-4, 0, 1.1, () => { g.use(...o).quad([0, -h - 4, 0], [8, -h - 4, 0], [8, 0.9, 0], [0, 0.9, 0]); g.use(M.rubble, 0xe2d6c2).quad([8, -h - 4, -2.2], [0, -h - 4, -2.2], [0, 0, -2.2], [8, 0, -2.2]) })
    g.use(M.paving, 0xddd2c0).quad([-4, 0, 0.6], [4, 0, 0.6], [4, 0, -1.1], [-4, 0, -1.1])
    g.use(...o).quad([4, 0, 0.6], [-4, 0, 0.6], [-4, 0.9, 0.6], [4, 0.9, 0.6]).quad([-4, 0.9, 1.1], [4, 0.9, 1.1], [4, 0.9, 0.6], [-4, 0.9, 0.6])
    for (const x of [-3, -1, 1, 3]) { g.use(...o).box(x, 0.9, 0.85, 1.15, 0.95, 0.5, { skip: 'bottom' }); if (lod > 1) g.use(M.marble, 0xd9cfbd).box(x, 1.85, 0.85, 1.25, 0.1, 0.6) }
    if (lod > 1) { band(g, [[-4, 1.1], [4, 1.1]], -0.1, 0.18, { closed: false }); for (const x of [-2, 2]) g.use(...DARK).quad([x - 0.08, -3.6, 1.11], [x + 0.08, -3.6, 1.11], [x + 0.08, -2.5, 1.11], [x - 0.08, -2.5, 1.11]) }
  })
  lods(m, 'pg-tower', (g, lod) => {
    const w = 3.6, h = 7.8, top = 4.4, o = [M.bands, 0xe6d6c2]
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      g.at(-w, 0, w, () => { g.use(...o).quad([0, -h - 4, 0], [2 * w, -h - 4, 0], [2 * w, top + 0.8, 0], [0, top + 0.8, 0]); if (lod) { g.use(...DARK); for (const [x, y, a, b] of [[w - 1.5, 1.2, 0.6, 1.3], [w + 1.5, 1.2, 0.6, 1.3], [w, -4, 0.16, 1.2]]) g.quad([x - a / 2, y, 0.02], [x + a / 2, y, 0.02], [x + a / 2, y + b, 0.02], [x - a / 2, y + b, 0.02]) } if (lod > 1) archBands(g, [w - 1.5, w + 1.5].map((x) => ({ x, y: 1.2, w: 0.6, h: 1.0, arch: 1 })), { w: 0.22, seg: 8 }) })
      for (const x of [-2.9, -0.95, 0.95]) g.use(...o).box(x, top + 0.8, w - 0.28, 1.1, 0.9, 0.56, { skip: 'bottom' })
      g.use(...o).quad([w, top, w - 0.56], [-w, top, w - 0.56], [-w, top + 0.8, w - 0.56], [w, top + 0.8, w - 0.56]).quad([-w, top + 0.8, w], [w, top + 0.8, w], [w, top + 0.8, w - 0.56], [-w, top + 0.8, w - 0.56])
      if (lod > 1) band(g, [[-w, w], [w, w]], top - 0.2, 0.26, { closed: false })
    })
    g.use(M.paving, 0xddd2c0).quad([-w, top, w], [w, top, w], [w, top, -w], [-w, top, -w])
  })
}
/** Three of the Forty Martyrs of Sebaste, side by side with cross and crown: v = 0, 1, 2. Fills the painted field of a gallery bay. */
export function martyrs(m, v) {
  const name = 'pg-martyrs' + v
  const draw = (tol) => (g) => {
    const s = new I.Sheet(), robe = [0xdfe6ea, 0xe6d6b8, 0xc9d5c9], cloak = [0x9a3f34, 0x4f6f8f, 0x6f8052, 0x7c5a7a, 0xa87c3a]
    s.rect(0x84402f, -1.7, 0, 1.7, 1.7).rect(0x35507a, -1.62, 0.08, 1.62, 1.62).rect(0x7f8a52, -1.62, 0.08, 1.62, 0.3)
    for (let k = -1; k <= 1; k++) {
      const i = v * 3 + k + 1
      s.at(k * 1.04, 0.14, 1.32, () => I.saint(s, { robe: robe[i % 3], mantle: cloak[(i * 2 + v) % 5], attribute: 'cross', hair: [0x5a3a26, 0x33221a, 0xb9b2a2][i % 3], old: i % 3 === 2, beard: [0x5a3a26, 0, 0xc9c3b4][i % 3] }))
      // crown held out from above
      s.ellipse(0x4a2016, k * 1.04 + 0.3, 1.34, 0.1, 0.055, 0, 14).ellipse(0xe0bc68, k * 1.04 + 0.3, 1.34, 0.088, 0.045, 0, 14).ellipse(0x35507a, k * 1.04 + 0.3, 1.345, 0.058, 0.02, 0, 12)
    }
    I.lay(g, s, (x, y, l) => [x, y, l], { step: 9, lift: 0.004, per: 0.0004, tol, mat: M.plaster, fade: 0.24 })
  }
  if (!m.protos.has(name)) m.proto(name, [{ far: 13, build: draw(0.0034) }, { far: 50, build: draw(0.012) }], { shadow: 0 })
  return name
}
export const pictures = (m, names) => names.map((n) => picture(m, n))
/** Stepped bay, 4.8 m long, with its high end at y = 0: falls towards +X or, mirrored, towards −X. */
function steps(m, drop, down) {
  const name = `pg-gal-${down ? 'down' : 'up'}${round(drop * 100)}`
  lods(m, name, (g, lod) => g.at(0, 0, 0, 0, () => gallery(g, 4.8, lod, drop), { scale: [down ? 1 : -1, 1, 1] }))
  return name
}
/** One bay of the covered way. Back wall towards −Z, arcade towards +Z; drop > 0 gives steps down towards +X under the same roof. */
function gallery(g, w, lod, drop) {
  const b = -2.0, f = 1.9, h = 2.7, H = 5.0
  g.at(0, 0, 0, () => {
    if (drop) { const n = 9; for (let i = 0; i < n; i++) { const x = -w / 2 + 0.35 + (i * (w - 0.7)) / n, y = -((i + 1) * drop) / n; g.use(M.marble, 0xe0d8c8).box(x + (w - 0.7) / n / 2, y - 0.2, (b + f) / 2, (w - 0.7) / n, 0.2, f - b, { skip: lod > 1 ? 'left bottom front back' : 'left bottom front back' }).quad([x, y, f], [x, y, b], [x, y + drop / n, b], [x, y + drop / n, f]) } g.box(-w / 2 + 0.175, -0.3, (b + f) / 2, 0.35, 0.3, f - b, { skip: 'bottom' }).box(w / 2 - 0.175, -drop - 0.3, (b + f) / 2, 0.35, 0.3, f - b, { skip: 'bottom' }) } else g.use(M.marblefloor, 0xe6ddcd).box(0, -0.35, (b + f) / 2, w, 0.35, f - b, { skip: 'left right bottom' })
    // Back wall, painted inside; base wall under the open side.
    g.use(...SKIN).quad([w / 2, -FOOT - drop, b - 0.55], [-w / 2, -FOOT - drop, b - 0.55], [-w / 2, H, b - 0.55], [w / 2, H, b - 0.55])
    g.use(M.plaster, 0xf2e6d2).quad([-w / 2, -drop, b], [w / 2, -drop, b], [w / 2, H - 0.3, b], [-w / 2, H - 0.3, b])
    // Marble slabs below, a framed field of paint above; the pictures in the fields are pieces of their own (see way).
    if (lod) {
      const flat = (mat, tint, x0, y0, x1, y1, l = 0.012) => g.use(mat, tint).quad([x0, y0, b + l], [x1, y0, b + l], [x1, y1, b + l], [x0, y1, b + l])
      flat(M.proconnesian, 0xf0e6d6, -w / 2, -drop, w / 2, 1.1)
      if (lod > 1 && !drop) {
        for (let i = 0; i < 3; i++) flat([M.rosso, M.verde, M.giallo][i], 0xffffff, (i / 3 - 0.5) * w + 0.13, 0.28, ((i + 1) / 3 - 0.5) * w - 0.13, 0.98, 0.016)
        g.use(M.marble, 0xf0e9da).box(0, 1.1, b + 0.03, w, 0.07, 0.07, { skip: 'left right back' }).box(0, 0, b + 0.02, w, 0.17, 0.05, { skip: 'left right back bottom' })
        flat(M.plaster, 0xf0dcb4, -1.7, 1.4, 1.7, 3.1)
        for (const [x0, y0, x1, y1] of [[-1.7, 1.4, 1.7, 1.48], [-1.7, 3.02, 1.7, 3.1], [-1.7, 1.48, -1.62, 3.02], [1.62, 1.48, 1.7, 3.02]]) flat(M.plaster, 0x84402f, x0, y0, x1, y1, 0.015)
        flat(M.plaster, 0x6a3329, -w / 2, 3.45, w / 2, 3.72), flat(M.plaster, 0xe8d2a0, -w / 2, 3.42, w / 2, 3.45), flat(M.plaster, 0xe8d2a0, -w / 2, 3.72, w / 2, 3.75)
      }
    }
    g.use(M.bands, 0xead6c2).quad([-w / 2, -FOOT - drop, f + 0.32], [w / 2, -FOOT - drop, f + 0.32], [w / 2, drop ? 0.9 : 0, f + 0.32], [-w / 2, drop ? 0.9 : 0, f + 0.32])
    if (drop) { g.quad([w / 2, -drop, f - 0.1], [-w / 2, -drop, f - 0.1], [-w / 2, 0.9, f - 0.1], [w / 2, 0.9, f - 0.1]).quad([-w / 2, 0.9, f + 0.32], [w / 2, 0.9, f + 0.32], [w / 2, 0.9, f - 0.1], [-w / 2, 0.9, f - 0.1]) } else if (lod) g.use(M.marble, 0xf0e9da).box(0, 0, f + 0.1, w - 0.4, 0.92, 0.12, { skip: 'left right bottom' }).box(0, 0.92, f + 0.1, w - 0.4, 0.1, 0.24, { skip: 'left right' })
    // Column and arch.
    g.use(M.proconnesian).cyl(-w / 2, 0.15, f + 0.02, 0.19, h - 0.5, { seg: [6, 9, 18][lod], top: 0.165, caps: false })
    if (lod) { g.use(M.marble, 0xf2ede2).box(-w / 2, -0.02, f + 0.02, 0.5, 0.2, 0.5); g.at(-w / 2, h - 0.38, f + 0.02, () => P.capital(g, 0.17, 0.3, 'ionic', M.marble, lod > 1 ? 1 : 2)); g.use(M.marble, 0xf0eadd).box(-w / 2, h - 0.1, f + 0.02, 0.56, 0.12, 0.58) }
    g.at(-w / 2, 0, f + 0.32, () => { const o = [{ x: w / 2, y: h, w: w - 0.55, h: 0.02, arch: 0.72 }]; g.use(M.brick, 0xf0d3bc).wall(w, h, 1.75, 0.6, o, { seg: [4, 7, 12][lod], caps: false }); if (lod > 1) archBands(g, o, { w: 0.26, seg: 12, sill: false }) })
    // Shed roof falling to the open side.
    const E = f + 0.85, B = b - 0.6, e = h + 1.62, t = H + 0.35
    g.at(0, 0, B, () => { tileSlope(g, [-w / 2, e, E - B], [w / 2, e, E - B], [w / 2, t, 0], [-w / 2, t, 0], lod > 1 ? 1 : 0); if (lod) g.use(M.planks, 0xa88d70).quad([-w / 2, e - 0.12, E - B], [-w / 2, t - 0.12, 0], [w / 2, t - 0.12, 0], [w / 2, e - 0.12, E - B]) })
    if (lod > 1) for (let i = 0; i < 3; i++) g.use(M.timber, 0xa98b6e).at(-w / 2 + ((i + 0.5) * w) / 3, (e + t) / 2 - 0.27, (E + B) / 2, 0, () => g.box(0, 0, 0, 0.12, 0.15, hypot(E - B, t - e), { skip: 'front back top' }), { pitch: atan2(t - e, E - B) })
  })
}

const within = (r, [x, z]) => x >= r[0][0] - 0.1 && x <= r[1][0] + 0.1 && z <= r[0][1] + 0.1 && z >= r[2][1] - 0.1
/** Collects the pieces of the grounds, their colliders, distant boxes and keep-out outlines. */
export class Grounds {
  constructor(L) { Object.assign(this, { L, boxes: [], solids: [], keep: [], trees: [], walks: [], info: [], over: [], count: 0 }); register(L.m) }
  /** Ground relative to the frame's floor at x, z. */
  g(S, x, z) { return height(...S.p(x, z)) - S.y }
  highest(S, x0, z0, x1, z1, n = 5) { let v = -1e9; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) v = max(v, this.g(S, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * j) / n)); return v }
  lowest(S, x0, z0, x1, z1, n = 5) { let v = 1e9; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) v = min(v, this.g(S, x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * j) / n)); return v }
  tree(S, kind, x, z, h) { const [a, b] = S.p(x, z); this.trees.push([kind, round(a * 10) / 10, round(b * 10) / 10, round(h * 10) / 10]) }
  outline(S, poly) { this.keep.push(poly.map(([x, z]) => S.p(x, z).map((v) => round(v * 10) / 10))) }
  box(S, x, y, z, yaw, w, d, h, rise, o = {}) { this.boxes.push({ S: S.sub('', x, y, z, yaw), w, d, h, rise, ...o }); if (o.solid !== false) this.solids.push([S.sub('', x, y, z, yaw), w, d, o.foot ?? FOOT, h]) }
  range(S, x, y, z, yaw, n, kinds = [0]) {
    const C = S.sub('', x, y, z, yaw)
    for (let i = 0; i < n; i++) C.instance('pg-range' + kinds[i % kinds.length], (i - (n - 1) / 2) * RANGE.w, 0, 0, 0, { tint: [0xffffff, 0xf4eadf, 0xfff6ea][(this.count + i) % 3] })
    for (const s of [1, -1]) C.instance('pg-end', s * (n * RANGE.w) / 2, 0, 0, s > 0 ? 0 : PI)
    this.count++
    this.box(S, x, y, z, yaw, n * RANGE.w, RANGE.d, RANGE.h, RANGE.rise)
  }
  one(S, name, x, y, z, yaw, w, d, h, rise, o) { S.instance(name, x, y, z, yaw, o?.scale ? { scale: o.scale } : undefined); this.box(S, x, y, z, yaw, w, d, h, rise, o); if (o?.open) this.boxes.pop() }
  /** Low walls along a path, stepping with the ground. */
  low(S, path, lift = 0, tall = 1) {
    path.slice(1).forEach((b, i) => { const a = path[i], len = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(len / 4)), yaw = -atan2(b[1] - a[1], b[0] - a[0]); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = lift === null ? 0 : max(this.g(S, x, z), this.g(S, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n)) + lift; S.instance('pg-low', x, y, z, yaw, { scale: [len / n / 4, tall, 1] }); this.solids.push([S.sub('', x, y, z, yaw), len / n, 0.5, 1, 2.2 * tall]) } })
  }
  /** Level bed cut into the slope that falls towards −Z: returns its height. */
  terrace(S, x0, z0, x1, z1, top, tint = 0xffffff, level = null) {
    const y = level ?? this.highest(S, x0, z0, x1, z1) + 0.12, lo = this.lowest(S, x0, z0, x1, z1), n = max(1, round((x1 - x0) / 5))
    if (y - lo > 0.7) for (let i = 0; i < n; i++) S.instance('pg-terrace', x0 + ((i + 0.5) * (x1 - x0)) / n, y, z0, PI, { scale: [(x1 - x0) / n / 5, 1, 1] })
    ;(this.beds ??= []).push([S, rect(x0, z0, x1, z1), lo - 1.2, y, top, tint])
    this.outline(S, rect(x0 - 1, z0 - 1.5, x1 + 1, z1 + 1))
    this.info.push(`${S.name} ${[x0, z0, x1, z1].map(round)} y ${y.toFixed(1)} above ground up to ${(y - lo).toFixed(1)}`)
    return y
  }
  /** Paths, beds and paving laid on a terrace: polygon in S at height y. */
  lay(S, poly, y, mat, tint = 0xffffff, k = 1) { this.over.push([S, poly, y + 0.03 * k, mat, tint]) }
  /**
   * Covered way through points [x, z] from level y0 down to y1. The steps go where the ground lets them; `side` 1 opens it to the right of the walk, −1 to the left.
   */
  way(S, points, y0, y1, side = 1, pics = null) {
    let shown = 0
    const segs = points.slice(1).map((b, i) => { const a = points[i]; return { a, b, len: hypot(b[0] - a[0], b[1] - a[1]), dx: (b[0] - a[0]) / hypot(b[0] - a[0], b[1] - a[1]), dz: (b[1] - a[1]) / hypot(b[0] - a[0], b[1] - a[1]) } })
    const total = y0 - y1, n = ceil(abs(total) / 1.5 - 0.01), step = n ? total / n : 0, CR = 2.8, FL = 4.8
    let level = y0, left = n
    segs.forEach((s, i) => {
      const u0 = i ? CR : 0, u1 = i < segs.length - 1 ? s.len - CR : s.len, yaw = -atan2(s.dz, s.dx), at = (u, v = 0) => [s.a[0] + s.dx * u - s.dz * v, s.a[1] + s.dz * u + s.dx * v]
      const ground = (u) => max(...[-2.6, 0, 2.3].map((v) => this.g(S, ...at(u, v))))
      let u = u0
      const bay = (len) => { const [x, z] = at(u + len / 2); S.instance('pg-gal', x, level, z, side > 0 ? yaw : yaw + PI, { scale: [len / 4, 1, 1] }); if (pics && len > 3.6) { const [p, q] = at(u + len / 2, side * -1.984), n = pics[shown++ % pics.length]; S.instance(n, p, level + (n.startsWith('pg-') ? 1.4 : 1.62), q, side > 0 ? yaw : yaw + PI) }; this.walks.push({ S, a: at(u), b: at(u + len), y: level, side }); u += len }
      while (u < u1 - 0.05) {
        const rest = u1 - u, room = floor((rest - 0.01) / FL)
        // Highest ground from here to the end of the next stretch.
        let peak = -1e9
        for (let q = u; q <= min(u1, u + FL + 6); q += 1.5) peak = max(peak, ground(q))
        const later = segs.slice(i + 1).reduce((t, v) => t + floor((v.len - 2 * CR) / FL), 0)
        if (left && rest >= FL && (level - step >= peak + 0.06 || left > later + room - 1)) {
          if (level - step < peak - 0.3) console.warn('way: steps below the ground at', at(u).map(round).join(), 'level', level.toFixed(1), 'ground', peak.toFixed(1))
          const [x, z] = at(u + FL / 2)
          S.instance(steps(this.L.m, abs(step), side > 0 === step > 0), x, max(level, level - step), z, side > 0 ? yaw : yaw + PI)
          S.instance('pg-gal-far', x, level - step / 2, z, side > 0 ? yaw : yaw + PI, { scale: [FL, 1, 1] })
          this.walks.push({ S, a: at(u), b: at(u + FL), y: level, to: level - step, side })
          level -= step; left--; u += FL
        } else bay(min(4, rest) < 4 || rest - 4 < 1.2 ? rest : 4)
      }
      if (i < segs.length - 1) { S.instance('pg-corner', s.b[0], level, s.b[1], yaw); this.walks.push({ S, a: at(s.len - CR), b: at(s.len + CR), y: level, side: 0, w: CR }) }
      this.outline(S, [at(0, -3.2), at(s.len, -3.2), at(s.len, 3.2), at(0, 3.2)])
    })
    if (left) console.warn('way: ' + left + ' flights left over')
    return level
  }
  /** Wall of 969 through points, outside on the left of the walk. */
  circuit(S, points, { skip = [] } = {}) {
    points.slice(1).forEach((b, i) => {
      const a = points[i], len = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(len / 8)), yaw = -atan2(b[1] - a[1], b[0] - a[0]) + PI, dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len
      for (let k = 0; k < n; k++) {
        const u = ((k + 0.5) * len) / n, x = a[0] + dx * u, z = a[1] + dz * u, y = max(...[-5, 0, 5].map((v) => this.g(S, x + dx * v, z + dz * v))) + 7.6
        if (skip.some(([p, q, r]) => hypot(x - p, z - q) < r)) continue
        S.instance('pg-wall', x, y, z, yaw, { scale: [len / n / 8 + 0.004, 1, 1] })
        this.box(S, x, y - 7.8, z, yaw, len / n, 2.1, 7.9, 0, { foot: 4 })
        if (k % 4 === 0 || k === n - 1) this.one(S, 'pg-tower', x - dx * (k ? 0 : 4), y + 0.6, z - dz * (k ? 0 : 4), yaw, 7.2, 7.2, 4.6, 0, { foot: 12 })
      }
      this.outline(S, [[-3, -4.4], [len + 3, -4.4], [len + 3, 4.4], [-3, 4.4]].map(([u, v]) => [a[0] + dx * u - dz * v, a[1] + dz * u + dx * v]))
    })
  }
  /** Writes merged geometry: beds, colliders, distant boxes. */
  finish() {
    const { L } = this, m = L.m, on = (g, S, fn) => g.at(S.x, S.y, S.z, S.yaw, fn)
    const beds = this.beds ?? [], half = (list, key) => { const out = new Map(); for (const b of list) { const k = key(b); if (!out.has(k)) out.set(k, []); out.get(k).push(b) } return [...out.values()] }
    half(beds, ([S, r]) => { const [x, z] = S.p(...r[0]); return x < -160 || z > 480 }).forEach((list, i) => m.part('pg-beds' + i, { solid: true }, (g) => { { g.solid = false; for (const [S, r, y, mat, tint] of this.over) if (list.some((b) => b[0] === S && within(b[1], r[0]))) on(g, S, () => g.use(mat, tint).poly(r.map(([x, z]) => [x, y, z]))); g.solid = true } for (const [S, r, lo, y, top, tint] of list) on(g, S, () => { g.use(M.bands, 0xeadac8).prism(r, lo, y, { top: false }); g.use(top, tint).poly(r.map(([x, z]) => [x, y, z])) }) }))
    m.collide((g) => {
      for (const [S, w, d, f, h] of this.solids) on(g, S, () => g.box(0, -f, 0, w, f + h, d))
      for (const { S, a, b, y, to = y, side, w = 2.1 } of this.walks) {
        const len = hypot(b[0] - a[0], b[1] - a[1]), yaw = -atan2(b[1] - a[1], b[0] - a[0])
        on(g, S, () => g.at(a[0], 0, a[1], yaw, () => {
          g.quad([0, y, w], [len, to, w], [len, to, -w], [0, y, -w])
          if (side) for (const [z, h] of [[-side * 2.05, 3], [side * 1.95, 0.95]]) g.box(len / 2, min(y, to) - 1, z, len, h + 1 + abs(y - to), 0.12)
        }))
      }
    })
    // Plain blocks inside the pieces: hidden by them up close, alone beyond FAR.
    m.part('pg-far', {}, (g) => {
      for (const { S, w, d, h, rise, hip, foot = FOOT } of this.boxes) on(g, S, () => {
        const X = w / 2 - (rise ? 0.45 : 0.1), Z = d / 2 - 0.45, H = h - 0.25, r = rect(-X, -Z, X, Z)
        g.use(M.bands, 0xecd9c6).prism(r, -foot, H, { top: !rise })
        if (!rise) return
        g.use(M.rooftile)
        const t = H + rise, along = w >= d, q = hip ? 0 : 1
        if (along) { const e = q ? X : max(0, X - Z); g.quad([-X, H, Z], [X, H, Z], [e, t, 0], [-e, t, 0]).quad([X, H, -Z], [-X, H, -Z], [-e, t, 0], [e, t, 0]); for (const s of [1, -1]) g.use(q ? M.bands : M.rooftile, q ? 0xecd9c6 : 0xffffff).poly(s > 0 ? [[X, H, Z], [X, H, -Z], [e, t, 0]] : [[-X, H, -Z], [-X, H, Z], [-e, t, 0]]) } else { g.quad([X, H, Z], [X, H, -Z], [0, t, -Z], [0, t, Z]).quad([-X, H, -Z], [-X, H, Z], [0, t, Z], [0, t, -Z]); g.use(M.bands, 0xecd9c6).poly([[-X, H, Z], [X, H, Z], [0, t, Z]]).poly([[X, H, -Z], [-X, H, -Z], [0, t, -Z]]) }
      })
    })
  }
}
