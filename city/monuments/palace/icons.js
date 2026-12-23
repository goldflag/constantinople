// Pictures in mosaic: flat shapes laid over each other, triangulated, and mapped onto walls, vaults, domes and floors.
// Figures follow ninth and tenth century work (Hagia Sophia, Hosios Loukas, Nea Moni); the floor scenes follow the
// mosaic of the great peristyle (Trilling 1989, Jobst/Erdal/Gurtner 1997).
import { ShapeUtils, Vector2 } from 'three'
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, hypot, lerp, max, min, sin, vec } from '../../kit/geom.js'
import { mixHex, shade } from './lib.js'
import { layout } from './letters.js'

export const GOLD = -1, DIM = -2, LIGHT = -3 // gold tesserae, darker gold, bright gold

/** Catmull-Rom through points of any dimension. */
export function spline(p, closed = false, k = 6) {
  const n = p.length, out = [], g = (i) => (closed ? p[(i + n) % n] : p[max(0, min(n - 1, i))])
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t
      out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)))
    }
  }
  if (!closed) out.push(p[n - 1])
  return out
}

/** Outline moved outwards by d (inwards when negative). */
export function grown(pts, d) {
  const n = pts.length, area = pts.reduce((q, a, i) => { const b = pts[(i + 1) % n]; return q + a[0] * b[1] - b[0] * a[1] }, 0), o = area > 0 ? 1 : -1
  return pts.map((b, i) => {
    let a = pts[(i + n - 1) % n], c = pts[(i + 1) % n]
    for (let j = 2; j < n && hypot(b[0] - a[0], b[1] - a[1]) < 1e-5; j++) a = pts[(i + n - j) % n]
    for (let j = 2; j < n && hypot(c[0] - b[0], c[1] - b[1]) < 1e-5; j++) c = pts[(i + j) % n]
    const p = [b[0] - a[0], b[1] - a[1]], q = [c[0] - b[0], c[1] - b[1]], lp = hypot(...p) || 1, lq = hypot(...q) || 1, u = p[1] / lp + q[1] / lq, v = -p[0] / lp - q[0] / lq, l = u * u + v * v, k = (2 * d * o) / max(1, l)
    return [b[0] + u * k, b[1] + v * k]
  })
}

export class Sheet {
  constructor() {
    this.layers = []
    this.t = [1, 0, 0, 0, 1, 0]
  }
  /** Draw inside a frame moved to x,y, scaled by s (sx = -1 mirrors), turned by r. */
  at(x, y, s, fn, { flip = false, r = 0 } = {}) {
    const o = this.t, c = cos(r) * s, q = sin(r) * s, f = flip ? -1 : 1
    const m = [c * f, -q, x, q * f, c, y]
    this.t = [o[0] * m[0] + o[1] * m[3], o[0] * m[1] + o[1] * m[4], o[0] * m[2] + o[1] * m[5] + o[2], o[3] * m[0] + o[4] * m[3], o[3] * m[1] + o[4] * m[4], o[3] * m[2] + o[4] * m[5] + o[5]]
    fn(this)
    this.t = o
    return this
  }
  fill(color, pts) {
    const t = this.t
    this.layers.push({ color, pts: pts.map(([x, y]) => [t[0] * x + t[1] * y + t[2], t[3] * x + t[4] * y + t[5]]) })
    return this
  }
  /**
   * Everything fn draws gets one dark contour around it, as the mosaicists set a row of dark tesserae round each figure. w in the units of
   * the current frame. Small things (gems, eyes, thin lines) are left out.
   */
  outlined(fn, { w = 0.007, color = 0x2e1d18 } = {}) {
    const at = this.layers.length, t = this.t, k = hypot(t[0], t[3]), d = w * k
    fn(this)
    const back = []
    for (const l of this.layers.slice(at)) {
      const x = l.pts.map((p) => p[0]), y = l.pts.map((p) => p[1])
      if (min(max(...x) - min(...x), max(...y) - min(...y)) > 0.016 * k || max(max(...x) - min(...x), max(...y) - min(...y)) > 0.1 * k) back.push({ color, pts: grown(l.pts, d) })
    }
    this.layers.splice(at, 0, ...back)
    return this
  }
  /** Broad shape in steps of tone, dark at its rim and light inside, lit from the upper left. d = width of one step. */
  mass(base, pts, d = 0.012, { k = 5, steps = 3 } = {}) {
    const p = spline(pts, true, k)
    this.fill(shade(base, 0.62), p)
    const tone = [shade(base, 0.82), base, mixHex(base, 0xffffff, 0.16)]
    for (let i = 0; i < steps; i++) this.fill(tone[i], grown(p, -d * (i + 0.7)).map(([x, y]) => [x - d * 0.35 * (i + 1), y + d * 0.2 * (i + 1)]))
    return this
  }
  blob(color, pts, k = 5) {
    return this.fill(color, spline(pts, true, k))
  }
  ellipse(color, x, y, rx, ry = rx, r = 0, n = 20) {
    return this.fill(color, Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, u = rx * cos(a), v = ry * sin(a); return [x + u * cos(r) - v * sin(r), y + u * sin(r) + v * cos(r)] }))
  }
  rect(color, x0, y0, x1, y1) {
    return this.fill(color, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])
  }
  /** Stroke of varying width: points [x, y, width?]. */
  limb(color, pts, { w = 0.02, curve = true, k = 5, cap = true } = {}) {
    let p = pts.map(([x, y, q]) => [x, y, q ?? w])
    if (curve && p.length > 2) p = spline(p, false, k)
    const L = [], R = [], n = p.length
    for (let i = 0; i < n; i++) {
      const a = p[max(0, i - 1)], b = p[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, h = max(p[i][2], 0.0005) / 2
      L.push([p[i][0] + nx * h, p[i][1] + ny * h])
      R.push([p[i][0] - nx * h, p[i][1] - ny * h])
      if (cap && (i === 0 || i === n - 1) && h > 0.004) {
        const s = i === 0 ? -1 : 1, d = [s * ny * h, -s * nx * h]
        const mid = [p[i][0] + d[0] * 0.8, p[i][1] + d[1] * 0.8]
        if (i === 0) L.unshift(mid); else L.push(mid)
      }
    }
    return this.fill(color, [...L, ...R.reverse()])
  }
  line(color, w, ...lines) {
    for (const l of lines) this.limb(color, l.map((p, i) => [p[0], p[1], p[2] ?? w * (i === 0 || i === l.length - 1 ? 0.5 : 1)]), { cap: false })
    return this
  }
  text(color, str, x, y, h, w = h * 0.13, vertical = false) {
    if (vertical) { [...str].forEach((c, i) => this.text(color, c, x, y - i * h * 1.25, h, w)); return this }
    for (const s of layout(str, h, 0.24).strokes) this.limb(color, s.map(([a, b]) => [x + a, y + b, w]), { curve: false, cap: false })
    return this
  }
  svg(scale = 300, pad = 0.1, bg = '#c79a3f') {
    const all = this.layers.flatMap((l) => l.pts), lo = [0, 1].map((k) => min(...all.map((p) => p[k])) - pad), hi = [0, 1].map((k) => max(...all.map((p) => p[k])) + pad)
    const hex = (c) => (c === GOLD ? '#d8a63c' : c === DIM ? '#b07c26' : c === LIGHT ? '#f3d27a' : '#' + c.toString(16).padStart(6, '0'))
    const W = (hi[0] - lo[0]) * scale, H = (hi[1] - lo[1]) * scale
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="${bg}"/>${this.layers.map((l) => `<path fill="${hex(l.color)}" d="M${l.pts.map(([x, y]) => `${((x - lo[0]) * scale).toFixed(1)} ${((hi[1] - y) * scale).toFixed(1)}`).join('L')}Z"/>`).join('')}</svg>`
  }
}

/** Closed outline without the points that lie within tol of the line between their neighbours. */
function simple(pts, tol) {
  const p = pts.filter((q, i) => { const o = pts[(i + 1) % pts.length]; return hypot(q[0] - o[0], q[1] - o[1]) > tol * 0.5 }), n = p.length
  if (n < 5) return p
  const keep = new Set(), far = p.reduce((b, q, i) => (hypot(q[0] - p[0][0], q[1] - p[0][1]) > hypot(p[b][0] - p[0][0], p[b][1] - p[0][1]) ? i : b), 0)
  const run = (a, b) => {
    const A = p[a], B = p[b % n], dx = B[0] - A[0], dy = B[1] - A[1], l = dx * dx + dy * dy || 1e-9
    let best = tol, at = -1
    for (let i = a + 1; i < b; i++) { const t = min(1, max(0, ((p[i][0] - A[0]) * dx + (p[i][1] - A[1]) * dy) / l)), d = hypot(p[i][0] - A[0] - t * dx, p[i][1] - A[1] - t * dy); if (d > best) best = d, at = i }
    if (at < 0) return
    keep.add(at); run(a, at); run(at, b)
  }
  keep.add(0).add(far); run(0, far); run(far, n)
  return [...keep].sort((a, b) => a - b).map((i) => p[i])
}
const within = ([x, y], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }
const extent = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y } return [a, b, c, d] }
/** Layers without those that one later layer covers completely. */
function visible(layers) {
  const box = layers.map((l) => extent(l.pts))
  return layers.filter((l, k) => {
    const a = box[k]
    for (let j = k + 1; j < layers.length; j++) {
      const b = box[j]
      if (a[0] < b[0] || a[1] < b[1] || a[2] > b[2] || a[3] > b[3]) continue
      const q = layers[j].pts
      if (l.pts.every((p, i) => { const o = l.pts[(i + 1) % l.pts.length]; return within(p, q) && within([(p[0] + o[0]) / 2, (p[1] + o[1]) / 2], q) })) return false
    }
    return true
  })
}
/**
 * Lay a sheet on a surface. map(x, y, lift) → point in the frame of g, with x to the right and y up seen from the front.
 * step = longest edge after subdivision (small on tight curves). lift grows a little per layer to keep the order. R = radius of a hollow surface, round = curved
 * along x only, 'y' = along y only. tol = how far outlines may be simplified: coarser on vaults, which nobody sees from closer than some metres.
 */
export function lay(g, sheet, map, { step = 0.4, lift = 0.004, per = 0.0004, tint = 0xffffff, R = 0, round = false, tol = R ? 0.0032 : 0.0011, mat = M.mosaic, fade = 0 } = {}) {
  // On a hollow surface a long straight edge comes closer to the viewer than the surface itself, so edges stay short enough
  // for the next layer to clear them.
  if (R) { per = max(per, 0.002); lift = max(lift, 0.0035 * R); step = min(step, Math.sqrt(8 * R * per * 0.9)) }
  // Layers that do not touch share a height, so that the picture stays thin.
  const layers = visible(sheet.layers.map((l) => ({ color: l.color, pts: simple(l.pts, tol) })).filter(({ pts }) => { let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1] }); return pts.length > 2 && Math.abs(a) > tol * tol * 14 }))
  const boxes = layers.map((l) => extent(l.pts)), depth = []
  boxes.forEach((a, k) => { let d = 0; for (let j = 0; j < k; j++) { const b = boxes[j]; if (depth[j] >= d && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) d = depth[j] + 1 } depth.push(d) })
  layers.forEach(({ color, pts }, k) => {
    let p = pts.map(([x, y]) => new Vector2(x, y))
    if (p.length < 3) return
    if (ShapeUtils.area(p) < 0) p.reverse()
    const verts = p.map((q) => [q.x, q.y]), work = ShapeUtils.triangulateShape(p, []), h = lift + per * depth[k], cache = new Map(), ids = []
    if (color < 0 && mat !== M.mosaic) g.use(mat, color === DIM ? 0xb98a3c : 0xe0bc68)
    else if (color < 0) g.use(M.goldmosaic, color === GOLD ? 0xf4dfb2 : color === DIM ? 0xc79a5c : 0xfff6df)
    else g.use(mat, fade ? mixHex(color, 0xc4ab84, fade) : tint === 0xffffff ? color : shade(color, (tint & 255) / 255))
    const mid = (i, j) => {
      const key = i < j ? i * 65536 + j : j * 65536 + i
      if (!cache.has(key)) { cache.set(key, verts.length); verts.push([(verts[i][0] + verts[j][0]) / 2, (verts[i][1] + verts[j][1]) / 2]) }
      return cache.get(key)
    }
    const len = (i, j) => (round ? Math.abs(verts[i][round === 'y' ? 1 : 0] - verts[j][round === 'y' ? 1 : 0]) : hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1]))
    const put = (i) => {
      if (ids[i] !== undefined) return ids[i]
      const [x, y] = verts[i], q = map(x, y, h), e = 0.004
      const n = vec.norm(vec.cross(vec.sub(map(x + e, y, h), q), vec.sub(map(x, y + e, h), q)))
      return (ids[i] = g.vertex(q, n, x, y))
    }
    while (work.length) {
      const [a, b, c] = work.pop(), l = [len(a, b), len(b, c), len(c, a)]
      const m = l.map((q) => q > step), s = m.filter(Boolean).length
      if (!s) { g.face(put(a), put(b), put(c)); continue }
      if (s === 3) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); work.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]) }
      else if (s === 1) { if (m[0]) { const x = mid(a, b); work.push([a, x, c], [x, b, c]) } else if (m[1]) { const x = mid(b, c); work.push([a, b, x], [a, x, c]) } else { const x = mid(c, a); work.push([a, b, x], [x, b, c]) } }
      else if (!m[0]) { const y = mid(b, c), z = mid(c, a); work.push([z, y, c], [a, b, y], [a, y, z]) }
      else if (!m[1]) { const x = mid(a, b), z = mid(c, a); work.push([a, x, z], [x, b, c], [x, c, z]) }
      else { const x = mid(a, b), y = mid(b, c); work.push([x, b, y], [a, x, y], [a, y, c]) }
    }
  })
}

// ---------------------------------------------------------------- faces and figures

const DARK = 0x3a221c, SKIN = 0xe2b48c, OLIVE = 0xa88a62, ROSE = 0xd48a70, WHITE = 0xf6efdf
/** Head centred on 0,0 with the face one unit high. */
export function face(s, x, y, h, { hair = 0x5a3a26, beard = 0, long = false, veil = false, old = false, skin = SKIN, look = 0.02, crown = false, part = true } = {}) {
  s.at(x, y, h, () => {
    if (!veil) s.blob(shade(hair, 0.8), long ? [[0, 0.66], [0.38, 0.52], [0.48, 0.1], [0.46, -0.35], [0.36, -0.72], [0.2, -0.6], [-0.2, -0.6], [-0.36, -0.72], [-0.46, -0.35], [-0.48, 0.1], [-0.38, 0.52]] : [[0, 0.64], [0.36, 0.52], [0.46, 0.15], [0.42, -0.12], [0.3, -0.2], [-0.3, -0.2], [-0.42, -0.12], [-0.46, 0.15], [-0.36, 0.52]])
    s.fill(shade(skin, 0.82), [[-0.17, -0.3], [0.17, -0.3], [0.2, -0.78], [-0.2, -0.78]])
    s.fill(OLIVE, [[-0.16, -0.46], [0.16, -0.46], [0.13, -0.58], [-0.13, -0.58]])
    s.blob(shade(skin, 0.74), [[0, 0.5], [0.25, 0.42], [0.36, 0.14], [0.33, -0.14], [0.2, -0.42], [0, -0.54], [-0.2, -0.42], [-0.33, -0.14], [-0.36, 0.14], [-0.25, 0.42]])
    s.blob(skin, [[-0.02, 0.47], [0.2, 0.4], [0.3, 0.14], [0.26, -0.14], [0.14, -0.4], [-0.02, -0.5], [-0.19, -0.4], [-0.31, -0.14], [-0.34, 0.14], [-0.24, 0.4]])
    s.blob(shade(mixHex(skin, 0xffffff, 0.35), 1), [[-0.02, 0.42], [0.15, 0.36], [0.17, 0.22], [-0.02, 0.18], [-0.2, 0.22], [-0.18, 0.36]])
    for (const k of [-1, 1]) {
      s.ellipse(ROSE, k * 0.2, -0.13, 0.07, 0.05, k * 0.3, 10)
      s.line(OLIVE, 0.035, [[k * 0.29, 0.0], [k * 0.2, -0.05], [k * 0.08, -0.02]])
      s.fill(WHITE, spline([[k * 0.07, 0.055], [k * 0.17, 0.115], [k * 0.28, 0.05], [k * 0.17, 0.01]], true, 3))
      s.ellipse(DARK, k * 0.17 + look, 0.065, 0.045, 0.048, 0, 10)
      s.line(DARK, 0.032, [[k * 0.05, 0.055], [k * 0.17, 0.13], [k * 0.31, 0.04]])
      s.line(shade(hair, 0.7), old ? 0.045 : 0.04, [[k * 0.05, 0.17], [k * 0.18, 0.225], [k * 0.33, 0.14]])
    }
    s.line(shade(skin, 0.62), 0.032, [[0.05, 0.17], [0.045, 0.0], [0.075, -0.14], [0.02, -0.17], [-0.05, -0.15]])
    s.line(mixHex(skin, 0xffffff, 0.6), 0.035, [[0.0, 0.16], [0.0, 0.0], [0.01, -0.11]])
    if (beard) {
      s.blob(beard, long ? [[-0.33, -0.05], [-0.24, -0.2], [-0.1, -0.21], [0, -0.17], [0.1, -0.21], [0.24, -0.2], [0.33, -0.05], [0.31, -0.35], [0.17, -0.62], [0, -0.7], [-0.17, -0.62], [-0.31, -0.35]] : [[-0.33, 0], [-0.22, -0.18], [0, -0.17], [0.22, -0.18], [0.33, 0], [0.29, -0.34], [0.14, -0.62], [0, -0.68], [-0.14, -0.62], [-0.29, -0.34]])
      s.line(shade(beard, old ? 0.75 : 1.5), 0.022, [[-0.2, -0.24], [-0.16, -0.42], [-0.05, -0.6]], [[0.2, -0.24], [0.16, -0.42], [0.05, -0.6]], [[-0.1, -0.34], [-0.05, -0.5], [-0.01, -0.64]], [[0.1, -0.34], [0.07, -0.5], [0.02, -0.62]])
      s.line(shade(beard, 0.75), 0.05, [[-0.17, -0.27], [-0.09, -0.2], [0, -0.21], [0.09, -0.2], [0.17, -0.27]])
    } else s.line(shade(skin, 0.7), 0.03, [[-0.06, -0.36], [0, -0.38], [0.06, -0.36]])
    s.line(0xa5483c, 0.045, [[-0.09, -0.265], [0, -0.25], [0.09, -0.265]])
    if (!veil && !crown) {
      if (part) s.blob(hair, [[0, 0.44], [-0.15, 0.4], [-0.29, 0.26], [-0.37, 0.02], [-0.44, 0.1], [-0.42, 0.42], [-0.22, 0.6], [0, 0.65], [0.22, 0.6], [0.42, 0.42], [0.44, 0.1], [0.37, 0.02], [0.29, 0.26], [0.15, 0.4]])
      else s.blob(hair, [[0, 0.34], [-0.22, 0.32], [-0.34, 0.12], [-0.42, 0.12], [-0.4, 0.42], [-0.2, 0.6], [0, 0.64], [0.2, 0.6], [0.4, 0.42], [0.42, 0.12], [0.34, 0.12], [0.22, 0.32]])
      s.line(shade(hair, old ? 0.8 : 1.45), 0.022, [[-0.02, 0.6], [-0.2, 0.48], [-0.34, 0.24]], [[0.02, 0.6], [0.2, 0.48], [0.34, 0.24]], [[0, 0.52], [-0.14, 0.45], [-0.28, 0.3]], [[0, 0.52], [0.14, 0.45], [0.28, 0.3]])
    }
  })
}
export function halo(s, x, y, r, { christ = false } = {}) {
  s.ellipse(0x7c2620, x, y, r * 1.09, r * 1.09, 0, 40).ellipse(WHITE, x, y, r * 1.045, r * 1.045, 0, 40).ellipse(LIGHT, x, y, r, r, 0, 40)
  if (!christ) return
  for (const a of [0, PI / 2, PI]) s.at(x, y, r, () => {
    s.fill(0x2f4f8f, [[0.2, -0.17], [0.98, -0.24], [0.98, 0.24], [0.2, 0.17]])
    s.fill(WHITE, [[0.2, -0.11], [0.97, -0.16], [0.97, 0.16], [0.2, 0.11]])
    s.ellipse(0x9c2a26, 0.78, 0, 0.1, 0.1, 0, 10)
  }, { r: a })
}
/** Folds and lights of a garment, each as a stripe in three steps of tone. */
const cloth = (s, base, folds, lights, w = 0.008) => {
  for (const [k, q] of [[0.84, 3.4], [0.66, 2], [0.46, 0.8]]) s.line(shade(base, k), w * q, ...folds)
  for (const [k, q] of [[0.2, 3], [0.42, 1.7], [0.78, 0.7]]) s.line(mixHex(base, 0xffffff, k), w * q, ...lights)
}
/** Hand of about 0.05: closed round something, or raised in blessing. k = size. */
const hand = (s, x, y, k, blessing = false, skin = SKIN) => s.at(x, y, k, () => {
  const d = shade(skin, 0.62), m = shade(skin, 0.84), l = mixHex(skin, 0xffffff, 0.35)
  if (blessing) {
    for (const [a, b, q] of [[-0.005, -0.012, 0.047], [0.006, 0.004, 0.05]]) s.limb(d, [[a, 0.01, 0.0125], [b, q, 0.0105]], { curve: false }).limb(skin, [[a, 0.01, 0.0085], [b, q - 0.001, 0.0065]], { curve: false })
    s.ellipse(d, 0, 0, 0.021, 0.0235).ellipse(skin, -0.001, 0.001, 0.0175, 0.02)
    for (const [a, b] of [[0.012, 0.014], [0.017, 0.004]]) s.limb(d, [[a - 0.002, b + 0.006, 0.013], [a - 0.012, b - 0.004, 0.012]], { curve: false }).limb(m, [[a - 0.002, b + 0.006, 0.0085], [a - 0.012, b - 0.004, 0.0075]], { curve: false })
    s.limb(d, [[-0.018, -0.002, 0.013], [-0.004, 0.012, 0.011]], { curve: false }).limb(l, [[-0.017, -0.002, 0.008], [-0.005, 0.011, 0.007]], { curve: false })
    return
  }
  s.ellipse(d, 0, 0, 0.023, 0.0255).ellipse(m, -0.001, 0.001, 0.019, 0.0215)
  for (let i = 0; i < 4; i++) { const v = 0.0145 - i * 0.0095; s.limb(d, [[-0.017, v - 0.002, 0.0105], [0.015, v, 0.0105]], { curve: false }).limb(i ? skin : l, [[-0.016, v - 0.002, 0.0068], [0.014, v, 0.0068]], { curve: false }) }
  s.limb(d, [[0.013, -0.012, 0.012], [0.011, 0.018, 0.01]], { curve: false }).limb(skin, [[0.013, -0.011, 0.0078], [0.011, 0.017, 0.006]], { curve: false })
})
/** Foot seen from the front and a little from the side, toes outwards: k = -1 left of the viewer, 1 right. shoe: colour, or 0 for sandals. */
const foot = (s, x, k, shoe = 0, y = 0) => {
  const c = shoe || SKIN, p = [[x - 0.02 * k, y + 0.07], [x + 0.018 * k, y + 0.07], [x + 0.03 * k, y + 0.04], [x + 0.066 * k, y + 0.014], [x + 0.064 * k, y], [x + 0.03 * k, y - 0.003], [x + 0.004 * k, y + 0.008], [x - 0.02 * k, y + 0.03]]
  s.blob(shade(c, 0.6), p, 3).fill(shade(c, 0.88), grown(spline(p, true, 3), -0.004)).blob(mixHex(c, 0xffffff, 0.15), [[x - 0.006 * k, y + 0.064], [x + 0.008 * k, y + 0.05], [x + 0.034 * k, y + 0.022], [x + 0.014 * k, y + 0.026]], 3)
  if (shoe) { s.line(LIGHT, 0.004, [[x - 0.004 * k, y + 0.055], [x + 0.014 * k, y + 0.035], [x + 0.045 * k, y + 0.014]]); return }
  s.line(0x4a2c20, 0.006, [[x - 0.016 * k, y + 0.045], [x + 0.018 * k, y + 0.03]], [[x + 0.006 * k, y + 0.02], [x + 0.036 * k, y + 0.028]])
  for (const q of [0.03, 0.042, 0.053]) s.line(shade(SKIN, 0.6), 0.003, [[x + q * k, y + 0.012], [x + (q + 0.004) * k, y + 0.002]])
}
const book = (s, x, y, w, h, r = 0) => s.at(x, y, 1, () => {
  s.rect(0x5a2a20, -w / 2 - 0.006, -h / 2 - 0.006, w / 2 + 0.006, h / 2 + 0.006).rect(LIGHT, -w / 2, -h / 2, w / 2, h / 2)
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.ellipse(0x2f5f8f, a * w * 0.33, b * h * 0.35, w * 0.09, w * 0.09, 0, 8)
  s.ellipse(0x9c2a26, 0, 0, w * 0.15, h * 0.13, 0, 10)
}, { r })

/** Standing saint, one unit tall from the ground to the crown of the head. */
export function saint(s, { robe = 0xdfe6ea, mantle = 0xb9a27c, hair = 0x6b4a30, beard = 0x6b4a30, long = false, old = false, attribute = 'book', holy = true, stripe = 0x3d3560, name = '', female = false } = {}) {
  if (holy) halo(s, 0, 0.905, 0.093)
  s.outlined(() => {
    for (const k of [-1, 1]) foot(s, k * 0.042, k)
    // tunic with a hem that breaks into folds over the feet
    s.mass(robe, [[0, 0.835], [0.06, 0.825], [0.115, 0.785], [0.138, 0.62], [0.118, 0.45], [0.122, 0.2], [0.132, 0.06], [0.1, 0.045], [0.075, 0.066], [0.045, 0.045], [0.015, 0.066], [-0.02, 0.046], [-0.05, 0.066], [-0.085, 0.043], [-0.13, 0.06], [-0.125, 0.2], [-0.118, 0.45], [-0.14, 0.62], [-0.115, 0.785], [-0.06, 0.825]], 0.009)
    cloth(s, robe, [[[-0.015, 0.42], [-0.028, 0.22], [-0.022, 0.06]], [[0.032, 0.36], [0.04, 0.2], [0.044, 0.056]], [[-0.092, 0.42], [-0.098, 0.2], [-0.088, 0.055]], [[0.076, 0.28], [0.088, 0.15], [0.1, 0.056]], [[-0.058, 0.76], [-0.03, 0.66], [-0.036, 0.52]], [[0.02, 0.78], [0.0, 0.7], [-0.01, 0.6]]], [[[0.008, 0.4], [0.006, 0.2], [0.014, 0.075]], [[-0.075, 0.44], [-0.078, 0.2], [-0.052, 0.075]], [[0.056, 0.32], [0.064, 0.18], [0.074, 0.075]], [[-0.112, 0.36], [-0.115, 0.2], [-0.112, 0.07]], [[-0.012, 0.78], [-0.018, 0.68], [-0.02, 0.56]]], 0.0062)
    if (stripe) s.limb(stripe, [[-0.05, 0.81, 0.013], [-0.06, 0.5, 0.012], [-0.065, 0.07, 0.013]])
    // mantle over the left shoulder, across the body, its end over the forearm in zigzag folds
    s.mass(mantle, [[0.03, 0.835], [0.075, 0.822], [0.128, 0.775], [0.16, 0.6], [0.163, 0.38], [0.172, 0.2], [0.15, 0.145], [0.115, 0.15], [0.09, 0.2], [0.066, 0.24], [0.03, 0.31], [-0.06, 0.33], [-0.125, 0.38], [-0.13, 0.5], [-0.08, 0.56], [0.0, 0.62], [0.03, 0.72]], 0.008)
    cloth(s, mantle, [[[-0.118, 0.47], [-0.02, 0.51], [0.06, 0.6], [0.075, 0.74]], [[-0.11, 0.42], [0.0, 0.44], [0.085, 0.54]], [[-0.075, 0.372], [0.03, 0.385], [0.1, 0.47]], [[0.0, 0.33], [0.06, 0.34], [0.105, 0.4]], [[0.128, 0.62], [0.134, 0.4], [0.14, 0.18]], [[0.102, 0.4], [0.108, 0.27], [0.106, 0.16]], [[0.056, 0.8], [0.09, 0.7], [0.1, 0.58]]], [[[-0.105, 0.445], [-0.01, 0.475], [0.07, 0.57]], [[-0.09, 0.396], [0.01, 0.412], [0.09, 0.5]], [[-0.03, 0.35], [0.05, 0.36], [0.104, 0.43]], [[0.112, 0.76], [0.128, 0.6], [0.12, 0.42], [0.122, 0.2]], [[0.15, 0.5], [0.152, 0.34], [0.158, 0.2]], [[-0.1, 0.5], [-0.02, 0.548], [0.045, 0.63]]], 0.0062)
    // right arm raised before the chest, the sleeve falling back
    s.limb(shade(robe, 0.55), [[-0.105, 0.755, 0.06], [-0.132, 0.635, 0.064], [-0.066, 0.612, 0.05], [-0.034, 0.655, 0.038]]).limb(shade(robe, 0.86), [[-0.104, 0.755, 0.05], [-0.13, 0.637, 0.053], [-0.066, 0.618, 0.039], [-0.037, 0.655, 0.028]]).limb(mixHex(robe, 0xffffff, 0.2), [[-0.108, 0.75, 0.024], [-0.134, 0.645, 0.026], [-0.07, 0.628, 0.016], [-0.042, 0.656, 0.012]])
    s.line(shade(robe, 0.5), 0.005, [[-0.12, 0.7], [-0.112, 0.645], [-0.085, 0.606]], [[-0.095, 0.72], [-0.1, 0.665], [-0.07, 0.632]], [[-0.142, 0.665], [-0.115, 0.618], [-0.09, 0.598]])
    hand(s, -0.028, 0.69, 1.05, true)
    if (attribute === 'book') book(s, 0.085, 0.62, 0.075, 0.105, 0.12)
    else if (attribute === 'scroll') s.limb(0x8a6a42, [[0.06, 0.55, 0.032], [0.1, 0.66, 0.032]], { curve: false }).limb(0xf4ecd6, [[0.06, 0.55, 0.026], [0.1, 0.66, 0.026]], { curve: false }).line(0xa3352c, 0.006, [[0.072, 0.608], [0.092, 0.6]])
    else if (attribute === 'cross') { s.limb(0x6a3d1c, [[0.09, 0.55, 0.019], [0.09, 0.75, 0.019]], { curve: false }).limb(0x6a3d1c, [[0.053, 0.7, 0.019], [0.127, 0.7, 0.019]], { curve: false }).limb(LIGHT, [[0.09, 0.56, 0.012], [0.09, 0.74, 0.012]], { curve: false }).limb(LIGHT, [[0.06, 0.7, 0.012], [0.12, 0.7, 0.012]], { curve: false }) }
    hand(s, 0.085, 0.555, 1)
    face(s, 0, 0.905, 0.108, { hair, beard, long, old, part: !old })
    if (female) { s.blob(shade(mantle, 0.8), [[0, 0.988], [0.053, 0.962], [0.066, 0.9], [0.054, 0.84], [0.075, 0.795], [0.03, 0.8], [0.036, 0.9], [0, 0.945], [-0.036, 0.9], [-0.03, 0.8], [-0.075, 0.795], [-0.054, 0.84], [-0.066, 0.9], [-0.053, 0.962]]).blob(mantle, [[0, 0.981], [0.047, 0.957], [0.059, 0.9], [0.048, 0.84], [0.055, 0.805], [0.034, 0.812], [0.04, 0.9], [0, 0.95], [-0.044, 0.9], [-0.034, 0.812], [-0.062, 0.805], [-0.052, 0.84], [-0.06, 0.9], [-0.048, 0.957]]); cloth(s, mantle, [[[0.0, 0.966], [0.04, 0.94], [0.05, 0.88], [0.044, 0.82]]], [[[-0.01, 0.97], [-0.046, 0.94], [-0.053, 0.88]]], 0.004) }
  })
  if (name) label(s, name, 0.905)
}
/** Name written down both sides of the head. */
export const label = (s, name, y, off = 0.15, h = 0.028) => {
  const [a, b] = name.split('|')
  if (a) s.text(DARK, a, -off - h * 0.4, y + 0.04, h, h * 0.16, true)
  if (b) s.text(DARK, b, off, y + 0.04, h, h * 0.16, true)
}
/** Archangel in court dress with the jewelled loros and a staff. */
export function angel(s, { robe = 0x6b2f5a, wing = 0xd9d2c4 } = {}) {
  s.outlined(() => { for (const k of [-1, 1]) {
    s.blob(shade(wing, 0.72), [[k * 0.06, 0.8], [k * 0.15, 0.93], [k * 0.24, 0.86], [k * 0.27, 0.62], [k * 0.23, 0.3], [k * 0.17, 0.12], [k * 0.15, 0.4], [k * 0.1, 0.6]])
    s.blob(wing, [[k * 0.07, 0.79], [k * 0.15, 0.9], [k * 0.215, 0.84], [k * 0.235, 0.66], [k * 0.18, 0.55], [k * 0.1, 0.62]])
    // long feathers in three tones, short ones in rows above them
    for (let i = 0; i < 6; i++) { const a = [[k * (0.135 + i * 0.021), 0.62 + i * 0.012], [k * (0.15 + i * 0.02), 0.4], [k * (0.158 + i * 0.013), 0.18 + i * 0.03]]; s.line([0xf2ecdc, 0x8fa3bd, 0xc9b48a][i % 3], 0.014, a).line(0x4a5a76, 0.0045, a.map(([x, y]) => [x + k * 0.008, y])) }
    for (const [q, n] of [[0.66, 5], [0.72, 5], [0.78, 4]]) for (let i = 0; i < n; i++) { const x = k * (0.1 + i * 0.026), y = q + 0.02 * sin(i * 0.9); s.ellipse(0x6b7c96, x, y, 0.0165, 0.026, k * 0.35, 10).ellipse(0xe6dfcf, x - k * 0.002, y + 0.003, 0.0125, 0.021, k * 0.35, 10) }
    s.line(LIGHT, 0.009, [[k * 0.07, 0.785], [k * 0.15, 0.885], [k * 0.215, 0.83], [k * 0.232, 0.68]])
  } })
  saint(s, { robe, mantle: robe, hair: 0x7a4c2a, beard: 0, attribute: '', stripe: 0 })
  jewel(s, [[0, 0.8, 0.07], [0, 0.45, 0.075], [0, 0.07, 0.085]])
  jewel(s, [[-0.11, 0.42, 0.06], [0, 0.5, 0.06], [0.12, 0.56, 0.06], [0.15, 0.4, 0.055], [0.15, 0.28, 0.05]])
  s.limb(0x4a2c1a, [[-0.17, 0.05, 0.015], [-0.17, 0.95, 0.015]], { curve: false }).limb(0xc08a3a, [[-0.17, 0.05, 0.008], [-0.17, 0.95, 0.008]], { curve: false })
  s.ellipse(0x4a2c1a, -0.17, 0.97, 0.028).ellipse(LIGHT, -0.17, 0.97, 0.022)
  hand(s, -0.165, 0.62, 1)
  s.ellipse(0x1f2f52, 0.12, 0.62, 0.055).ellipse(0x3c5f9c, 0.12, 0.62, 0.049).ellipse(0x6485b4, 0.115, 0.625, 0.036).ellipse(0xb4cbe4, 0.108, 0.634, 0.017).limb(LIGHT, [[0.12, 0.585, 0.008], [0.12, 0.655, 0.008]], { curve: false }).limb(LIGHT, [[0.098, 0.63, 0.008], [0.142, 0.63, 0.008]], { curve: false })
  hand(s, 0.12, 0.575, 1)
  s.line(WHITE, 0.008, [[-0.05, 0.945], [0, 0.955], [0.05, 0.945]])
}
/** Gold band set with pearls and stones along a line. */
function jewel(s, pts) {
  s.limb(0x4a2016, pts.map(([x, y, w]) => [x, y, w * 1.16])).limb(DIM, pts.map(([x, y, w]) => [x, y, w * 1.04])).limb(LIGHT, pts.map(([x, y, w]) => [x, y, w * 0.86]))
  // Fields along the band, by turns a square stone in a frame and an oval one between four pearls; pearls along both edges.
  const p = spline(pts, false, 12), n = p.length, run = [0]
  for (let i = 1; i < n; i++) run.push(run[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  const at = (l) => { let i = 1; while (i < n - 1 && run[i] < l) i++; const t = (l - run[i - 1]) / (run[i] - run[i - 1] || 1), a = p[i - 1], b = p[i]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), Math.atan2(b[1] - a[1], b[0] - a[0])] }
  const L = run[n - 1], w0 = pts[0][2], m = max(1, Math.round(L / (w0 * 0.95)))
  for (let i = 0; i < m; i++) {
    const [x, y, w, r] = at(((i + 0.5) * L) / m), q = w * 0.3, c = [0x2f5f9f, 0x9c2a26, 0x2e7a56][i % 3], turn = (u, v) => [x + u * cos(r) - v * sin(r), y + u * sin(r) + v * cos(r)]
    if (i % 2) s.fill(0x6a3a16, [[-q, -q], [q, -q], [q, q], [-q, q]].map(([u, v]) => turn(u, v))).fill(c, [[-q, -q], [q, -q], [q, q], [-q, q]].map(([u, v]) => turn(u * 0.72, v * 0.72))).fill(mixHex(c, 0xffffff, 0.45), [[-q * 0.5, 0], [0, 0], [0, q * 0.5], [-q * 0.5, q * 0.5]].map(([u, v]) => turn(u, v)))
    else s.ellipse(0x6a3a16, x, y, q * 0.95, q * 0.8, r, 10).ellipse(c, x, y, q * 0.7, q * 0.56, r, 10).ellipse(mixHex(c, 0xffffff, 0.5), ...turn(-q * 0.2, q * 0.18), q * 0.22, q * 0.16, r, 6)
    if (i) { const [a, b, e, g] = at((i * L) / m); for (const v of [-0.3, 0, 0.3]) s.ellipse(WHITE, a - v * e * sin(g), b + v * e * cos(g), e * 0.055, e * 0.055, 0, 6) }
  }
}
/** Emperor in full ceremonial dress. */
export function emperor(s, { robe = 0x55243f, old = false, hair = 0x4a3222, gift = 'cross', woman = false } = {}) {
  halo(s, 0, 0.905, 0.092)
  s.outlined(() => {
    for (const k of [-1, 1]) foot(s, k * 0.036, k, 0xa32c28)
    // divetesion of purple silk with gold roundels, stiff at the hem
    s.mass(robe, [[0, 0.835], [0.06, 0.82], [0.118, 0.775], [0.148, 0.6], [0.14, 0.4], [0.148, 0.2], [0.155, 0.07], [0.08, 0.052], [0, 0.06], [-0.08, 0.052], [-0.155, 0.07], [-0.148, 0.2], [-0.14, 0.4], [-0.148, 0.6], [-0.118, 0.775], [-0.06, 0.82]], 0.007)
    cloth(s, robe, [[[-0.075, 0.56], [-0.085, 0.3], [-0.082, 0.08]], [[0.075, 0.56], [0.085, 0.3], [0.082, 0.08]], [[-0.118, 0.5], [-0.126, 0.3], [-0.13, 0.09]], [[0.118, 0.5], [0.126, 0.3], [0.13, 0.09]]], [[[-0.1, 0.56], [-0.106, 0.3], [-0.106, 0.09]], [[0.1, 0.56], [0.106, 0.3], [0.106, 0.09]]], 0.006)
    for (const k of [-1, 1]) for (const [x, y] of [[0.1, 0.42], [0.112, 0.31], [0.1, 0.2]]) s.ellipse(DIM, k * x, y, 0.021, 0.024, 0, 14).ellipse(shade(robe, 0.8), k * x, y, 0.015, 0.018, 0, 12).ellipse(LIGHT, k * x, y, 0.007, 0.009, 0, 8)
    s.limb(0x4a2016, [[-0.15, 0.085, 0.036], [0, 0.07, 0.036], [0.15, 0.085, 0.036]]).limb(LIGHT, [[-0.148, 0.085, 0.028], [0, 0.07, 0.028], [0.148, 0.085, 0.028]])
    for (let i = -6; i <= 6; i++) s.ellipse(i % 2 ? 0x2f5f9f : 0x9c2a26, i * 0.022, 0.071 + i * i * 0.0004, 0.006, 0.006, 0, 7)
    jewel(s, [[0, 0.8, 0.08], [0, 0.45, 0.085], [0, 0.07, 0.095]])
    jewel(s, [[-0.11, 0.795, 0.045], [0, 0.755, 0.05], [0.11, 0.795, 0.045]])
    // arms: sleeves with gold cuffs
    for (const k of [-1, 1]) {
      s.limb(shade(robe, 0.55), [[k * 0.112, 0.77, 0.058], [k * 0.145, 0.65, 0.064], [k * 0.105, 0.592, 0.046]]).limb(robe, [[k * 0.111, 0.77, 0.046], [k * 0.143, 0.652, 0.05], [k * 0.105, 0.598, 0.034]]).limb(mixHex(robe, 0xffffff, 0.24), [[k * 0.111 - 0.008, 0.765, 0.016], [k * 0.143 - 0.008, 0.66, 0.018], [k * 0.108, 0.61, 0.01]])
      s.limb(0x4a2016, [[k * 0.118, 0.606, 0.05], [k * 0.098, 0.588, 0.046]], { curve: false }).limb(LIGHT, [[k * 0.116, 0.605, 0.042], [k * 0.1, 0.59, 0.038]], { curve: false })
    }
    jewel(s, [[-0.12, 0.4, 0.058], [0, 0.46, 0.06], [0.125, 0.52, 0.058], [0.16, 0.38, 0.05]])
    if (gift === 'cross') {
      s.limb(0x4a2016, [[-0.087, 0.42, 0.016], [-0.087, 0.87, 0.016]], { curve: false }).limb(LIGHT, [[-0.087, 0.425, 0.009], [-0.087, 0.865, 0.009]], { curve: false })
      s.limb(0x4a2016, [[-0.125, 0.82, 0.018], [-0.049, 0.82, 0.018]], { curve: false }).limb(LIGHT, [[-0.121, 0.82, 0.011], [-0.053, 0.82, 0.011]], { curve: false })
      for (const [x, y] of [[-0.127, 0.82], [-0.047, 0.82], [-0.087, 0.874]]) s.ellipse(WHITE, x, y, 0.007, 0.007, 0, 8)
    } else {
      s.blob(0x6a5636, [[0.03, 0.592], [0.082, 0.6], [0.098, 0.655], [0.072, 0.7], [0.056, 0.688], [0.036, 0.7], [0.016, 0.652]]).blob(0xe0d2ac, [[0.034, 0.6], [0.079, 0.607], [0.09, 0.653], [0.069, 0.69], [0.056, 0.68], [0.039, 0.69], [0.023, 0.652]]).line(0xa3352c, 0.007, [[0.03, 0.668], [0.056, 0.66], [0.084, 0.67]]).line(0x8d7a50, 0.005, [[0.045, 0.61], [0.042, 0.64], [0.047, 0.66]], [[0.068, 0.61], [0.07, 0.64], [0.066, 0.66]])
    }
    hand(s, -0.082, 0.585, 1)
    hand(s, 0.078, 0.585, 1)
    face(s, 0, 0.905, 0.108, { hair: old ? 0xbdb6a8 : hair, beard: woman ? 0 : old ? 0xcfc8b8 : hair, old, long: woman, crown: true })
    // crown: band with stones between pearls, a cross in front, pendants of pearls at the temples
    s.blob(0x4a2016, [[-0.056, 0.93], [0.056, 0.93], [0.063, 0.976], [0.03, 0.984], [0, 0.994], [-0.03, 0.984], [-0.063, 0.976]], 3).blob(LIGHT, [[-0.051, 0.934], [0.051, 0.934], [0.057, 0.972], [0.028, 0.979], [0, 0.988], [-0.028, 0.979], [-0.057, 0.972]], 3)
    s.limb(0x4a2016, [[0, 0.985, 0.013], [0, 1.022, 0.013]], { curve: false }).limb(0x4a2016, [[-0.014, 1.007, 0.012], [0.014, 1.007, 0.012]], { curve: false }).limb(LIGHT, [[0, 0.985, 0.007], [0, 1.02, 0.007]], { curve: false }).limb(LIGHT, [[-0.012, 1.007, 0.006], [0.012, 1.007, 0.006]], { curve: false })
    for (const x of [-0.034, 0, 0.034]) s.fill(0x6a3a16, [[x - 0.012, 0.944], [x + 0.012, 0.944], [x + 0.012, 0.968], [x - 0.012, 0.968]]).ellipse(x ? 0x2f5f9f : 0x9c2a26, x, 0.956, 0.009, 0.01, 0, 9).ellipse(WHITE, x - 0.003, 0.96, 0.003, 0.003, 0, 6)
    for (let i = 0; i < 12; i++) for (const y of [0.9375, 0.9725]) s.ellipse(WHITE, -0.048 + i * 0.0087, y + (y > 0.95 ? 0.004 * cos((i - 5.5) * 0.28) : 0), 0.0032, 0.0032, 0, 6)
    for (const k of [-1, 1]) { s.line(DIM, 0.004, [[k * 0.054, 0.932], [k * 0.059, 0.865]]); for (let i = 0; i < 5; i++) s.ellipse(i === 4 ? 0x2f5f9f : WHITE, k * (0.055 + i * 0.001), 0.92 - i * 0.0135, i === 4 ? 0.007 : 0.0052, i === 4 ? 0.009 : 0.0052, 0, 8) }
  })
}
/** The Virgin standing with raised hands, or holding the Child when child is set. */
export function virgin(s, { blue = 0x37305c, child = false } = {}) {
  halo(s, 0, 0.905, 0.1)
  s.outlined(() => {
  for (const k of [-1, 1]) foot(s, k * 0.034, k, 0xa32c28)
  s.mass(0x4a5f92, [[0.08, 0.5], [0.115, 0.3], [0.125, 0.05], [0, 0.035], [-0.125, 0.05], [-0.115, 0.3], [-0.08, 0.5]], 0.008)
  cloth(s, 0x4a5f92, [[[-0.04, 0.4], [-0.055, 0.2], [-0.06, 0.05]], [[0.04, 0.4], [0.055, 0.2], [0.06, 0.05]], [[0, 0.4], [0, 0.2], [0, 0.05]]], [[[-0.02, 0.4], [-0.028, 0.2], [-0.03, 0.05]], [[0.07, 0.4], [0.088, 0.2], [0.095, 0.06]], [[-0.08, 0.36], [-0.092, 0.2], [-0.098, 0.06]]])
  if (!child) {
    for (const k of [-1, 1]) {
      s.mass(shade(blue, 0.95), [[k * 0.07, 0.8], [k * 0.16, 0.7], [k * 0.235, 0.735], [k * 0.225, 0.62], [k * 0.2, 0.42], [k * 0.15, 0.25], [k * 0.1, 0.35]], 0.009)
      cloth(s, blue, [[[k * 0.1, 0.72], [k * 0.15, 0.5], [k * 0.14, 0.32]]], [[[k * 0.13, 0.7], [k * 0.18, 0.52], [k * 0.165, 0.34]], [[k * 0.19, 0.68], [k * 0.205, 0.56], [k * 0.19, 0.44]]], 0.006)
      s.limb(0x4a5f92, [[k * 0.15, 0.66, 0.045], [k * 0.225, 0.74, 0.035]], { curve: false })
      s.line(GOLD, 0.008, [[k * 0.235, 0.73], [k * 0.215, 0.6], [k * 0.19, 0.42], [k * 0.15, 0.26]])
      s.at(k * 0.236, 0.79, 1, () => { const d = shade(SKIN, 0.6); for (const [a, l] of [[-0.3, 0.046], [-0.1, 0.054], [0.08, 0.052], [0.26, 0.043]]) s.limb(d, [[0.02 * a, 0.006, 0.0115], [sin(a) * l, cos(a) * l, 0.0095]], { curve: false }).limb(SKIN, [[0.02 * a, 0.006, 0.0075], [sin(a) * l, cos(a) * l - 0.001, 0.006]], { curve: false }); s.limb(d, [[-0.008, -0.012, 0.014], [-0.03, 0.014, 0.0105]], { curve: false }).limb(SKIN, [[-0.008, -0.012, 0.0095], [-0.029, 0.013, 0.0065]], { curve: false }).ellipse(d, 0, -0.006, 0.0195, 0.024).ellipse(SKIN, 0, -0.005, 0.0155, 0.02).line(shade(SKIN, 0.72), 0.003, [[-0.008, 0.004], [0.002, -0.006], [0.0, -0.02]]) }, { flip: k > 0 })
    }
  }
  s.mass(blue, [[0, 0.985], [0.055, 0.965], [0.075, 0.9], [0.085, 0.82], [0.14, 0.74], [0.15, 0.55], [0.12, 0.38], [0.06, 0.3], [0, 0.24], [-0.06, 0.3], [-0.12, 0.38], [-0.15, 0.55], [-0.14, 0.74], [-0.085, 0.82], [-0.075, 0.9], [-0.055, 0.965]], 0.009)
  cloth(s, blue, [[[-0.1, 0.74], [-0.05, 0.6], [0, 0.55], [0.05, 0.6], [0.1, 0.74]], [[-0.11, 0.6], [-0.05, 0.46], [0, 0.42], [0.05, 0.46], [0.11, 0.6]], [[-0.08, 0.42], [0, 0.32], [0.08, 0.42]]], [[[-0.09, 0.66], [-0.04, 0.53], [0, 0.49], [0.04, 0.53], [0.09, 0.66]], [[-0.09, 0.5], [0, 0.37], [0.09, 0.5]]])
  s.line(GOLD, 0.009, [[-0.12, 0.38], [-0.06, 0.305], [0, 0.245], [0.06, 0.305], [0.12, 0.38]])
  face(s, 0, 0.902, 0.1, { veil: true })
  s.blob(blue, [[0, 0.983], [0.05, 0.965], [0.068, 0.905], [0.06, 0.84], [0.03, 0.82], [0.042, 0.87], [0.036, 0.925], [0, 0.952], [-0.036, 0.925], [-0.042, 0.87], [-0.03, 0.82], [-0.06, 0.84], [-0.068, 0.905], [-0.05, 0.965]], 4)
  s.line(GOLD, 0.006, [[-0.03, 0.825], [-0.042, 0.87], [-0.036, 0.925], [0, 0.952], [0.036, 0.925], [0.042, 0.87], [0.03, 0.825]])
  for (const [x, y] of [[0, 0.968], [-0.105, 0.755], [0.105, 0.755]]) s.line(LIGHT, 0.006, [[x - 0.012, y], [x + 0.012, y]], [[x, y - 0.012], [x, y + 0.012]])
  if (child) s.at(0, 0.44, 0.34, () => { halo(s, 0, 0.86, 0.13, { christ: true }); s.blob(0xd8b45a, [[0, 0.76], [0.13, 0.7], [0.19, 0.45], [0.2, 0.12], [0.1, 0], [-0.1, 0], [-0.2, 0.12], [-0.19, 0.45], [-0.13, 0.7]]); cloth(s, 0xd8b45a, [[[-0.1, 0.6], [0, 0.4], [0.12, 0.3]], [[-0.1, 0.4], [0, 0.22], [0.12, 0.1]]], [[[-0.08, 0.5], [0, 0.32], [0.12, 0.2]]], 0.02); hand(s, -0.12, 0.55, 2, true); face(s, 0, 0.86, 0.2, { part: false }) })
  })
}
/** Christ enthroned with the Gospel book, one unit tall including the footstool. */
export function enthroned(s, { tunic = 0x7c3f52, mantle = 0x33508c } = {}) {
  s.outlined(() => {
  // Lyre-shaped throne with cushions
  s.fill(0x6a3d1c, [[-0.27, 0.1], [0.27, 0.1], [0.27, 0.44], [-0.27, 0.44]]).fill(DIM, [[-0.262, 0.105], [0.262, 0.105], [0.262, 0.432], [-0.262, 0.432]])
  for (const k of [-1, 1]) {
    s.limb(0x6a3d1c, [[k * 0.22, 0.42, 0.036], [k * 0.27, 0.6, 0.036], [k * 0.22, 0.76, 0.034], [k * 0.27, 0.87, 0.03]]).limb(LIGHT, [[k * 0.22, 0.42, 0.024], [k * 0.27, 0.6, 0.024], [k * 0.22, 0.76, 0.022], [k * 0.27, 0.87, 0.02]])
    for (const y of [0.16, 0.24, 0.32, 0.39]) s.ellipse([0x2f5f9f, 0x9c2a26][(y * 50) % 2 | 0], k * 0.24, y, 0.012, 0.015, 0, 8)
    for (const [x, y] of [[0.24, 0.5], [0.268, 0.6], [0.24, 0.7], [0.232, 0.79]]) s.ellipse(WHITE, k * x, y, 0.007, 0.007, 0, 7)
  }
  s.fill(0x54331a, spline([[-0.23, 0.48], [-0.25, 0.62], [-0.2, 0.76], [0, 0.8], [0.2, 0.76], [0.25, 0.62], [0.23, 0.48]], false, 4))
  s.fill(0x2c5a4a, spline([[-0.215, 0.48], [-0.235, 0.62], [-0.19, 0.745], [0, 0.785], [0.19, 0.745], [0.235, 0.62], [0.215, 0.48]], false, 4))
  for (let i = 0; i < 24; i++) s.ellipse(LIGHT, ((i % 8) - 3.5) * 0.055 + ((i >> 3) % 2) * 0.027, 0.52 + (i >> 3) * 0.07, 0.007, 0.007, 0, 6)
  s.limb(0x8f2a2a, [[-0.29, 0.44, 0.05], [0, 0.455, 0.075], [0.29, 0.44, 0.05]]).limb(0x2f4f8f, [[-0.27, 0.48, 0.04], [0, 0.5, 0.06], [0.27, 0.48, 0.04]])
  for (const k of [-1, 1]) for (const [y, c] of [[0.44, LIGHT], [0.48, LIGHT]]) s.limb(c, [[k * 0.272, y - 0.02, 0.012], [k * 0.272, y + 0.02, 0.012]], { curve: false })
  // footstool
  s.fill(0x6a3d1c, [[-0.2, 0], [0.2, 0], [0.17, 0.1], [-0.17, 0.1]]).fill(LIGHT, [[-0.186, 0.01], [0.186, 0.01], [0.16, 0.09], [-0.16, 0.09]]).fill(0x8f2a2a, [[-0.165, 0.022], [0.165, 0.022], [0.145, 0.08], [-0.145, 0.08]])
  for (const k of [-1, 1]) foot(s, k * 0.052, k, 0, 0.05)
  // tunic
  s.mass(tunic, [[0, 0.8], [0.06, 0.795], [0.13, 0.755], [0.165, 0.6], [0.17, 0.46], [0.15, 0.3], [0.14, 0.12], [0, 0.1], [-0.14, 0.12], [-0.15, 0.3], [-0.17, 0.46], [-0.165, 0.6], [-0.13, 0.755], [-0.06, 0.795]], 0.009)
  s.limb(GOLD, [[-0.06, 0.79, 0.018], [-0.08, 0.62, 0.018], [-0.1, 0.45, 0.018]])
  cloth(s, tunic, [[[-0.03, 0.75], [-0.04, 0.62], [-0.03, 0.5]], [[-0.1, 0.35], [-0.11, 0.22], [-0.1, 0.12]], [[-0.02, 0.3], [0, 0.2], [0, 0.11]]], [[[0.01, 0.74], [0, 0.62], [0.01, 0.54]], [[-0.07, 0.33], [-0.08, 0.22], [-0.07, 0.12]]])
  // mantle: left shoulder, lap and knees
  s.mass(mantle, [[0.04, 0.805], [0.09, 0.795], [0.155, 0.74], [0.195, 0.58], [0.21, 0.46], [0.19, 0.34], [0.17, 0.14], [0.1, 0.16], [0.03, 0.2], [-0.05, 0.22], [-0.14, 0.27], [-0.19, 0.38], [-0.18, 0.46], [-0.1, 0.5], [0, 0.52], [0.05, 0.62]], 0.009)
  cloth(s, mantle, [[[-0.15, 0.42], [-0.06, 0.4], [0.03, 0.44], [0.1, 0.52]], [[-0.13, 0.35], [-0.04, 0.32], [0.05, 0.36], [0.13, 0.46]], [[-0.08, 0.28], [0.02, 0.27], [0.1, 0.33], [0.16, 0.42]], [[0.09, 0.22], [0.13, 0.3], [0.165, 0.4]], [[0.08, 0.77], [0.1, 0.66], [0.09, 0.55]], [[0.13, 0.72], [0.15, 0.6], [0.14, 0.5]]], [[[-0.15, 0.385], [-0.05, 0.36], [0.04, 0.4], [0.12, 0.49]], [[-0.11, 0.315], [-0.01, 0.295], [0.08, 0.345], [0.15, 0.44]], [[0.105, 0.75], [0.128, 0.64], [0.12, 0.54]], [[-0.13, 0.45], [-0.04, 0.44], [0.04, 0.48]]], 0.009)
  // blessing arm
  s.limb(shade(tunic, 0.72), [[-0.125, 0.73, 0.066], [-0.175, 0.6, 0.07], [-0.11, 0.6, 0.05], [-0.07, 0.65, 0.04]]).limb(tunic, [[-0.12, 0.73, 0.05], [-0.168, 0.605, 0.054], [-0.11, 0.61, 0.036], [-0.075, 0.65, 0.028]])
  hand(s, -0.062, 0.68, 1.35, true)
  book(s, 0.1, 0.575, 0.105, 0.15, 0.1)
  hand(s, 0.075, 0.5, 1.2)
  })
  halo(s, 0, 0.89, 0.108, { christ: true })
  s.outlined(() => face(s, 0, 0.885, 0.125, { hair: 0x4c2f1f, beard: 0x5a3824, long: true }), { w: 0.006 })
}
/** Christ Pantokrator to the waist inside a circle of radius 1. */
export function pantokrator(s) {
  s.at(0, -0.93, 1.75, () => {
    const t = 0x7a4050, m = 0x2f4a86
    halo(s, 0, 0.78, 0.235, { christ: true })
    s.blob(t, [[0, 0.62], [0.12, 0.6], [0.3, 0.5], [0.4, 0.28], [0.36, 0.1], [0.12, 0.0], [-0.12, 0.0], [-0.36, 0.1], [-0.4, 0.28], [-0.3, 0.5], [-0.12, 0.6]])
    s.limb(GOLD, [[-0.17, 0.585, 0.04], [-0.2, 0.3, 0.04], [-0.2, 0.05, 0.04]])
    cloth(s, t, [[[-0.05, 0.56], [-0.02, 0.4], [0.02, 0.25]], [[-0.1, 0.55], [-0.1, 0.35], [-0.08, 0.12]], [[-0.3, 0.45], [-0.34, 0.3], [-0.3, 0.12]]], [[[-0.07, 0.55], [-0.05, 0.38], [-0.02, 0.2]], [[-0.27, 0.46], [-0.3, 0.3], [-0.27, 0.12]]], 0.014)
    s.blob(shade(m, 0.75), [[0.08, 0.625], [0.18, 0.6], [0.33, 0.52], [0.43, 0.3], [0.38, 0.08], [0.12, -0.01], [-0.18, 0.02], [-0.3, 0.1], [-0.1, 0.17], [0.05, 0.3], [0.1, 0.45]])
    s.blob(m, [[0.1, 0.61], [0.18, 0.585], [0.31, 0.5], [0.39, 0.3], [0.35, 0.1], [0.12, 0.02], [-0.14, 0.05], [-0.24, 0.1], [-0.06, 0.18], [0.08, 0.3], [0.13, 0.45]])
    cloth(s, m, [[[-0.15, 0.08], [0.03, 0.14], [0.16, 0.28], [0.2, 0.46]], [[-0.02, 0.05], [0.14, 0.12], [0.25, 0.28], [0.27, 0.45]], [[0.16, 0.05], [0.28, 0.15], [0.34, 0.32]]], [[[-0.08, 0.065], [0.08, 0.13], [0.2, 0.28], [0.235, 0.46]], [[0.08, 0.04], [0.21, 0.13], [0.3, 0.3], [0.3, 0.42]]], 0.014)
    s.limb(shade(t, 0.8), [[-0.3, 0.42, 0.12], [-0.33, 0.25, 0.12], [-0.17, 0.24, 0.09], [-0.1, 0.32, 0.07]]).limb(t, [[-0.29, 0.42, 0.1], [-0.32, 0.26, 0.095], [-0.17, 0.25, 0.066], [-0.11, 0.32, 0.05]])
    hand(s, -0.08, 0.37, 2.4, true)
    book(s, 0.17, 0.24, 0.17, 0.24, 0.12)
    hand(s, 0.12, 0.1, 2.2)
    face(s, 0, 0.77, 0.27, { hair: 0x4c2f1f, beard: 0x5a3824, long: true, look: 0.03 })
  })
}
/** Six-winged seraph inside a unit square centred on 0,0. */
export function seraph(s, { a = 0x9a3b2c, b = 0x3b5f8c, c = 0xe3c27a } = {}) {
  for (const [r, l, w, col] of [[0.5, 0.62, 0.15, a], [-0.5, 0.62, 0.15, a], [1.75, 0.6, 0.16, b], [-1.75, 0.6, 0.16, b], [2.75, 0.62, 0.16, a], [-2.75, 0.62, 0.16, a]])
    s.at(0, 0, 1, () => {
      s.blob(shade(col, 0.7), [[0, 0.05], [w, 0.2], [w * 0.9, l * 0.7], [0, l], [-w * 0.75, l * 0.7], [-w * 0.8, 0.2]])
      s.blob(col, [[0, 0.07], [w * 0.8, 0.22], [w * 0.7, l * 0.68], [0, l * 0.95], [-w * 0.55, l * 0.68], [-w * 0.6, 0.22]])
      s.line(c, 0.013, ...[-0.55, -0.25, 0.05, 0.35, 0.62].map((q) => [[q * w * 0.7, 0.16], [q * w, l * 0.45], [q * w * 0.5, l * 0.85]]))
      for (const y of [0.3, 0.46]) s.ellipse(WHITE, 0, y, 0.028, 0.018, 0, 8).ellipse(DARK, 0, y, 0.012, 0.012, 0, 6)
    }, { r })
  halo(s, 0, 0, 0.14)
  face(s, 0, 0, 0.17, { hair: 0x7a4c2a, part: false })
}
/** Border of pearls and stones between x0 and x1, centred on y. */
export function gemBand(s, x0, x1, y, h, { base = 0x8a2a25, step = h * 1.1 } = {}) {
  s.rect(WHITE, x0, y - h / 2, x1, y + h / 2).rect(base, x0, y - h * 0.4, x1, y + h * 0.4)
  const n = max(1, Math.round((x1 - x0) / step)), w = (x1 - x0) / n
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w
    if (i % 2) s.fill(LIGHT, [[x - w * 0.42, y], [x, y - h * 0.32], [x + w * 0.42, y], [x, y + h * 0.32]]).fill(0x2e7a5c, [[x - w * 0.26, y], [x, y - h * 0.2], [x + w * 0.26, y], [x, y + h * 0.2]])
    else s.ellipse(LIGHT, x, y, w * 0.36, h * 0.27, 0, 14).ellipse(0x2f5f9f, x, y, w * 0.25, h * 0.18, 0, 12)
    for (const q of [-0.3, 0.3]) s.ellipse(WHITE, x + w / 2, y + q * h, h * 0.07, h * 0.07, 0, 7)
  }
}
/** Vine scroll with leaves and fruit from x0 to x1. */
export function vine(s, x0, x1, y, h, { stem = 0x4e7a4a, leaf = 0x6f9a56, fruit = 0xa33a34, step = h * 1.5, w = h * 0.07 } = {}) {
  const n = max(1, Math.round((x1 - x0) / step)), q = (x1 - x0) / n, line = []
  for (let i = 0; i <= n * 6; i++) line.push([x0 + (i * q) / 6, y + sin((i / 6) * PI) * h * 0.28, w])
  s.limb(stem, line, { k: 2, cap: false })
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? -1 : 1, x = x0 + (i + 0.5) * q
    s.at(x, y - k * h * 0.04, h, () => {
      s.limb(stem, [[-0.42, 0.2, 0.06], [-0.1, 0.02, 0.05], [0.2, -0.02, 0.05], [0.3, -0.2, 0.04], [0.12, -0.34, 0.04], [-0.05, -0.24, 0.03]])
      s.blob(leaf, [[-0.02, -0.02], [-0.16, 0.0], [-0.3, -0.16], [-0.2, -0.2], [-0.2, -0.36], [-0.06, -0.3], [0.04, -0.4], [0.06, -0.22], [0.2, -0.14], [0.08, -0.06]], 3)
      s.line(shade(leaf, 0.6), 0.025, [[0.02, -0.06], [-0.08, -0.2], [-0.16, -0.32]])
      s.ellipse(fruit, 0.4, 0.06, 0.075).ellipse(mixHex(fruit, 0xffffff, 0.4), 0.38, 0.08, 0.03)
    }, { flip: false, r: k > 0 ? 0 : PI })
  }
}

// ---------------------------------------------------------------- floor of the great peristyle

/** Trunk of an animal: dark belly, lit back, in steps of tone. pts = outline. */
const trunk = (s, coat, pts, d = 0.02) => {
  const p = spline(pts, true, 6)
  s.fill(shade(coat, 0.58), p)
  for (const [k, m, up] of [[0.78, 0.5, 0.12], [0.94, 1.1, 0.34], [0, 1.9, 0.66], [1, 2.7, 1.0]]) s.fill(k === 0 ? mixHex(coat, 0xffffff, 0.12) : k === 1 ? mixHex(coat, 0xffffff, 0.3) : shade(coat, k), grown(p, -d * m).map(([x, y]) => [x, y + d * up]))
}
/** Leg from the body to the foot, near (lit) or far (in shade). end: hoof, paw or claw. */
const leg = (s, coat, pts, end = 'hoof', far = false) => {
  const c = far ? shade(coat, 0.62) : coat, [x, y, w] = pts[pts.length - 1], [u, v] = pts[pts.length - 2]
  if (!far) { const [a, b, q] = pts[0]; s.ellipse(shade(c, 0.6), a, b, q * 0.52, q * 0.46, 0, 16).ellipse(shade(c, 0.86), a + q * 0.03, b, q * 0.42, q * 0.37, 0, 16) }
  s.limb(shade(c, 0.6), pts, { k: 6 }).limb(shade(c, 0.86), pts.map(([a, b, q]) => [a + q * 0.05, b, q * 0.78]), { k: 6 }).limb(mixHex(c, 0xffffff, far ? 0.04 : 0.16), pts.map(([a, b, q]) => [a + q * 0.12, b, q * 0.36]), { k: 6 })
  if (!far) { const [a, b, q] = pts[0]; s.ellipse(mixHex(c, 0xffffff, 0.16), a + q * 0.1, b, q * 0.24, q * 0.24, 0, 14) }
  if (end === 'hoof') { const r = Math.atan2(x - u, v - y) * 0.6; s.at(x, y, 1, () => s.fill(0x2a1c16, [[-w * 0.6, 0.012], [w * 0.55, 0.012], [w * 0.95, -0.04], [-w * 0.62, -0.04]]).fill(0x6a5444, [[-w * 0.3, 0.004], [w * 0.3, 0.004], [w * 0.55, -0.03], [-w * 0.3, -0.03]]), { r }) }
  else { s.ellipse(shade(c, 0.6), x + 0.02, y - 0.004, w * 0.95, w * 0.52, 0, 14).ellipse(shade(c, 0.95), x + 0.022, y + 0.002, w * 0.82, w * 0.4, 0, 14); for (const q of [0.1, 0.45, 0.78]) s.line(0x2a1c16, 0.008, [[x + 0.02 + w * q, y + w * 0.12], [x + 0.022 + w * (q + 0.1), y - w * 0.42]]) }
}
/** Fur, ribs and muscles: short curved strokes, each a dark and a light one side by side. */
const fur = (s, coat, list, w = 0.011) => { for (const l of list) s.line(shade(coat, 0.55), w, l).line(mixHex(coat, 0xffffff, 0.36), w * 0.7, l.map(([x, y]) => [x + 0.016, y + 0.006])) }
const eye = (s, x, y, k = 1) => s.ellipse(0x2a1a14, x, y, 0.026 * k, 0.02 * k, 0.1, 12).ellipse(0xf2e2b8, x + 0.002 * k, y, 0.019 * k, 0.0135 * k, 0.1, 10).ellipse(DARK, x + 0.005 * k, y + 0.001 * k, 0.0105 * k, 0.0115 * k, 0, 8).line(0x2a1a14, 0.009 * k, [[x - 0.032 * k, y + 0.012 * k], [x, y + 0.03 * k], [x + 0.034 * k, y + 0.01 * k]])
/** Four-footed beasts, body one unit long, facing right, ground at y = 0. */
const drawn = {
  lion(s, { coat = 0xc79048, mane = 0x8a4a26, wild = true } = {}) { // wild: with mane and head
    leg(s, coat, [[-0.3, 0.46, 0.2], [-0.24, 0.32, 0.12], [-0.31, 0.2, 0.074], [-0.24, 0.09, 0.062], [-0.2, 0.035, 0.066]], 'paw', true)
    leg(s, coat, [[0.36, 0.46, 0.16], [0.48, 0.33, 0.095], [0.52, 0.19, 0.07], [0.6, 0.13, 0.062]], 'paw', true)
    s.limb(shade(coat, 0.6), [[-0.44, 0.58, 0.06], [-0.6, 0.6, 0.046], [-0.7, 0.76, 0.04], [-0.6, 0.93, 0.036]]).limb(coat, [[-0.44, 0.585, 0.04], [-0.6, 0.605, 0.03], [-0.695, 0.76, 0.025], [-0.6, 0.93, 0.02]])
    s.blob(shade(mane, 0.6), [[-0.63, 0.9], [-0.56, 1.02], [-0.46, 0.99], [-0.48, 0.92], [-0.57, 0.87]]).blob(mane, [[-0.61, 0.905], [-0.555, 0.995], [-0.48, 0.975], [-0.5, 0.93], [-0.57, 0.885]])
    trunk(s, coat, [[-0.47, 0.6], [-0.36, 0.66], [-0.1, 0.63], [0.15, 0.665], [0.38, 0.71], [0.52, 0.6], [0.46, 0.42], [0.3, 0.355], [0.1, 0.385], [-0.12, 0.425], [-0.28, 0.41], [-0.44, 0.4], [-0.52, 0.5]])
    leg(s, coat, [[-0.37, 0.5, 0.23], [-0.4, 0.36, 0.15], [-0.36, 0.26, 0.095], [-0.49, 0.16, 0.07], [-0.47, 0.07, 0.062], [-0.43, 0.035, 0.068]], 'paw')
    leg(s, coat, [[0.32, 0.5, 0.2], [0.31, 0.33, 0.115], [0.27, 0.18, 0.08], [0.255, 0.075, 0.066], [0.29, 0.035, 0.07]], 'paw')
    fur(s, coat, [[[-0.24, 0.6], [-0.2, 0.5], [-0.26, 0.4]], [[-0.02, 0.6], [0.02, 0.52], [0, 0.44]], [[0.06, 0.61], [0.1, 0.53], [0.08, 0.44]], [[0.14, 0.62], [0.18, 0.54], [0.16, 0.45]], [[-0.44, 0.46], [-0.42, 0.38], [-0.38, 0.32]], [[-0.3, 0.47], [-0.3, 0.38], [-0.34, 0.3]]])
    if (wild) {
      // mane of pointed locks in two layers
      for (const [n, r0, r1, c] of [[17, 0.15, 0.31, 0.62], [15, 0.12, 0.25, 0.9], [12, 0.1, 0.19, 1.25]]) for (let i = 0; i < n; i++) {
        const t = 0.62 + (i * 4.35) / (n - 1), q = t + 0.16, cx = 0.47, cy = 0.68
        const at = (a, r) => [cx + r * cos(a) * 0.92, cy + r * sin(a) * 1.05]
        s.fill(c > 1 ? mixHex(mane, 0xf0b060, 0.35) : shade(mane, c), spline([at(t - 0.16, r0 * 0.7), at(t - 0.1, (r0 + r1) / 2), at(q, r1), at(t + 0.18, (r0 + r1) / 2.2), at(t + 0.2, r0 * 0.7)], true, 3))
      }
    }
    if (!wild) return
    s.blob(shade(coat, 0.6), [[0.4, 0.78], [0.5, 0.86], [0.6, 0.83], [0.71, 0.75], [0.8, 0.7], [0.8, 0.62], [0.73, 0.575], [0.6, 0.55], [0.46, 0.58], [0.4, 0.67]]).blob(coat, [[0.42, 0.78], [0.5, 0.843], [0.59, 0.815], [0.7, 0.738], [0.785, 0.69], [0.78, 0.635], [0.7, 0.6], [0.58, 0.58], [0.47, 0.6], [0.42, 0.68]]).blob(mixHex(coat, 0xffffff, 0.24), [[0.47, 0.79], [0.55, 0.81], [0.67, 0.74], [0.76, 0.69], [0.68, 0.68], [0.56, 0.72]])
    s.blob(shade(mane, 0.8), [[0.39, 0.86], [0.44, 0.91], [0.485, 0.87], [0.46, 0.81], [0.41, 0.81]], 3).ellipse(shade(coat, 1.05), 0.44, 0.853, 0.02, 0.026, 0, 9)
    s.blob(0x2a1a14, [[0.765, 0.71], [0.81, 0.7], [0.812, 0.665], [0.78, 0.655]], 3).line(0x2a1a14, 0.012, [[0.79, 0.655], [0.765, 0.632], [0.7, 0.626], [0.62, 0.65]]).fill(0x8f2a22, [[0.77, 0.625], [0.7, 0.618], [0.63, 0.638], [0.69, 0.592], [0.75, 0.6]]).fill(WHITE, [[0.75, 0.627], [0.736, 0.625], [0.741, 0.6]]).fill(WHITE, [[0.7, 0.622], [0.688, 0.622], [0.692, 0.603]])
    for (const y of [0.668, 0.652]) s.line(0x2a1a14, 0.005, [[0.75, y], [0.7, y + 0.004]])
    eye(s, 0.615, 0.742, 0.95)
    s.line(shade(coat, 0.55), 0.01, [[0.55, 0.7], [0.6, 0.66], [0.61, 0.61]], [[0.66, 0.76], [0.6, 0.79], [0.53, 0.78]])
  },
  stag(s, { coat = 0xb67a45, antlers = true } = {}) {
    leg(s, coat, [[0.3, 0.52, 0.12], [0.46, 0.43, 0.066], [0.58, 0.32, 0.042], [0.62, 0.22, 0.034]], 'hoof', true)
    leg(s, coat, [[-0.32, 0.52, 0.17], [-0.36, 0.38, 0.09], [-0.56, 0.29, 0.05], [-0.68, 0.18, 0.036]], 'hoof', true)
    trunk(s, coat, [[-0.48, 0.63], [-0.36, 0.7], [-0.1, 0.66], [0.14, 0.67], [0.3, 0.74], [0.42, 0.68], [0.42, 0.54], [0.28, 0.46], [0.05, 0.46], [-0.16, 0.49], [-0.34, 0.46], [-0.49, 0.53]], 0.018)
    s.blob(0xf0e6d0, [[-0.5, 0.64], [-0.46, 0.68], [-0.56, 0.72], [-0.6, 0.67]], 3)
    // neck and head
    s.blob(shade(coat, 0.6), [[0.22, 0.7], [0.34, 0.84], [0.42, 0.99], [0.52, 1.02], [0.56, 0.93], [0.5, 0.78], [0.44, 0.58], [0.32, 0.56]]).blob(coat, [[0.25, 0.7], [0.36, 0.83], [0.44, 0.97], [0.51, 0.99], [0.53, 0.92], [0.46, 0.78], [0.4, 0.62], [0.3, 0.6]]).line(mixHex(coat, 0xffffff, 0.35), 0.03, [[0.3, 0.73], [0.4, 0.86], [0.46, 0.98]])
    for (const [q, c] of [[0.07, 0.75], [0, 1]]) if (antlers) { for (const [w, k] of [[0.034, 0.5], [0.02, c]]) s.line(shade(0xa57a48, k), w, [[0.46 - q, 1.0], [0.36 - q, 1.16], [0.4 - q, 1.38]], [[0.4 - q, 1.09], [0.52 - q, 1.17], [0.55 - q, 1.27]], [[0.37 - q, 1.2], [0.27 - q, 1.29], [0.27 - q, 1.37]], [[0.38 - q, 1.29], [0.48 - q, 1.35], [0.5 - q, 1.43]]) }
    s.blob(shade(coat, 0.62), [[0.43, 1.0], [0.52, 1.04], [0.64, 0.98], [0.76, 0.9], [0.755, 0.85], [0.68, 0.84], [0.56, 0.87], [0.46, 0.9]]).blob(coat, [[0.45, 0.995], [0.52, 1.022], [0.63, 0.965], [0.735, 0.89], [0.7, 0.86], [0.57, 0.89], [0.48, 0.92]]).blob(mixHex(coat, 0xffffff, 0.3), [[0.5, 1.0], [0.55, 0.995], [0.67, 0.92], [0.6, 0.93]], 4)
    s.blob(shade(coat, 0.62), [[0.45, 1.0], [0.35, 1.07], [0.3, 1.05], [0.36, 0.99]], 3).blob(mixHex(coat, 0xffffff, 0.22), [[0.43, 1.0], [0.35, 1.052], [0.325, 1.04], [0.37, 1.0]], 3)
    eye(s, 0.575, 0.957, 0.8)
    s.ellipse(0x2a1a14, 0.748, 0.882, 0.018, 0.016, 0, 9).line(0x2a1a14, 0.008, [[0.745, 0.858], [0.69, 0.858], [0.65, 0.87]])
    leg(s, coat, [[0.32, 0.56, 0.15], [0.42, 0.4, 0.078], [0.4, 0.24, 0.048], [0.5, 0.14, 0.038], [0.53, 0.075, 0.034]])
    leg(s, coat, [[-0.38, 0.57, 0.21], [-0.38, 0.41, 0.115], [-0.52, 0.29, 0.056], [-0.55, 0.16, 0.042], [-0.62, 0.075, 0.034]])
    fur(s, coat, [[[-0.24, 0.64], [-0.21, 0.56], [-0.26, 0.48]], [[0.0, 0.62], [0.03, 0.55], [0.0, 0.48]], [[0.08, 0.63], [0.11, 0.56], [0.09, 0.49]], [[0.2, 0.68], [0.24, 0.6], [0.24, 0.52]], [[-0.44, 0.56], [-0.42, 0.48], [-0.38, 0.42]]])
  },
  hound(s, { coat = 0x9a7a62 } = {}) {
    leg(s, coat, [[0.3, 0.46, 0.1], [0.46, 0.38, 0.055], [0.6, 0.31, 0.036]], 'paw', true)
    leg(s, coat, [[-0.32, 0.45, 0.14], [-0.44, 0.33, 0.06], [-0.66, 0.24, 0.036]], 'paw', true)
    s.limb(shade(coat, 0.6), [[-0.44, 0.54, 0.04], [-0.6, 0.64, 0.032], [-0.72, 0.6, 0.02]]).limb(coat, [[-0.44, 0.545, 0.024], [-0.6, 0.645, 0.018], [-0.71, 0.605, 0.012]])
    trunk(s, coat, [[-0.46, 0.53], [-0.34, 0.59], [-0.1, 0.585], [0.14, 0.58], [0.32, 0.6], [0.42, 0.54], [0.34, 0.4], [0.16, 0.37], [-0.06, 0.45], [-0.26, 0.42], [-0.44, 0.43]], 0.015)
    s.blob(shade(coat, 0.62), [[0.3, 0.6], [0.4, 0.7], [0.5, 0.735], [0.6, 0.7], [0.75, 0.625], [0.75, 0.575], [0.6, 0.55], [0.5, 0.56], [0.42, 0.48], [0.32, 0.46]]).blob(coat, [[0.33, 0.59], [0.42, 0.685], [0.5, 0.712], [0.59, 0.682], [0.725, 0.61], [0.7, 0.585], [0.59, 0.572], [0.49, 0.585], [0.4, 0.52], [0.34, 0.5]]).blob(mixHex(coat, 0xffffff, 0.28), [[0.42, 0.665], [0.51, 0.69], [0.64, 0.635], [0.54, 0.635], [0.44, 0.61]], 4)
    s.blob(shade(coat, 0.5), [[0.47, 0.71], [0.42, 0.73], [0.34, 0.64], [0.38, 0.6], [0.45, 0.64]], 3).blob(shade(coat, 0.75), [[0.455, 0.7], [0.42, 0.71], [0.36, 0.64], [0.385, 0.62], [0.44, 0.65]], 3)
    s.limb(0x5a1a16, [[0.42, 0.5, 0.036], [0.355, 0.62, 0.036]], { curve: false }).limb(0xb0483a, [[0.418, 0.505, 0.022], [0.357, 0.615, 0.022]], { curve: false }).ellipse(LIGHT, 0.425, 0.505, 0.011, 0.011, 0, 8)
    eye(s, 0.57, 0.65, 0.62)
    s.ellipse(0x2a1a14, 0.742, 0.605, 0.016, 0.014, 0, 8).line(0x2a1a14, 0.007, [[0.735, 0.582], [0.67, 0.58], [0.62, 0.594]])
    leg(s, coat, [[0.3, 0.46, 0.13], [0.37, 0.31, 0.062], [0.44, 0.17, 0.042], [0.55, 0.1, 0.036]], 'paw')
    leg(s, coat, [[-0.38, 0.47, 0.17], [-0.36, 0.34, 0.085], [-0.52, 0.24, 0.045], [-0.6, 0.1, 0.036]], 'paw')
    fur(s, coat, [[[-0.02, 0.555], [0.0, 0.5], [-0.03, 0.46]], [[0.06, 0.555], [0.09, 0.49], [0.06, 0.42]], [[0.14, 0.56], [0.17, 0.49], [0.14, 0.41]], [[-0.22, 0.55], [-0.2, 0.48], [-0.25, 0.42]]], 0.009)
  },
  boar(s, { coat = 0x5d5048 } = {}) {
    leg(s, coat, [[0.26, 0.38, 0.13], [0.36, 0.22, 0.066], [0.42, 0.1, 0.042]], 'hoof', true)
    leg(s, coat, [[-0.28, 0.36, 0.15], [-0.2, 0.2, 0.07], [-0.26, 0.075, 0.044]], 'hoof', true)
    s.limb(shade(coat, 0.7), [[-0.45, 0.5, 0.035], [-0.56, 0.54, 0.024], [-0.54, 0.44, 0.02], [-0.6, 0.4, 0.018]])
    trunk(s, coat, [[-0.46, 0.5], [-0.32, 0.63], [-0.04, 0.68], [0.2, 0.72], [0.42, 0.62], [0.58, 0.5], [0.77, 0.37], [0.78, 0.29], [0.68, 0.27], [0.5, 0.29], [0.32, 0.25], [0.02, 0.24], [-0.28, 0.27], [-0.45, 0.35]], 0.02)
    // bristles along the back
    for (let i = 0; i < 22; i++) { const t = i / 21, x = -0.36 + t * 0.8, y = 0.61 + 0.105 * sin(t * PI * 0.78); s.fill(i % 2 ? 0x2a2019 : 0x8d7764, [[x, y - 0.02], [x + 0.03, y - 0.015], [x - 0.02, y + 0.06]]) }
    leg(s, coat, [[0.24, 0.38, 0.16], [0.25, 0.2, 0.078], [0.2, 0.075, 0.048]])
    leg(s, coat, [[-0.34, 0.4, 0.2], [-0.36, 0.24, 0.09], [-0.45, 0.14, 0.055], [-0.46, 0.075, 0.046]])
    fur(s, coat, [[[-0.2, 0.58], [-0.18, 0.46], [-0.24, 0.34]], [[-0.06, 0.6], [-0.04, 0.48], [-0.08, 0.36]], [[0.06, 0.62], [0.09, 0.5], [0.05, 0.36]], [[0.32, 0.6], [0.36, 0.5], [0.32, 0.38]], [[0.54, 0.47], [0.52, 0.4], [0.55, 0.32]]])
    s.blob(shade(coat, 0.5), [[0.36, 0.66], [0.36, 0.77], [0.44, 0.7], [0.45, 0.62]], 3).blob(mixHex(coat, 0xffffff, 0.2), [[0.385, 0.66], [0.38, 0.735], [0.43, 0.69], [0.435, 0.635]], 3)
    eye(s, 0.53, 0.465, 0.72)
    s.ellipse(0x2a1a14, 0.77, 0.33, 0.022, 0.044, 0.15, 12).ellipse(0x9a7a68, 0.768, 0.332, 0.013, 0.032, 0.15, 10).line(0x2a1a14, 0.01, [[0.74, 0.285], [0.64, 0.3], [0.56, 0.34]])
    s.limb(0x4a3a2a, [[0.655, 0.3, 0.036], [0.68, 0.36, 0.03], [0.665, 0.43, 0.012]]).limb(0xf6eeda, [[0.655, 0.302, 0.022], [0.68, 0.36, 0.018], [0.667, 0.42, 0.007]])
  },
  goat(s, { coat = 0xe2d6c0 } = {}) {
    drawn.stag(s, { coat, antlers: false })
    for (const [w, c] of [[0.05, 0x2f241a], [0.032, 0x8a7050]]) s.line(c, w, [[0.47, 1.02], [0.42, 1.16], [0.3, 1.24], [0.2, 1.2]])
    for (let i = 0; i < 6; i++) s.line(0x4a3a28, 0.007, [[0.455 - i * 0.034, 1.06 + i * 0.036 - i * i * 0.002], [0.485 - i * 0.034, 1.075 + i * 0.036 - i * i * 0.002]])
    s.fill(shade(coat, 0.5), [[0.64, 0.86], [0.7, 0.85], [0.68, 0.74], [0.65, 0.76]]).fill(shade(coat, 0.85), [[0.65, 0.855], [0.69, 0.848], [0.675, 0.77]])
  },
  horse(s, { coat = 0x8c4a2c, mane = 0x3c241a } = {}) {
    s.limb(shade(mane, 0.7), [[-0.44, 0.76, 0.05], [-0.6, 0.78, 0.09], [-0.74, 0.62, 0.1], [-0.8, 0.42, 0.03]]).limb(mixHex(mane, 0xc08a5a, 0.25), [[-0.46, 0.765, 0.02], [-0.6, 0.79, 0.034], [-0.73, 0.64, 0.036], [-0.79, 0.45, 0.01]])
    leg(s, coat, [[0.32, 0.6, 0.15], [0.5, 0.53, 0.082], [0.62, 0.42, 0.052], [0.56, 0.31, 0.044]], 'hoof', true)
    leg(s, coat, [[-0.34, 0.6, 0.2], [-0.4, 0.43, 0.105], [-0.58, 0.31, 0.056], [-0.68, 0.18, 0.044]], 'hoof', true)
    trunk(s, coat, [[-0.5, 0.7], [-0.38, 0.79], [-0.14, 0.745], [0.12, 0.755], [0.34, 0.84], [0.5, 0.74], [0.48, 0.58], [0.3, 0.5], [0.05, 0.5], [-0.18, 0.54], [-0.36, 0.52], [-0.51, 0.58]], 0.022)
    s.blob(shade(coat, 0.6), [[0.2, 0.8], [0.32, 0.96], [0.42, 1.12], [0.54, 1.18], [0.62, 1.08], [0.58, 0.94], [0.54, 0.76], [0.44, 0.6], [0.3, 0.64]]).blob(coat, [[0.25, 0.8], [0.36, 0.95], [0.46, 1.1], [0.54, 1.14], [0.58, 1.06], [0.53, 0.92], [0.48, 0.76], [0.41, 0.66], [0.31, 0.68]]).line(mixHex(coat, 0xffffff, 0.3), 0.045, [[0.36, 0.84], [0.45, 0.98], [0.53, 1.1]])
    // mane in locks
    s.blob(shade(mane, 0.7), [[0.54, 1.22], [0.43, 1.16], [0.32, 1.0], [0.22, 0.82], [0.32, 0.8], [0.42, 0.92], [0.5, 1.06], [0.56, 1.14]])
    for (let i = 0; i < 8; i++) { const t = i / 7, x = lerp(0.5, 0.25, t), y = lerp(1.17, 0.84, t); s.limb(i % 2 ? mixHex(mane, 0xc08a5a, 0.3) : mixHex(mane, 0xc08a5a, 0.12), [[x, y, 0.024], [x + 0.045, y - 0.05, 0.02], [x + 0.055, y - 0.12, 0.006]]) }
    s.blob(shade(coat, 0.6), [[0.46, 1.13], [0.55, 1.2], [0.66, 1.1], [0.78, 0.96], [0.83, 0.88], [0.78, 0.83], [0.7, 0.87], [0.6, 0.94], [0.5, 1.0]]).blob(coat, [[0.48, 1.12], [0.55, 1.175], [0.65, 1.08], [0.765, 0.95], [0.805, 0.885], [0.775, 0.855], [0.7, 0.895], [0.61, 0.965], [0.52, 1.02]]).blob(mixHex(coat, 0xffffff, 0.26), [[0.54, 1.14], [0.6, 1.11], [0.75, 0.94], [0.68, 0.97], [0.58, 1.05]], 4)
    s.fill(shade(coat, 0.5), [[0.5, 1.15], [0.49, 1.27], [0.57, 1.18]]).fill(shade(coat, 1.1), [[0.515, 1.16], [0.508, 1.235], [0.55, 1.18]])
    eye(s, 0.625, 1.055, 0.8)
    s.ellipse(0x2a1a14, 0.795, 0.895, 0.011, 0.014, 0, 8).line(0x2a1a14, 0.009, [[0.795, 0.862], [0.75, 0.868], [0.715, 0.89]])
    leg(s, coat, [[0.34, 0.62, 0.19], [0.44, 0.45, 0.094], [0.5, 0.31, 0.058], [0.62, 0.23, 0.046], [0.665, 0.17, 0.044]])
    leg(s, coat, [[-0.4, 0.64, 0.25], [-0.4, 0.46, 0.13], [-0.54, 0.32, 0.066], [-0.53, 0.16, 0.05], [-0.57, 0.075, 0.044]])
    fur(s, coat, [[[-0.26, 0.72], [-0.22, 0.62], [-0.28, 0.54]], [[0.24, 0.78], [0.3, 0.68], [0.28, 0.56]], [[-0.46, 0.64], [-0.44, 0.54], [-0.4, 0.46]], [[0.42, 0.7], [0.4, 0.62], [0.43, 0.55]]], 0.013)
    s.line(0x5a1a16, 0.026, [[0.76, 0.93], [0.7, 0.88]], [[0.58, 1.15], [0.64, 1.0], [0.72, 0.9]], [[0.74, 0.9], [0.5, 0.88], [0.22, 0.95]]).line(0xc0503c, 0.013, [[0.76, 0.93], [0.7, 0.88]], [[0.58, 1.15], [0.64, 1.0], [0.72, 0.9]], [[0.74, 0.9], [0.5, 0.88], [0.22, 0.95]]).ellipse(LIGHT, 0.725, 0.9, 0.014, 0.014, 0, 9)
    s.line(0x5a1a16, 0.024, [[0.38, 0.86], [0.5, 0.72], [0.48, 0.62]]).line(0xc0503c, 0.012, [[0.38, 0.86], [0.5, 0.72], [0.48, 0.62]]).ellipse(LIGHT, 0.5, 0.7, 0.014, 0.014, 0, 9)
  },
  rider(s, { tunic = 0x3f6f8c, coat, trousers = 0xd9b45a } = {}) {
    drawn.horse(s, { coat })
    s.mass(0x9c2f28, [[-0.24, 0.8], [-0.02, 0.79], [0.16, 0.81], [0.17, 0.6], [0.02, 0.56], [-0.14, 0.57], [-0.26, 0.62]], 0.012).line(LIGHT, 0.012, [[-0.235, 0.625], [-0.13, 0.587], [0.02, 0.578], [0.15, 0.615]])
    hunter(s, { x: -0.04, y: 0.8, tunic, half: true })
    member(s, trousers, [[-0.02, 0.8, 0.13], [0.15, 0.7, 0.1], [0.14, 0.54, 0.07], [0.12, 0.44, 0.05]])
    s.blob(0x2f1f18, [[0.085, 0.46], [0.155, 0.46], [0.16, 0.4], [0.25, 0.375], [0.25, 0.345], [0.1, 0.345], [0.085, 0.38]], 3).blob(0x6a4a34, [[0.095, 0.45], [0.142, 0.45], [0.147, 0.39], [0.235, 0.366], [0.23, 0.355], [0.108, 0.355], [0.095, 0.385]], 3)
  },
  bear(s, { coat = 0x7a5638 } = {}) {
    leg(s, coat, [[0.12, 0.36, 0.16], [0.08, 0.2, 0.115], [0.1, 0.05, 0.08]], 'paw', true)
    leg(s, coat, [[-0.18, 0.36, 0.16], [-0.12, 0.2, 0.115], [-0.12, 0.05, 0.08]], 'paw', true)
    trunk(s, coat, [[-0.5, 0.42], [-0.44, 0.58], [-0.24, 0.66], [0.02, 0.64], [0.22, 0.7], [0.36, 0.7], [0.44, 0.66], [0.6, 0.52], [0.61, 0.45], [0.5, 0.4], [0.36, 0.36], [0.22, 0.26], [0, 0.23], [-0.26, 0.24], [-0.46, 0.28]], 0.022)
    leg(s, coat, [[0.24, 0.42, 0.22], [0.27, 0.24, 0.145], [0.29, 0.055, 0.09]], 'paw')
    leg(s, coat, [[-0.34, 0.42, 0.26], [-0.36, 0.24, 0.16], [-0.34, 0.055, 0.092]], 'paw')
    for (let i = 0; i < 26; i++) { const t = (i * 0.618) % 1, q = (i * 0.381) % 1, x = -0.42 + t * 0.78, y = 0.34 + q * 0.26; s.line(i % 2 ? shade(coat, 0.55) : mixHex(coat, 0xffffff, 0.34), 0.011, [[x, y + 0.03], [x - 0.012, y], [x - 0.004, y - 0.03]]) }
    for (const [x, y] of [[0.27, 0.72], [0.37, 0.73]]) s.ellipse(shade(coat, 0.55), x, y, 0.045, 0.045, 0, 12).ellipse(shade(coat, 1.1), x, y - 0.004, 0.026, 0.027, 0, 10)
    s.blob(mixHex(coat, 0xffffff, 0.24), [[0.44, 0.58], [0.52, 0.54], [0.59, 0.48], [0.54, 0.43], [0.44, 0.46]], 4).ellipse(0x2a1a14, 0.6, 0.495, 0.024, 0.02, 0, 10).line(0x2a1a14, 0.01, [[0.59, 0.455], [0.53, 0.44], [0.47, 0.455]])
    eye(s, 0.45, 0.585, 0.7)
  },
  elephant(s) {
    const c = 0x94918a
    leg(s, c, [[0.2, 0.42, 0.22], [0.22, 0.22, 0.155], [0.23, 0.05, 0.13]], 'paw', true)
    leg(s, c, [[-0.18, 0.42, 0.22], [-0.16, 0.22, 0.155], [-0.18, 0.05, 0.13]], 'paw', true)
    s.limb(shade(c, 0.6), [[-0.46, 0.66, 0.045], [-0.55, 0.46, 0.03], [-0.51, 0.32, 0.024]]).line(0x3a332c, 0.018, [[-0.51, 0.33], [-0.52, 0.27], [-0.5, 0.23]])
    trunk(s, c, [[-0.47, 0.42], [-0.5, 0.66], [-0.3, 0.88], [0.04, 0.91], [0.2, 0.88], [0.34, 0.97], [0.5, 0.9], [0.57, 0.72], [0.5, 0.54], [0.3, 0.36], [0, 0.29], [-0.3, 0.3]], 0.024)
    leg(s, c, [[0.32, 0.48, 0.23], [0.36, 0.25, 0.165], [0.36, 0.05, 0.135]], 'paw')
    leg(s, c, [[-0.36, 0.48, 0.26], [-0.37, 0.25, 0.17], [-0.38, 0.05, 0.135]], 'paw')
    const t = [[0.5, 0.78, 0.19], [0.63, 0.58, 0.13], [0.65, 0.36, 0.092], [0.7, 0.2, 0.066], [0.8, 0.2, 0.05], [0.83, 0.3, 0.036]]
    s.ellipse(shade(c, 0.9), 0.47, 0.82, 0.1, 0.1, 0, 18)
    s.limb(shade(c, 0.58), t).limb(shade(c, 0.9), t.map(([x, y, w]) => [x + w * 0.06, y, w * 0.76])).limb(mixHex(c, 0xffffff, 0.24), t.map(([x, y, w]) => [x + w * 0.16, y, w * 0.32]))
    for (let i = 0; i < 9; i++) { const y = 0.64 - i * 0.045, x = 0.6 + (i < 5 ? i * 0.01 : 0.04 + (i - 5) * 0.004), w = 0.056 - i * 0.0036; s.line(shade(c, 0.48), 0.008, [[x - w, y + 0.004], [x, y - 0.008], [x + w, y + 0.006]]) }
    s.blob(shade(c, 0.46), [[0.18, 0.86], [0.32, 0.9], [0.41, 0.8], [0.4, 0.64], [0.3, 0.46], [0.22, 0.52], [0.14, 0.68]]).blob(shade(c, 0.86), [[0.195, 0.845], [0.315, 0.88], [0.39, 0.79], [0.38, 0.645], [0.3, 0.49], [0.235, 0.54], [0.16, 0.68]]).blob(mixHex(c, 0xffffff, 0.16), [[0.22, 0.82], [0.32, 0.85], [0.355, 0.76], [0.28, 0.66], [0.2, 0.7]], 4).line(shade(c, 0.5), 0.01, [[0.27, 0.82], [0.3, 0.7], [0.29, 0.56]], [[0.21, 0.78], [0.23, 0.7], [0.235, 0.6]], [[0.33, 0.8], [0.36, 0.7], [0.34, 0.6]])
    s.limb(0x4a3a2a, [[0.56, 0.56, 0.055], [0.7, 0.52, 0.04], [0.81, 0.62, 0.014]]).limb(0xf6eeda, [[0.56, 0.562, 0.036], [0.7, 0.524, 0.025], [0.8, 0.612, 0.007]])
    eye(s, 0.49, 0.78, 0.8)
    s.line(shade(c, 0.5), 0.01, [[0.53, 0.83], [0.48, 0.835], [0.44, 0.8]], [[-0.2, 0.8], [-0.15, 0.66], [-0.2, 0.48]], [[-0.02, 0.84], [0.03, 0.68], [0, 0.5]])
  },
  griffin(s) {
    drawn.lion(s, { coat: 0xb9a37c, mane: 0x4a6a8c, wild: false })
    s.blob(0x2f435c, [[0.1, 0.6], [0.02, 0.88], [-0.2, 1.1], [-0.46, 1.2], [-0.5, 1.12], [-0.36, 0.98], [-0.28, 0.8], [-0.14, 0.62]])
    for (let i = 0; i < 7; i++) { const t = i / 6; s.limb([0xe9e1cf, 0x7d9cc0, 0xc9a45c][i % 3], [[0.04 - t * 0.12, 0.66 - t * 0.02, 0.034], [-0.08 - t * 0.12, 0.88 - t * 0.08, 0.04], [-0.44 + t * 0.12, 1.15 - t * 0.28, 0.016]]) }
    // feathered neck and the head of an eagle over the lion's face
    s.blob(0x2f435c, [[0.3, 0.72], [0.4, 0.92], [0.55, 0.98], [0.68, 0.92], [0.76, 0.82], [0.72, 0.7], [0.62, 0.62], [0.56, 0.48], [0.42, 0.44], [0.32, 0.56]])
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const x = 0.38 + i * 0.066 + j * 0.022, y = 0.56 + j * 0.076 - i * 0.012; s.ellipse(0x8fb0cf, x, y, 0.028, 0.038, -0.4, 10).ellipse(0x4a6a8c, x + 0.004, y + 0.008, 0.019, 0.026, -0.4, 9) }
    s.blob(0x8a5a1c, [[0.68, 0.9], [0.8, 0.88], [0.86, 0.78], [0.83, 0.7], [0.79, 0.76], [0.7, 0.76]]).blob(0xe2b04a, [[0.7, 0.885], [0.79, 0.865], [0.84, 0.78], [0.82, 0.745], [0.78, 0.79], [0.71, 0.79]]).fill(0x2f435c, [[0.44, 0.94], [0.4, 1.06], [0.52, 0.97]])
    eye(s, 0.63, 0.86, 0.9)
  },
  goose(s) {
    for (const [x, c] of [[0.02, 0.75], [0.14, 1]]) s.limb(shade(0xd98a34, c * 0.6), [[x - 0.06, 0.3, 0.06], [x - 0.03, 0.05, 0.05]]).limb(shade(0xd98a34, c), [[x - 0.06, 0.3, 0.036], [x - 0.03, 0.05, 0.03]]).fill(shade(0xd98a34, c), [[x - 0.05, 0.05], [x + 0.0, 0.05], [x + 0.13, 0.0], [x + 0.05, 0.012], [x + 0.03, -0.012], [x - 0.02, 0.01]])
    trunk(s, 0xefe7d6, [[-0.66, 0.64], [-0.4, 0.6], [-0.1, 0.66], [0.2, 0.66], [0.38, 0.54], [0.34, 0.36], [0.12, 0.25], [-0.2, 0.27], [-0.42, 0.42]], 0.02)
    const n = [[0.26, 0.54, 0.22], [0.4, 0.72, 0.12], [0.36, 0.93, 0.1], [0.44, 1.04, 0.13]]
    s.limb(shade(0xefe7d6, 0.62), n).limb(0xefe7d6, n.map(([x, y, w]) => [x + w * 0.08, y, w * 0.72]))
    s.blob(0x5f594f, [[-0.62, 0.62], [-0.26, 0.58], [0.16, 0.57], [0.14, 0.44], [-0.1, 0.34], [-0.3, 0.42]]).blob(0xa89f90, [[-0.55, 0.605], [-0.26, 0.565], [0.13, 0.55], [0.1, 0.45], [-0.1, 0.37], [-0.28, 0.44]])
    for (let i = 0; i < 6; i++) s.line(i % 2 ? 0xf2ebdc : 0x5f594f, 0.012, [[0.08 - i * 0.07, 0.53], [-0.06 - i * 0.075, 0.47 + i * 0.012], [-0.2 - i * 0.06, 0.5 + i * 0.016]])
    s.fill(0x8a4a16, [[0.47, 1.1], [0.72, 1.0], [0.7, 0.965], [0.47, 0.97]]).fill(0xe2933c, [[0.485, 1.08], [0.7, 0.995], [0.68, 0.98], [0.485, 0.99]])
    eye(s, 0.46, 1.065, 0.7)
  },
}
/** The same, each with a dark contour round it. */
export const beasts = Object.fromEntries(Object.entries(drawn).map(([k, f]) => [k, (s, o) => s.outlined(() => f(s, o), { w: 0.012, color: 0x33211a })]))
/** Arm or leg with its own dark edge, a lit side and a shaded one. pts as for limb. */
const member = (s, color, pts, e = 0.012) => {
  s.limb(shade(color, 0.48), pts.map(([x, y, w]) => [x, y, w + e])).limb(shade(color, 0.8), pts).limb(color, pts.map(([x, y, w]) => [x - w * 0.1, y + w * 0.05, w * 0.74])).limb(mixHex(color, 0xffffff, 0.28), pts.map(([x, y, w]) => [x - w * 0.2, y + w * 0.1, w * 0.26]))
}
/** Hunter or herdsman, 1 unit tall, striding to the right, or from the waist up when `half`. */
export function hunter(s, { x = 0, y = 0, tunic = 0x4e7a5a, weapon = 'spear', half = false, shield = false, cloak = 0, hair = 0x4a2f20, beard = false } = {}) {
  const k = half ? 0.92 : 1
  s.at(x, half ? y - 0.42 * k : y, k, () => s.outlined(() => {
    // a boot in side view, toes to the right; tip = how far the heel is lifted
    const shoe = (a, b, tip) => s.at(a, b, 1, () => { s.blob(0x2f1f18, [[-0.034, 0.15], [0.03, 0.15], [0.03, 0.06], [0.06, 0.035], [0.105, 0.022], [0.108, 0], [0.04, -0.004], [-0.03, 0], [-0.038, 0.05]], 3).blob(0x6a4a34, [[-0.024, 0.142], [0.02, 0.142], [0.02, 0.055], [0.052, 0.03], [0.095, 0.017], [0.096, 0.006], [0.03, 0.004], [-0.022, 0.007], [-0.028, 0.05]], 3); s.line(0xb08a62, 0.006, [[-0.015, 0.12], [-0.016, 0.06], [-0.008, 0.02]], [[0.014, 0.05], [0.05, 0.028], [0.08, 0.018]]).line(0x2f1f18, 0.005, [[-0.03, 0.12], [0.024, 0.112]], [[-0.03, 0.085], [0.024, 0.078]]) }, { r: tip })
    if (!half) {
      member(s, shade(SKIN, 0.86), [[-0.035, 0.47, 0.105], [-0.095, 0.3, 0.075], [-0.165, 0.175, 0.062], [-0.215, 0.09, 0.042]])
      shoe(-0.232, 0.028, -0.42)
      member(s, SKIN, [[0.045, 0.47, 0.115], [0.118, 0.305, 0.08], [0.128, 0.19, 0.066], [0.118, 0.09, 0.044]])
      s.line(shade(SKIN, 0.62), 0.007, [[0.095, 0.325], [0.125, 0.3], [0.15, 0.318]])
      shoe(0.12, 0.004, 0)
    }
    if (cloak) { s.mass(cloak, [[0.0, 0.83], [-0.09, 0.79], [-0.22, 0.7], [-0.36, 0.63], [-0.4, 0.55], [-0.32, 0.55], [-0.3, 0.5], [-0.2, 0.53], [-0.06, 0.58]], 0.01); cloth(s, cloak, [[[-0.06, 0.77], [-0.2, 0.65], [-0.34, 0.58]], [[-0.06, 0.68], [-0.18, 0.59], [-0.28, 0.54]]], [[[-0.06, 0.8], [-0.2, 0.69], [-0.36, 0.605]], [[-0.05, 0.72], [-0.18, 0.62], [-0.3, 0.555]]], 0.007) }
    // far arm behind the body, reaching back along the shaft
    member(s, shade(tunic, 0.72), [[-0.085, 0.765, 0.074], [-0.185, 0.69, 0.062], [-0.2, 0.655, 0.05]])
    member(s, shade(SKIN, 0.86), [[-0.2, 0.655, 0.046], [-0.15, 0.6, 0.038], [-0.085, 0.605, 0.03]])
    // tunic: girt up, its skirt swinging back with the stride
    s.mass(tunic, [[-0.06, 0.825], [0.06, 0.825], [0.112, 0.78], [0.108, 0.68], [0.084, 0.585], [0.125, 0.48], [0.158, 0.385], [0.11, 0.37], [0.075, 0.39], [0.03, 0.362], [-0.02, 0.385], [-0.07, 0.35], [-0.115, 0.372], [-0.165, 0.35], [-0.115, 0.48], [-0.084, 0.585], [-0.112, 0.68], [-0.112, 0.78]], 0.009)
    cloth(s, tunic, [[[-0.03, 0.565], [-0.055, 0.46], [-0.072, 0.362]], [[0.028, 0.565], [0.03, 0.46], [0.03, 0.375]], [[0.062, 0.565], [0.098, 0.46], [0.112, 0.382]], [[-0.066, 0.565], [-0.1, 0.46], [-0.118, 0.382]], [[0.07, 0.8], [0.03, 0.7], [0.036, 0.61]], [[-0.075, 0.76], [-0.04, 0.69], [-0.045, 0.61]]], [[[0.0, 0.565], [-0.01, 0.47], [-0.022, 0.395]], [[0.046, 0.565], [0.062, 0.47], [0.075, 0.4]], [[-0.05, 0.565], [-0.085, 0.46], [-0.1, 0.38]], [[-0.02, 0.79], [-0.005, 0.7], [-0.01, 0.61]], [[-0.085, 0.79], [-0.085, 0.7], [-0.066, 0.61]]], 0.006)
    s.limb(LIGHT, [[-0.156, 0.37, 0.013], [-0.07, 0.369, 0.013], [0.03, 0.38, 0.013], [0.15, 0.398, 0.013]]).limb(0x3f2a1c, [[-0.09, 0.59, 0.026], [0, 0.575, 0.026], [0.09, 0.59, 0.026]]).limb(0xa9743f, [[-0.088, 0.592, 0.014], [0, 0.577, 0.014], [0.088, 0.592, 0.014]])
    for (const q of [-0.052, 0.052]) s.limb(LIGHT, [[q, 0.81, 0.012], [q * 0.95, 0.7, 0.012], [q * 0.8, 0.61, 0.012]])
    // what he carries lies between the body and the near hand
    if (weapon === 'spear') s.limb(0x3a2417, [[-0.46, 0.565, 0.021], [0.66, 0.69, 0.021]], { curve: false }).limb(0x9a6c40, [[-0.46, 0.567, 0.011], [0.66, 0.692, 0.011]], { curve: false }).fill(0x39424a, [[0.645, 0.66], [0.72, 0.665], [0.85, 0.712], [0.715, 0.73], [0.645, 0.716]]).fill(0xb9c4cc, [[0.655, 0.688], [0.72, 0.692], [0.83, 0.71], [0.715, 0.72], [0.655, 0.706]])
    else if (weapon === 'staff') s.limb(0x3a2417, [[0.335, 0.0, 0.024], [0.3, 0.92, 0.024], [0.26, 1.0, 0.022], [0.21, 0.96, 0.018]]).limb(0x9a6c40, [[0.335, 0.01, 0.012], [0.3, 0.92, 0.012], [0.26, 0.992, 0.011], [0.216, 0.958, 0.008]])
    else if (weapon === 'whip') s.line(0x3a2417, 0.016, [[0.3, 0.67], [0.46, 0.88], [0.66, 0.86], [0.8, 0.95]])
    if (shield) {
      s.ellipse(0x2f1f18, 0.262, 0.6, 0.106, 0.165, -0.06, 26).ellipse(0xb8863c, 0.262, 0.6, 0.096, 0.154, -0.06, 26).ellipse(0x7c2620, 0.26, 0.602, 0.078, 0.132, -0.06, 24).ellipse(0xb0503c, 0.252, 0.612, 0.058, 0.106, -0.06, 20)
      for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; s.line(LIGHT, 0.007, [[0.26 + 0.03 * cos(a), 0.602 + 0.05 * sin(a)], [0.26 + 0.07 * cos(a), 0.602 + 0.12 * sin(a)]]) }
      s.ellipse(0x4a2016, 0.26, 0.602, 0.032, 0.05, 0, 16).ellipse(LIGHT, 0.258, 0.604, 0.024, 0.04, 0, 16).ellipse(0xfff6df, 0.252, 0.614, 0.009, 0.014, 0, 10)
    }
    // near arm
    member(s, tunic, [[0.082, 0.77, 0.078], [0.165, 0.7, 0.066], [0.19, 0.675, 0.056]])
    if (shield) member(s, SKIN, [[0.19, 0.675, 0.044], [0.235, 0.7, 0.036], [0.262, 0.745, 0.03]])
    else member(s, SKIN, [[0.19, 0.675, 0.048], [0.25, 0.655, 0.038], [0.302, 0.672, 0.032]])
    hand(s, shield ? 0.262 : 0.312, shield ? 0.755 : 0.674, 0.92)
    hand(s, -0.07, 0.61, 0.88, false, shade(SKIN, 0.92))
    // head turned to the right
    s.limb(shade(SKIN, 0.55), [[0.0, 0.79, 0.066], [0.012, 0.865, 0.062]], { curve: false }).limb(shade(SKIN, 0.86), [[0.0, 0.795, 0.052], [0.012, 0.865, 0.048]], { curve: false })
    const h = [[-0.032, 0.945], [0.03, 0.962], [0.062, 0.94], [0.068, 0.915], [0.088, 0.893], [0.071, 0.884], [0.07, 0.868], [0.06, 0.848], [0.03, 0.84], [-0.002, 0.862], [-0.03, 0.89]]
    s.blob(shade(SKIN, 0.6), h, 3).fill(shade(SKIN, 0.86), grown(spline(h, true, 3), -0.004)).fill(SKIN, grown(spline(h, true, 3), -0.011).map(([a, b]) => [a + 0.004, b + 0.002]))
    s.ellipse(ROSE, 0.044, 0.887, 0.013, 0.01, 0, 9).fill(WHITE, [[0.036, 0.913], [0.05, 0.921], [0.064, 0.913], [0.05, 0.907]]).ellipse(DARK, 0.053, 0.914, 0.006, 0.0068, 0, 8).line(DARK, 0.005, [[0.034, 0.915], [0.05, 0.924], [0.066, 0.914]]).line(shade(hair, 0.8), 0.007, [[0.03, 0.93], [0.05, 0.938], [0.068, 0.928]]).line(0x9a3b30, 0.007, [[0.05, 0.868], [0.069, 0.87]]).line(shade(SKIN, 0.55), 0.005, [[0.074, 0.905], [0.084, 0.892], [0.073, 0.888]])
    if (beard) s.blob(beard === true ? hair : beard, [[0.0, 0.878], [0.03, 0.872], [0.05, 0.858], [0.07, 0.862], [0.058, 0.824], [0.02, 0.822]], 4)
    s.blob(shade(hair, 0.6), [[0.062, 0.952], [0.04, 0.985], [-0.01, 0.992], [-0.056, 0.96], [-0.062, 0.905], [-0.04, 0.868], [-0.012, 0.872], [0.002, 0.905], [0.006, 0.935], [0.034, 0.944]], 4).blob(hair, [[0.052, 0.954], [0.034, 0.976], [-0.008, 0.982], [-0.046, 0.955], [-0.052, 0.908], [-0.036, 0.88], [-0.018, 0.884], [-0.006, 0.912], [0.0, 0.943], [0.03, 0.952]], 4)
    s.line(mixHex(hair, 0xffd9a0, 0.4), 0.005, [[0.04, 0.965], [0.0, 0.966], [-0.034, 0.93]], [[0.02, 0.974], [-0.026, 0.958], [-0.044, 0.915]], [[0.01, 0.952], [-0.014, 0.93], [-0.026, 0.9]]).ellipse(shade(SKIN, 0.75), 0.002, 0.9, 0.011, 0.015, 0, 9)
  }, { w: 0.008 }))
}
/** Guardsman or soldier in full armour, seen from the front, one unit tall: corselet of gilt scales, cloak, spear and a round shield held by its rim. */
export function soldier(s, { tunic = 0x8c3f3a, cloak = 0x35557a, hair = 0x5a3a24, beard = 0, helmet = true, old = false, shield = 0x7c2620, sign = 0, plate = LIGHT } = {}) {
  s.outlined(() => {
    // cloak falling behind both sides
    s.mass(cloak, [[-0.08, 0.82], [-0.14, 0.76], [-0.172, 0.6], [-0.182, 0.4], [-0.2, 0.2], [-0.16, 0.17], [-0.12, 0.19], [-0.08, 0.17], [0.08, 0.17], [0.13, 0.195], [0.17, 0.165], [0.21, 0.2], [0.186, 0.4], [0.176, 0.6], [0.146, 0.76], [0.08, 0.82]], 0.009)
    cloth(s, cloak, [[[-0.15, 0.62], [-0.155, 0.4], [-0.165, 0.19]], [[0.15, 0.62], [0.16, 0.4], [0.17, 0.19]], [[-0.12, 0.4], [-0.125, 0.3], [-0.122, 0.2]], [[0.115, 0.4], [0.128, 0.3], [0.13, 0.2]]], [[[-0.168, 0.55], [-0.175, 0.36], [-0.185, 0.2]], [[0.136, 0.6], [0.144, 0.4], [0.15, 0.19]], [[-0.134, 0.4], [-0.142, 0.3], [-0.143, 0.19]]], 0.006)
    // legs: hose, boots to the calf, one foot straight and one turned out
    for (const k of [-1, 1]) {
      member(s, 0x9a8f7c, [[k * 0.05, 0.47, 0.1], [k * 0.058, 0.3, 0.076], [k * 0.058, 0.2, 0.07], [k * 0.056, 0.1, 0.05]], 0.011)
      foot(s, k * 0.054, k, 0x7a4a2c)
      s.fill(0x3a2417, [[k * 0.054 - 0.037, 0.23], [k * 0.054 + 0.037, 0.23], [k * 0.054 + 0.028, 0.05], [k * 0.054 - 0.028, 0.05]]).fill(0x8a5a36, [[k * 0.054 - 0.03, 0.222], [k * 0.054 + 0.026, 0.222], [k * 0.054 + 0.02, 0.055], [k * 0.054 - 0.022, 0.055]]).fill(0xb5814f, [[k * 0.054 - 0.022, 0.215], [k * 0.054 - 0.004, 0.215], [k * 0.054 - 0.006, 0.06], [k * 0.054 - 0.017, 0.06]])
      s.limb(LIGHT, [[k * 0.054 - 0.034, 0.226, 0.013], [k * 0.054 + 0.034, 0.226, 0.013]], { curve: false }).line(0x3a2417, 0.005, [[k * 0.054 - 0.026, 0.17], [k * 0.054 + 0.024, 0.16]], [[k * 0.054 - 0.024, 0.12], [k * 0.054 + 0.022, 0.11]])
    }
    // skirt of the tunic below the armour
    s.mass(tunic, [[-0.092, 0.55], [0.092, 0.55], [0.122, 0.42], [0.135, 0.325], [0.095, 0.305], [0.06, 0.325], [0.02, 0.3], [-0.02, 0.325], [-0.06, 0.3], [-0.1, 0.325], [-0.135, 0.315], [-0.122, 0.42]], 0.008)
    cloth(s, tunic, [[[-0.04, 0.45], [-0.055, 0.31]], [[0.02, 0.45], [0.022, 0.31]], [[0.07, 0.45], [0.095, 0.32]], [[-0.085, 0.45], [-0.108, 0.33]]], [[[-0.01, 0.45], [-0.018, 0.33]], [[0.045, 0.45], [0.06, 0.335]], [[-0.063, 0.45], [-0.083, 0.325]]], 0.006)
    s.limb(LIGHT, [[-0.13, 0.33, 0.014], [0, 0.322, 0.014], [0.13, 0.334, 0.014]])
    // strips of leather at the hips
    for (let i = -4; i <= 4; i++) { const a = i * 0.0225, b = i * 0.0265; s.fill(0x4a2016, [[a - 0.012, 0.545], [a + 0.012, 0.545], [b + 0.0135, 0.43], [b - 0.0135, 0.43]]).fill(i % 2 ? 0xb07a3a : 0xe2d6ba, [[a - 0.008, 0.54], [a + 0.008, 0.54], [b + 0.0095, 0.437], [b - 0.0095, 0.437]]).ellipse(LIGHT, b, 0.445, 0.007, 0.007, 0, 7) }
    // corselet: rows of small plates
    s.blob(0x4a2016, [[-0.06, 0.815], [0.06, 0.815], [0.112, 0.77], [0.108, 0.66], [0.098, 0.53], [0, 0.515], [-0.098, 0.53], [-0.108, 0.66], [-0.112, 0.77]]).blob(DIM, [[-0.056, 0.808], [0.056, 0.808], [0.104, 0.766], [0.1, 0.66], [0.09, 0.538], [0, 0.524], [-0.09, 0.538], [-0.1, 0.66], [-0.104, 0.766]])
    for (let j = 0; j < 8; j++) for (let i = 0; i < 7; i++) { const w = 0.0265 - (j > 4 ? 0.001 : 0), x = (i - 3 + (j % 2 ? 0.5 : 0)) * w, y = 0.775 - j * 0.031; if (Math.abs(x) < 0.092 - 0.004 * (j > 3)) s.fill(0x6a3a16, [[x - 0.0115, y + 0.014], [x + 0.0115, y + 0.014], [x + 0.0115, y - 0.008], [x, y - 0.017], [x - 0.0115, y - 0.008]]).fill(plate, [[x - 0.0085, y + 0.013], [x + 0.0085, y + 0.013], [x + 0.0085, y - 0.006], [x, y - 0.0125], [x - 0.0085, y - 0.006]]) }
    // sash round the chest, collar of the cloak with its brooch
    s.limb(0x4a2016, [[-0.1, 0.66, 0.03], [0, 0.645, 0.03], [0.1, 0.66, 0.03]]).limb(0xa3352c, [[-0.098, 0.661, 0.02], [0, 0.646, 0.02], [0.098, 0.661, 0.02]]).limb(0x4a2016, [[0, 0.65, 0.03], [-0.02, 0.6, 0.02]], { curve: false }).limb(0xa3352c, [[0, 0.65, 0.02], [-0.02, 0.602, 0.012]], { curve: false }).limb(0xa3352c, [[0, 0.65, 0.02], [0.018, 0.604, 0.012]], { curve: false }).ellipse(LIGHT, 0, 0.648, 0.013, 0.013, 0, 10)
    s.mass(cloak, [[-0.085, 0.832], [0, 0.842], [0.085, 0.832], [0.135, 0.775], [0.11, 0.75], [0.03, 0.758], [-0.05, 0.768], [-0.12, 0.77]], 0.007)
    cloth(s, cloak, [[[-0.07, 0.8], [0.02, 0.778], [0.11, 0.775]]], [[[-0.06, 0.82], [0.02, 0.8], [0.11, 0.79]]], 0.005)
    s.ellipse(0x4a2016, -0.066, 0.8, 0.02, 0.02, 0, 12).ellipse(LIGHT, -0.066, 0.8, 0.015, 0.015, 0, 12).ellipse(0x2f5f9f, -0.066, 0.8, 0.007, 0.007, 0, 8)
    // spear in the right hand, upright
    s.limb(0x3a2417, [[-0.196, 0.0, 0.019], [-0.182, 1.03, 0.019]], { curve: false }).limb(0xa87a4a, [[-0.197, 0.0, 0.009], [-0.183, 1.03, 0.009]], { curve: false }).fill(0x39424a, [[-0.201, 1.01], [-0.165, 1.01], [-0.158, 1.06], [-0.181, 1.15], [-0.206, 1.06]]).fill(0xb9c4cc, [[-0.194, 1.02], [-0.181, 1.02], [-0.181, 1.13], [-0.198, 1.06]])
    member(s, tunic, [[-0.108, 0.765, 0.064], [-0.158, 0.68, 0.058], [-0.17, 0.63, 0.05]])
    s.limb(LIGHT, [[-0.142, 0.69, 0.012], [-0.19, 0.672, 0.012]], { curve: false })
    member(s, 0xd8ccb4, [[-0.17, 0.628, 0.046], [-0.19, 0.67, 0.042], [-0.188, 0.72, 0.034]])
    s.limb(LIGHT, [[-0.207, 0.7, 0.013], [-0.17, 0.704, 0.013]], { curve: false })
    hand(s, -0.187, 0.738, 0.95)
    // shield at the left side, its rim resting on the forearm; fingers over the edge
    member(s, tunic, [[0.108, 0.765, 0.064], [0.155, 0.68, 0.056], [0.165, 0.62, 0.05]])
    const X = 0.142, Y = 0.435, R = 0.135
    s.ellipse(0x3a2417, X, Y, R, R * 1.12, 0, 34).ellipse(LIGHT, X, Y, R * 0.94, R * 1.06, 0, 34).ellipse(0x4a2016, X, Y, R * 0.83, R * 0.94, 0, 32).ellipse(shade(shield, 0.8), X, Y, R * 0.79, R * 0.9, 0, 32).ellipse(shield, X - 0.005, Y + 0.006, R * 0.7, R * 0.8, 0, 30).ellipse(mixHex(shield, 0xffffff, 0.16), X - 0.014, Y + 0.016, R * 0.5, R * 0.58, 0, 26)
    for (let i = 0; i < 20; i++) { const a = (i * TAU) / 20; s.ellipse(i % 2 ? 0x9c2a26 : 0x2f5f9f, X + R * 0.885 * cos(a), Y + R * 1.0 * sin(a), 0.0048, 0.0048, 0, 6) }
    if (sign === 1) { s.limb(LIGHT, [[X, Y - 0.1, 0.017], [X, Y + 0.1, 0.017]], { curve: false }).limb(LIGHT, [[X - 0.075, Y + 0.025, 0.017], [X + 0.075, Y + 0.025, 0.017]], { curve: false }).line(LIGHT, 0.014, [[X, Y + 0.098], [X + 0.034, Y + 0.088], [X + 0.03, Y + 0.058], [X, Y + 0.052]]) }
    else { for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; s.fill(i % 2 ? DIM : LIGHT, [[X + 0.036 * cos(a - 0.2), Y + 0.04 * sin(a - 0.2)], [X + 0.036 * cos(a + 0.2), Y + 0.04 * sin(a + 0.2)], [X + 0.092 * cos(a), Y + 0.105 * sin(a)]]) } s.ellipse(0x4a2016, X, Y, 0.036, 0.04, 0, 18).ellipse(DIM, X, Y, 0.03, 0.034, 0, 18).ellipse(LIGHT, X - 0.004, Y + 0.005, 0.021, 0.024, 0, 14).ellipse(0xffffff, X - 0.009, Y + 0.012, 0.007, 0.008, 0, 8) }
    hand(s, 0.158, 0.578, 0.95)
    face(s, 0, 0.905, 0.108, { hair, beard, old, part: !old, crown: helmet })
    if (helmet) {
      s.blob(0x4a2016, [[-0.052, 0.925], [0, 0.94], [0.052, 0.925], [0.058, 0.955], [0.042, 0.995], [0, 1.022], [-0.042, 0.995], [-0.058, 0.955]], 4).blob(DIM, [[-0.046, 0.933], [0, 0.947], [0.046, 0.933], [0.051, 0.957], [0.036, 0.99], [0, 1.013], [-0.036, 0.99], [-0.051, 0.957]], 4).blob(LIGHT, [[-0.04, 0.945], [-0.012, 0.952], [-0.006, 1.002], [-0.032, 0.985]], 4)
      s.limb(0x6a3a16, [[-0.05, 0.94, 0.016], [0, 0.953, 0.016], [0.05, 0.94, 0.016]]).limb(LIGHT, [[-0.048, 0.94, 0.009], [0, 0.953, 0.009], [0.048, 0.94, 0.009]]).line(0x6a3a16, 0.005, [[0, 0.955], [0, 1.012]]).ellipse(LIGHT, 0, 1.024, 0.01, 0.012, 0, 9)
      s.limb(0x7c2620, [[0, 1.03, 0.014], [0.02, 1.062, 0.024], [0.055, 1.05, 0.012]]).limb(0xb0503c, [[0.004, 1.034, 0.006], [0.022, 1.06, 0.01], [0.05, 1.051, 0.004]])
      for (const k of [-1, 1]) s.fill(0x4a2016, [[k * 0.036, 0.93], [k * 0.054, 0.93], [k * 0.05, 0.868], [k * 0.036, 0.88]]).fill(DIM, [[k * 0.04, 0.928], [k * 0.05, 0.928], [k * 0.047, 0.876], [k * 0.039, 0.884]])
    }
  })
}
/** Tree with rounded or feathery crown, one unit high. */
export function tree(s, { kind = 0, leaf = 0x5f8a4c } = {}) {
  s.limb(0x7a5a3a, [[-0.02, 0, 0.09], [0.01, 0.2, 0.055], [-0.02, 0.45, 0.045], [0.02, 0.62, 0.03]])
  if (kind !== 1) s.limb(0x7a5a3a, [[0, 0.3, 0.035], [-0.14, 0.45, 0.025], [-0.2, 0.55, 0.018]]).limb(0x7a5a3a, [[-0.01, 0.38, 0.035], [0.14, 0.5, 0.025], [0.2, 0.62, 0.018]])
  const tops = kind === 1 ? [[0, 0.5, 0.15, 0.2], [0, 0.68, 0.13, 0.2], [0, 0.86, 0.09, 0.16]] : [[-0.22, 0.6, 0.16, 0.12], [0.22, 0.66, 0.16, 0.12], [0, 0.78, 0.2, 0.15], [-0.12, 0.9, 0.13, 0.09], [0.13, 0.92, 0.12, 0.08]]
  for (const [x, y, a, b] of tops) s.ellipse(shade(leaf, 0.7), x + 0.015, y - 0.02, a, b, 0, 16).ellipse(leaf, x, y, a * 0.92, b * 0.92, 0, 16)
  let q = 0.37
  for (const [x, y, a, b] of tops) for (let i = 0; i < 9; i++) { q = (q * 1.618 + 0.31) % 1; const t = q * TAU, r = ((i + 1) / 10) ** 0.5; s.ellipse(mixHex(leaf, 0xf4f0b0, 0.45), x + a * 0.75 * r * cos(t), y + b * 0.75 * r * sin(t), 0.022, 0.014, t, 6) }
}
