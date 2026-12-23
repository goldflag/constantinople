// The Augustaion, the square between Hagia Sophia, the Great Palace and the end of the Mese, c. AD 1000.
//
// Frame: −Z is east. Senate house at −Z, way to the Milion and the Mese at +Z, Hagia Sophia on the −X side, Chalke gate on
// the +X side. y = 0 is the paving of the square.
//
// Sources: Procopius, Buildings I.2 and I.10.6–9 (porticoes, column, Senate house with six white columns); C. Mango,
// The Brazen House (1959); Müller-Wiener, Bildlexikon (1977) 248; R. Janin, Constantinople byzantine (1964);
// Bauer, Stadt, Platz und Denkmal (1996). Basil I repaired the paving.
// Conjecture: exact size and orders of the porticoes, front of the Senate house beyond the count of its columns (four in front,
// two behind), position of the lesser statues. Zosimus V.24 names a Zeus of Dodona and an Athena of Lindos before the Senate.
import { M } from '../kit/materials.js'
import { PI, abs, hypot, lerp, random } from '../kit/geom.js'
import * as P from '../kit/parts.js'
import { Q, bay, bayCollider, corner } from './imperial/portico.js'
import { J, justinian } from './imperial/justinian-column.js'
import { props } from './imperial/props.js'
import { Local } from './palace/lib.js'
import { hang, wallFields } from './palace/murals.js'
import { OLD, WHITE, brokenSlab, gable, hipped, lods, noise2, onWall, statue, tufts, vary, wallOn } from './imperial/stone.js'

const X = 26.4, E = -33, W = 46.4, COL = [-11.9, 36]
const side = { n: 24, L: (W - Q.depth - E) / 24 }, end = { n: 14, L: (2 * (X - Q.depth)) / 14 }
// bays without a back wall door: towards the Chalke (+X), towards Hagia Sophia (−X), towards the Mese (+Z)
const openS = [5, 6, 7], openN = [7, 8, 9], openW = [8, 9, 10]
const kindOf = (list, i) => (list.includes(i) ? 'open' : i % 5 === 3 ? 'door' : 'wall')

// ------------------------------------------------------------------ Senate house
const SZ = E - 0.6, FL = 0.85, H = 13.4, HW = 15
function senate(g, level) {
  const r = random(31), fine = level === 0, seg = fine ? 16 : 6, bev = fine ? 0.02 : 0
  const lights = [-10.6, -5.3, 5.3, 10.6].map((x) => ({ x, y: 7.6, w: 2.0, h: 2.4, arch: 1, back: false, depth: 0.5, mat: [M.window, 0xffffff] }))
  const niches = [-11.6, 11.6].map((x) => ({ x, y: 1.9, w: 1.7, h: 2.6, arch: 1, back: false, depth: 0.55, mat: [M.marble, 0xd6ccba] }))
  g.use(M.marble, 0xe4dac7)
  wallOn(g, 'x', 1, -HW, HW, SZ, 0, 6.6, 0.8, [{ x: 0, y: FL, w: 3.2, h: 5.2, arch: 0, back: false, depth: 0.5, mat: [M.dirt, 0x201b17] }, ...niches], { seg, caps: false })
  g.use(M.bands, 0xf6ecdc), wallOn(g, 'x', 1, -HW, HW, SZ, 6.6, H - 6.6, 0.8, lights, { seg, caps: false, mats: { reveal: [M.brick, 0xf0dccb] } })
  const back = [-10, -5, 0, 5, 10].map((x) => ({ x, y: 6.4, w: 2.2, h: 3, arch: 1, back: false, depth: 0.45, mat: [x % 10 ? M.window : M.brick, 0xeee4d6] }))
  wallOn(g, 'x', -1, -HW, HW, -41.7, -1.6, H + 1.6, 0.8, back, { seg, caps: false })
  for (const s of [-1, 1]) wallOn(g, 'z', s, -41.7, SZ, s * HW, 0, H, 0.8, [{ x: -37.6, y: 10, w: 1.8, h: 1.7, arch: 1, back: false, depth: 0.45, mat: [M.window, 0xffffff] }], { seg, caps: false })
  const out = [[-HW, SZ], [HW, SZ], [HW, -41.7], [-HW, -41.7]]
  g.use(M.marble, WHITE).sweep(P.prof('cornice', 0.7, 0.42), out, { y: H - 0.6, closed: true }).sweep(P.prof('string', 0.4, 0.3), out, { y: 6.5, closed: true })
  gable(g, 0, H + 0.1, (SZ - 41.7) / 2, HW * 2, SZ + 41.7, 4.7, { relief: fine ? 1 : 0, o: 0.3, ends: [M.brick, 0xfaeadc] })
  // porch: floor with five steps, four columns in front and two behind
  const z1 = -27.7, pw = 18.6
  if (fine) for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) g.use(M.proconnesian, vary(r, OLD, 0.09)).box(lerp(-pw / 2 - 0.0, pw / 2, (k + 0.5) / 9), i * 0.17 - (i ? 0.02 : 0.1), (SZ + z1 + (4 - i) * 0.33) / 2, pw / 9 - 0.006, 0.17 + (i ? 0.02 : 0.1), z1 + (4 - i) * 0.33 - SZ, { bevel: 0.014, skip: 'bottom back' })
  else for (let i = 0; i < 5; i++) g.use(M.proconnesian, OLD).box(0, 0, (SZ + z1 + (4 - i) * 0.33) / 2, pw, (i + 1) * 0.17, z1 + (4 - i) * 0.33 - SZ, { skip: 'bottom back' })
  for (const s of [-1, 1]) g.use(M.marble, WHITE).box(s * (pw / 2 + 0.45), 0, (SZ + z1 + 1.3) / 2, 0.9, FL + 0.12, z1 + 1.3 - SZ, { bevel: bev, skip: 'bottom back' })
  const cy = FL + 9.4, ex = 8.9, zf = z1 - 0.95
  const beam = (x0, x1, z0, z2) => g.use(M.marble, 0xeae0ce).box((x0 + x1) / 2, cy, (z0 + z2) / 2, x1 - x0, 1.5, z2 - z0, { bevel: bev })
  beam(-ex, ex, zf - 0.62, zf + 0.62), beam(-ex, -ex + 1.24, SZ, zf - 0.6), beam(ex - 1.24, ex, SZ, zf - 0.6)
  const line = [[-ex, SZ], [-ex, zf + 0.62], [ex, zf + 0.62], [ex, SZ]]
  if (fine) g.use(M.marble, WHITE).sweep([...P.prof('architrave', 0.6, 0.18).slice(0, -1), [0.02, 0.61]], line, { y: cy, caps: false })
  g.use(M.carved, 0xeee4d3)
  if (fine) g.quad([-ex, cy + 0.64, zf + 0.63], [ex, cy + 0.64, zf + 0.63], [ex, cy + 1.1, zf + 0.63], [-ex, cy + 1.1, zf + 0.63])
  g.use(M.marble, WHITE).sweep(P.prof('cornice', 0.42, 0.44), line, { y: cy + 1.1, caps: false })
  const py = cy + 1.52, rise = 2.6
  g.use(M.proconnesian, 0xdfd5c3).shape([[-ex, py], [ex, py], [0, py + rise]], [], (a, b) => [a, b, zf + 0.25])
  g.use(M.marble, WHITE)
  const n = hypot(ex + 0.45, rise + 0.1), a = Math.atan2(rise + 0.1, ex + 0.45)
  for (const s of [-1, 1]) g.at((s * (ex + 0.45)) / 2, py + rise / 2 + 0.06, zf + 0.62, 0, () => { g.box(0, -0.25, 0, n, 0.39, 0.7, { bevel: fine ? 0.03 : 0 }); if (fine) g.box(0, 0.14, 0.1, n, 0.12, 0.95, { bevel: 0.02 }) }, { roll: -s * a })
  if (fine) g.at(0, py + 1.12, zf + 0.27, 0, () => { g.use(M.marble, WHITE).lathe([[0.62, 0], [0.82, 0.05], [0.9, 0.12], [0.8, 0.16]], { seg: 32, y: 0 }) }, { pitch: PI / 2 }).at(0, py + 0.44, zf + 0.3, 0, () => P.cross(g, 1.36, { mat: M.gilt }))
  gable(g, 0, py + 0.02, (SZ + zf) / 2, ex * 2, zf - SZ + 1.0, rise, { relief: fine ? 1 : 0, o: 0.3, ends: null })
  // ceiling of the porch
  g.use(M.timber, 0xc9ae8a).quad([-ex, cy + 1.2, SZ], [ex, cy + 1.2, SZ], [ex, cy + 1.2, zf], [-ex, cy + 1.2, zf])
  if (!fine) return
  for (let i = 0; i <= 10; i++) g.box(lerp(-7.5, 7.5, i / 10), cy + 0.85, (SZ + zf - 0.6) / 2, 0.24, 0.36, zf - 0.6 - SZ, { bevel: 0.012, skip: 'front back' })
  onWall(g, 'x', 1, 0, SZ, () => {
    g.at(0, FL, -0.3, 0, () => P.doors(g, 3.16, 5.2, { open: 0, tint: 0xd8ae72, panels: 5 }))
    g.use(M.marble, WHITE)
    for (const s of [-1, 1]) g.box(s * 1.92, FL, 0.06, 0.62, 5.2, 0.26, { bevel: 0.03 })
    g.box(0, FL + 5.2, 0.08, 4.7, 0.62, 0.3, { bevel: 0.03 }).sweep(P.prof('cornice', 0.36, 0.34), [[-2.4, 0.2], [2.4, 0.2]], { y: FL + 5.82 })
    for (const x of [-14.6, -7.7, 7.7, 14.6]) g.box(x, 0.4, 0.08, 0.9, 6.1, 0.2, { bevel: 0.02, skip: 'back' }).box(x, 0.4, 0.12, 1.1, 0.4, 0.32, { bevel: 0.04, skip: 'back' })
    // marble facing in the porch, one slab lost
    for (let i = 0; i < 8; i++) { const x = [-6.7, -5.3, -3.9, -2.95, 2.95, 3.9, 5.3, 6.7][i], w = abs(x) < 3 ? 0.8 : 1.28; if (i !== 5) g.use([M.verde, M.rosso, M.proconnesian, M.marble][i % 4], 0xf0ece4).box(x, FL + 0.5, 0.02, w - 0.05, 4.9, 0.05, { bevel: 0.01, skip: 'back' }); else g.use(M.brick, 0xdccab8).quad([x - w / 2, FL + 0.5, 0.006], [x + w / 2, FL + 0.5, 0.006], [x + w / 2, FL + 5.4, 0.006], [x - w / 2, FL + 5.4, 0.006]) }
    for (const o of lights) g.use(M.brick, vary(r, 0xf4dac8)).arch(o.x, 10.0, 0.01, 1.0, 0.36, 0.1, { seg: 18 }).use(M.marble, WHITE).box(o.x, 7.42, 0.07, 2.6, 0.18, 0.3, { bevel: 0.02 })
  })
}
/** Lower ranges on both sides of the Senate house, closing the porticoes. */
function flanks(g, level) {
  const fine = level === 0, seg = fine ? 14 : 6
  for (const s of [-1, 1]) {
    const a = s > 0 ? HW : -X, b = s > 0 ? X : -HW, c = (a + b) / 2, d = s > 0 ? X - 3 : -X + 3, h = 9.6
    g.use(M.bands, 0xf4eadb)
    wallOn(g, 'x', 1, a, b, E, -0.2, h + 0.2, 0.8, [{ x: s * 18, y: 5.6, w: 1.4, h: 1.5, arch: 1, back: false, depth: 0.45, mat: [M.window, 0xffffff] }], { seg, caps: false })
    wallOn(g, 'x', -1, a, b, -41.6, -1.8, h + 1.8, 0.8, [{ x: c, y: 4.6, w: 1.6, h: 2, arch: 1, back: false, depth: 0.45, mat: [M.window, 0xffffff] }, { x: c - 3.4, y: 4.6, w: 1.6, h: 2, arch: 1, back: false, depth: 0.45, mat: [M.brick, 0xead9c8] }], { seg, caps: false })
    wallOn(g, 'z', s, -41.6, E, s * X, -1.8, h + 1.8, 0.8, [{ x: -37.3, y: 4.6, w: 1.6, h: 2, arch: 1, back: false, depth: 0.45, mat: [M.window, 0xffffff] }], { seg, caps: false })
    hipped(g, c, h + 0.05, (E - 41.6) / 2, b - a, E + 41.6, 2.4, { relief: fine ? 1 : 0, o: 0.3 })
    g.use(M.marble, 0xdcd1be).sweep(P.prof('cornice', 0.42, 0.32), [[a, E], [b, E], [b, -41.6], [a, -41.6]], { y: h - 0.38, closed: true })
    if (fine) onWall(g, 'x', 1, d, E, () => {
      g.use(M.marble, 0xe2d8c6).box(0, Q.floor, 0.02, 5.0, 2.2, 0.05, { skip: 'back' })
      g.use(M.planks, 0x9f876d).box(0, Q.floor, 0.06, 1.7, 2.7, 0.06, { bevel: 0.01 }).use(M.marble, WHITE).box(0, 2.86, 0.09, 2.4, 0.32, 0.22, { bevel: 0.02 })
      for (const q of [-1, 1]) g.box(q * 1.0, Q.floor, 0.07, 0.28, 2.7, 0.18, { bevel: 0.015 })
    })
  }
}

// ------------------------------------------------------------------ paving
function paving(g, level) {
  const x1 = X - Q.depth - Q.edge, z0 = -34, z1 = W - Q.depth - Q.edge, N = noise2(4), r = random(9)
  const skip = (x, z) => (abs(x - COL[0]) < J.half - 0.9 && abs(z - COL[1]) < J.half - 0.9) || (abs(x) < 8.6 && z < -28.5)
  if (level) { g.use(M.marblefloor, 0xd0c6b4).quad([-x1, -0.004, z1], [x1, -0.004, z1], [x1, -0.004, z0], [-x1, -0.004, z0]); return }
  g.use(M.dirt, 0x7d705f).quad([-x1, -0.03, z1], [x1, -0.03, z1], [x1, -0.03, z0], [-x1, -0.03, z0])
  // grid of grey bands with slabs between them
  const P0 = 6.88, nz = Math.round((z1 - z0) / P0), dz = (z1 - z0) / nz
  for (let i = 0; i < 6; i++) for (let j = 0; j < nz; j++) {
    const a = -x1 + (i * 2 * x1) / 6, b = -x1 + ((i + 1) * 2 * x1) / 6, c = z0 + j * dz, d = c + dz, w = 0.62
    const slab = (p, q, s, t, mat, tint) => {
      const x = (p + q) / 2, z = (s + t) / 2
      if (skip(x, z)) return
      const k = 0.9 + 0.2 * N(x * 0.12, z * 0.12), dy = r() < 0.08 ? -0.022 * r() : (r() - 0.5) * 0.004, e = 0.004, tilt = (r() - 0.5) * 0.008
      if (r() < 0.012) {
        // Lost slab: mortar bed, and what is left of the slab with a broken edge.
        g.use(M.gravel, 0xf0e6d4).quad([p, -0.02, t], [q, -0.02, t], [q, -0.02, s], [p, -0.02, s])
        g.use(mat, vary(r, tint, 0.07, 0.03), k), brokenSlab(g, r, p + e, q - e, s + e, t - e, dy, -0.02)
        return
      }
      g.use(mat, vary(r, tint, 0.07, 0.03), k).quad([p + e, dy, t - e], [q - e, dy + tilt, t - e], [q - e, dy + tilt, s + e], [p + e, dy, s + e])
    }
    for (let k = 0; k < 4; k++) slab(lerp(a, b, k / 4), lerp(a, b, (k + 1) / 4), c, c + w, M.proconnesian, 0xb9b4a9)
    for (let k = 0; k < 4; k++) slab(a, a + w, lerp(c + w, d, k / 4), lerp(c + w, d, (k + 1) / 4), M.proconnesian, 0xb9b4a9)
    for (let u = 0; u < 5; u++) {
      const s = lerp(c + w, d, u / 5), t = lerp(c + w, d, (u + 1) / 5), off = u % 2 ? 0.5 : 0
      let p = a + w
      for (let k = 0; k < 5 && p < b - 0.02; k++) { const q = Math.min(b, a + w + ((b - a - w) * (k + 1 - off + (r() - 0.5) * 0.3)) / 4); if (b - q < 0.35) { slab(p, b, s, t, M.marblefloor, 0xdcd2c0); break } if (q - p > 0.1) slab(p, q, s, t, r() < 0.85 ? M.marblefloor : M.marble, 0xdcd2c0), (p = q) }
    }
  }
}

export default function build(m) {
  // porticoes
  const spec = [['side', side.L], ['end', end.L]]
  for (const [n, L] of spec) for (const [k, kind, seed] of [['wall1', 'wall', 3], ['wall2', 'wall', 8], ['door', 'door', 12], ['open', 'open', 17]]) m.proto(`${n}-${k}`, [{ far: 26, build: bay(kind, L, seed, 0) }, { far: 130, build: bay(kind, L, seed, 1) }, { far: 1e9, build: bay(kind, L, seed, 2) }], { shadow: 1 })
  const r = random(14), name = (list, i) => { const k = kindOf(list, i); return k === 'wall' ? 'wall' + (1 + r.int(2)) : k }
  for (let i = 0; i < side.n; i++) {
    m.instance('side-' + name(openN, i), -X, 0, E + i * side.L, -PI / 2) // −X side: X runs to +z
    m.instance('side-' + name(openS, i), X, 0, E + (i + 1) * side.L, PI / 2)
  }
  for (let i = 0; i < end.n; i++) m.instance('end-' + name(openW, i), -X + Q.depth + i * end.L, 0, W)
  m.proto('corner', [{ far: 40, build: corner(0) }, { far: 1e9, build: corner(1) }], { shadow: 1 })
  m.instance('corner', X, 0, W), m.instance('corner', -X, 0, W, -PI / 2)
  P.column(m, 'portico-column', { h: Q.col, r: 0.27, shaft: M.proconnesian, kind: 'ionic', stone: M.marble, impost: 0.22 })
  P.column(m, 'portico-green', { h: Q.col, r: 0.27, shaft: M.verde, kind: 'ionic', stone: M.marble, impost: 0.22 })
  for (const n of ['portico-column', 'portico-green']) m.protos.get(n).lods[2].far = 420
  for (let i = 1; i < side.n; i++) for (const s of [-1, 1]) { const near = (s > 0 ? openS : openN), k = i >= near[0] && i <= near[2] + 1; m.instance(k ? 'portico-green' : 'portico-column', s * (X - Q.depth), Q.floor, E + i * side.L, r() * 6) }
  for (let i = 1; i < end.n; i++) m.instance(i >= openW[0] && i <= openW[2] + 1 ? 'portico-green' : 'portico-column', -X + Q.depth + i * end.L, Q.floor, W - Q.depth, r() * 6)

  lods(m, 'senate', [[70, (g) => senate(g, 0)], [300, (g) => senate(g, 1)], [1e9, (g) => {
    g.use(M.marble, 0xe0d6c4).box(0, 0, (SZ - 41.7) / 2, HW * 2, H, SZ + 41.7, { skip: 'bottom' }), gable(g, 0, H + 0.1, (SZ - 41.7) / 2, HW * 2, SZ + 41.7, 4.7, { relief: 0, o: 0.3, ends: [M.brick, 0xfaeadc] })
    g.box(0, FL + 9.4, -31, 18, 1.9, 6), gable(g, 0, FL + 11.3, -31, 18, 6, 2.6, { relief: 0, ends: [M.marble, 0xe0d6c4] })
    for (const x of [-7.8, -2.6, 2.6, 7.8]) g.use(M.marble, 0xe0d6c4).box(x, 0, -28.6, 1.3, 10.2, 1.3, { skip: 'top bottom' })
  }]])
  lods(m, 'flanks', [[60, (g) => flanks(g, 0)], [480, (g) => flanks(g, 1)], [1e9, (g) => {
    for (const s of [-1, 1]) { const w = X - HW, x = s * (HW + w / 2), z = (E - 41.6) / 2, d = E + 41.6; g.use(M.bands, 0xf4eadb).box(x, -1.8, z, w, 11.4, d, { skip: 'bottom' }), hipped(g, x, 9.65, z, w, d, 2.4, { relief: 0, o: 0.3 }) }
  }]])
  P.column(m, 'senate-column', { h: 9.4, r: 0.62, shaft: M.marble, tint: 0xf4eee2, kind: 'fine', stone: M.marble })
  m.protos.get('senate-column').lods[2].far = 600
  for (const x of [-8.28, -2.75, 2.75, 8.28]) m.instance('senate-column', x, FL, -28.65)
  for (const s of [-1, 1]) m.instance('senate-column', s * 8.28, FL, -31.6)

  // Faded painting over the marble of the back walls: framed fields, garlands and a frieze.
  {
    const A = new Local(m, 'augpaint'), iz = Q.wall + 0.004, places = []
    const openings = (list, n, L, turn) => list.map((i) => (turn ? n - 1 - i : i) * L + L / 2).map((c) => ({ a: c - 1.5, b: c + 1.5, y: 0, h: 5.1 }))
    const walls = [[-X + iz, E + side.n * side.L, PI / 2, side, openings(openN, side.n, side.L, true)], [X - iz, E, -PI / 2, side, openings(openS, side.n, side.L, false)], [X - Q.depth, W - iz, PI, end, openings(openW, end.n, end.L, true)]]
    m.part('paintings', { far: 70, shadow: false }, (g) => walls.forEach(([x, z, yaw, s, doors], i) => g.at(x, Q.floor, z, yaw, () => places.push(wallFields(m, g, s.n * s.L, 6.3, { dado: false, y0: 2.95, gap: 0.42, bay: s.L, doors, seed: i + 2, pics: ['wreath', 'urn', 'peacock', 'basket', 'wreath', 'goose'] })))))
    walls.forEach(([x, z, yaw], i) => hang(A.sub('w' + i, x, Q.floor, z, yaw), places[i]))
  }

  lods(m, 'paving', [[120, (g) => paving(g, 0)], [1e9, (g) => paving(g, 1)]], { shadow: false })
  justinian(m, ...COL)

  // statues
  const shaft = (R, h, mat, tint) => (g, y, level) => { g.use(mat, tint).lathe([[R * 1.5, y], [R * 1.5, y + 0.14], [R * 1.25, y + 0.22], [R * 1.3, y + 0.32], [R * 1.05, y + 0.4], [R * 0.88, y + h - 0.06], [R, y + h]], { seg: level ? 9 : 28 }); g.at(0, y + h, 0, 0, () => P.capital(g, R * 0.9, R * 2.6, 'corinthian', M.marble, Math.min(2, level))); return y + h + R * 2.6 }
  statue(m, 'aug-helena', 'helena', { mat: M.bronze, tint: 0xd9c196, size: 1.55, base: [1.5, 1.5, 1.5], column: shaft(0.42, 6.2, M.porphyry, 0xffffff), inscription: ['ΑΥΓΟΥΣΤΑ', 'ΕΛΕΝΗ'], far: 900 })
  statue(m, 'aug-eudoxia', 'matron', { mat: M.bronze, tint: 0xe2d8c2, size: 1.45, base: [1.5, 1.5, 1.9], column: shaft(0.42, 5.4, M.porphyry, 0xf4eaea), inscription: ['DN AELIAE EVDOXIAE', 'SEMPER AVGVSTAE'], far: 900 })
  statue(m, 'aug-god', 'herakles', { mat: M.bronze, tint: 0xc8b48a, size: 1.75, base: [1.6, 1.6, 1.5], far: 600 })
  statue(m, 'aug-lady', 'matron', { mat: M.marble, tint: 0xe6dcc8, size: 1.7, base: [1.4, 1.4, 1.5], far: 600 })
  statue(m, 'aug-emperor', 'emperor', { mat: M.bronze, tint: 0xd8bf92, size: 1.4, base: [1.1, 1.1, 1.8], far: 600 })
  statue(m, 'aug-senator', 'senator', { mat: M.marble, tint: 0xe6dcc8, size: 1.25, base: [1.0, 1.0, 1.5], far: 600 })
  m.instance('aug-helena', 7.5, 0, 14, PI / 2).instance('aug-eudoxia', -9.5, 0, -15, 0).instance('aug-god', -11.6, 0, -25.4).instance('aug-lady', 11.6, 0, -25.4)
  for (const [n, x, z, yaw] of [['aug-emperor', 17.6, 26, -PI / 2], ['aug-senator', 17.6, 33.5, -PI / 2], ['aug-senator', -17.6, 9, PI / 2], ['aug-emperor', -17.6, 17, PI / 2], ['aug-senator', 17.6, 3, -PI / 2]]) m.instance(n, x, 0, z, yaw)
  for (const [n, s, z] of [['aug-senator', -1, 24.3], ['aug-senator', 1, 9.3], ['aug-emperor', -1, -20.3]]) m.instance(n, s * (X - 1.7), Q.floor, z, (-s * PI) / 2, { scale: 0.9 })

  props(m)
  for (const [n, x, z, yaw] of [['bench', -24.8, 5, PI / 2], ['bench', 24.8, 18, PI / 2], ['bench', 24.8, 30, PI / 2], ['jar', 25.1, 21.5, 0], ['jar', 25.0, 22.1, 2], ['jar', 24.6, 21.8, 1]]) m.instance(n, x, Q.floor, z, yaw)
  tufts(m, 'tuft', { h: 0.16, seed: 4, mat: M.drygrass, tint: 0xf4ecc8, n: 14 })
  const N = noise2(12), x1 = X - Q.depth - Q.edge
  for (let i = 0; i < 260; i++) { const u = r(), s = r() < 0.5 ? -1 : 1, [x, z] = u < 0.7 ? [s * (x1 - r() * 0.12), lerp(-26, 40, r())] : [lerp(-x1, x1, r()), 40.6 - r() * 0.1]; if (N(x * 0.2, z * 0.09) > 0.5) m.instance('tuft', x, -0.01, z, r() * 6, { scale: r.range(0.4, 1.1) }) }
  for (const [n, p] of m.protos) if (!p.instances.length) m.protos.delete(n)

  // colliders
  m.collide((g) => {
    g.quad([-x1 - 0.1, 0, 41], [x1 + 0.1, 0, 41], [x1 + 0.1, 0, -34], [-x1 - 0.1, 0, -34])
    for (let i = 0; i < side.n; i++) g.at(-X, 0, E + i * side.L, -PI / 2, () => bayCollider(g, kindOf(openN, i), side.L)), g.at(X, 0, E + (i + 1) * side.L, PI / 2, () => bayCollider(g, kindOf(openS, i), side.L))
    for (let i = 0; i < end.n; i++) g.at(-X + Q.depth + i * end.L, 0, W, 0, () => bayCollider(g, kindOf(openW, i), end.L))
    const b = (x0, x2, z0, z2, y0, y1) => g.box((x0 + x2) / 2, y0, (z0 + z2) / 2, x2 - x0, y1 - y0, z2 - z0)
    for (const s of [-1, 1]) {
      const B = (p, q, ...o) => (s > 0 ? b(p, q, ...o) : b(-q, -p, ...o)), d = X - Q.depth
      g.quad(...(s > 0 ? [[d - 0.5, Q.floor, W], [X, Q.floor, W], [X, Q.floor, W - Q.depth - 0.5], [d - 0.5, Q.floor, W - Q.depth - 0.5]] : [[-X, Q.floor, W], [-d + 0.5, Q.floor, W], [-d + 0.5, Q.floor, W - Q.depth - 0.5], [-X, Q.floor, W - Q.depth - 0.5]]))
      B(d, X, W - Q.wall, W, -1, 6), B(X - Q.wall, X, W - Q.depth, W, -1, 6), B(d - 0.45, d + 0.95, W - Q.depth - 0.45, W - Q.depth + 0.95, 0, 6)
      B(HW, X, -42, E, -2, 9), B(9.3 - 0.0, 10.2, SZ, -26.4, 0, 1)
    }
    b(-HW, HW, -42, SZ, -2, 9)
    g.quad([-9.3, 0, -26.2], [9.3, 0, -26.2], [9.3, FL, -27.9], [-9.3, FL, -27.9]).quad([-9.3, FL, -27.9], [9.3, FL, -27.9], [9.3, FL, SZ], [-9.3, FL, SZ])
  })
  m.volume([-27, -0.8, -34.6], [27, 9.2, 47], 1.2)

  m.zone('Augustaion', [[-27, -42], [27, -42], [27, 47], [-27, 47]])
  m.stop('square', { title: 'The Augustaion', x: 15, y: 0, z: 29, yaw: -0.5, pitch: 0.24, note: 'A closed marble square between Hagia Sophia, the palace gate and the end of the main street. By this time it served mostly as the forecourt of the church.' })
  m.stop('column', { title: 'Column of Justinian', x: 4, y: 0, z: 20, yaw: PI + 0.8, pitch: 0.62, note: 'A masonry column cased in bronze, put up in 543. The rider wore a crown of peacock feathers and held the globe; his right hand was raised towards the east. With the statue it stood some seventy metres high.' })
  m.stop('senate', { title: 'The Senate house', x: 0, y: 0, z: -12, yaw: 0, pitch: 0.16, note: 'Rebuilt by Justinian after the fire of 532. Procopius mentions six white marble columns in front. The rest of the building shown here is conjecture.' })
  m.stop('chalke-side', { title: 'Way to the Chalke', x: 19, y: 0, z: -12, yaw: PI / 2, pitch: 0.05, note: 'Three arches in the south portico led towards the Chalke, the bronze gate of the Great Palace.' })
}
