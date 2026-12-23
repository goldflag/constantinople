// Pieces of the wharf on the Golden Horn: bays of 12 m with a water front of ashlar, of piles and planks, or of a timber crib filled with
// stones, and the landing stages (skalai). Bay frame: x along the front, +Z out over the water, z = 0 the edge, y = 0 the top of the deck.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, max, random, sin } from '../../kit/geom.js'
import { BEAM, WOOD } from '../fabric/parts.js'
import { weather, bandRows, face } from './masonry.js'
import { wallFace } from './quays.js'
import { log } from '../forums/timber.js'

export const BAY = 12, DECK = 6.1, TOP = 1.6 // length of a bay, depth of its deck, height above the sea
const X = BAY / 2, BED = -4.4
const PILE = [0x9a876f, 0x8b7860, 0xa8957c, 0x7d6b56]
/** Pile from the bed to y1: dark and weedy between wind and water. */
function pile(g, x, z, r, y1, L, tint) {
  const seg = [9, 5, 4][L], y0 = BED - 0.6 // driven into the bed
  if (L > 1) return g.use(M.timber, 0x8a7862, 0.8).box(x, y0, z, r * 1.8, y1 - y0, r * 1.8, { skip: 'bottom' })
  g.use(M.timber, 0x54513c, 0.62).lathe([[r * 1.02, y0], [r * 1.02, -TOP + 0.22]], { x, z, seg })
  g.use(M.timber, tint, 0.86).lathe([[r, -TOP + 0.22], [r * 0.95, y1 - 0.04], [r * 0.7, y1], [0, y1 + 0.01]], { x, z, seg, crease: 0.9 })
}
const planks = (g, L, z0, z1, seed, tint = 1) => {
  if (L) return g.use(M.planks, 0xaa9880, 0.95 * tint).poly([[-X, 0, z1], [X, 0, z1], [X, 0, z0], [-X, 0, z0]], [[0, 0], [BAY, 0], [BAY, z1 - z0], [0, z1 - z0]])
  const r = random(seed), n = 43, q = BAY / n
  for (let i = 0; i < n; i++) {
    const a = -X + i * q, b = a + q - 0.018, y = (r() - 0.5) * 0.014, e = z1 + (r() - 0.5) * 0.1, u = r() * 9, v = r() * 9, t = (r() - 0.5) * 0.01, w = q
    g.use(M.planks, r.pick([0xb8a68c, 0xa8967c, 0xc4b298, 0x9c8a72, 0xb09c80]), (0.82 + r() * 0.24) * tint)
    g.poly([[a, y, e], [b, y + t, e], [b, y + t, z0], [a, y, z0]], [[u, v], [u + w, v], [u + w, v + z1 - z0], [u, v + z1 - z0]])
    g.poly([[a, y - 0.07, e], [b, y - 0.07, e], [b, y + t, e], [a, y, e]], [[u, v], [u + w, v], [u + w, v + 0.07], [u, v + 0.07]])
    // The joint beside it
    g.quad([b, y + t, e], [b, y - 0.05, e], [b, y - 0.05, z0], [b, y + t, z0])
  }
}
/** Dark back of the space below a deck. */
const behind = (g, z) => g.use(M.timber, 0x4a4034, 0.5, 0.35).quad([-X, BED, z], [X, BED, z], [X, -0.08, z], [-X, -0.08, z])
const cheeks = (g, L, mat, tint, z0 = -DECK) => { if (L < 2) for (const s of [-1, 1]) { const q = [[s * X, BED, z0], [s * X, BED, 0], [s * X, -0.02, 0], [s * X, -0.02, z0]]; g.use(mat, tint, 0.75).quad(...(s > 0 ? q.reverse() : q)) } }

const timber = (seed) => (g, L) => {
  const r = random(seed)
  planks(g, L, -DECK, 0.12, seed)
  if (L < 2) behind(g, -4.6)
  g.use(M.timber, 0x8f7c64, 0.85)
  if (L > 1) g.quad([-X, -0.45, 0.12], [X, -0.45, 0.12], [X, 0, 0.12], [-X, 0, 0.12])
  else {
    // Waling along the piles, cross beams, a kerb of rough logs
    g.box(0, -0.42, 0.02, BAY, 0.3, 0.26, { bevel: L ? 0 : 0.02 }).box(0, -1.5, 0.2, BAY, 0.2, 0.18, { bevel: L ? 0 : 0.015 })
    if (!L) for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; g.use(M.timber, r.pick(PILE), 0.72).box(x, -0.3, -2.2, 0.24, 0.22, 4.8) }
    for (const [a, b] of [[-5.9, -3.4], [-2.5, 1.9], [2.7, 5.9]]) g.use(M.timber, r.pick(BEAM), 0.72).at(a, 0.1, -0.12, 0, () => log(g, 0, 0, 0, 0.115, b - a, { seg: L ? 5 : 9 }), { roll: -PI / 2 })
  }
  for (let i = 0; i < 4; i++) {
    const x = -4.5 + i * 3 + (r() - 0.5) * 0.3, high = i % 2 === seed % 2
    if (L > 1 && !high) continue
    pile(g, x, 0.27, 0.17 + r() * 0.03, high ? 0.9 + r() * 0.25 : 0.06, L, r.pick(PILE))
    if (!L) pile(g, x + 0.2, -2.6, 0.16, -0.3, 1, 0x6a5c49)
    if (high && !L) { g.use(M.reed, 0xb99d6c); for (let k = 0; k < 3; k++) g.tube(Array.from({ length: 12 }, (_, j) => [x + 0.2 * cos((j * PI) / 6), 0.42 + k * 0.05, 0.27 + 0.2 * sin((j * PI) / 6)]), 0.024, { seg: 4, closed: true }) }
  }
}
const stone = (seed, { steps = false } = {}) => (g, L) => {
  const r = random(seed * 7)
  g.at(0, -TOP, 0, 0, () => wallFace(g, [-X, 0], [X, 0], 0, 1, BED + TOP, TOP, L, seed))
  g.use(M.paving, 0xcfc6b6, 0.94).quad([-X, -0.006, -0.8], [X, -0.006, -0.8], [X, -0.006, -DECK], [-X, -0.006, -DECK])
  cheeks(g, L, M.rubble, 0xcfc4b2)
  if (L > 1) return
  // Column shafts laid through the face, fenders, rings
  const b = L ? 0 : 0.02
  if (seed % 2) for (const x of [-3.9, -1.1, 3.6]) g.use(M.marble, 0xcdc5b6, 0.9).at(x, -0.98, 0, 0, () => g.lathe([[0.27, -0.3], [0.27, 0.16], [0.22, 0.2], [0, 0.2]], { seg: L ? 8 : 20 }), { pitch: PI / 2 })
  else g.use(M.marble, 0xdcd5c8, 0.95).box(1.2, -1.0, 0.03, 1.7, 0.46, 0.2, { bevel: b, skip: 'back' }).use(M.proconnesian, 0xd4cdc0, 0.95).box(-3.4, -0.95, 0.02, 1.2, 0.5, 0.16, { bevel: b, skip: 'back' })
  for (const x of [-5.1, 0.1, 5.1]) pile(g, x + (r() - 0.5) * 0.4, 0.24, 0.14, -0.06 + r() * 0.3, L, r.pick(PILE))
  if (steps) { const n = 8; for (let i = 0; i < n; i++) g.use(M.limestone, 0xd3c9b9, lerp(1, 0.66, i / n)).box(-2.6 + i * 0.38, BED, 0.8, 0.4, -BED - 0.22 * (i + 1), 1.6, { bevel: b, skip: 'bottom' }); g.use(M.limestone, 0xb0a794, 0.7).box(1.25, BED, 0.8, 1.7, -BED - 0.22 * (n + 1), 1.6, { bevel: b, skip: 'bottom' }) }
}
const crib = (seed) => (g, L) => {
  const r = random(seed * 11)
  if (L > 1) { g.use(M.timber, 0x867359, 0.8).quad([-X, BED, 0], [X, BED, 0], [X, 0, 0], [-X, 0, 0]); return g.use(M.gravel, 0xcbbfa9).quad([-X, 0, 0], [X, 0, 0], [X, 0, -DECK], [-X, 0, -DECK]) }
  // Logs laid on each other, their cross ties showing as round ends; stones between them
  g.use(M.rubble, 0xb7ab97, 0.55, 0.5).quad([-X, BED, -0.12], [X, BED, -0.12], [X, -0.05, -0.12], [-X, -0.05, -0.12])
  for (let j = 0; j < 9; j++) {
    const y = -0.17 - j * 0.31, wet = y < -TOP + 0.25
    for (const [a, c] of j % 2 ? [[-X, 1.2], [1.2, X]] : [[-X, -2], [-2, X]]) g.use(M.timber, wet ? 0x5c5641 : r.pick(PILE), wet ? 0.66 : 0.92).at(a, y, 0, 0, () => log(g, 0, 0, 0, 0.155, c - a, { seg: L ? 5 : 9, cap: false }), { roll: -PI / 2 })
    if (j % 2 === 0 && !L && !wet) for (const x of [-4.4, -1.4, 1.6, 4.6]) g.use(M.timber, 0xb49c7e, 0.8).at(x, y + 0.155, -0.4, 0, () => log(g, 0, 0, 0, 0.13, 0.75 + r() * 0.1, { seg: 9 }), { pitch: PI / 2 })
  }
  for (let i = 0; i < 4; i++) pile(g, -4.6 + i * 3.05, 0.3, 0.15, i % 2 ? 0.06 : 0.75 + r() * 0.2, L, r.pick(PILE))
  g.use(M.gravel, 0xc6baa4, 0.96).quad([-X, -0.012, -0.05], [X, -0.012, -0.05], [X, -0.012, -DECK], [-X, -0.012, -DECK])
  // A path of planks thrown over the fill
  if (!L) for (let i = 0; i < 9; i++) g.use(M.planks, r.pick(WOOD), 0.85 + r() * 0.2).box(-5.3 + i * 1.33, -0.01, -1.6 + (r() - 0.5) * 0.4, 1.3, 0.05, 0.3 + r() * 0.05, { skip: 'bottom' }).box(-5.3 + i * 1.33 + 0.2, -0.01, -1.25 + (r() - 0.5) * 0.3, 1.3, 0.045, 0.28, { skip: 'bottom' })
  cheeks(g, L, M.rubble, 0xb7ab97)
}
export const FRONTS = { timber: ['wf-t0', 'wf-t1'], stone: ['wf-s0', 'wf-s1'], steps: ['wf-sw'], crib: ['wf-c0'] }

/** Landing stage: w wide, len long, on piles; T: a cross piece at its head. Origin on the edge of the wharf, +Z outwards, y = 0 the top. */
const skala = ({ w, len, head = 0, root = 0, seed }) => (g, L) => {
  const r = random(seed), W = w / 2
  if (L > 1) { g.use(M.planks, 0xa28f76, 0.95).box(0, -0.35, len / 2, w, 0.35, len, { skip: 'bottom' }); if (head) g.box(0, -0.35, len - 2.2, head, 0.34, 4.4, { skip: 'bottom' }); for (let z = 4; z < len; z += 7) for (const s of [-1, 1]) g.use(M.timber, 0x7d6c57, 0.8).box(s * W, BED - 1, z, 0.3, 5.2, 0.3, { skip: 'bottom' }); return }
  const rows = []
  for (let z = root + 0.7; z < len + 0.2; z += 3.1) rows.push(z)
  for (const [i, z] of rows.entries()) {
    const wide = head && z > len - 4.6 ? head / 2 : W
    for (const x of wide > W ? [-wide, -W, W, wide] : [-W, W]) { const high = (i + (x > 0 ? 1 : 0)) % 3 === 0; g.at(0, 0, 0, () => pile(g, x + (x > 0 ? -0.06 : 0.06), z, 0.165, high ? 0.95 : -0.02, L, r.pick(PILE))) }
    g.use(M.timber, 0x92806a, 0.8).box(0, -0.44, z, wide * 2 + 0.35, 0.24, 0.22, { bevel: L ? 0 : 0.02 })
    if (!L) for (const s of [-1, 1]) g.tube([[s * (wide - 0.1), -2.6, z + 0.06], [-s * (wide - 0.1), -0.45, z + 0.06]], 0.06, { seg: 5 })
  }
  g.use(M.timber, 0x8d7a63, 0.75); for (const x of w > 4 ? [-W + 0.3, -W / 3, W / 3, W - 0.3] : [-W + 0.3, 0, W - 0.3]) g.box(x, -0.21, (len + root) / 2, 0.18, 0.15, len - root, { bevel: 0 })
  // Boards across the stage, grain along the board
  const lay = (z0, z1, hw) => {
    if (L) return g.use(M.planks, 0xaa9880).poly([[-hw, 0, z1], [hw, 0, z1], [hw, 0, z0], [-hw, 0, z0]], [[z1, 0], [z1, 2 * hw], [z0, 2 * hw], [z0, 0]]).quad([-hw, -0.1, z1], [hw, -0.1, z1], [hw, 0, z1], [-hw, 0, z1])
    const n = Math.round((z1 - z0) / 0.29), q = (z1 - z0) / n
    for (let i = 0; i < n; i++) {
      const a = z0 + i * q, b = a + q - 0.02, x0 = -hw - r() * 0.13, x1 = hw + r() * 0.13, y = (r() - 0.5) * 0.014, t = (r() - 0.5) * 0.01, u = r() * 9, v = r() * 9, l = x1 - x0
      g.use(M.planks, r.pick([0xb8a68c, 0xa8967c, 0xc4b298, 0x9c8a72, 0xb09c80]), 0.82 + r() * 0.24)
      g.poly([[x0, y, b], [x1, y + t, b], [x1, y + t, a], [x0, y, a]], [[u, v], [u, v + l], [u + q, v + l], [u + q, v]])
      g.quad([x0, y - 0.06, b], [x1, y - 0.06, b], [x1, y + t, b], [x0, y, b])
      if (i === n - 1 || r() < 0.5) continue
      g.quad([x1, y - 0.06, b], [x1, y - 0.06, a], [x1, y + t, a], [x1, y + t, b]).quad([x0, y - 0.06, a], [x0, y - 0.06, b], [x0, y, b], [x0, y, a])
    }
  }
  if (root) { g.at(0, -TOP, 0, 0, () => { for (const s of [-1, 1]) wallFace(g, [s * W, s > 0 ? 0 : root], [s * W, s > 0 ? root : 0], s, 0, BED + TOP - 1, TOP, max(L, 1), seed + s); wallFace(g, [W, root], [-W, root], 0, 1, BED + TOP - 1, TOP, max(L, 1), seed + 5) }); g.use(M.paving, 0xcfc6b6, 0.94).quad([-W, -0.004, root], [W, -0.004, root], [W, -0.004, -0.4], [-W, -0.004, -0.4]) }
  if (head) { lay(root, len - 4.4, W); g.at(0, 0.004, 0, 0, () => lay(len - 4.4, len, head / 2)); g.use(M.timber, 0x8d7a63, 0.75).box(0, -0.21, len - 0.4, head, 0.15, 0.2).box(0, -0.21, len - 4.0, head, 0.15, 0.2) } else lay(root, len, W)
  // Kerb logs and a coil of rope
  if (!L) { for (const s of [-1, 1]) for (let z = root + 1; z < len - (head ? 6 : 2.5); z += 5.4) g.use(M.timber, r.pick(BEAM), 0.72).at(s * (W - 0.12), 0.09, z, 0, () => log(g, 0, 0, 0, 0.09, 3.6 + r() * 0.6, { seg: 7 }), { pitch: PI / 2 }); g.use(M.reed, 0xb79a68, 0.9); for (let i = 0; i < 4; i++) g.tube(Array.from({ length: 16 }, (_, k) => [W - 0.75 + cos((k * PI) / 8) * 0.34, 0.05 + i * 0.055, len - 1.2 + sin((k * PI) / 8) * 0.34]), 0.03, { seg: 5, closed: true }) }
}
/** Widths and lengths of the landing stages. */
export const SKALAI = { 'skala-big': { w: 5, len: 30, head: 10, root: 4, seed: 4 }, 'skala-mid': { w: 4, len: 26, root: 0, seed: 9 }, 'skala-low': { w: 3.2, len: 21, root: 0, seed: 15 } }

export function wharfProtos(m) {
  const add = (name, build, far = [40, 150, 1e9]) => m.proto(name, far.map((f, L) => ({ far: f, build: (g) => build(g, L) })), { shadow: 1 })
  add('wf-t0', timber(2)); add('wf-t1', timber(5)); add('wf-s0', stone(3)); add('wf-s1', stone(8)); add('wf-sw', stone(5, { steps: true })); add('wf-c0', crib(3))
  skalaProtos(m)
}
export function skalaProtos(m) { for (const [k, o] of Object.entries(SKALAI)) m.proto(k, [55, 220, 1e9].map((far, L) => ({ far, build: (g) => skala(o)(g, L) })), { shadow: 1 }) }
/** Walking surface of a landing stage whose root lies at p, pointing along n; y = its top. */
export function skalaFloor(m, name, p, n, y, k = 1) {
  const { w, len, head } = SKALAI[name], W = w / 2, v = (u, d) => [p[0] + n[0] * d * k - n[1] * u, y, p[1] + n[1] * d * k + n[0] * u]
  m.collide((g) => { g.quad(v(-W, -0.6), v(-W, len), v(W, len), v(W, -0.6)); if (head) g.quad(v(-head / 2, len - 4.4), v(-head / 2, len), v(head / 2, len), v(head / 2, len - 4.4)) })
}
