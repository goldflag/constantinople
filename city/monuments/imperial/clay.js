// Clay: modelling sculpture with smooth unions of simple volumes, turned into a mesh by surface nets.
// Used offline by sculpture.mjs; nothing here runs in the browser.
import { hypot, max, min, sqrt, abs, clamp, sin, cos } from '../../kit/geom.js'

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Capsule with two radii. */
const roundCone = (a, b, r1, r2) => {
  const ba = sub(b, a), l2 = dot(ba, ba) || 1e-9, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2]
    const Y = px * ba[0] + py * ba[1] + pz * ba[2], Z = Y - l2
    const qx = px * l2 - ba[0] * Y, qy = py * l2 - ba[1] * Y, qz = pz * l2 - ba[2] * Y
    const x2 = qx * qx + qy * qy + qz * qz, y2 = Y * Y * l2, z2 = Z * Z * l2
    const k = Math.sign(rr) * rr * rr * x2
    if (Math.sign(Z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2
    if (Math.sign(Y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1
    return (sqrt(x2 * max(a2, 0) * il2) + Y * rr) * il2 - r1
  }
}
const ellipsoid = (c, r) => (x, y, z) => {
  const p = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]]
  const k0 = hypot(...p), k1 = hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2])
  return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1
}
const box = (c, h, r) => (x, y, z) => {
  const q = [abs(x - c[0]) - h[0] + r, abs(y - c[1]) - h[1] + r, abs(z - c[2]) - h[2] + r]
  return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(q[0], q[1], q[2]), 0) - r
}
const smin = (a, b, k) => {
  if (k <= 0) return min(a, b)
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}
/** Rotate p about centre c: yaw, pitch, roll as in Geom.at (inverse applied). */
const turned = (f, c, [yaw = 0, pitch = 0, roll = 0]) => {
  const C = cos(yaw), S = sin(yaw), a = cos(pitch), b = sin(pitch), e = cos(roll), g = sin(roll)
  const m = [C * e + S * b * g, -C * g + S * b * e, S * a, a * g, a * e, -b, -S * e + C * b * g, S * g + C * b * e, C * a]
  return (x, y, z) => {
    const X = x - c[0], Y = y - c[1], Z = z - c[2]
    return f(c[0] + m[0] * X + m[3] * Y + m[6] * Z, c[1] + m[1] * X + m[4] * Y + m[7] * Z, c[2] + m[2] * X + m[5] * Y + m[8] * Z)
  }
}

export class Clay {
  constructor() {
    this.list = []
    this.k = 0.05
    this.relief = null // (x,y,z,d) → d, last touch: folds, hair, straps
  }
  add(f, { k = this.k, op = 'add', turn, about } = {}) {
    this.list.push({ f: turn ? turned(f, about, turn) : f, k, op })
    return this
  }
  /** flat = [axis, factor] squeezes the cross-section along x. */
  cone(a, b, r1, r2 = r1, o = {}) {
    let f = roundCone(a, b, r1, r2)
    if (o.flat) {
      const q = o.flat, cx = (a[0] + b[0]) / 2, F = roundCone([cx + (a[0] - cx) / q, a[1], a[2]], [cx + (b[0] - cx) / q, b[1], b[2]], r1, r2)
      f = (x, y, z) => F(cx + (x - cx) / q, y, z) * min(1, q)
    }
    return this.add(f, o)
  }
  ball(c, r, o = {}) {
    return this.add(ellipsoid(c, Array.isArray(r) ? r : [r, r, r]), { about: c, ...o })
  }
  box(c, h, r = 0.01, o = {}) {
    return this.add(box(c, h, r), { about: c, ...o })
  }
  /** Chain of round cones through points [x,y,z,r]. */
  chain(points, o = {}) {
    for (let i = 0; i + 1 < points.length; i++) this.cone(points[i].slice(0, 3), points[i + 1].slice(0, 3), points[i][3], points[i + 1][3], i ? { ...o, k: o.k2 ?? min(o.k ?? this.k, 0.02) } : o)
    return this
  }
  /** Both sides: fn(s) with s = -1, 1. */
  sides(fn) {
    fn(-1)
    fn(1)
    return this
  }
  eval(x, y, z, list = this.list) {
    let d = 1e3
    for (const p of list) {
      const q = p.f(x, y, z)
      d = p.op === 'add' ? smin(d, q, p.k) : -smin(-d, q, p.k)
    }
    return this.relief ? this.relief(x, y, z, d) : d
  }
  /** Surface nets over the box lo..hi. Returns { pos, idx }. */
  mesh(lo, hi, cell) {
    const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n
    const at = (i, j, k) => i + nx * (j + ny * k)
    const D = new Float32Array(nx * ny * nz).fill(1e3), B = 8
    for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
      const c = [lo[0] + (I + B / 2) * cell, lo[1] + (J + B / 2) * cell, lo[2] + (K + B / 2) * cell], R = B * cell * 0.87 + cell
      const q = this.list.map((p) => p.f(...c)), near = this.eval(...c)
      const keep = this.list.filter((p, i) => q[i] < max(near, 0) + 2 * R + p.k * 2 + 0.05)
      if (abs(near) > R * 2.2 + 0.05) {
        for (let k = K; k < min(K + B, nz); k++) for (let j = J; j < min(J + B, ny); j++) for (let i = I; i < min(I + B, nx); i++) D[at(i, j, k)] = near
        continue
      }
      for (let k = K; k < min(K + B, nz); k++) for (let j = J; j < min(J + B, ny); j++) for (let i = I; i < min(I + B, nx); i++)
        D[at(i, j, k)] = this.eval(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, keep)
    }
    const V = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = []
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const c = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => D[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))])
      let s = 0
      for (const v of c) if (v < 0) s++
      if (!s || s === 8) continue
      let m = 0, p = [0, 0, 0]
      for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) {
        if (c[a] < 0 === c[b] < 0) continue
        const t = c[a] / (c[a] - c[b])
        for (let q = 0; q < 3; q++) p[q] += ((a >> q) & 1) + t * (((b >> q) & 1) - ((a >> q) & 1))
        m++
      }
      V[at(i, j, k)] = pos.length / 3
      pos.push(lo[0] + (i + p[0] / m) * cell, lo[1] + (j + p[1] / m) * cell, lo[2] + (k + p[2] / m) * cell)
    }
    const quad = (a, b, c, d, f) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return
      f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c)
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = D[at(i, j, k)] < 0
      if (s !== D[at(i + 1, j, k)] < 0) quad(V[at(i, j - 1, k - 1)], V[at(i, j, k - 1)], V[at(i, j, k)], V[at(i, j - 1, k)], s)
      if (s !== D[at(i, j + 1, k)] < 0) quad(V[at(i - 1, j, k - 1)], V[at(i - 1, j, k)], V[at(i, j, k)], V[at(i, j, k - 1)], s)
      if (s !== D[at(i, j, k + 1)] < 0) quad(V[at(i - 1, j - 1, k)], V[at(i, j - 1, k)], V[at(i, j, k)], V[at(i - 1, j, k)], s)
    }
    return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }
  }
}
export { clamp, smin }
