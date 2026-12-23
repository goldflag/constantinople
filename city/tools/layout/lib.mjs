// Helpers for the layout generator: random numbers, noise, rasters over a square region, a spatial hash.
import { existsSync, readFileSync } from 'node:fs'
export { random } from '../../kit/geom.js'
export const { hypot, abs, min, max, floor, ceil, round, sin, cos, sqrt, atan2, PI, exp, sign } = Math
export const lerp = (a, b, t) => a + (b - a) * t
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
export const smooth = (a, b, x) => ((x = clamp((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x))
const root = new URL('../../', import.meta.url)
export const path = (p) => new URL(p, root)
/** Where build.mjs writes: public/data, or with --out another folder, to try something without touching the city in use. */
const elsewhere = process.argv.indexOf('--out')
export const target = (name) => (elsewhere < 0 ? path('public/data/' + name) : new URL('file://' + process.argv[elsewhere + 1].replace(/\/?$/, '/') + name))
export const json = (p, other) => (other !== undefined && !existsSync(path(p)) ? other : JSON.parse(readFileSync(path(p))))

export const hash2 = (i, j, s = 0) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 974634777)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Value noise 0..1 */
export const noise = (x, y, s = 0) => {
  const i = floor(x), j = floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j)
  return lerp(lerp(hash2(i, j, s), hash2(i + 1, j, s), u), lerp(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), u), v)
}
export const inside = (poly, x, z) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [p, q] = poly[j]
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c
  }
  return c
}
export const bounds = (p) => p.reduce((b, [x, z]) => [min(b[0], x), min(b[1], z), max(b[2], x), max(b[3], z)], [1e9, 1e9, -1e9, -1e9])
export const segment = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0
  return hypot(x - a[0] - dx * t, z - a[1] - dz * t)
}
export const lengthOf = (l) => l.reduce((s, p, i) => (i ? s + hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0)
/** Points every `step` metres with unit directions: [{ x, z, dx, dz, s }…] */
export function walkLine(line, step) {
  const L = lengthOf(line), n = max(1, round(L / step)), out = []
  let i = 1, s0 = 0, l = hypot(line[1][0] - line[0][0], line[1][1] - line[0][1])
  for (let k = 0; k <= n; k++) {
    const s = (L * k) / n
    while (i < line.length - 1 && s > s0 + l) (s0 += l), i++, (l = hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
    const a = line[i - 1], b = line[i], t = l ? (s - s0) / l : 0
    out.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), dx: (b[0] - a[0]) / (l || 1), dz: (b[1] - a[1]) / (l || 1), s })
  }
  // Directions averaged over neighbours, so offsets bend smoothly
  const d = out.map((p, k) => {
    const a = out[max(0, k - 1)], b = out[min(out.length - 1, k + 1)], q = hypot(b.x - a.x, b.z - a.z) || 1
    return [(b.x - a.x) / q, (b.z - a.z) / q]
  })
  out.forEach((p, k) => ([p.dx, p.dz] = d[k]))
  out.length_ = L
  return out
}

export const BIT = { water: 1, site: 2, wall: 4, street: 8, house: 16, forum: 32, fence: 64, yard: 128 }

export class Region {
  constructor(x0, z0, size) {
    Object.assign(this, { x0, z0, size })
    this.mask = new Uint8Array(size * size)
    this.sd = new Int8Array(size * size).fill(-127) // metres × 12 inside (+) or outside (−) the nearest street edge
    this.ground = new Uint8Array(size * size) // ground kind, see ground.mjs
    this.near = new Uint8Array(size * size).fill(255) // distance to the nearest wall × 32
  }
  at(x, z) {
    const i = floor(x - this.x0), j = floor(z - this.z0)
    return i < 0 || j < 0 || i >= this.size || j >= this.size ? -1 : j * this.size + i
  }
  bits(x, z) {
    const k = this.at(x, z)
    return k < 0 ? 255 : this.mask[k]
  }
  street(x, z) {
    // Bilinear signed distance to the street edge in metres (positive = in the street)
    const a = x - this.x0 - 0.5, b = z - this.z0 - 0.5, i = floor(a), j = floor(b), n = this.size
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return -10
    const u = a - i, v = b - j, k = j * n + i, s = this.sd
    return ((s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k + n] * (1 - u) + s[k + n + 1] * u) * v) / 12
  }
  /** Calls fn(index, x, z) for every cell centre inside the box. */
  box(a, b, c, d, fn) {
    const { x0, z0, size } = this
    const i0 = max(0, floor(a - x0)), i1 = min(size - 1, floor(c - x0)), j0 = max(0, floor(b - z0)), j1 = min(size - 1, floor(d - z0))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * size + i, x0 + i + 0.5, z0 + j + 0.5)
  }
  /** Cells inside a polygon, by scan line: fn(index, x, z). */
  fill(poly, fn) {
    const { x0, z0, size } = this, [, b, , d] = bounds(poly)
    for (let j = max(0, floor(b - z0)); j <= min(size - 1, floor(d - z0)); j++) {
      const z = z0 + j + 0.5, cuts = []
      for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
        const [px, pz] = poly[i], [qx, qz] = poly[k]
        if (pz > z !== qz > z) cuts.push(((qx - px) * (z - pz)) / (qz - pz) + px)
      }
      cuts.sort((p, q) => p - q)
      for (let c = 0; c + 1 < cuts.length; c += 2)
        for (let i = max(0, ceil(cuts[c] - x0 - 0.5)); i <= min(size - 1, floor(cuts[c + 1] - x0 - 0.5)); i++) fn(j * size + i, x0 + i + 0.5, z)
    }
  }
  polygon(poly, bit, grow = 0) {
    this.fill(poly, (k) => (this.mask[k] |= bit))
    if (grow > 0) this.line([...poly, poly[0]], grow, bit)
  }
  line(pts, r, bit) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]
      this.box(min(a[0], b[0]) - r, min(a[1], b[1]) - r, max(a[0], b[0]) + r, max(a[1], b[1]) + r, (k, x, z) => {
        if (segment(x, z, a, b) < r) this.mask[k] |= bit
      })
    }
  }
  /** Turned rectangle: centre, half sizes, unit direction of the long side. */
  rect(x, z, a, b, dx, dz, fn) {
    const ex = abs(dx) * a + abs(dz) * b, ez = abs(dz) * a + abs(dx) * b
    this.box(x - ex, z - ez, x + ex, z + ez, (k, px, pz) => {
      const u = (px - x) * dx + (pz - z) * dz, v = -(px - x) * dz + (pz - z) * dx
      if (abs(u) <= a && abs(v) <= b) fn(k, px, pz, u, v)
    })
  }
}

export class Hash {
  constructor(cell = 16) {
    this.cell = cell
    this.map = new Map()
  }
  add(x, z, o) {
    const k = floor(x / this.cell) * 100003 + floor(z / this.cell), l = this.map.get(k)
    l ? l.push(o) : this.map.set(k, [o])
  }
  *near(x, z, r) {
    const c = this.cell
    for (let i = floor((x - r) / c); i <= floor((x + r) / c); i++)
      for (let j = floor((z - r) / c); j <= floor((z + r) / c); j++) {
        const l = this.map.get(i * 100003 + j)
        if (l) yield* l
      }
  }
}
/** Do two turned rectangles { x, z, a, b, dx, dz } overlap by more than `slack`? */
export function overlap(p, q, slack = 0) {
  const X = q.x - p.x, Z = q.z - p.z
  if (hypot(X, Z) > hypot(p.a, p.b) + hypot(q.a, q.b)) return false
  const c = p.dx * q.dx + p.dz * q.dz, s = p.dx * q.dz - p.dz * q.dx, C = abs(c), S = abs(s)
  const t = [
    abs(X * p.dx + Z * p.dz) - (p.a + q.a * C + q.b * S), abs(-X * p.dz + Z * p.dx) - (p.b + q.a * S + q.b * C),
    abs(X * q.dx + Z * q.dz) - (q.a + p.a * C + p.b * S), abs(-X * q.dz + Z * q.dx) - (q.b + p.a * S + p.b * C),
  ]
  return max(...t) < -slack
}
