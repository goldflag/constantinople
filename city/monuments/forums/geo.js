// Geodata helpers for models that follow the real ground (Node only).
import { existsSync, readFileSync } from 'node:fs'
import { hypot, max, min, sqrt } from '../../kit/geom.js'

const root = new URL('../../', import.meta.url), path = (p) => new URL(p, root)
const json = (p) => (existsSync(path(p)) ? JSON.parse(readFileSync(path(p))) : null)
export const geo = json('data/geo.json'), sites = json('data/sites.json') ?? []
const info = json('public/data/height.json')
const grid = info && (() => { const b = readFileSync(path('public/data/height.bin')); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) })()
/** Ground height in the world. */
export const ground = (x, z) => {
  if (!grid) return 0
  const { size, cell, x0, z0 } = info
  const a = min(max((x - x0) / cell, 0), size - 1.001), b = min(max((z - z0) / cell, 0), size - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * size + i
  return (grid[k] * (1 - u) + grid[k + 1] * u) * (1 - v) + (grid[k + size] * (1 - u) + grid[k + size + 1] * u) * v
}
/** World [x,z] → a site's own frame, and back. */
export const toLocal = (s, [x, z]) => { const c = Math.cos(s.yaw), d = Math.sin(s.yaw), a = x - s.x, b = z - s.z; return [a * c - b * d, a * d + b * c] }
export const toWorld = (s, [x, z]) => { const c = Math.cos(s.yaw), d = Math.sin(s.yaw); return [s.x + x * c + z * d, s.z - x * d + z * c] }
export const localGround = (s) => (x, z) => ground(...toWorld(s, [x, z])) - s.y

export const dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1])
export const inside = ([x, z], poly) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [p, q] = poly[j]
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c
  }
  return c
}
export const toSegment = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = min(1, max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)
}
export const toLine = (p, line) => { let d = 1e9; for (let i = 1; i < line.length; i++) d = min(d, toSegment(p, line[i - 1], line[i])); return d }

/** Arc-length parametrised line with smooth normals. at(s, off) = point at distance s, moved `off` to the right-hand side. */
export class Line {
  constructor(points) {
    this.p = points
    this.s = [0]
    for (let i = 1; i < points.length; i++) this.s.push(this.s[i - 1] + dist(points[i], points[i - 1]))
    this.length = this.s.at(-1)
    this.t = points.map((_, i) => { const a = points[max(0, i - 1)], b = points[min(points.length - 1, i + 1)], l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] })
    this.k = 0
  }
  at(s, off = 0) {
    s = min(this.length, max(0, s))
    let i = this.k
    if (this.s[i] > s) i = 0
    while (i < this.p.length - 2 && this.s[i + 1] < s) i++
    this.k = i
    const u = (s - this.s[i]) / (this.s[i + 1] - this.s[i] || 1), a = this.p[i], b = this.p[i + 1], p = this.t[i], q = this.t[i + 1]
    let tx = p[0] + (q[0] - p[0]) * u, tz = p[1] + (q[1] - p[1]) * u
    const l = sqrt(tx * tx + tz * tz) || 1
    tx /= l
    tz /= l
    return { x: a[0] + (b[0] - a[0]) * u - tz * off, z: a[1] + (b[1] - a[1]) * u + tx * off, tx, tz }
  }
}
