// Squared-stone masonry with real blocks near the eye, and weathering painted into the vertex colours at every distance.
import { M } from '../../kit/materials.js'
import { PI, cos, floor, hypot, max, min, sin, smooth, sqrt } from '../../kit/geom.js'

const h1 = (i, s) => { const a = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return a - floor(a) }
export const noise1 = (x, s = 0) => { const i = floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i, s) * (1 - u) + h1(i + 1, s) * u }
export const noise2 = (x, y, s = 0) => { const i = floor(y), f = y - i, u = f * f * (3 - 2 * f); return noise1(x, s + i * 7.13) * (1 - u) + noise1(x, s + (i + 1) * 7.13) * u }

const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/**
 * One cut block over the cell c = [bottom left, bottom right, top right, top left] seen from outside. Its face stands `out` before the cell,
 * with a chamfer down to the joint. arris: edges (0 bottom, 1 right, 2 top, 3 left) that turn a corner; draw: the ones whose bevel this block draws.
 */
export function block(g, c, out, { chamfer = 0.028, arris = [], draw = [], bevel = 0.022 } = {}) {
  const n = g.newell(c), d = c.map((p, i) => unit(sub(c[(i + 1) % 4], p))), ins = [0, 1, 2, 3].map((e) => (arris.includes(e) ? -(out - bevel) : chamfer)), ao = g.wear
  const p = c.map((q, i) => add(add(add(q, d[i], ins[(i + 3) % 4]), d[(i + 3) % 4], -ins[i]), n, out))
  g.quad(...p)
  g.wear = ao * 0.62
  for (let i = 0; i < 4; i++) if (!arris.includes(i)) g.quad(c[i], c[(i + 1) % 4], p[(i + 1) % 4], p[i])
  g.wear = ao
  for (const e of draw) {
    const j = (e + 1) % 4, o = d[(e + 3) % 4], q = [p[e], p[j]].map((v) => add(add(v, o, bevel), n, -bevel))
    g.quad(p[e], q[0], q[1], p[j]).tri(c[e], q[0], p[e]).tri(c[j], p[j], q[1])
  }
  return g
}

/** Colours for single stones round a base tint. */
export const stones = (rand, tint, spread = 0.13) => () => {
  const v = 1 + rand.range(-spread, spread * 0.7), w = rand.range(-0.035, 0.035)
  return [16, 8, 0].reduce((t, s, i) => t | (min(255, max(0, ((tint >> s) & 255) * v * (1 + (i - 1) * -w))) << s), 0)
}

/**
 * Courses on the plane z facing +Z, from x0 to x1, n courses of height ch above y. len = [shortest, longest] block.
 * level 0: single blocks. level 1: flat pieces with the scanned ashlar. arris: [left, right] ends that turn a corner. tooth: alternate courses shifted.
 * arch: { y, R } keeps a round opening centred on x = 0 free, up to its extrados.
 */
export function courses(g, x0, x1, y, ch, n, z, { level = 0, len = [0.8, 1.4], arris = [false, false], tooth = 0, arch = null, tint = 0xd8ccb4, out = 0.03, mat = M.limestone, flat = M.ashlar, spread = 0.13, rand = g.rand } = {}) {
  const col = stones(rand, tint, level ? spread * 0.45 : spread), [a, b] = level ? [2.2, 3.2] : len
  const row = (l0, l1, r0, r1, y0, y1, al, ar) => { // left edge l0 → l1, right edge r0 → r1 (bottom → top)
    const L = max(l0, l1), R = min(r0, r1), xs = []
    for (let x = L + rand.range(a * 0.6, b); x < R - a * 0.55; x += rand.range(a, b)) xs.push(x)
    let p = [l0, l1]
    for (let i = 0; i <= xs.length; i++) {
      const q = i < xs.length ? [xs[i], xs[i]] : [r0, r1], c = [[p[0], y0, z], [q[0], y0, z], [q[1], y1, z], [p[1], y1, z]]
      if (level) g.use(flat, col(), 1, 0.95).quad(...c)
      else {
        const e = [...(i === xs.length && ar ? [1] : []), ...(i === 0 && al ? [3] : [])]
        block(g.use(mat, col(), 1, 0.95), c, e.length ? out : out * rand.range(0.45, 1), { arris: e, draw: e.filter((k) => k === 1) })
      }
      p = q
    }
  }
  for (let k = 0; k < n; k++) {
    const y0 = y + k * ch, y1 = y0 + ch, t = (k % 2) * tooth
    if (arch && y1 > arch.y + 1e-3 && y0 < arch.y + arch.R - 1e-3) {
      const e = [y0, y1].map((v) => sqrt(max(0, arch.R ** 2 - (v - arch.y) ** 2)))
      // a course that rises above the crown closes over it
      const top = arch.y + arch.R
      if (y1 > top + 0.05) e[1] = (-e[0] * (y1 - top)) / (top - y0)
      row(x0 + t, x0 + t, -e[0], -e[1], y0, y1, arris[0], false)
      row(e[0], e[1], x1 + t, x1 + t, y0, y1, false, arris[1])
    } else row(x0 + t, x0 + t, x1 + t, x1 + t, y0, y1, arris[0], arris[1])
  }
  return g
}

/** Free-standing pier or wall w × d centred on the axis: four faces of courses with sharp corners. */
export function pier(g, w, d, y, ch, n, options = {}) {
  for (let s = 0; s < 4; s++) g.at(0, 0, 0, (s * PI) / 2, () => courses(g, s % 2 ? -d / 2 : -w / 2, s % 2 ? d / 2 : w / 2, y, ch, n, s % 2 ? w / 2 : d / 2, { ...options, arris: [true, true] }))
  return g
}

/** Round arch of n voussoirs through the depth d (centred on z = 0): both faces and the soffit. Springing at y. */
export function ring(g, y, r, t, d, n, { level = 0, tint = 0xd8ccb4, mat = M.limestone, flat = M.limestone, out = 0.05, rows = 6, rand = g.rand } = {}) {
  const col = stones(rand, tint), P = (q, a, z) => [q * cos(a), y + q * sin(a), z]
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI, b = ((i + 1) / n) * PI
    for (const s of [0, PI]) g.at(0, 0, 0, s, () => {
      const c = [P(r, a, d / 2), P(r + t, a, d / 2), P(r + t, b, d / 2), P(r, b, d / 2)]
      if (level) g.use(flat, col(), 0.97).quad(...c.map((p) => add(p, [0, 0, 1], out)))
      else block(g.use(mat, col()), c, out, { arris: [3], draw: [3] })
    })
    let z = -d / 2
    const m = level ? 2 : rows
    for (let k = 0; k < m; k++) {
      const e = k === m - 1 ? d / 2 : z + (d / m) * rand.range(0.8, 1.2), c = [P(r, a, z), P(r, a, e), P(r, b, e), P(r, b, z)], w = k === 0 || k === m - 1
      if (level) g.use(flat, col(), 0.92, 0.8).quad(...c.map((p) => [p[0], p[1], p[2] + (p[2] > 0 ? out : -out) * (w ? 1 : 0)]))
      else block(g.use(mat, col(), 0.95, 0.85), c, w ? out : out * rand.range(0.5, 1), { arris: k === 0 ? [3] : w ? [1] : [] })
      z = e
    }
  }
  return g
}

/** Row of long moulded or plain stones along X at the front edge z: a string course or cornice. */
export function string(g, x0, x1, y, h, z, proj, { level = 0, tint = 0xdcd2be, mat = M.limestone, rand = g.rand, deep = 0.5, lost = 0.06, back = false } = {}) {
  const col = stones(rand, tint)
  if (level) return g.use(mat, tint).box((x0 + x1) / 2, y, z + (proj - deep) / 2, x1 - x0, h, proj + deep, { skip: back ? 'left right' : 'back left right' })
  const n = Math.round((x1 - x0) / 1.32), w = (x1 - x0) / n
  for (let i = 0; i < n; i++) {
    const p = rand() < lost ? 0.05 : proj * rand.range(0.86, 1.04)
    g.use(mat, col()).box(x0 + (i + 0.5) * w, y, z + (p - deep) / 2, w - 0.006, h, p + deep, { bevel: 0.03, skip: back ? '' : 'back' })
  }
  return g
}

/**
 * Weathering for all vertices drawn by fn: large blotches, lime and dark streaks that run down from the level `top`, damp under `damp`.
 * Works in the coordinates of the model or proto.
 */
export function weathered(g, { seed = 1, top = 10, run = 5, lime = 0.6, dark = 0.6, moss = 0.35, blotch = 0.12, wet = null } = {}, fn) {
  const from = g.b.pos.length / 3
  fn(g)
  const { pos, col, nor } = g.b
  for (let i = from; i < pos.length / 3; i++) {
    const x = pos[i * 3] + pos[i * 3 + 2] * 0.73 + (nor[i * 3 + 2] < 0 ? 57 : 0), y = pos[i * 3 + 1], fall = top - y
    const c = [col[i * 4], col[i * 4 + 1], col[i * 4 + 2]], mix = (r, gg, b, k) => { c[0] += (r - c[0]) * k; c[1] += (gg - c[1]) * k; c[2] += (b - c[2]) * k }
    const n = 1 - blotch * 2 * (noise2(x * 0.45, y * 0.4, seed) - 0.35) - blotch * (noise2(x * 1.7, y * 1.1, seed + 5) - 0.5)
    for (let k = 0; k < 3; k++) c[k] *= n
    if (fall > -0.05) {
      const l = smooth(0.62, 0.86, noise1(x * 0.8, seed + 11)) * smooth(run * (0.4 + noise1(x * 0.8, seed + 12)), 0, fall)
      const d = smooth(0.42, 0.8, noise1(x * 1.15, seed + 21)) * smooth(run * (0.5 + noise1(x * 1.15, seed + 22)) * 1.2, 0, fall)
      mix(c[0] * 0.42, c[1] * 0.44, c[2] * 0.38, dark * d)
      mix(246, 240, 224, lime * l)
      const m = smooth(0.55, 0.8, noise2(x * 0.6, y * 0.5, seed + 31)) * smooth(run * 1.6, 0, fall)
      mix(92, 104, 52, moss * m)
    }
    if (wet) { const k = wet(pos[i * 3], y, pos[i * 3 + 2]); if (k > 0) mix(c[0] * 0.5, c[1] * 0.54, c[2] * 0.42, k) }
    for (let k = 0; k < 3; k++) col[i * 4 + k] = min(255, max(0, Math.round(c[k])))
  }
  return g
}
