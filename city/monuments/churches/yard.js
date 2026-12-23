// Things in the grounds of churches: graves, stone crosses, pots, a sundial, bee hives, firewood, troughs, paths, low walls, open sheds.
// Graves inside the city were allowed at churches and monasteries in this period. Forms after the brick tombs and slabs found at Saraçhane and
// Kalenderhane and the crosses of the 9th–11th centuries in the museums of Istanbul; where each stands is conjecture.
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, hypot, lerp, max, min, random, round, sin } from '../../kit/geom.js'
import * as L from './lib.js'
import * as P from '../../kit/parts.js'
import { amphora, basket } from '../fabric/props.js'

const at = (name, o, build) => (m, ...a) => L.piece(m, `yard-${name}${a.length ? '-' + a.join('-') : ''}`, { far: 60, plain: 160, coarse: false, solid: true, ...o }, (g) => build(g, ...a))
const tone = (g, id, c, a = 0.86, b = 1.06) => g.use(id, L.shadeOf(c, lerp(a, b, g.rand())))
/** Raised cross with wider ends, in the XY plane facing +Z, H high, foot at the origin. */
const cross = (g, H, t = 0.03, w = 0.07) => { const c = H * 0.6; for (const [l, a] of [[H * 0.4, 0], [H * 0.3, PI / 2], [H * 0.3, -PI / 2], [c, PI]]) g.at(0, c, 0, 0, () => g.prismY([[-w * H * 0.5, 0], [w * H * 0.5, 0], [w * H * 1.15, l], [-w * H * 1.15, l]], t), { roll: a }) }

/** Grave: a kerb of brick or stone round a slab with a cross, sunk a little and not quite level. kind 0–3. Head at −Z. */
export const grave = at('grave', {}, (g, kind = 0) => {
  const l = kind === 3 ? 1.35 : 2.0, w = kind === 3 ? 0.62 : 0.86, low = g.level, tilt = [0.012, -0.018, 0.008, 0.02][kind]
  g.at(0, -0.04, 0, 0, () => {
    const h = [0.2, 0.42, 0.3, 0.2][kind], stone = [M.marble, M.proconnesian, M.limestone, M.marble][kind]
    if (kind === 1 || kind === 2) g.use(kind === 1 ? M.brick : M.rubble, 0xd9c8b4).box(0, -0.5, 0, w, h + 0.42, l, { bevel: low ? 0 : 0.02 })
    else for (const [x, z, a, b] of [[-w / 2, 0, 0.13, l], [w / 2, 0, 0.13, l], [0, -l / 2, w, 0.13], [0, l / 2, w, 0.13]]) tone(g, M.limestone, 0xd8cdb8).box(x, -0.4, z, a, h + 0.36, b, { bevel: low ? 0 : 0.015 })
    tone(g, stone, 0xddd4c2).box(0, h - 0.08, 0, w + (kind === 1 ? 0.14 : 0.02), 0.11, l + (kind === 1 ? 0.14 : 0.02), { bevel: low ? 0 : 0.02 })
    if (low) return
    g.at(0, h + 0.03, l * 0.18, 0, () => { g.use(M.marble, 0xf0e8d8); cross(g, l * 0.52, 0.03) }, { pitch: -PI / 2 })
    // A few lines of writing below the cross.
    g.use(M.dirt, 0x6a5d4c)
    for (let i = 0; i < 3; i++) for (let x = -w * 0.32; x < w * 0.3;) { const q = 0.03 + g.rand() * 0.04; g.quad([x, h + 0.034, l * 0.3 + i * 0.085 + 0.035], [x + q, h + 0.034, l * 0.3 + i * 0.085 + 0.035], [x + q, h + 0.034, l * 0.3 + i * 0.085], [x, h + 0.034, l * 0.3 + i * 0.085]); x += q + 0.018 }
    // Oil lamp of clay at the head.
    g.use(M.terracotta, 0xb98a62).lathe([[0.03, 0], [0.055, 0.02], [0.06, 0.035], [0.025, 0.045], [0, 0.04]], { x: w * 0.24, y: h + 0.03, z: -l * 0.42, seg: 10 })
  }, { roll: tilt, pitch: tilt * 0.6 })
})
/** Stone cross on a base at the head of a grave, about 1 m. kind 0 free cross, 1 slab with a round top. */
export const marker = at('marker', {}, (g, kind = 0) => {
  const b = g.level ? 0 : 0.015
  g.at(0, 0, 0, 0, () => {
    tone(g, M.limestone, 0xd3c8b2).box(0, -0.4, 0, 0.62, 0.58, 0.34, { bevel: b })
    if (!kind) { g.use(M.marble, 0xe2d9c6); g.at(0, 0.18, 0, () => cross(g, 0.92, 0.1, 0.13)); return }
    const o = [[-0.24, 0.18], [0.24, 0.18], [0.24, 0.78], ...Array.from({ length: 7 }, (_, i) => [0.24 * cos(((i + 1) / 8) * PI), 0.78 + 0.24 * sin(((i + 1) / 8) * PI)]), [-0.24, 0.78]]
    g.use(M.proconnesian, 0xe6decd).prismY(o, 0.1)
    if (!g.level) for (const f of [0, PI]) g.at(0, 0.32, 0, f, () => g.at(0, 0, 0.055, () => { g.use(M.marble, 0xf2eadb); cross(g, 0.56, 0.02) }))
  }, { roll: kind ? 0.03 : -0.035 })
})
/** Clay pot with basil or another low bush. */
export const pot = at('pot', { far: 45, plain: 110 }, (g, kind = 0) => {
  const s = [1, 1.25, 0.85][kind], r = random(5 + kind)
  g.use(M.terracotta, [0xc98d66, 0xd2a07c, 0xb87e58][kind]).lathe([[0.1, 0], [0.13, 0.05], [0.175, 0.24], [0.2, 0.27], [0.2, 0.31], [0.165, 0.31], [0.155, 0.26]].map(([a, b]) => [a * s, b * s]), { seg: g.level ? 7 : 16, crease: 0.7 })
  g.use(M.soil, 0x8a7462).lathe([[0.16 * s, 0.27 * s], [0, 0.285 * s]], { seg: 12 })
  const n = g.level ? 10 : 46
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, e = 0.1 + r() * 1.35, q = (0.1 + 0.12 * r()) * s, l = (g.level ? 0.14 : 0.075) * s
    g.use(M.grass, [0x7fa05e, 0x93a86a, 0x6f9468][i % 3]).at(q * cos(e) * sin(a), 0.36 * s + q * sin(e), q * cos(e) * cos(a), a, () => g.quad([-l * 0.4, 0, 0], [l * 0.4, 0, 0], [l * 0.25, l, 0], [-l * 0.25, l, 0]).quad([l * 0.4, 0, 0], [-l * 0.4, 0, 0], [-l * 0.25, l, 0], [l * 0.25, l, 0]), { pitch: -e * 0.8 })
  }
})
/** Marble half-bowl sundial on a reused column. Faces +Z. */
export const sundial = at('sundial', {}, (g) => {
  const n = g.level ? 8 : 20
  g.use(M.marble, 0xddd3c0).box(0, -0.3, 0, 0.56, 0.44, 0.56, { bevel: 0.02 })
  g.use(M.proconnesian, 0xe9e2d4).lathe([[0.2, 0.14], [0.17, 0.2], [0.155, 1.0], [0.18, 1.05]], { seg: n })
  g.use(M.marble, 0xeee5d5).box(0, 1.05, 0, 0.46, 0.09, 0.4, { bevel: 0.015 }).box(0, 1.14, -0.13, 0.46, 0.36, 0.14, { bevel: 0.02 })
  for (const s of [-1, 1]) g.box(s * 0.2, 1.14, 0.04, 0.06, 0.36, 0.26, { bevel: 0.015 })
  g.use(M.marble, 0xe2d8c4).surf(n, 6, (u, v) => { const a = PI * u, e = (v * PI) / 2; return [-0.17 * cos(a) * cos(e), 1.5 - 0.17 * sin(a) * cos(e) - 0.001, -0.06 + 0.17 * (1 - sin(e)) * 0.9 + 0 * a] })
  if (g.level) return
  g.use(M.dirt, 0x54493c)
  for (let i = 1; i < 6; i++) { const a = (PI * i) / 6; g.at(0, 1.495, -0.05, () => g.box(0, -0.16, 0, 0.004, 0.13, 0.012), { roll: a - PI / 2 }) }
  g.use(M.iron, 0x8d8378).tube([[0, 1.5, -0.06], [0, 1.49, 0.12]], 0.005, { seg: 4 })
})
/** Long marble or stone trough with standing water. */
export const trough = at('trough', {}, (g) => {
  g.use(M.limestone, 0xdacdb6)
  const b = g.level ? 0 : 0.025
  for (const s of [-1, 1]) g.box(0, -0.2, s * 0.29, 1.7, 0.72, 0.13, { bevel: b }).box(s * 0.79, -0.2, 0, 0.13, 0.72, 0.5, { bevel: b })
  g.use(M.wetstone, 0xb9b09a).quad([-0.75, 0.2, 0.24], [0.75, 0.2, 0.24], [0.75, 0.2, -0.24], [-0.75, 0.2, -0.24])
  g.use(M.wetstone, 0x64797a).quad([-0.75, 0.4, 0.24], [0.75, 0.4, 0.24], [0.75, 0.4, -0.24], [-0.75, 0.4, -0.24])
})
/** Split logs stacked between two posts against a wall at z = 0. */
export const firewood = at('firewood', { far: 45 }, (g) => {
  if (g.level) return g.use(M.timber, 0xb59a7c).box(0, 0, 0.28, 2.1, 1.0, 0.5, { bevel: 0 })
  const r = random(9)
  for (let j = 0; j < 7; j++) for (let i = 0; i < 13; i++) { const q = 0.065 + r() * 0.022, x = -0.98 + i * 0.163 + (j % 2) * 0.07 + (r() - 0.5) * 0.02; if (j === 6 && (i < 2 || i > 9)) continue; g.use(M.timber, L.shadeOf([0xe0c39c, 0xb99a78, 0xc9ab84][i % 3], 0.85 + 0.3 * r())).at(x, 0.07 + j * 0.138, 0.28 + (r() - 0.5) * 0.06, r() * 0.06, () => g.lathe([[q, -0.25], [q * (0.9 + 0.2 * r()), 0.25], [0, 0.25]], { seg: 5 }), { pitch: PI / 2, roll: r() * 3 }) }
  g.collider(() => g.box(0, 0, 0.28, 2.1, 1.0, 0.5))
  g.use(M.timber, 0xc9ab8c)
  for (const s of [-1, 1]) g.box(s * 1.1, -0.3, 0.28, 0.08, 1.45, 0.08)
})
/** Clay tube hives laid in rows under a board, as they are still kept round the Aegean. */
export const hives = at('hives', { far: 45 }, (g) => {
  const seg = g.level ? 6 : 10
  g.use(M.limestone, 0xcabfa8).box(0, -0.4, 0, 2.2, 0.62, 0.9, { bevel: 0.02 })
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4 - j; i++) g.at(-0.78 + i * 0.52 + j * 0.26, 0.45 + j * 0.42, 0, 0, () => { g.use(M.terracotta, [0xd2a07c, 0xc08a62, 0xdcb48c][(i + j) % 3]).lathe([[0.21, -0.42], [0.2, 0.36], [0.23, 0.42], [0.19, 0.42]], { seg }).use(M.planks, 0x8f7350).lathe([[0.19, 0.37], [0, 0.372]], { seg }); g.use(M.dirt, 0x1a1512).lathe([[0.022, 0.38], [0, 0.381]], { y: 0, z: 0.12, seg: 6 }) }, { pitch: PI / 2 })
  g.use(M.planks, 0xa68a68).at(0, 1.14, 0, () => g.box(0, 0, 0, 2.0, 0.04, 1.05), { roll: 0.02 })
  g.use(M.rubble, 0xcfc2ac).ball(-0.5, 1.22, 0.1, 0.1, { seg: 6 }).ball(0.6, 1.22, -0.15, 0.12, { seg: 6 })
})
/** Jars, basket and a hoe leaning, for the corner of a garden. */
export const tools = at('tools', { far: 40, plain: 0 }, (g) => {
  g.at(-0.35, 0, 0.25, 0.5, () => amphora(g, 0, 0.6, 0xd0a184))
  g.at(0.25, 0, 0.32, 0, () => basket(g, 1, 0.24, 0.26, 0xc9b184))
  g.use(M.planks, 0xb09470).tube([[0.62, 0, 0.35], [0.7, 1.45, 0.04]], 0.017, { seg: 6 }).tube([[0.82, 0, 0.38], [0.78, 1.55, 0.04]], 0.016, { seg: 6 })
  g.use(M.iron, 0x7d7368).at(0.62, 0.03, 0.36, 0.3, () => g.box(0, 0, 0.09, 0.16, 0.012, 0.22), { pitch: 0.5 }).at(0.82, 0.02, 0.39, 0, () => g.box(0, 0, 0, 0.2, 0.24, 0.014))
})

/**
 * Trodden or paved path along points [[x, z]…], w wide, following the ground: y(x, z) gives its height. Slabs lie a little uneven.
 * mat M.paving for a paved way with kerbs, M.gravel for a trodden one. Drawn for walkers only; the ground itself stays the floor.
 */
export function path(g, pts, w, y, { mat = M.paving, tint = 0xe2d7c3, step = 1.2, lift = 0.03, kerb = mat === M.paving, seed = 3 } = {}) {
  const r = random(seed), solid = g.solid, P2 = []
  g.solid = false
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = i ? 1 : 0; k <= n; k++) P2.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]) }
  const side = P2.map((p, i) => { const a = P2[max(0, i - 1)], b = P2[min(P2.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
  const wob = P2.map(() => [1 + (r() - 0.5) * 0.12, 1 + (r() - 0.5) * 0.12]), Q = (i, s, k = 1, up = 0) => { const h = (s < 0 ? wob[i][0] : wob[i][1]) * (w / 2) * k, x = P2[i][0] + side[i][0] * s * h, z = P2[i][1] + side[i][1] * s * h; return [x, y(x, z) + lift + up, z] }
  g.use(mat, tint)
  for (let i = 0; i < P2.length - 1; i++) for (const [p, q] of [[-1, 0], [0, 1]]) g.quad(Q(i, -1 * 0 + (p < 0 ? -1 : 0), p < 0 ? 1 : 0), Q(i, q ? 1 : 0, q ? 1 : 0), Q(i + 1, q ? 1 : 0, q ? 1 : 0), Q(i + 1, p < 0 ? -1 : 0, p < 0 ? 1 : 0))
  if (kerb) for (let i = 0; i < P2.length - 1; i++) for (const s of [-1, 1]) { const a = Q(i, s), b = Q(i + 1, s), l = hypot(b[0] - a[0], b[2] - a[2]); g.use(M.limestone, L.shadeOf(0xd6cab4, 0.88 + 0.2 * r())).at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.22, (a[2] + b[2]) / 2, Math.atan2(b[0] - a[0], b[2] - a[2]), () => g.box(0, 0, 0, 0.17, 0.29 + r() * 0.03, l - 0.012, { bevel: 0.02, skip: 'bottom' }), { pitch: -Math.atan2(b[1] - a[1], l) }) }
  g.solid = solid
}
/** Low dry wall of field stones along points, standing on the ground, with a coping. Collides. */
export function lowWall(g, pts, y, { h = 1.0, t = 0.45, mat = M.rubble, tint = 0xe2d5c0, cap = M.limestone } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], l = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, round(l / 2.4))
    for (let k = 0; k < n; k++) {
      const p = [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)], q = [lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)], ya = y(...p), yb = y(...q), lo = min(ya, yb) - 0.7, top = max(ya, yb) + h, d = l / n
      g.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, -Math.atan2(q[1] - p[1], q[0] - p[0]), () => {
        g.collidable(() => g.use(mat, tint).box(0, lo, 0, d + 0.02, top - lo, t, { bevel: 0 }))
        if (g.level !== 2) { const m2 = max(1, round(d / 0.8)); for (let j = 0; j < m2; j++) g.use(cap, L.shadeOf(0xd9cdb6, 0.86 + 0.2 * g.rand())).box(-d / 2 + ((j + 0.5) * d) / m2, top - 0.01, 0, d / m2 - 0.01, 0.11 + 0.03 * g.rand(), t + 0.1, { bevel: g.level ? 0 : 0.025 }) }
      })
    }
  }
}
/** Rows of graves with their stones at the head: [[x, z, kind, marker?, yaw?]…], y height of the ground. yaw 0 = head towards −Z. */
export function graves(m, g, list, y = 0) {
  for (const [x, z, k = 0, mark = -1, a = 0] of list) {
    L.put(m, g, grave(m, k), x, y, z, a)
    if (mark >= 0) { const d = k === 3 ? 0.92 : 1.24; L.put(m, g, marker(m, mark), x - d * sin(a), y, z - d * cos(a), a + 0.03) }
  }
}
/** Lean-to shed against a wall at z = 0, open to +Z: posts, tiled roof, back boards; w wide, d deep. Things under it are the caller's. */
export function shed(m, g, x, y, z, yaw, { w = 4.2, d = 2.4, h = 2.25, tint = 0xc4a684 } = {}) {
  g.at(x, y, z, yaw, () => {
    g.use(M.timber, tint)
    const n = max(2, round(w / 2.1))
    for (let i = 0; i <= n; i++) { const X = lerp(-w / 2 + 0.1, w / 2 - 0.1, i / n); g.collidable(() => g.box(X, -0.3, d - 0.15, 0.14, h + 0.3, 0.14, { bevel: 0.01 })); g.box(X, -0.3, 0.09, 0.12, h + 1.0, 0.12) }
    if (g.level) { g.use(M.rooftile).quad([-w / 2 - 0.2, h + 0.1, d + 0.25], [w / 2 + 0.2, h + 0.1, d + 0.25], [w / 2 + 0.2, h + 0.95, 0], [-w / 2 - 0.2, h + 0.95, 0]); return }
    g.box(0, h, d - 0.15, w, 0.14, 0.15).box(0, h + 0.68, 0.09, w, 0.12, 0.14)
    const a = Math.atan2(0.68, d - 0.24)
    for (let i = 0; i <= n * 2; i++) g.at(lerp(-w / 2 + 0.1, w / 2 - 0.1, i / (2 * n)), h + 0.5, d / 2, 0, () => g.box(0, 0, 0, 0.09, 0.1, d + 0.5), { pitch: a })
    g.use(M.planks, 0x9d8262).quad([w / 2 + 0.2, h + 0.09, d + 0.25], [-w / 2 - 0.2, h + 0.09, d + 0.25], [-w / 2 - 0.2, h + 0.95, 0], [w / 2 + 0.2, h + 0.95, 0])
    g.use(M.rooftile).tiles([-w / 2 - 0.2, h + 0.14, d + 0.25], [w / 2 + 0.2, h + 0.14, d + 0.25], [w / 2 + 0.2, h + 1.0, 0], [-w / 2 - 0.2, h + 1.0, 0], { relief: 1 })
  })
}
/** Two posts and a line with washed altar cloths drying. */
export const line = at('line', { far: 40, plain: 0, solid: false }, (g) => {
  g.use(M.timber, 0xbfa384); for (const s of [-1, 1]) g.tube([[s * 2, -0.3, 0], [s * 2.04, 1.95, 0]], 0.045, { seg: 6 })
  const sag = (x) => 1.88 - 0.12 * (1 - (x / 2) ** 2)
  g.use(M.timber, 0xcab694).tube(Array.from({ length: 9 }, (_, i) => { const x = -2 + i * 0.5; return [x, sag(x), 0] }), 0.007, { seg: 4 })
  for (const [x0, w, h, c, k] of [[-1.7, 0.9, 0.8, 0xf0e8d6, 1], [-0.6, 0.6, 1.05, 0xf4eee0, 2], [0.25, 1.3, 0.75, 0xe9dcc2, 3]]) for (const f of [0, 1]) g.use(M.cloth, c).surf(8, 5, (u, v) => { const x = x0 + u * w; return [x + 0.02 * v * sin(k), sag(x) - v * h * (1 - 0.04 * sin(u * 9 + k)), 0.05 * v * sin(u * 7 + k * 2) + (f ? -0.004 : 0.004)] }, { flip: !f })
})
/**
 * Wall round a precinct in straight runs, made of repeated stretches of about 4 m: footings that reach down to uneven ground, tile coping, and arched
 * gates in a higher piece of wall with little roofs and marble thresholds.
 * runs: { side, X, a, b, gates: [x…] } as in L.face; x of a gate from the left end seen from outside. gate: [width, height to the springing].
 */
export function enclosure(m, name, runs, { h = 2.7, t = 0.5, wall = [M.rubble, 0xeaddca], down = 1.3, gate = [2.6, 2.3] } = {}) {
  const [w, gh] = gate, G = w + 1.7, H2 = gh + w * 0.4 + 0.62, S = 4, id = `${name}-${wall[0]}`
  const top = (g, l, y) => {
    const rel = { relief: g.level ? 0 : 1 }
    g.use(M.rooftile).tiles([0, y - 0.02, 0.14], [l, y - 0.02, 0.14], [l, y + 0.22, -t / 2], [0, y + 0.22, -t / 2], rel).tiles([l, y - 0.02, -t - 0.14], [0, y - 0.02, -t - 0.14], [0, y + 0.22, -t / 2], [l, y + 0.22, -t / 2], rel)
  }
  const foot = (g, l) => g.use(M.ashlar, 0xd8ccb8).box(l / 2, -down, -t / 2, l, down + 0.02, t + 0.16, { bevel: 0, skip: 'bottom leftright' })
  const plain = L.piece(m, id + '-wall', { far: 70, plain: 320, end: 1300 }, (g) => { g.use(...wall).wall(S, 0, h, t, [], {}); foot(g, S); const q = g.solid; g.solid = false; top(g, S, h); g.solid = q })
  const door = L.piece(m, id + '-gate', { far: 90, plain: 320, end: 1300 }, (g) => {
    const o = { x: G / 2, y: 0, w, h: gh, arch: 0.8 }, q = g.solid
    g.use(...wall).wall(G, 0, H2, t, [o], { seg: g.level ? 6 : 14 }); foot(g, G)
    g.solid = false
    top(g, G, H2)
    if (g.level !== 2) {
      L.voussoirs(g, o, { w: 0.34, hood: true })
      g.use(M.marble, 0xdcd1be).box(o.x, -0.12, -t / 2, w - 0.02, 0.16, t + 0.5, { bevel: g.level ? 0 : 0.03 })
      for (const s of [-1, 1]) g.box(o.x + s * (w / 2 - 0.03), gh - 0.16, -t / 2, 0.24, 0.16, t + 0.12, { bevel: g.level ? 0 : 0.02 })
    }
    if (!g.level) g.at(o.x, 0.04, 0, () => P.doors(g, w, gh - 0.04, { open: 1.42, mat: M.planks, tint: 0xa8825c, panels: 4 }))
    g.solid = q
  })
  m.part(name, { far: 1300 }, (g) => {
    const r = random(name.length * 7), tint = () => L.shadeOf(0xffffff, 0.93 + 0.07 * r())
    const fill = (a, b) => { const n = max(1, round((b - a) / S)), k = (b - a) / n; for (let i = 0; i < n; i++) L.put(m, g, plain, a + i * k, 0, 0, 0, { scale: [k / S, 1, 1], tint: tint() }) }
    for (const q of runs) L.face(g, q.side, q.X, q.a, q.b, (l) => { let x = 0; for (const c of q.gates ?? []) { fill(x, c - G / 2); L.put(m, g, door, c - G / 2, 0, 0); x = c + G / 2 } fill(x, l) })
  })
}
/** Marble dress of an arched gate at the origin, facing +Z: posts with imposts, archivolt, worn sill, slab with three crosses, two lamps. w, h: opening. */
export function gateFront(m, g, w, h, { slab = true, top = h + w / 2 + 0.62 } = {}) {
  const b = g.level ? 0 : 0.02
  for (const s of [-1, 1]) { const x = s * (w / 2 + 0.12); g.use(M.marble, 0xece3d2); g.collidable(() => g.box(x, 0, 0.03, 0.28, h - 0.02, 0.22, { bevel: b })); g.box(x, h - 0.02, 0.05, 0.4, 0.2, 0.32, { bevel: b }).box(x, 0, 0.05, 0.38, 0.24, 0.3, { bevel: b }) }
  L.ringArch(g.use(M.marble, 0xf0e8d8), 0, h + 0.16, 0.13, w / 2 - 0.02, 0.27, 0.13, g.level ? 8 : 22)
  g.use(M.marble, 0xdcd2c0).box(0, -0.16, 0.05, w + 0.1, 0.2, 0.75, { bevel: b })
  if (!slab) return
  g.use(M.proconnesian, 0xeee7da).box(0, top, 0.02, 1.5, 0.66, 0.1, { bevel: b })
  if (!g.level) g.use(M.marble, 0xf6eee0).at(0, top + 0.06, 0.09, () => { P.cross(g, 0.54, { mat: M.marble, t: 0.03 }); for (const s of [-1, 1]) g.at(s * 0.45, 0.05, 0, () => P.cross(g, 0.36, { mat: M.marble, t: 0.025 })) })
}
