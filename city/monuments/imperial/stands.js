// What the circus factions and the men of the track left in the arena: two timber boxes with canopies opposite the emperor for the
// demarchs of the Blues and Greens, with their organs, boards and cloths on the stone seats, tablets with acclamations, and gear for
// watering and raking the sand.
//
// Sources: De Ceremoniis I.68–73 (the Blues to the emperor's right, the Greens to his left, each with an organ); the acclamation
// "victory to the fortune of the Blues / Greens" stands on many seats and walls of theatres and circuses (A. Cameron, Circus Factions,
// 1976). Form and size of the boxes are conjecture; the lower register of the Theodosian obelisk base shows dancers and organs there.
import { M } from '../../kit/materials.js'
import { PI, cos, lerp, random, round, sin } from '../../kit/geom.js'
import { HEM, cushion, organ, settle, standard } from '../palace/court.js'
import { mixHex, shade } from '../palace/lib.js'
import { inscribe } from '../palace/letters.js'
import { S } from './cavea.js'
import { K } from './kathisma.js'
import { trackHeight } from './arena.js'
import { WHITE, vary } from './stone.js'

const TAU = 2 * PI, BLUES = 0x2c5590, GREENS = 0x35704a, CREAM = 0xe6dac0
/** Frame of a tribune: x along the stand, z = 0 at the front of the podium walk and +z outwards, y = 0 on that walk. */
function tribune(g, lod, color) {
  const X = 3.35, D = 3.9, F = 1.72, H = 2.55, r = random(8), b = lod ? 0 : 0.012, wood = 0xb08a62
  const post = (x, z, y0, y1, w = 0.14) => g.use(M.timber, vary(r, wood)).box(x, y0, z, w, y1 - y0, w, { bevel: b })
  for (const x of [-X, -X / 3, X / 3, X]) { post(x, 0.12, 0, F + H), post(x, D, F - 0.12, F + H - 0.25); if (!lod) g.use(M.timber, wood).tube([[x, 0.35, 0.2], [x, F - 0.2, 1.1]], 0.05, { seg: 6 }) }
  // floor of boards on joists, its front edge
  g.use(M.timber, shade(wood, 0.9)).box(0, F - 0.3, 0.12, 2 * X + 0.3, 0.22, 0.16, { bevel: b }).box(0, F - 0.28, D - 0.1, 2 * X + 0.3, 0.2, 0.14)
  if (lod) g.use(M.planks, 0xb59674).box(0, F - 0.08, D / 2 + 0.05, 2 * X + 0.2, 0.08, D)
  else for (let i = 0; i < 16; i++) g.use(M.planks, vary(r, 0xb59674, 0.12)).box(0, F - 0.07 + r.range(-0.004, 0.004), 0.06 + ((i + 0.5) * D) / 16, 2 * X + 0.2 + r.range(-0.05, 0.05), 0.06, D / 16 - 0.012, { bevel: 0.006 })
  // front: rail, and cloth in the colour of the faction with a gold border and a wreath
  g.use(M.timber, wood).box(0, F + 0.92, 0.12, 2 * X + 0.2, 0.09, 0.13, { bevel: b })
  const front = (u, v) => [lerp(X, -X, u), F + 0.98 - v * 1.2, 0.02 - 0.03 * sin(u * 44) * v - 0.02 * v]
  const n = lod ? 14 : 54
  g.use(M.cloth, color).surf(n, 2, (u, v) => front(u, v * 0.84), { flip: true }).use(M.cloth, HEM).surf(n, 1, (u, v) => front(u, 0.84 + v * 0.07), { flip: true }).use(M.cloth, shade(color, 0.8)).surf(n, 1, (u, v) => front(u, 0.91 + v * 0.09), { flip: true })
  g.use(M.cloth, shade(color, 0.7)).surf(n, 1, (u, v) => { const p = front(u, v); return [p[0], p[1], p[2] + 0.02] })
  if (!lod) for (const x of [-X * 0.66, 0, X * 0.66]) g.at(x, F + 0.42, -0.045, PI, () => { for (let i = 0; i < 18; i++) { const a = (i * TAU) / 18; g.use(M.cloth, i % 2 ? 0xe0c878 : HEM).at(0.27 * cos(a), 0.27 * sin(a), 0, 0, () => g.poly([[-0.075, 0, 0], [0, -0.03, 0], [0.075, 0, 0], [0, 0.03, 0]]), { roll: a + PI / 2 + 0.4 }) } inscribe(g.use(M.cloth, 0xf0e4c4), 'Ν', 0.24, (a, b2, l) => [a - 0.075, b2 - 0.12, l], { depth: 0.004 }) })
  // side rails
  for (const s of [-1, 1]) { g.use(M.timber, wood); for (const y of lod ? [0.95] : [0.5, 0.95]) g.box(s * X, F + y - 0.04, D / 2, 0.07, 0.08, D - 0.2, { bevel: b }) }
  // canopy: striped cloth hanging between five ribs, higher in front, with a scalloped edge
  const top = (u, v) => [lerp(-X - 0.2, X + 0.2, u), F + H + 0.12 - v * 0.42 - 0.1 * Math.abs(sin(u * PI * 3)) ** 0.8 * sin(PI * v), lerp(-0.35, D + 0.2, v)]
  const stripes = 12
  for (let i = 0; i < stripes; i++) { const c = i % 2 ? CREAM : color, a = i / stripes, e = (i + 1) / stripes; for (const f of [false, true]) g.use(M.cloth, f ? shade(c, 0.8) : c).surf(lod ? 1 : 3, lod ? 2 : 6, (u, v) => { const p = top(lerp(a, e, u), v); return [p[0], p[1] - (f ? 0.012 : 0), p[2]] }, { flip: !f }) }
  for (let i = 0; i < stripes; i++) { const c = i % 2 ? CREAM : color; for (const f of [false, true]) g.use(M.cloth, c).surf(lod ? 2 : 6, 1, (u, v) => { const p = top((i + u) / stripes, 0); return [p[0], p[1] - v * (0.16 + 0.12 * sin(PI * u)), p[2] - 0.004 - (f ? 0 : 0.006) + 0.02 * v * sin(i * 2 + u * 3)] }, { flip: !f }) }
  g.use(M.timber, wood); for (const x of [-X, -X / 3, X / 3, X]) g.tube([[x, F + H + 0.05, -0.3], [x, F + H - 0.36, D + 0.15]], 0.04, { seg: lod ? 4 : 7 })
  g.tube([[-X - 0.2, F + H + 0.09, -0.32], [X + 0.2, F + H + 0.09, -0.32]], 0.032, { seg: lod ? 4 : 7 })
  // seats of the demarch and his men, organ, standards
  if (lod > 1) return
  g.at(-X + 1.5, F, 1.35, PI, () => settle(g, lod, { len: 2.4, cloth: color })), g.at(-X + 1.5, F, 2.75, PI, () => settle(g, 1, { len: 2.4, cloth: shade(color, 0.8) })), g.at(0.6, F, 3.0, PI, () => settle(g, 1, { len: 2.1, cloth: mixHex(color, 0x7c2230, 0.6) }))
  g.at(X - 1.25, F, 1.35, PI, () => organ(g, lod))
  for (const x of [-X - 0.32, X + 0.32]) g.at(x, 0, 0.3, PI, () => standard(g, lod, { kind: 1, h: 4.1, tint: color }))
}
/** Cloth hung over the parapet of the podium: same frame, the parapet at z = −0.2. */
function hanging(g, lod, color, pattern) {
  const w = 1.36, at = (u, v) => { const s = v * 1.5; const [y, z] = s < 0.42 ? [0.45 + s, 0.0] : s < 0.62 ? [0.87 + 0.012, -(s - 0.42) * 1.6 + 0.0] : [0.87 - (s - 0.62), -0.33]; return [(u - 0.5) * w * (1 + 0.04 * sin(v * 5)), y + (v > 0.97 ? 0.02 * sin(u * 9) : 0), z - (s > 0.62 ? 0.018 * sin(u * 22 + 1) * (s - 0.62) + 0.01 : 0)] }
  const nu = lod ? 5 : 18, band = (a, b, c, n) => g.use(M.cloth, c).surf(nu, n, (u, v) => at(u, lerp(a, b, v)), { flip: false }).use(M.cloth, shade(c, 0.7)).surf(nu, n, (u, v) => { const p = at(u, lerp(a, b, v)); return [p[0], p[1] - 0.004, p[2] + 0.006] }, { flip: true })
  band(0, 0.86, color, lod ? 5 : 12), band(0.86, 0.9, HEM, 1), band(0.9, 0.97, shade(color, 0.75), 1), band(0.97, 1, HEM, 1)
  if (!lod && pattern) for (let i = -1; i <= 1; i++) g.use(M.cloth, HEM).at(i * 0.42, 0.42, -0.362, PI, () => { for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8; g.poly([[0.05 * cos(a - 0.3), 0.05 * sin(a - 0.3), 0], [0.13 * cos(a), 0.13 * sin(a), 0], [0.05 * cos(a + 0.3), 0.05 * sin(a + 0.3), 0]]) } })
}
/** Marble tablet with a painted acclamation, 1.62 × 1.3 m, back at z = 0. */
function tablet(g, lod, lines, color) {
  g.use(M.marble, WHITE).box(0, 0, 0.025, 1.62, 1.3, 0.05, { bevel: lod ? 0 : 0.01, skip: 'back' })
  g.use(M.marble, 0xe6dcc8); for (const [x, y, w, h] of [[0, 0.03, 1.56, 0.055], [0, 1.215, 1.56, 0.055], [-0.755, 0.085, 0.05, 1.13], [0.755, 0.085, 0.05, 1.13]]) g.box(x, y, 0.055, w, h, 0.03, { bevel: lod ? 0 : 0.01, skip: 'back' })
  if (lod) return
  g.use(M.plaster, color)
  lines.forEach((t, i) => { const h = 0.2, len = Math.min(1.3, t.length * 0.155); inscribe(g, t, h, (a, b, l) => [a - len / 2, 0.86 - i * 0.29 + b, 0.055 + l], { depth: 0.003, weight: 0.03, length: len }) })
}
const boards = (seed) => (g) => {
  const r = random(seed)
  for (let i = 1; i < 12; i++) { if (r() < 0.25) continue; const z = S.front + i * S.tread, y = S.podium + (i + 1) * S.rise; for (let a = S.stair + 0.15; a < S.bay - 0.6; ) { const b = Math.min(S.bay - 0.05, a + r.range(1.8, 3.1)); if (r() < 0.86) g.use(M.planks, vary(r, 0xb99a78, 0.16)).box((a + b) / 2, y + 0.004, z + 0.2 + r.range(-0.02, 0.02), b - a - 0.03, 0.045, 0.32, { bevel: 0.006, skip: 'bottom' }); a = b } }
}
function wheel(g, r, lod) {
  g.at(0, 0, 0, 0, () => {
    g.use(M.timber, 0xa8845e).lathe([[r - 0.09, -0.035], [r, -0.035], [r, 0.035], [r - 0.09, 0.035], [r - 0.09, -0.035]], { seg: lod ? 12 : 28 }).use(M.iron, 0x8a8178).lathe([[r, -0.03], [r + 0.012, -0.03], [r + 0.012, 0.03], [r, 0.03]], { seg: lod ? 12 : 28 })
    g.use(M.timber, 0x94704c).lathe([[0, -0.1], [0.07, -0.1], [0.095, 0], [0.07, 0.1], [0, 0.1]], { seg: lod ? 8 : 14 })
    for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10; g.tube([[0.06 * cos(a), 0, 0.06 * sin(a)], [(r - 0.05) * cos(a), 0, (r - 0.05) * sin(a)]], 0.021, { seg: lod ? 4 : 6 }) }
  }, { roll: PI / 2 })
}
/** Two-wheeled cart with a barrel, for wetting the sand; it rests on its shafts at +Z. */
function waterCart(g, lod) {
  g.at(0, 0.52, 0, 0, () => {
    const s = lod ? 10 : 22
    for (const x of [-0.72, 0.72]) g.at(x, 0, 0, 0, () => wheel(g, 0.5, lod))
    g.use(M.timber, 0x94704c).tube([[-0.74, 0, 0], [0.74, 0, 0]], 0.045, { seg: 7 })
    for (const x of [-0.42, 0.42]) g.box(x, 0.02, 0.45, 0.09, 0.09, 2.9, { bevel: lod ? 0 : 0.012 })
    for (const z of [-0.8, 0.7]) g.box(0, 0.09, z, 1.0, 0.08, 0.1)
    // barrel lying along the cart: staves and hoops, bung on top, spout with a perforated pipe behind
    g.at(0, 0.56, -0.86, 0, () => { g.use(M.planks, 0xa88560).lathe([[0, 0], [0.33, 0.0], [0.4, 0.3], [0.425, 0.72], [0.4, 1.14], [0.33, 1.44], [0, 1.44]], { seg: s }).use(M.iron, 0x8a8178); for (const [y, r] of [[0.1, 0.36], [0.42, 0.414], [1.02, 0.414], [1.34, 0.36]]) g.lathe([[r, -0.03], [r + 0.008, -0.03], [r + 0.008, 0.03], [r, 0.03]], { y, seg: s }) }, { pitch: PI / 2 })
    g.use(M.timber, 0x7d5f42).cyl(0, 0.97, -0.1, 0.05, 0.09, { seg: 8 })
    g.use(M.bronze, 0xc79a62).tube([[0, 0.3, -0.84], [0, 0.26, -1.05], [0, 0.12, -1.1]], 0.024, { seg: 6 }).tube([[-0.5, 0.12, -1.1], [0.5, 0.12, -1.1]], 0.026, { seg: 7 })
  }, { pitch: 0.2 })
}
function rakes(g, lod) {
  // three long rakes and a shovel leaning on the wall behind (z = 0)
  const r = random(4)
  for (let i = 0; i < 3; i++) { const x = i * 0.33 + r.range(-0.05, 0.05), t = r.range(-0.1, 0.1); g.use(M.timber, vary(r, 0xb89468)).tube([[x, 0.03, 0.75], [x + t, 1.95, 0.05]], 0.018, { seg: 6 }).box(x, 0.0, 0.78, 0.62, 0.06, 0.06, { bevel: lod ? 0 : 0.008 }); if (!lod) for (let k = 0; k < 9; k++) g.box(x - 0.28 + k * 0.07, 0.0, 0.83, 0.014, 0.018, 0.13) }
  g.use(M.timber, 0xa8845e).tube([[1.25, 0.1, 0.6], [1.3, 1.5, 0.04]], 0.02, { seg: 6 }).use(M.iron, 0x7d756c).at(1.25, 0.0, 0.62, 0, () => g.box(0, 0, 0, 0.24, 0.34, 0.02, { bevel: 0.004 }), { pitch: -0.4 })
}
const heap = (g, lod) => g.use(M.sand, 0xe9d8b8).surf(lod ? 10 : 26, lod ? 3 : 8, (u, v) => { const a = u * TAU, q = 1.5 * (1 - v) * (1 + 0.13 * sin(a * 3 + 1) + 0.06 * sin(a * 7)); return [q * cos(a), 0.78 * (1 - (1 - v) ** 1.6) - 0.02 + 0.03 * sin(a * 5) * v * (1 - v) * 4, q * sin(a) * 0.8] }, { flip: true })

export function stands(m) {
  const pair = (name, build, near, far, o) => m.proto(name, [{ far: near, build: (g) => build(g, 0) }, { far, build: (g) => build(g, 1) }], { shadow: 1, ...o })
  for (const [n, c] of [['blue', BLUES], ['green', GREENS]]) {
    m.proto('tribune-' + n, [{ far: 32, build: (g) => tribune(g, 0, c) }, { far: 110, build: (g) => tribune(g, 1, c) }, { far: 700, build: (g) => tribune(g, 2, c) }], { shadow: 1 })
    pair('hang-' + n, (g, l) => hanging(g, l, c, true), 26, 320)
    pair('nika-' + n, (g, l) => tablet(g, l, ['ΝΙΚΑ Η', 'ΤΥΧΗ ΤΩΝ', n === 'blue' ? 'ΒΕΝΕΤΩΝ' : 'ΠΡΑΣΙΝΩΝ'], n === 'blue' ? 0x33507e : 0x3a6446), 30, 160)
  }
  pair('hang-red', (g, l) => hanging(g, l, 0x7a2038, true), 26, 320)
  for (const k of [1, 2]) m.proto('boards-' + k, [{ far: 260, build: boards(k * 7) }], { shadow: 0 })
  pair('water-cart', waterCart, 22, 160, { solid: 'box' }), pair('rakes', rakes, 18, 90), pair('sand-heap', heap, 30, 220)
  // a bay of the stands as a frame: s = side, i = bay, x along it, z outwards
  const bay = (s, i) => { const z0 = s > 0 ? S.z1 - i * S.bay : S.z0 + i * S.bay, yaw = (s * PI) / 2; return (n, x, y, z, turn = 0) => m.instance(n, x * cos(yaw) + z * sin(yaw), y, z0 - x * sin(yaw) + z * cos(yaw), yaw + turn) }
  const front = S.arena + 0.36, cx = 4.52
  for (const [i, n] of [[22, 'blue'], [27, 'green']]) {
    const put = bay(-1, i)
    put('tribune-' + n, cx, S.podium, front)
    m.collide((g) => g.at(0, 0, S.z0 + i * S.bay, -PI / 2, () => g.box(cx, S.podium, front + 2, 7, 1.72, 3.9).box(cx, S.podium + 1.7, front + 0.1, 7, 1.0, 0.2)))
    for (const k of [-2, -1, 1, 2]) { const q = bay(-1, i + k); q('boards-' + (1 + (k & 1)), 0, 0, 0); for (const j of [0, 1, 2, 3]) if ((j + k) % 2 === 0) q('hang-' + n, ((j + 0.5) * S.bay) / 4 + 0.1, S.podium, front) }
    bay(-1, i + (i < 25 ? -1 : 1))('nika-' + n, (1.5 * S.bay) / 4 - 0.145 + S.bay / 4, 0.62, S.arena - 0.056, PI)
  }
  // purple cloths beside the emperor's box
  for (const i of [K.bays[0] - 2, K.bays[0] - 1, K.bays[3] + 1, K.bays[3] + 2]) for (const j of [0, 2]) bay(1, i)('hang-red', ((j + 0.5 + (i % 2)) * S.bay) / 4 + 0.1, S.podium, front)
  // gear of the track, at the north end by the gates and below the stands
  const at = (n, x, z, yaw) => m.instance(n, x, trackHeight(x, z), z, yaw)
  at('water-cart', -36.6, -150, 0.35), at('water-cart', 35.8, 121, 2.9), at('sand-heap', 36.6, -146, 0.4), at('sand-heap', -36.8, 128, 2), at('rakes', 39.72, -141.5, -PI / 2), at('rakes', -39.72, 124, PI / 2)
  // white line where the race began, right of the turning posts, trodden and broken
  m.part('chalk', { far: 260, shadow: false }, (g) => {
    const r = random(19), z = -121.5
    g.use(M.plaster, 0xfffaf0)
    for (let x = 5.5; x < 38; ) { const w = r.range(0.3, 1.5), a = r.range(0.1, 0.17), b = r.range(0.1, 0.17), o = r.range(-0.02, 0.02), y = (u, v) => trackHeight(u, v) + 0.012; g.quad([x, y(x, z + a), z + a + o], [x + w, y(x + w, z + b), z + b + o], [x + w, y(x + w, z - a), z - a + o], [x, y(x, z - b), z - b + o]); x += w + (r() < 0.3 ? r.range(0.1, 0.5) : 0) }
  })
}
