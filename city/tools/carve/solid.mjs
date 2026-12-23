// Solids for the carver: distance fields in a frame where y is up, the axis of the piece is x = z = 0 and a face looks along +z.
// nets() turns a sampled field into triangles.
import { abs, clamp, hypot, lerp, max, min, sqrt } from '../../kit/geom.js'

export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
/** Value of a profile [[y, value]…] at y, linear between the points, or smooth. */
export const profile = (p, soft = true) => (y) => {
  if (y <= p[0][0]) return p[0][1]
  for (let i = 1; i < p.length; i++) if (y <= p[i][0]) { let t = (y - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1e-9); if (soft) t = t * t * (3 - 2 * t); return lerp(p[i - 1][1], p[i][1], t) }
  return p[p.length - 1][1]
}
/** Catmull-Rom curve through points, n pieces per span. */
export const through = (p, n = 8) => {
  const o = [], at = (i) => p[clamp(i, 0, p.length - 1)]
  for (let i = 0; i + 1 < p.length; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    o.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)))
  }
  o.push(p[p.length - 1])
  return o
}

/**
 * Leaf bent along a curve [[out, y]…] in the plane through the axis: a relief drawn with x across and y = length along the curve.
 * Front of the leaf = side away from the axis. thick: of the blade under the relief, amp: height of the relief, round: radius of the body
 * the leaf lies on (number or function of the height). lip: over this length the leaf thins out to its tip.
 */
export class Leaf {
  constructor(relief, curve, { thick = 0.05, amp = 0.09, round = 1, back = 0.1, lip = 0 } = {}) {
    const c = through(curve, 10), len = [0]
    for (let i = 1; i < c.length; i++) len.push(len[i - 1] + hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]))
    this.R = relief, this.L = len[len.length - 1], this.o = { thick, amp, back, round, lip }
    const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]), pad = 0.3, cell = (this.cell = 0.014)
    this.x0 = min(...xs) - pad, this.y0 = min(...ys) - pad
    this.w = Math.ceil((max(...xs) + pad - this.x0) / cell) + 2, this.h = Math.ceil((max(...ys) + pad - this.y0) / cell) + 2
    this.T = new Float32Array(this.w * this.h), this.N = new Float32Array(this.w * this.h)
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const px = this.x0 + i * cell, py = this.y0 + j * cell
      let best = 1e9, T = 0, N = 0
      for (let k = 0; k + 1 < c.length; k++) {
        const ux = c[k + 1][0] - c[k][0], uy = c[k + 1][1] - c[k][1], l2 = ux * ux + uy * uy || 1e-12, raw = ((px - c[k][0]) * ux + (py - c[k][1]) * uy) / l2, t = clamp(raw, 0, 1)
        const d = hypot(px - c[k][0] - ux * t, py - c[k][1] - uy * t)
        if (d < best) { best = d, T = len[k] + (k + 2 === c.length && raw > 1 ? raw : k === 0 && raw < 0 ? raw : t) * sqrt(l2), N = ((px - c[k][0]) * uy - (py - c[k][1]) * ux) / sqrt(l2) >= 0 ? d : -d }
      }
      this.T[j * this.w + i] = T, this.N[j * this.w + i] = N
    }
    this.out = [0, 0]
  }
  /** x across, d out from the axis along the leaf's middle plane, y up. */
  at(x, d, y) {
    const { w, h, cell, T, N, o } = this
    const q = typeof o.round === 'function' ? o.round(y) : o.round
    const b = (y - this.y0) / cell
    if (b < 0 || b >= h - 1) return 1
    const a = (d + (x * x) / (2 * q) - this.x0) / cell
    if (a < 0 || a >= w - 1) return 1
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w + i
    const mix = (A) => (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + w] * (1 - u) + A[k + w + 1] * u) * v
    const n = mix(N)
    if (n > o.amp + o.thick + 0.05 || n < -o.back - 0.05) return max(n - o.amp, 0.05)
    const t = mix(T), [m, z] = this.R.at(x, t, this.out), e = o.lip ? clamp((this.L - t) / o.lip, 0, 1) : 1
    return max(n - o.thick - o.amp * z * (0.45 + 0.55 * e), -n - o.back * (0.12 + 0.88 * e), -m)
  }
}
/** Round rod through 3D points; r may be a list spread over its length. flat [nx,ny,nz,k]: squeezed by k along a direction. */
export const rod = (p, r) => {
  const R = Array.isArray(r) ? r : [r], n = p.length, big = max(...R), lo = [0, 1, 2].map((c) => min(...p.map((q) => q[c])) - big), hi = [0, 1, 2].map((c) => max(...p.map((q) => q[c])) + big)
  return (x, y, z) => {
    const out = max(lo[0] - x, x - hi[0], lo[1] - y, y - hi[1], lo[2] - z, z - hi[2])
    if (out > 0.06) return out
    let best = 1e9
    for (let i = 0; i + 1 < n; i++) {
      const a = p[i], b = p[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = clamp(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1e-12), 0, 1)
      const s = ((i + t) / (n - 1)) * (R.length - 1), j = min(R.length - 2, s | 0), w = R.length < 2 ? R[0] : lerp(R[j], R[j + 1], s - j)
      best = min(best, hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - w)
    }
    return best
  }
}
export const egg = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d), g = hypot(a / r[0], b / r[1], d / r[2])
  return k < 1e-6 ? -min(...r) : (k * (k - 1)) / g
}

/** Smooth noise in space, −1..1. */
export function noise3(seed = 1) {
  const h = (i, j, k) => { let n = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 144269) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1 }
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c)
    const e = (q) => lerp(lerp(h(i, j, k + q), h(i + 1, j, k + q), u), lerp(h(i, j + 1, k + q), h(i + 1, j + 1, k + q), u), v)
    return lerp(e(0), e(1), w)
  }
}
/** Surface nets. */
export function nets(D, nx, ny, nz, cell, lo) {
  const at = (i, j, k) => (k * ny + j) * nx + i, V = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = []
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float64Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0
    for (let q = 0; q < 8; q++) { c[q] = D[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) s++ }
    if (!s || s === 8) continue
    let m = 0, px = 0, py = 0, pz = 0
    for (const [a, b] of E) {
      if (c[a] < 0 === c[b] < 0) continue
      const t = c[a] / (c[a] - c[b])
      px += (a & 1) + t * ((b & 1) - (a & 1)), py += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)), pz += (a >> 2) + t * ((b >> 2) - (a >> 2)), m++
    }
    V[at(i, j, k)] = pos.length / 3
    pos.push(lo[0] + (i + px / m) * cell, lo[1] + (j + py / m) * cell, lo[2] + (k + pz / m) * cell)
  }
  const quad = (a, b, c2, d, f) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; f ? idx.push(a, b, c2, a, c2, d) : idx.push(a, c2, b, a, d, c2) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[at(i, j, k)] < 0
    if (s !== D[at(i + 1, j, k)] < 0) quad(V[at(i, j - 1, k - 1)], V[at(i, j, k - 1)], V[at(i, j, k)], V[at(i, j - 1, k)], s)
    if (s !== D[at(i, j + 1, k)] < 0) quad(V[at(i - 1, j, k - 1)], V[at(i - 1, j, k)], V[at(i, j, k)], V[at(i, j, k - 1)], s)
    if (s !== D[at(i, j, k + 1)] < 0) quad(V[at(i - 1, j - 1, k)], V[at(i, j - 1, k)], V[at(i, j, k)], V[at(i - 1, j, k)], s)
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }
}
