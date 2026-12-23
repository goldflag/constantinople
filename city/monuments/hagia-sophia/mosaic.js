// Mosaic: ornamental bands, places where the tesserae have come away, and figures drawn with smooth outlines. The single stones (about a
// centimetre) come from the material; here colours meet along drawn lines, as in the real work, where each contour is a row of cubes.
import { ShapeUtils, Vector2 } from 'three'
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, ceil, cos, hypot, lerp, max, min, round, sin } from './math.js'
import { Cartoon, TILE, crossOn, patch, tile } from './lib.js'
import { basis, jag, strip } from './marbles.js'

/** Flat polygon on a surface with one normal. */
const lay = (g, P, pts, d, n) => {
  const id = pts.map(([u, v]) => g.vertex(P(u, v, d), n, u, v))
  for (let i = 1; i + 1 < id.length; i++) g.face(id[0], id[i], id[i + 1])
}
/** Ribbon in one piece through 2D points; w may be a function of the length 0..1. */
export function vine(g, P, pts, w, d) {
  const n = pts.length, f = basis(P, ...pts[n >> 1]), id = []
  for (let i = 0; i < n; i++) {
    const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, q = (typeof w === 'function' ? w(i / (n - 1)) : w) / 2, x = (-(b[1] - a[1]) / l) * q, y = ((b[0] - a[0]) / l) * q
    for (const s of [-1, 1]) { const u = pts[i][0] + s * x, v = pts[i][1] + s * y; id.push(g.vertex(P(u, v, d), f.n, u, v)) }
  }
  for (let i = 0; i + 1 < n; i++) g.face(id[2 * i], id[2 * i + 2], id[2 * i + 3]), g.face(id[2 * i], id[2 * i + 3], id[2 * i + 1])
}
/**
 * Ornamental band along u, with the options of lib.border. scroll: a running vine with a tendril, leaf and fruit in every bend; lozenge and
 * step: jewels and stepped crosslets as on the arches of the aisles; disc, cross; jewel: emeralds between pearls on red.
 */
export function border(g, P, u0, u1, v0, v1, { kind = 'lozenge', ground = 'deep', a = 'gold', b = 'white', edge = 'red', d = 0.022, du = 0.8 } = {}) {
  const W = u1 - u0, H = v1 - v0, n = max(2, 2 * round(W / (H * (kind === 'scroll' ? 1.5 : kind === 'cross' ? 1.25 : kind === 'jewel' ? 1.5 : 0.95)) / 2)), w = W / n, nu = max(1, ceil(abs(W) / (du * 0.85))), wide = H > 0.52, big = H > 1.1
  const row = (y0, y1, name, k) => (tile(g, name), patch(g, P, u0, u1, y0, y1, nu, 1, { d: k }))
  const e = H * 0.085
  const i0 = wide ? e * 1.55 : e
  row(v0, v0 + e, edge, d)
  row(v1 - e, v1, edge, d)
  if (wide) row(v0 + e, v0 + i0, 'white', d), row(v1 - i0, v1 - e, 'white', d)
  row(v0 + i0, v1 - i0, ground, d)
  if (kind === 'plain') return
  const q = H * 0.4 - e * 0.7, m = (v0 + v1) / 2
  d += 0.014
  const diamond = (c, y, rx, ry, k, N) => lay(g, P, [[c, y - ry], [c + rx, y], [c, y + ry], [c - rx, y]], k, N)
  if (kind === 'scroll') {
    // The stem runs through in one piece.
    const S = big ? 11 : 5, stem = Array.from({ length: n * S + 1 }, (_, i) => { const t = i / S; return [u0 + t * w, m - 0.62 * q * cos(t * PI)] })
    tile(g, a)
    for (let i = 0; i < n; i += 2) vine(g, P, stem.slice(i * S, min(n, i + 2) * S + 1), q * 0.17, d)
  }
  for (let i = 0; i < n; i++) {
    const c = u0 + (i + 0.5) * w, N = basis(P, c, m).n
    if (kind === 'lozenge') {
      tile(g, i % 2 ? a : b), diamond(c, m, w * 0.4, q, d, N)
      tile(g, i % 2 ? 'green' : 'red'), diamond(c, m, w * 0.24, q * 0.6, d + 0.004, N)
      if (wide) tile(g, i % 2 ? 'white' : 'gold'), diamond(c, m, w * 0.08, q * 0.2, d + 0.008, N)
      if (i && wide) for (const s of [-1, 1]) diamond(u0 + i * w, m + s * q * 0.72, w * 0.07, q * 0.17, d, N)
    } else if (kind === 'step') {
      tile(g, i % 2 ? a : b)
      // Stepped crosslet in one outline.
      const s = [[0.46, 0.2], [0.3, 0.2], [0.3, 0.6], [0.13, 0.6], [0.13, 1]], p = []
      for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) { const l = s.map(([x, y]) => [c + sx * x * w, m + sy * y * q]); p.push(...(sx === sy ? l : l.reverse())) }
      const tri = ShapeUtils.triangulateShape(p.map(([x, y]) => new Vector2(x, y)), []), id = p.map(([x, y]) => g.vertex(P(x, y, d), N, x, y))
      for (const [x, y, z] of tri) g.face(id[x], id[y], id[z])
      tile(g, i % 2 ? 'red' : 'blue'), diamond(c, m, w * 0.12, q * 0.28, d + 0.004, N)
    } else if (kind === 'disc') {
      const ring = (k, y) => lay(g, P, Array.from({ length: 12 }, (_, j) => [c + k * cos((j * PI) / 6), m + k * sin((j * PI) / 6)]), y, N)
      tile(g, a), ring(q, d), tile(g, i % 2 ? 'red' : 'blue'), ring(q * 0.68, d + 0.004), tile(g, b), diamond(c, m, q * 0.3, q * 0.3, d + 0.008, N)
      if (i) tile(g, 'white'), diamond(u0 + i * w, m, w * 0.06, q * 0.3, d, N)
    } else if (kind === 'jewel') {
      const x = w * 0.27, y = q * 0.8, k = q * 0.25
      tile(g, 'gold'), lay(g, P, [[c - x, m - y], [c + x, m - y], [c + x, m + y], [c - x, m + y]], d, N)
      tile(g, i % 2 ? 'green' : 'blue'), lay(g, P, [[c - x + k * 0.6, m - y + k], [c + x - k * 0.6, m - y + k], [c + x - k * 0.6, m + y - k], [c - x + k * 0.6, m + y - k]], d + 0.004, N)
      if (i) { tile(g, 'white'); for (const s of [-1, 1]) lay(g, P, Array.from({ length: 6 }, (_, j) => [u0 + i * w + q * 0.24 * cos((j * PI) / 3), m + s * q * 0.42 + q * 0.3 * sin((j * PI) / 3)]), d, N) }
    } else if (kind === 'cross') crossOn(g, P, c, m, q * 1.05, d, a)
    else if (kind === 'scroll') {
      const s = i % 2 ? 1 : -1, p = [], T = big ? 18 : 8
      for (let k = 0; k <= T; k++) { const t = k / T, an = -PI * 0.42 + t * PI * 2.15, rr = q * lerp(0.86, 0.1, t ** 0.8); p.push([c + rr * cos(an) * 0.92 - q * 0.06, m - s * q * 0.02 + s * rr * sin(an)]) }
      tile(g, a), vine(g, P, p, (t) => q * lerp(0.17, 0.09, t), d + 0.001)
      tile(g, i % 4 < 2 ? 'leaf' : 'green')
      const L = (x, y, r, an, o = [[0, 0], [0.55, -0.42], [1.25, 0], [0.55, 0.42]], k = 0.004) => lay(g, P, o.map(([j, k]) => [x + r * (j * cos(an) - k * sin(an)), y + r * (j * sin(an) + k * cos(an))]), d + k, N)
      if (big) {
        // On the broad arches: divided leaves with a light rib, a second shoot, and a flower or a bunch of grapes in the coil.
        const lobed = [[0, 0], [0.3, -0.34], [0.42, -0.2], [0.7, -0.44], [0.8, -0.2], [1.3, 0], [0.8, 0.2], [0.7, 0.44], [0.42, 0.2], [0.3, 0.34]]
        const spots = [[0.86, 0.36, 0.44, 0.9], [-0.84, -0.5, 0.46, 2.4], [0.2, -0.98, 0.36, -0.35], [-0.72, 0.42, 0.4, 2.2]]
        for (const [x, y, r, an] of spots) L(c + q * x, m + s * q * y, q * r, s * an, lobed)
        tile(g, 'gold')
        for (const [x, y, r, an] of spots) L(c + q * x, m + s * q * y, q * r, s * an, [[0.1, -0.04], [1.05, 0], [0.1, 0.04]], 0.008)
        const [fx, fy] = p[T], hex = (x, y, r, k) => lay(g, P, Array.from({ length: 7 }, (_, j) => [x + r * cos((j * TAU) / 7), y + r * sin((j * TAU) / 7)]), d + k, N)
        if (i % 2) { tile(g, 'red'); for (let j = 0; j < 5; j++) hex(fx + q * 0.2 * cos((j * TAU) / 5), fy + q * 0.2 * sin((j * TAU) / 5), q * 0.12, 0.006); tile(g, 'white'), hex(fx, fy, q * 0.1, 0.01) }
        else for (const [x, y] of [[-0.18, 0.14], [0, 0.17], [0.18, 0.14], [-0.09, 0], [0.09, 0], [0, -0.15]]) tile(g, x ? 'blue' : 'white'), hex(fx + q * x, fy + s * q * y, q * 0.09, 0.006)
      } else {
        L(c + q * 0.78, m + s * q * 0.35, q * 0.4, s * 0.9), L(c - q * 0.8, m - s * q * 0.5, q * 0.42, s * 2.4)
        tile(g, i % 2 ? 'red' : 'white'), diamond(p[T][0], p[T][1], q * 0.2, q * 0.2, d + 0.005, N)
      }
    }
  }
}
/** Jewelled band from the point a to b on a vault, w wide: along the groins of the bays. */
export function groin(g, P, a, b, { w = 0.36, d = 0.03, knots } = {}) {
  const L = hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (k, s) => [a[0] + t[0] * L * k - t[1] * s, a[1] + t[1] * L * k + t[0] * s]
  const n = max(4, round(L / 0.62))
  knots ??= Array.from({ length: n + 1 }, (_, i) => i / n)
  // Three lines, the middle one on the crease; everything lies on the straight pieces between the knots.
  const rows = knots.map((k) => { const N = basis(P, ...at(k, 0)).n; return { k, N, p: [-1, 0, 1].map((s) => P(...at(k, (s * w) / 2), 0)) } })
  const on = (k, s, h) => {
    let i = 0
    while (i < rows.length - 2 && k > rows[i + 1].k) i++
    const A = rows[i], B = rows[i + 1], f = (k - A.k) / (B.k - A.k), q = Math.abs(s) / (w / 2), e = s < 0 ? 0 : 2
    return [0, 1, 2].map((c) => lerp(lerp(A.p[1][c], A.p[e][c], q), lerp(B.p[1][c], B.p[e][c], q), f) + lerp(A.N[c], B.N[c], f) * h)
  }
  const band = (name, q, h) => {
    tile(g, name)
    const id = rows.map((r) => [-1, 0, 1].map((s) => g.vertex(on(r.k, (s * w * q) / 2, h), r.N, r.k * L, s * w * q)))
    for (let i = 0; i + 1 < id.length; i++) for (const j of [0, 1]) g.face(id[i][j], id[i + 1][j], id[i + 1][j + 1]), g.face(id[i][j], id[i + 1][j + 1], id[i][j + 1])
  }
  band('red', 1, d), band('white', 0.84, d + 0.005), band('deep', 0.7, d + 0.01)
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) / n, h = 0.5 / n, N = basis(P, ...at(c, 0)).n
    for (const [name, q, y] of [[i % 2 ? 'gold' : 'white', 0.74, 0.02], [i % 2 ? 'green' : 'red', 0.36, 0.024]]) {
      tile(g, name)
      const v = [[-h * q, 0], [0, -w * 0.36 * q], [h * q, 0], [0, w * 0.36 * q]].map(([k, s]) => g.vertex(on(c + k, s, d + y), N, (c + k) * L, s))
      g.face(v[0], v[1], v[2]), g.face(v[0], v[2], v[3])
    }
  }
}
/**
 * A place where the mosaic has fallen: the grey setting bed shows, its edge still marked by loose stones, and the middle has been filled
 * with plaster and washed yellow. Size r, centre u, v.
 */
export function wound(g, P, u, v, r, d = 0.012, { fill = 0xc9a866 } = {}) {
  const n = 13, f = basis(P, u, v), k = Array.from({ length: n }, () => 0.62 + g.rand() * 0.55), sx = 0.8 + g.rand() * 0.6
  const ring = (q, dd) => {
    const id = [g.vertex(P(u, v, dd), f.n, u, v)]
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, R = r * k[i] * q, x = u + R * sx * cos(a), y = v + (R / sx) * sin(a); id.push(g.vertex(P(x, y, dd), f.n, x, y)) }
    for (let i = 0; i < n; i++) g.face(id[0], id[1 + i], id[1 + ((i + 1) % n)])
  }
  g.use(M.plaster, 0x8d8069, 0.72), ring(1, d)
  if (g.rand() < 0.8) g.use(M.plaster, fill, 0.8 + g.rand() * 0.14), ring(lerp(0.78, 0.93, g.rand()), d + 0.003)
  if (g.rand() < 0.6) g.use(M.limestone, 0x4d443a, 0.7), strip(g, P, jag([u - r * 0.3, v - r * 0.1], [u + r * (1.2 + g.rand()), v + r * (g.rand() - 0.5) * 2], 6, r * 0.12, g.rand), 0.006, 0.002, d + 0.006)
}

// ---------------------------------------------------------------- figures

/** Smooth line through points (Catmull-Rom), closed or open, k pieces between two points. */
export function curve(p, closed = true, k = 6) {
  const n = p.length, out = [], at = (i) => (closed ? p[(i + n) % n] : p[max(0, min(n - 1, i))])
  for (let i = 0; i < (closed ? n : n - 1); i++)
    for (let j = 0; j < k; j++) {
      const t = j / k, [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3)))
    }
  if (!closed) out.push(p[n - 1])
  return out
}
const simplify = (p, tol) => { // Douglas-Peucker on an open line
  if (p.length < 3) return p
  const keep = new Uint8Array(p.length)
  keep[0] = keep[p.length - 1] = 1
  const stack = [[0, p.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = p[a], [bx, by] = p[b], l = hypot(bx - ax, by - ay)
    let far = -1, best = tol
    for (let i = a + 1; i < b; i++) { const q = l ? abs((bx - ax) * (p[i][1] - ay) - (by - ay) * (p[i][0] - ax)) / l : hypot(p[i][0] - ax, p[i][1] - ay); if (q > best) (best = q), (far = i) }
    if (far > 0) (keep[far] = 1), stack.push([a, far], [far, b])
  }
  return p.filter((_, i) => keep[i])
}
/** Cartoon whose colours are laid as areas with smooth outlines instead of square cells. */
export class Drawing extends Cartoon {
  /** Filled shape with a rounded outline through the points. */
  blob(p, col, k = 6) { return this.poly(curve(p, true, k), col) }
  /** Brush stroke along a smooth line, tapering from w to end. */
  stroke(p, w, col, end = w * 0.3) { return this.line(curve(p, false, 6), w, col, end) }
  /** Colour everything inside the clip outline only. */
  within(p, fn) {
    const old = this.px.slice()
    fn(this)
    const now = this.px, mask = new Drawing(this.w, this.h, this.c)
    mask.poly(p, 1)
    this.px = now.map((v, i) => (mask.px[i] === 1 ? v : old[i]))
    return this
  }
  /** Specks of fewer than `least` cells take the colour round them. */
  tidy(least) {
    const { nx, ny, px } = this, seen = new Uint8Array(px.length)
    for (let s = 0; s < px.length; s++) {
      if (seen[s]) continue
      const v = px[s], cells = [s], round = new Map()
      seen[s] = 1
      for (let k = 0; k < cells.length; k++) {
        const c = cells[k], x = c % nx, y = (c / nx) | 0
        for (const n of [x > 0 ? c - 1 : -1, x < nx - 1 ? c + 1 : -1, y > 0 ? c - nx : -1, y < ny - 1 ? c + nx : -1]) {
          if (n < 0) continue
          if (px[n] !== v) round.set(px[n], (round.get(px[n]) ?? 0) + 1)
          else if (!seen[n]) (seen[n] = 1), cells.push(n)
        }
      }
      if (cells.length < least && round.size) { const best = [...round].sort((a, b) => b[1] - a[1])[0][0]; for (const c of cells) px[c] = best }
    }
    return this
  }
  lay(g, P, u, v, { d = 0.02, flat = false, tileSize = flat ? 99 : 0.8, tol = 0.8, least = 5, gilt = M.goldmosaic, paint = M.mosaic, shade = 0.05 } = {}) {
    this.tidy(least)
    const { nx, ny, c, px } = this, T = max(4, round(tileSize / c)), r = this.r
    for (let tj = 0; tj < ny; tj += T)
      for (let ti = 0; ti < nx; ti += T) {
        const w = min(T, nx - ti), h = min(T, ny - tj), lab = new Int32Array(w * h).fill(-1), col = []
        const val = (i, j) => px[(tj + j) * nx + ti + i]
        // Areas of one colour.
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          if (lab[j * w + i] >= 0) continue
          const v0 = val(i, j), id = col.length, stack = [[i, j]]
          col.push(v0)
          lab[j * w + i] = id
          while (stack.length) { const [x, y] = stack.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < w && b < h && lab[b * w + a] < 0 && val(a, b) === v0) (lab[b * w + a] = id), stack.push([a, b]) }
        }
        const L = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? -9 : lab[j * w + i])
        const knot = (x, y) => { const q = [L(x - 1, y - 1), L(x, y - 1), L(x, y), L(x - 1, y)], s = new Set(q); return s.size > 2 || (s.size === 2 && q[0] === q[2] && q[1] === q[3]) || ((x === 0 || x === w) && (y === 0 || y === h)) }
        // Outlines: directed edges with the area on the left.
        const next = col.map(() => new Map())
        const add = (id, a, b) => { const m = next[id], k = a[1] * (w + 1) + a[0]; m.has(k) ? m.get(k).push(b) : m.set(k, [b]) }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const id = lab[j * w + i]
          if (col[id] === -1) continue
          if (L(i, j - 1) !== id) add(id, [i, j], [i + 1, j])
          if (L(i + 1, j) !== id) add(id, [i + 1, j], [i + 1, j + 1])
          if (L(i, j + 1) !== id) add(id, [i + 1, j + 1], [i, j + 1])
          if (L(i - 1, j) !== id) add(id, [i, j + 1], [i, j])
        }
        const chain = (p) => { // the same simplification for both neighbours
          const a = p[0], b = p[p.length - 1], back = a[1] > b[1] || (a[1] === b[1] && a[0] > b[0]), q = simplify(back ? [...p].reverse() : p, tol)
          return back ? q.reverse() : q
        }
        next.forEach((m, id) => {
          if (col[id] === -1 || !m.size) return
          const loops = []
          while (m.size) {
            const k0 = m.keys().next().value, start = [k0 % (w + 1), (k0 / (w + 1)) | 0], loop = [start]
            let at = start, dir = null
            for (;;) {
              const k = at[1] * (w + 1) + at[0], list = m.get(k)
              // At a pinch take the sharpest turn to the right, so that the two parts stay apart.
              let i = 0
              if (list.length > 1 && dir) i = max(0, list.findIndex(([x, y]) => dir[0] * (y - at[1]) - dir[1] * (x - at[0]) > 0))
              const [b] = list.splice(i, 1)
              if (!list.length) m.delete(k)
              dir = [b[0] - at[0], b[1] - at[1]]
              at = b
              if (b[0] === start[0] && b[1] === start[1]) break
              loop.push(b)
            }
            loops.push(loop)
          }
          const lines = loops.map((p) => {
            let first = p.findIndex(([x, y]) => knot(x, y))
            if (first < 0) { // a closed island: cut it at its lowest and its farthest point
              first = p.reduce((a, q, i) => (q[1] < p[a][1] || (q[1] === p[a][1] && q[0] < p[a][0]) ? i : a), 0)
              const q = [...p.slice(first), ...p.slice(0, first), p[first]], far = q.reduce((a, s, i) => (hypot(s[0] - q[0][0], s[1] - q[0][1]) > hypot(q[a][0] - q[0][0], q[a][1] - q[0][1]) ? i : a), 0)
              return [...chain(q.slice(0, far + 1)).slice(0, -1), ...chain(q.slice(far)).slice(0, -1)]
            }
            const q = [...p.slice(first), ...p.slice(0, first), p[first]], out = []
            for (let i = 0, j = 1; j < q.length; j++) if (knot(...q[j]) || j === q.length - 1) out.push(...chain(q.slice(i, j + 1)).slice(0, -1)), (i = j)
            return out
          })
          const areas = lines.map((p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2)
          const outer = areas.indexOf(max(...areas)), holes = lines.filter((p, i) => i !== outer && p.length > 2 && areas[i] < 0)
          if (lines[outer].length < 3 || areas[outer] < 0.8) return
          const v2 = (p) => p.map(([x, y]) => new Vector2(x, y)), tris = ShapeUtils.triangulateShape(v2(lines[outer]), holes.map(v2)), all = [...lines[outer], ...holes.flat()]
          if (col[id] === -2) g.use(gilt)
          else g.use(paint, col[id], 1 - shade + r() * shade * 2)
          const x0 = u + ti * c, y0 = v + tj * c, N = basis(P, x0 + (w * c) / 2, y0 + (h * c) / 2).n, ids = all.map(([x, y]) => g.vertex(P(x0 + x * c, y0 + y * c, d), N, x0 + x * c, y0 + y * c))
          for (const [a, b, e] of tris) g.face(ids[a], ids[b], ids[e])
        })
      }
  }
}
void TILE
