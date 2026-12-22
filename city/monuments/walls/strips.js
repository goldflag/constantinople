// Long surfaces that follow a Run: wall faces, decks, trodden ground, colliders.
import { M } from '../../kit/materials.js'
import { abs, ceil, clamp, floor, lerp, max, min } from '../../kit/geom.js'
import { face } from './masonry.js'
import { noise2 } from './path.js'

const val = (v) => (typeof v === 'function' ? v : () => v)
/** Hand-built walls are never quite straight: small slow deviations in plan and height, the same for everything on the wall. */
export const sway = (s) => (noise2(s / 11, 0.3, 21) - 0.5) * 0.09
export const heave = (s) => (noise2(s / 8, 0.7, 22) - 0.5) * 0.08
const stations = (run, a, b, every = 1) => {
  const h = run.step * every, out = []
  for (let k = ceil(a / h + 1e-6); k * h < b - 0.02; k++) if (k * h > a + 0.02) out.push(k * h)
  return out
}
/** Station range [a, b] cut at the run's own stations; every 2nd, 3rd … for coarse versions. */
export const cuts = (run, a, b, every = 1) => [a, ...stations(run, a, b, every), b]

/**
 * Wall face along the run. side 1 = towards the enemy, −1 = towards the city. d: offset of the face, base: height curve of y = 0.
 * batter: metres the face leans back per metre of height. Everything else as in masonry.face, with x = s (city side) or −s (outside).
 */
export function wallFace(g, run, sa, sb, { side = 1, d, base, batter = 0, every = 1, alive = true, ...o }) {
  const D = val(d), Y = val(base), S = side > 0 ? (x) => -x : (x) => x
  const cache = new Map()
  const at = (x) => {
    let c = cache.get(x)
    if (!c) {
      const s = S(x), [nx, nz] = run.normal(s), [px, pz] = run.point(s), k = alive ? 1 : 0
      c = { p: [px, pz], n: [nx, nz], d: D(s) + sway(s) * k, y: Y(s) + heave(s) * k }
      cache.set(x, c)
    }
    return c
  }
  const map = (x, y, out) => {
    const c = at(x), q = c.d + side * (out - batter * y)
    return [c.p[0] + c.n[0] * q, c.y + y, c.p[1] + c.n[1] * q]
  }
  const x0 = side > 0 ? -sb : sa, x1 = side > 0 ? -sa : sb
  return face(g, { ...o, x0, x1, map, nor: (x) => { const { n } = at(x); return [n[0] * side, 0, n[1] * side] }, breaks: stations(run, sa, sb, every).map((s) => (side > 0 ? -s : s)) })
}
/** Horizontal strip between offsets d0 < d1 (towards the enemy). y0/y1 heights at the two edges. */
export function deck(g, run, sa, sb, { d0, d1, y0, y1 = y0, mat = M.paving, tint = 0xffffff, every = 1, shade = 1, ao = 1, alive = true, wear = 0.12, nor = [0, 1, 0] }) {
  const [A, B, U, V] = [d0, d1, y0, y1].map(val), S = cuts(run, sa, sb, every)
  if (g.visible) g.use(mat, tint, shade, ao)
  const c = [(tint >> 16) & 255, (tint >> 8) & 255, tint & 255]
  let last = null
  for (const s of S) {
    const [px, pz] = run.point(s), [nx, nz] = run.normal(s), k = alive ? 1 : 0, w = sway(s) * k, h = heave(s) * k
    const p = [[A(s), U(s)], [B(s), V(s)]].map(([d, y]) => [px + nx * (d + w), y + h, pz + nz * (d + w)])
    if (!g.visible) {
      if (last) g.colliderPoly([last[0], p[0], p[1], last[1]])
      last = p
      continue
    }
    const q = shade * (1 + (noise2(s / 4, 3.3, 9) - 0.5) * 2 * wear)
    g.rgb = c.map((v) => clamp(floor(v * q), 0, 255))
    const ids = p.map((v) => g.vertex(v, nor, v[0], -v[2]))

    if (last) {
      g.face(last[0], ids[0], ids[1])
      g.face(last[0], ids[1], last[1])
    }
    last = ids
  }
}
// Mean colour of the ground textures (public/tex/index.json), to show the tone of one with the grain of another.
const ALBEDO = { [M.dirt]: [0.3, 0.235, 0.16], [M.gravel]: [0.2884, 0.2486, 0.1888], [M.drygrass]: [0.3233, 0.2529, 0.1397], [M.grass]: [0.1085, 0.1197, 0.0415], [M.soil]: [0.135, 0.093, 0.058] }
/** The irregular field that decides how worn or overgrown a place is, about −0.5…0.5; the same for the ground and what grows on it. */
export const wild = (x, z, seed) => noise2(x / 6.5, z / 6.5, seed) * 0.42 + noise2(x / 19, z / 19, seed + 4) * 0.42 + noise2(x / 2.9, z / 2.9, seed + 1) * 0.16 - 0.5
/**
 * Trodden ground of one material whose tone passes softly from worn to overgrown: no edges to be seen from near or far.
 * mats: [[mat, tint]…] from the lowest to the highest value of the field; the first gives the grain, the others their colour.
 * mix(s, d01) shifts the balance towards the later ones. lift: bumps in metres. edge: how much it climbs at the feet of the walls.
 */
export function ground(g, run, sa, sb, { d0, d1, y, mats, mix = () => 0, res = 2, lift = 0.035, seed = 1, ao = 1, edge = 0.1, step = 0.24 }) {
  const [A, B] = [d0, d1].map(val), Y = typeof y === 'function' ? y : () => y, grain = ALBEDO[mats[0][0]]
  const tones = mats.map(([m, t]) => [(t >> 16) & 255, (t >> 8) & 255, t & 255].map((v, i) => v * (ALBEDO[m][i] / grain[i]) ** (1 / 2.2)))
  const n = max(1, Math.round((sb - sa) / res)), wide = B((sa + sb) / 2) - A((sa + sb) / 2), k = max(2, Math.round(wide / res)), pts = []
  for (let i = 0; i <= n; i++) {
    const s = lerp(sa, sb, i / n), [px, pz] = run.point(s), [nx, nz] = run.normal(s), row = [], end = min(1, min(s - sa, sb - s) / 2)
    for (let j = 0; j <= k; j++) {
      const t = j / k, d = lerp(A(s), B(s), t), x = px + nx * d, z = pz + nz * d, f = clamp((wild(x, z, seed) + mix(s, t, d)) / step + 0.5, 0, mats.length - 1.001), a = floor(f), sh = 0.86 + 0.28 * noise2(x / 6, z / 6, seed + 3)
      const h = end * lift * (noise2(x / 2.6, z / 2.6, seed + 2) - 0.5) * 2 + edge * max(0, 1 - min(d - A(s), B(s) - d) / 1.4) ** 2
      row.push({ p: [x, Y(s, d, t) + h, z], c: [0, 1, 2].map((q) => clamp(floor(lerp(tones[a][q], tones[a + 1]?.[q] ?? tones[a][q], f - a) * sh), 0, 255)) })
    }
    pts.push(row)
  }
  const old = [g.id, g.rgb, g.wear]
  g.id = mats[0][0]
  g.wear = floor(255 * ao)
  const id = pts.map((row, i) => row.map(({ p, c }, j) => {
    // Normals from the neighbours
    const l = pts[max(0, i - 1)][j].p, r = pts[min(n, i + 1)][j].p, u = row[max(0, j - 1)].p, w = row[min(k, j + 1)].p
    const e = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], f = [w[0] - u[0], w[1] - u[1], w[2] - u[2]], q = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], L = Math.hypot(...q) * (q[1] < 0 ? -1 : 1) || 1
    g.rgb = c
    return g.vertex(p, q.map((v) => v / L), p[0], -p[2])
  }))
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) {
    const [a, b, c, d] = [id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]]
    if ((i + j) % 2) g.face(a, b, c), g.face(a, c, d)
    else g.face(a, b, d), g.face(b, c, d)
  }
  ;[g.id, g.rgb, g.wear] = old
}
/** Vertical collider sheet along the run. */
export function fence(g, run, sa, sb, d, y0, y1, every = 2) {
  const [D, A, B] = [d, y0, y1].map(val), S = cuts(run, sa, sb, every)
  let last = null
  for (const s of S) {
    const p = run.point(s, D(s)), q = [[p[0], A(s), p[1]], [p[0], B(s), p[1]]]
    if (last) g.colliderPoly([last[0], q[0], q[1], last[1]])
    last = q
  }
}
export { abs, val }
