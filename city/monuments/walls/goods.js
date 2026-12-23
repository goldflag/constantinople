// What lay about on a Byzantine waterfront: wine jars, barrels, sacks, bales, timber, cranes, scales, boats under repair, and the open
// sheds that stood against the sea wall. Origin on the ground, long side along x. Levels: 0 near, 1 middle, 2 far.
//
// Sources: N. Günsenin, Les amphores byzantines (1989): the pear-shaped jars of Ganos (type I) that carried the wine of the Marmara about 1000;
// Book of the Eparch (steelyards, wharves of each trade); C. Pulak et al. on Yenikapı (Y-shaped iron anchors); shear legs with a windlass after
// Vitruvius X.2, still in use in the Middle Ages. Shape of the sheds and of the cranes on this shore is conjecture.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, lerp, max, min, pow, random, sin } from '../../kit/geom.js'
import { BEAM, WOOD, beam, board, decking, eaves, pantiles } from '../fabric/parts.js'
import { barrel, basket, list } from '../fabric/props.js'
import { log } from '../forums/timber.js'

const FAR = [26, 95, 420]
const proto = (m, name, build, { far = FAR, solid = 'box', shadow = 1 } = {}) => m.proto(name, far.map((f, L) => ({ far: f, build: (g) => build(g, L) })), { shadow, solid })

/** Pear-shaped wine jar, foot on y = 0, mouth up. */
export function jar(g, L, h = 0.5, tint = 0xd3a184) {
  const r = h * 0.36
  g.use(M.terracotta, tint, 0.78 + g.rand() * 0.3)
  if (L > 1) return g.lathe([[r * 0.3, 0], [r, h * 0.55], [r * 0.3, h]], { seg: 4, crease: 2 })
  g.lathe(L ? [[0, 0], [r * 0.8, h * 0.22], [r, h * 0.55], [r * 0.36, h * 0.82], [r * 0.42, h]] : [[0, 0], [r * 0.4, h * 0.03], [r * 0.74, h * 0.16], [r * 0.95, h * 0.36], [r, h * 0.54], [r * 0.9, h * 0.68], [r * 0.52, h * 0.8], [r * 0.34, h * 0.86], [r * 0.32, h * 0.93], [r * 0.44, h * 0.97], [r * 0.44, h], [r * 0.3, h]], { seg: L ? 6 : 12, crease: 1 })
  if (L) return g
  for (const s of [-1, 1]) g.tube([[s * r * 0.36, h * 0.92, 0], [s * r * 0.72, h * 0.98, 0], [s * r * 0.92, h * 0.88, 0], [s * r * 0.86, h * 0.68, 0]], h * 0.035, { seg: 4, caps: false })
  return g
}
/** Full sack lying on its side, long axis along x. */
function lying(g, L, w = 0.85, tint = 0xcdb98f) {
  g.use(M.cloth, tint, 0.82 + g.rand() * 0.22)
  const a = w * 0.27, seg = [10, 6, 4][L]
  return g.at(0, a * 0.74, 0, 0, () => g.lathe([[a * 0.2, -w * 0.52], [a * 0.72, -w * 0.44], [a, -w * 0.24], [a * 1.04, w * 0.05], [a * 0.9, w * 0.32], [a * 0.5, w * 0.44], [a * 0.16, w * 0.47], [a * 0.34, w * 0.55]], { seg, crease: 2 }), { roll: PI / 2, scale: [0.76, 1, 1] })
}
/** Coil of rope on the ground. */
function coil(g, L, x, z, r = 0.42) {
  if (L > 1) return
  g.use(M.reed, 0xb79a68, 0.9)
  for (let i = 0; i < (L ? 2 : 4); i++) g.tube(Array.from({ length: L ? 8 : 18 }, (_, k, n = L ? 8 : 18) => { const a = (k / n) * PI * 2, q = r - 0.02 * (i % 2); return [x + cos(a) * q, 0.04 + i * (L ? 0.1 : 0.055), z + sin(a) * q] }), L ? 0.05 : 0.03, { seg: L ? 4 : 5, closed: true })
}
const rope = (g, a, b, r = 0.02, sag = 0) => g.use(M.reed, 0xc2a878).tube(Array.from({ length: sag ? 7 : 2 }, (_, i, n = sag ? 6 : 1) => { const t = i / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)] }), r, { seg: 4, caps: false })

export function goodsProtos(m) {
  // Jars as they came off the ships: a standing block, a second layer lying in the gaps
  proto(m, 'g-jars', (g, L) => {
    const nx = 9, nz = 4, s = 0.37
    if (L > 1) { g.use(M.terracotta, 0xc99a7c, 0.7).box(0, 0, 0, nx * s, 0.44, nz * s, { skip: 'bottom' }); for (let i = 0; i < 9; i++) g.at((g.rand() - 0.5) * nx * s * 0.85, 0.36, (g.rand() - 0.5) * nz * s * 0.7, 0, () => jar(g, 2, 0.45)); return }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) g.at((i - (nx - 1) / 2) * s + (j % 2) * 0.12, 0, (j - (nz - 1) / 2) * s, g.rand() * 6, () => jar(g, L, 0.47 + g.rand() * 0.06), { roll: (g.rand() - 0.5) * 0.08 })
    for (let i = 0; i < 15; i++) g.at((i % 8 - 3.6) * s + 0.1, 0.46, (i > 7 ? 0.32 : -0.28), 0, () => jar(g, L, 0.48), { roll: PI / 2 - 0.12, pitch: (g.rand() - 0.5) * 0.3 })
  })
  // A few set down singly, one broken
  proto(m, 'g-jars-few', (g, L) => {
    for (const [x, z, p] of [[-0.7, 0, 0], [-0.25, 0.12, 0], [0.18, -0.06, 0], [-0.5, 0.42, 0], [0.62, 0.3, 1.42], [1.1, -0.1, 1.45]]) g.at(x, p ? 0.17 : 0, z, x * 5, () => jar(g, L, 0.5), { pitch: p })
    if (!L) for (let i = 0; i < 7; i++) g.use(M.terracotta, 0xd3a184, 0.8).at(-1.3 + g.rand() * 0.6, 0.02, 0.3 + g.rand() * 0.5, g.rand() * 6, () => g.box(0, 0, 0, 0.1 + g.rand() * 0.08, 0.02, 0.09), { roll: g.rand() * 0.6 })
  }, { far: [24, 80, 200] })
  proto(m, 'g-barrels', (g, L) => {
    if (L > 1) { g.use(M.planks, 0xa08a72, 0.9); for (const x of [-1.5, -0.8, -0.1]) g.cyl(x, 0, 0, 0.32, 0.9, { seg: 5 }); return g.box(1.2, 0, 0, 1.3, 0.95, 0.85, { skip: 'bottom' }) }
    for (const [x, z] of [[-1.55, 0.05], [-0.86, -0.14], [-0.2, 0.1], [-1.2, 0.62], [-0.5, 0.66]]) g.at(x, 0, z, x * 7, () => barrel(g, L, 0.3 + g.rand() * 0.03, 0.88))
    for (const [x, y] of [[0.62, 0.31], [1.26, 0.31], [1.9, 0.31], [0.94, 0.86], [1.58, 0.86]]) g.at(x, y, 0.5, 0, () => barrel(g, L, 0.31, 0.92), { pitch: -PI / 2 })
    g.use(M.timber, 0x9a866c); for (const x of [0.28, 2.24]) g.box(x, 0, 0.05, 0.12, 0.14, 0.8)
  })
  proto(m, 'g-sacks', (g, L) => {
    const tints = [0xcdb98f, 0xc2ab80, 0xd8c8a4, 0xb99f74]
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) for (const k of [0, 1]) { if (L > 1 && k) continue; if (j === 2 && k && i) continue; g.at((i - (3 - j) / 2) * 0.86 + (g.rand() - 0.5) * 0.08, j * 0.3, (k - 0.5) * 0.46 * (j === 2 ? 0.4 : 1), (g.rand() - 0.5) * 0.25, () => lying(g, L, 0.86, tints[(i + j + k) % 4])) }
    if (L < 2) g.at(2.05, 0, 0.1, 0.4, () => lying(g, L, 0.8, tints[1]))
  })
  proto(m, 'g-bales', (g, L) => {
    const put = (x, y, z, w, h, d, t) => { g.use(M.cloth, t, 0.86 + g.rand() * 0.16).box(x, y, z, w, h, d, { bevel: L ? 0 : 0.09, skip: 'bottom' }); if (L) return; g.use(M.reed, 0x9f8252); for (const s of [-0.27, 0.27]) g.box(x + s * w, y - 0.005, z, 0.03, h + 0.02, d + 0.03, { skip: 'bottom' }); g.box(x, y - 0.005, z, w + 0.03, h + 0.015, 0.03, { skip: 'bottom' }) }
    for (const [x, y, z, t] of [[-1.05, 0, 0, 0xc8b48c], [0, 0, 0.05, 0xb79c74], [1.05, 0, -0.03, 0xd2c19c], [-0.55, 0.62, 0, 0xc0a77e], [0.52, 0.62, 0.04, 0xcbb892]]) put(x, y, z, 0.98, 0.62, 0.8, t)
  })
  proto(m, 'g-crates', (g, L) => {
    const crate = (x, y, z, w, h, d, yaw = 0) => g.at(x, y, z, yaw, () => { if (L) return g.use(M.planks, 0xb79f7e, 0.85).box(0, 0, 0, w, h, d, { skip: 'bottom' }); const n = max(2, Math.round(h / 0.2)), q = h / n; for (let i = 0; i < n; i++) { g.use(M.timber, [0xd9bd95, 0xcbae86, 0xe2caa6, 0xc4a57c][(i + ((x * 3) | 0) + 8) % 4], 0.86 + g.rand() * 0.2); beam(g, [-w / 2, (i + 0.5) * q, 0], [w / 2, (i + 0.5) * q, 0], d, q - 0.02) } g.use(M.timber, 0xa99075); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box((a * w) / 2, 0, b * d * 0.42, 0.05, h + 0.02, 0.09) })
    crate(-0.85, 0, 0, 1.0, 0.7, 0.75); crate(0.3, 0, 0.06, 0.95, 0.62, 0.75, 0.06); crate(-0.62, 0.7, 0.04, 0.85, 0.5, 0.65, -0.1)
    if (L > 1) return
    g.at(1.18, 0, -0.1, () => basket(g, L, 0.27, 0.36, 0x7c8a40)).at(1.3, 0, 0.45, () => basket(g, L, 0.24, 0.3, 0x8f3b2c)).at(0.32, 0.62, 0.05, () => basket(g, L, 0.26, 0.28, 0xc99a48))
  })
  // Firewood of the coast, stacked between stakes
  proto(m, 'g-wood', (g, L) => {
    const r = random(5), W = 4.2, H = 1.35
    if (L) { g.use(M.timber, 0xb79f82, 0.8).box(0, 0, 0, W, H, 1.1, { skip: 'bottom' }) } else for (let j = 0; j < 10; j++) for (let i = 0; i < 30; i++) { const q = 0.055 + r() * 0.022; g.use(M.timber, r.pick(BEAM), 0.62 + r() * 0.5).at(-W / 2 + 0.07 + i * 0.139 + (j % 2) * 0.05, q + j * 0.13, -0.55 + r() * 0.1, 0, () => g.cyl(0, 0, 0, q, 1.05 + r() * 0.1, { seg: 5 }), { pitch: PI / 2 }) }
    g.use(M.timber, 0x9b856b); for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) g.box(s * (W / 2 + 0.07), -0.1, z, 0.09, 1.65, 0.09)
  })
  // Building material: marble blocks and drums from old buildings, tiles
  proto(m, 'g-stone', (g, L) => {
    const b = L ? 0 : 0.035
    g.use(M.marble, 0xdcd4c4, 0.95).at(-1.2, 0, 0, 0.1, () => g.box(0, 0, 0, 1.4, 0.55, 0.8, { bevel: b, skip: 'bottom' })).use(M.proconnesian, 0xd9d2c4, 0.95).at(-0.95, 0.55, 0.05, -0.12, () => g.box(0, 0, 0, 1.1, 0.42, 0.66, { bevel: b, skip: 'bottom' }))
    g.use(M.marble, 0xd2c9b8).at(0.75, 0.34, 0.1, 0, () => g.cyl(0, -0.9, 0, 0.33, 1.9, { seg: L ? 7 : 20 }), { roll: PI / 2 })
    if (L < 2) { g.use(M.terracotta, 0xd29a78); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) g.use(M.terracotta, 0xd29a78, 0.7 + g.rand() * 0.4).box(0.1 + i * 0.16, j * 0.095, 0.85, 0.15, 0.085, 0.3, { skip: 'bottom' }) }
  })
  // Y-shaped iron anchors and the rope of a cable
  proto(m, 'g-anchors', (g, L) => {
    const one = (x, z, a) => g.at(x, 0.13, z, a, () => { g.use(M.iron, 0x7a5a45, 0.9).tube([[0, 0, -1.0], [0, 0.02, 0.8]], 0.05, { seg: L ? 4 : 6 }); for (const s of [-1, 1]) g.tube([[0, 0.02, 0.8], [s * 0.5, 0.03, 1.12], [s * 0.72, 0.06, 1.0]], 0.045, { seg: L ? 4 : 6, end: 0.02 }); g.use(M.timber, 0x9a836a).box(0, -0.02, -0.72, 1.3, 0.1, 0.1) }, { pitch: 0.06 })
    one(-0.5, 0, 0.2); one(0.15, 0.1, -0.15); coil(g, L, 1.25, 0.1); coil(g, L, 1.0, -0.85, 0.34)
  }, { far: [24, 80, 200], solid: null })
  // Steelyard hung from a tripod: a bar with sliding weight, pan below
  proto(m, 'g-steelyard', (g, L) => {
    g.use(M.timber, 0xa88f72, 0.9); for (let k = 0; k < 3; k++) { const a = 0.5 + (k * PI * 2) / 3; g.tube([[cos(a) * 0.95, 0, sin(a) * 0.95], [0, 2.75, 0]], 0.06, { seg: L ? 4 : 7, end: 0.045 }) }
    g.use(M.bronze, 0xd6b184).tube([[0, 2.65, 0], [0, 2.2, 0]], 0.012, { seg: 4 }).tube([[-0.38, 2.12, 0], [1.35, 2.22, 0]], 0.022, { seg: L ? 4 : 6 })
    g.lathe([[0, 0], [0.09, 0.04], [0.1, 0.14], [0.05, 0.22], [0.01, 0.3]], { x: 0.75, y: 1.86, seg: L ? 6 : 12 })
    if (L < 2) { for (let k = 0; k < 3; k++) { const a = (k * PI * 2) / 3; g.use(M.iron, 0x8a7868).tube([[-0.36, 2.1, 0], [-0.36 + cos(a) * 0.38, 0.82, sin(a) * 0.38]], 0.007, { seg: 3, caps: false }) } g.use(M.bronze, 0xc9a57a).lathe([[0, 0.76], [0.3, 0.78], [0.42, 0.84], [0.4, 0.84], [0.28, 0.8], [0, 0.785]], { x: -0.36, seg: L ? 8 : 20 }); g.at(-0.36, 0.78, 0, () => lying(g, L, 0.55)) }
  }, { far: [26, 90, 260] })
  // Boat turned over on trestles, being caulked
  proto(m, 'g-boat', (g, L) => {
    const LEN = 6.4, B = 1.95, half = (u) => (B / 2) * pow(max(0, 1 - pow(abs(2 * u - 1), 2.5)), 0.7), nu = [18, 10, 6][L], nv = [6, 4, 2][L]
    const at = (u, v, s) => [(u - 0.5) * LEN, 0.62 + 0.72 * pow(1 - v, 0.8) - 0.26 * pow(abs(2 * u - 1), 3), s * half(u) * pow(v, 0.55)]
    for (const s of [-1, 1]) { g.use(M.planks, 0xb99a74, 0.92).surf(nu, nv, (u, v) => at(u, v, s), { flip: s > 0, uv: (u, v) => [v * 1.2, u * LEN] }); g.use(M.planks, 0x5e4c3a, 0.6, 0.5).surf(nu, 1, (u, v) => { const p = at(u, v, s); return [p[0], p[1] - 0.04, p[2]] }, { flip: s < 0 }) }
    g.use(M.timber, 0x7d6850).tube(Array.from({ length: 9 }, (_, i) => { const p = at(i / 8, 0, 1); return [p[0], p[1] + 0.03, 0] }), 0.05, { seg: 4 })
    if (L > 1) for (const x of [-1.7, 1.6]) g.use(M.timber, 0xa18a6e).box(x, 0, 0, 0.3, 0.66, 1.5, { skip: 'top bottom' })
    else for (const x of [-1.7, 1.6]) { g.use(M.timber, 0xa18a6e).box(x, 0.52, 0, 0.13, 0.12, 2.1); for (const a of [-1, 1]) for (const b of [-1, 1]) g.tube([[x + a * 0.25, 0, b * 0.85], [x, 0.58, b * 0.75]], 0.045, { seg: 4 }) }
    if (L < 2) g.use(M.iron, 0x3b332c).lathe([[0, 0.3], [0.2, 0.34], [0.26, 0.6], [0.22, 0.6], [0, 0.38]], { x: 2.6, z: 1.15, seg: L ? 7 : 14 }).use(M.rubble, 0x8d8274).box(2.35, 0, 1.15, 0.2, 0.32, 0.5).box(2.85, 0, 1.15, 0.2, 0.32, 0.5)
  }, { far: [28, 100, 500] })
  cranes(m)
  // Ready pieces of the streets
  for (const k of ['cart', 'nets', 'jars', 'baskets', 'rubbish', 'bench', 'stall-a', 'stall-b', 'stall-c']) { const p = list.find((q) => q.name === 'p-' + k); if (p) m.proto('g-' + (k === 'jars' ? 'pithoi' : k), p.lods.map((l) => ({ far: l.far, build: l.build })), { shadow: p.lods.length - 1, solid: p.solid ? 'box' : null, solidScale: 0.86 }) }
}

/** Shear legs leaning over the water (+Z) with a windlass at their foot; a load hangs from the block. */
function cranes(m) {
  proto(m, 'g-crane', (g, L) => {
    const s = [8, 5, 4][L], top = [0, 6.6, 3.0]
    g.use(M.timber, 0xa58d71, 0.9)
    for (const x of [-1.35, 1.35]) g.tube([[x, 0, 0], [x * 0.08, top[1] + 0.25, top[2] + 0.12]], 0.13, { seg: s, end: 0.09 })
    if (L < 2) { g.tube([[-0.95, 1.95, 0.88], [0.95, 1.95, 0.88]], 0.07, { seg: s }).tube([[-0.55, 4.1, 1.86], [0.55, 4.1, 1.86]], 0.06, { seg: s }); for (const x of [-1.35, 1.35]) g.box(x, -0.05, 0, 0.62, 0.2, 0.62, { bevel: L ? 0 : 0.03 }) }
    // Windlass between the legs
    g.use(M.timber, 0x927b61).at(-1.55, 1.0, 0.46, () => log(g, 0, 0, 0, 0.17, 3.1, { seg: s }), { roll: -PI / 2 })
    if (L < 2) for (const x of [-1.2, 1.2]) for (let k = 0; k < 4; k++) g.at(x * 1.2, 1.0, 0.46, () => g.box(0, 0.12, 0, 0.06, 0.85, 0.06), { pitch: 0.5 + (k * PI) / 2 })
    // Back stays to a post, fall and load
    g.use(M.timber, 0x8a745b).box(0, -0.2, -4.6, 0.3, 1.0, 0.3)
    rope(g, top, [0, 0.6, -4.6], 0.028); rope(g, top, [0, 1.1, 0.5], 0.02)
    g.use(M.timber, 0x8d765c).box(0, top[1] - 0.75, top[2] + 0.05, 0.16, 0.42, 0.3)
    rope(g, [0, top[1] - 0.7, top[2] + 0.05], [0, 2.9, top[2] + 0.05], 0.022)
    if (L < 2) { g.use(M.iron, 0x5a4a3c).box(0, 2.78, top[2] + 0.05, 0.06, 0.2, 0.06); for (const [x, z] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.4], [0.45, 0.4]]) rope(g, [0, 2.8, top[2] + 0.05], [x, 2.02, top[2] + z], 0.013); g.at(-0.2, 1.38, top[2] + 0.05, 0.1, () => lying(g, L, 0.95)); g.at(0.05, 1.72, top[2] + 0.05, -0.2, () => lying(g, L, 0.9, 0xbfa67a)) }
  }, { far: [30, 120, 900], solid: null })
  // The great wheel of the wharf: men walked inside the drum
  proto(m, 'g-treadwheel', (g, L) => {
    const s = [8, 5, 4][L], R = 2.1, cy = 2.55, tip = [0, 8.6, 5.2]
    g.use(M.timber, 0x9d866b, 0.92)
    for (const x of [-1.15, 1.15]) for (const z of [-2.0, 2.0]) g.tube([[x, 0, z], [x * 0.9, cy + 2.4, z * 0.12]], 0.13, { seg: s })
    for (const x of [-1.15, 1.15]) g.box(x, -0.05, 0, 0.34, 0.26, 5.2, { bevel: L ? 0 : 0.02 })
    if (L < 2) for (const z of [-2.2, 2.2]) g.box(0, 0.02, z, 2.7, 0.22, 0.28, { bevel: L ? 0 : 0.02 })
    // Drum: two rims, treads, spokes
    const n = [36, 16, 10][L]
    for (const x of [-0.62, 0.62]) { g.use(M.timber, 0xb79f80, 0.9); const p = (q) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2; return [x, cy + sin(a) * q, cos(a) * q] }); g.tube(p(R), 0.075, { seg: L ? 4 : 5, closed: true }); if (L < 2) for (let k = 0; k < 3; k++) { const a = (k * PI) / 3 + 0.2; g.tube([[x, cy + sin(a) * R, cos(a) * R], [x, cy - sin(a) * R, -cos(a) * R]], 0.05, { seg: 4 }) } }
    for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; g.use(M.planks, 0xbda687, 0.75 + g.rand() * 0.3).at(0, cy + sin(a) * R, cos(a) * R, 0, () => g.box(0, -0.02, 0, 1.2, 0.04, (2 * PI * R) / n - (L ? 0 : 0.05)), { pitch: PI / 2 - a }) }
    g.use(M.timber, 0x8a745b).at(-1.3, cy, 0, () => log(g, 0, 0, 0, 0.15, 2.6, { seg: s }), { roll: -PI / 2 })
    // Jib with its stay
    g.use(M.timber, 0xa88f73, 0.95); for (const x of [-0.7, 0.7]) g.tube([[x, 0.2, 2.3], [x * 0.1, tip[1], tip[2]]], 0.12, { seg: s, end: 0.085 })
    if (L < 2) for (const t of [0.35, 0.62, 0.84]) g.tube([[-0.7 * (1 - 0.9 * t), lerp(0.2, tip[1], t), lerp(2.3, tip[2], t)], [0.7 * (1 - 0.9 * t), lerp(0.2, tip[1], t), lerp(2.3, tip[2], t)]], 0.05, { seg: 5 })
    rope(g, tip, [0, cy + 2.4, 0], 0.03); rope(g, [0, cy + 2.4, 0], [0, 0.4, -3.1], 0.03); rope(g, [0, tip[1] - 0.2, tip[2]], [0, cy + 0.12, 0.3], 0.02)
    g.use(M.timber, 0x8d765c).box(0, tip[1] - 0.8, tip[2], 0.18, 0.46, 0.34); rope(g, [0, tip[1] - 0.7, tip[2]], [0, 3.4, tip[2]], 0.024)
    if (L < 2) { g.use(M.marble, 0xdcd4c4).box(0, 2.0, tip[2], 1.0, 0.62, 0.7, { bevel: L ? 0 : 0.03 }); for (const x of [-0.4, 0.4]) rope(g, [0, 3.4, tip[2]], [x, 2.6, tip[2]], 0.016) }
  }, { far: [34, 130, 1400], solid: null })
}

/** Open sheds against the wall. z = 0 at the wall, +Z towards the water, ground y = 0. Returns { name: [width, depth, collide(g)] }. */
export function sheds(m) {
  const out = {}, posts = (W, D, n) => (g) => { for (let i = 0; i <= n; i++) g.box(lerp(-W / 2 + 0.15, W / 2 - 0.15, i / n), 0, D - 0.15, 0.3, 2.6, 0.3) }
  const roofed = (W, D, h0, h1, n, seed, { ends = 'boards', tint = 1 } = {}) => (g, L) => {
    const r = random(seed), X = W / 2, z1 = D - 0.15, slope = (h1 - h0) / D, e = 0.55
    if (L < 2) {
      for (let i = 0; i <= n; i++) {
        const x = lerp(-X + 0.15, X - 0.15, i / n)
        g.use(M.limestone, 0xcfc6b5, 0.9).box(x, -0.95, z1, 0.46, 1.1, 0.46, { bevel: L ? 0 : 0.03, skip: 'bottom' })
        g.use(M.timber, r.pick(BEAM), 0.72 + r() * 0.2).box(x, 0.12, z1, 0.2, h0 - 0.12, 0.2, { bevel: L ? 0 : 0.015, skip: 'bottom top' })
        beam(g, [x, h1 - 0.1, 0], [x, h0 - slope * 0.3, D + 0.3], 0.14, 0.18, { skip: 't' })
        if (i < n && !L) for (const s of [0, 1]) { const q = lerp(-X + 0.15, X - 0.15, (i + s) / n), k = s ? -1 : 1; beam(g, [q, h0 - 0.75, z1], [q + k * 0.7, h0 - 0.05, z1], 0.08, 0.1, { ends: false }) }
      }
      g.use(M.timber, 0xab937a, 0.85); beam(g, [-X - 0.15, h0 + 0.02, z1], [X + 0.15, h0 + 0.02, z1], 0.2, 0.22)
      if (!L) for (let i = 0; i <= Math.round(W / 0.62); i++) { const x = -X + (i * W) / Math.round(W / 0.62); g.use(M.timber, r.pick(BEAM), 0.7 + r() * 0.2); beam(g, [x, h1 - 0.02, 0.02], [x, h0 - slope * 0.4 + 0.08, D + 0.42], 0.07, 0.09, { skip: 't' }) }
    } else for (const x of [-X + 0.15, 0, X - 0.15]) g.use(M.timber, 0x9b866c, 0.8).box(x, 0, z1, 0.22, h0, 0.22)
    pantiles(g, [-X - 0.12, h0 - slope * e + 0.12, D + e], [X + 0.12, h0 - slope * e + 0.12, D + e], [X + 0.12, h1 + 0.14, 0], [-X - 0.12, h1 + 0.14, 0], { level: L, shade: tint, top: true })
    // Ends of boards or rubble
    for (const s of [-1, 1]) g.at(s * X, 0, 0, s * PI / 2, () => {
      const top = (a) => h1 - slope * a, f = s > 0 ? (a) => -a : (a) => a, U = f
      if (ends === 'open' && s > 0) return
      if (ends === 'stone') { const w = D - 1.6; g.use(M.rubble, 0xe6dccb, 0.95); for (const [z, flip] of [[0.2, false], [-0.2, true]]) g.shape([[U(0), -0.4], [U(w), -0.4], [U(w), top(w)], [U(0), top(0)]], [], (a, b) => [a, b, z], flip); g.quad(...[[U(w), -0.4, 0.2], [U(w), -0.4, -0.2], [U(w), top(w), -0.2], [U(w), top(w), 0.2]][s < 0 ? 'slice' : 'reverse']()); return }
      const k = L ? 1 : Math.round((D - 0.3) / 0.21); g.use(M.planks, 0xa59078, 0.9)
      for (let i = 0; i < k; i++) { const a = (i * (D - 0.3)) / k, b = ((i + 1) * (D - 0.3)) / k - (L ? 0 : 0.014); if (!L) g.use(M.planks, WOOD[i * 7 % 5], 0.72 + r() * 0.3); for (const flip of [false, true]) g.shape([[U(a), 0.05], [U(b), 0.05], [U(b), top(b)], [U(a), top(a)]], [], (p, q) => [p, q, flip ? -0.02 : 0.02], flip) }
    })
  }
  const add = (name, W, D, build, collide, far = [28, 110, 1200]) => { proto(m, name, build, { far, solid: null }); out[name] = [W, D, collide] }
  const ends = (W, D, both = true) => (g) => { for (const s of both ? [-1, 1] : [-1]) g.box(s * W / 2, 0, D / 2 - 0.1, 0.3, 2.6, D - 0.2) }
  add('shed-a', 10.4, 5.6, (g, L) => { roofed(10.4, 5.6, 2.75, 4.5, 4, 3)(g, L); if (L > 1) return; const r = random(8); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) g.at(-4.6 + i * 0.4, 0, 0.6 + j * 0.42, r() * 6, () => jar(g, max(1, L), 0.5)); for (let i = 0; i < 4; i++) for (const y of [0, 0.32]) g.at(0.6 + i * 0.95 + y, y, 1.0, 0, () => lying(g, L, 0.88)); decking(g, -0.1, 4.6, 0.35, 0.9, 1.7, 0.05, { along: 'x', level: L }); g.use(M.timber, 0xa28b70); for (const x of [0, 2.25, 4.5]) g.box(x, 0, 0.62, 0.09, 1.65, 0.5); for (let i = 0; i < 7; i++) g.at(0.3 + i * 0.62, 1.7, 0.6, i, () => (i % 3 ? jar(g, 1, 0.42) : basket(g, 1, 0.2, 0.24))) },
    (g) => { posts(10.4, 5.6, 4)(g); ends(10.4, 5.6)(g); g.box(-3, 0, 1.0, 4, 0.7, 1.5); g.box(2.3, 0, 0.9, 4.8, 1.7, 1.2) })
  add('shed-b', 8, 5.2, (g, L) => { roofed(8, 5.2, 2.6, 4.2, 3, 14, { ends: 'stone' })(g, L); if (L > 1) return; for (const [x, z] of [[-3.2, 0.8], [-2.5, 0.75], [-1.8, 0.85], [-2.9, 1.5]]) g.at(x, 0, z, x, () => barrel(g, L, 0.32, 0.95)); g.use(M.planks, 0xb39a7a); const r = random(4); for (let i = 0; i < 9; i++) g.use(M.planks, WOOD[i % 5], 0.8 + r() * 0.2).at(0.2 + i * 0.26, 0, 0.5 + r() * 0.2, r() * 0.1, () => g.box(0, 0, 0, 0.2, 3.0 + r() * 0.5, 0.05), { pitch: -0.13 }) },
    (g) => { posts(8, 5.2, 3)(g); ends(8, 3.6)(g); g.box(-2.5, 0, 1, 2.2, 1, 1.4); g.box(1.3, 0, 0.6, 2.6, 2.6, 0.7) })
  // Poles and a reed mat, the poor man's shed
  add('shed-c', 6, 4.2, (g, L) => {
    const r = random(6); g.use(M.timber, 0xa48c70, 0.9)
    if (L > 1) for (const x of [-2.8, 0, 2.8]) g.box(x, -0.7, 3.92, 0.11, 3.1, 0.11, { skip: 'top bottom' })
    else { for (const x of [-2.8, 0, 2.8]) g.tube([[x, -0.7, 3.9], [x + 0.05, 2.35 + 0.1 * sin(x), 3.95]], 0.06, { seg: L ? 4 : 6 }).tube([[x, 3.15, 0.05], [x + 0.05, 2.3, 4.3]], 0.045, { seg: 4 }); g.tube([[-3.1, 2.4, 3.95], [3.1, 2.36, 3.95]], 0.05, { seg: 5 }) }
    const f = (u, v, d) => [lerp(-3.15, 3.15, u) + 0.08 * sin(v * 9), lerp(2.32, 3.25, v) + 0.05 * sin(u * 17 + v * 3) - 0.07 * sin(u * PI * 2) ** 2 + d, lerp(4.4, 0.02, v)]
    const n = [14, 5, 2][L], uv = (u, v) => [v * 4.5, u * 6]
    g.use(M.reed, 0xd6c293, 0.95).surf(n, n >> 1, (u, v) => f(u, v, 0.03), { uv }).use(M.reed, 0x9c8a62, 0.6, 0.6).surf(n, n >> 1, (u, v) => f(u, v, 0), { flip: true, uv })
    if (L > 1) return
    for (const [x, z, p] of [[-2.2, 0.6, 0], [-1.8, 0.8, 0], [-1.4, 0.55, 0], [-2.1, 1.1, 0]]) g.at(x, 0, z, x * 3, () => jar(g, L, 0.52))
    g.at(1.4, 0, 0.8, 0.2, () => lying(g, L)).at(1.5, 0, 1.25, -0.1, () => lying(g, L)).at(1.45, 0.3, 1.0, 0.1, () => lying(g, L)); coil(g, L, 0.2, 0.9, 0.4)
  }, (g) => { for (const x of [-2.8, 0, 2.8]) g.box(x, 0, 3.9, 0.16, 2.3, 0.16); g.box(-1.8, 0, 0.8, 1.3, 0.6, 1); g.box(1.45, 0, 1, 1, 0.7, 1) }, [28, 110, 600])
  return out
}
