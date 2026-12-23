// Shapes for the animals: smooth distance fields, a mesher for one half of a symmetric body, and a simplifier for the detail levels.
//
// Bodies are described in side view: f = forwards, y = up, x = to the right of the animal, metres. World: X = x, Y = y, Z = −f (figures face −Z).
// A field returns metres to the surface, negative inside. All bodies are mirror images left and right, so only x ≥ 0 is computed.
export const { PI, abs, min, max, sin, cos, hypot, sqrt, atan2, exp, floor, ceil, round, sign, acos, asin, tan, pow } = Math
/** Beyond this distance the primitives answer with a cheap lower bound. It must be more than any blending width, or the skin gets a fine step there. */
export const REACH = 0.2
export const TAU = PI * 2, DEG = PI / 180
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
export const smax = (a, b, k) => -smin(-a, -b, k)

export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  f.range = (a, b) => a + (b - a) * f()
  f.pick = (a) => a[floor(f() * a.length)]
  return f
}

// ---- noise in space ------------------------------------------------------------------------------------------------
const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** Value noise, −1..1. */
export function noise(x, y, z) {
  const i = floor(x), j = floor(y), k = floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c)
  const L = (q, r) => mix(hash(i, j + q, k + r), hash(i + 1, j + q, k + r), u)
  return mix(mix(L(0, 0), L(1, 0), v), mix(L(0, 1), L(1, 1), v), w) * 2 - 1
}
export const fbm = (x, y, z, oct = 4) => { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; z = z * 2.03 + 7.7; a *= 0.5 } return s }
/** Cells: { d1, d2, id } distances to the nearest and second nearest point, one point per unit cell. */
export function cells(x, y, z, o = {}) {
  const i = floor(x), j = floor(y), k = floor(z)
  let d1 = 9, d2 = 9, id = 0
  for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
    const p = i + a, q = j + b, r = k + c, h = hash(p, q, r), h2 = hash(p + 71, q + 13, r + 37), h3 = hash(p + 5, q + 91, r + 17)
    const d = hypot(p + h - x, q + h2 - y, r + h3 - z)
    if (d < d1) { d2 = d1; d1 = d; id = h } else if (d < d2) d2 = d
  }
  o.d1 = d1; o.d2 = d2; o.id = id
  return o
}

// ---- splines -------------------------------------------------------------------------------------------------------
/** Monotone-ish cubic through rows of numbers (Catmull–Rom by index, chord weighted by column 0 if `by` is given). */
export function resample(rows, n) {
  const m = rows.length, out = []
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (m - 1), k = min(floor(t), m - 2), u = t - k, a = rows[max(k - 1, 0)], b = rows[k], c = rows[k + 1], d = rows[min(k + 2, m - 1)]
    out.push(b.map((_, q) => {
      // slopes limited so that a radius never overshoots its neighbours
      let s0 = (c[q] - a[q]) / 2, s1 = (d[q] - b[q]) / 2
      if (k === 0) s0 = c[q] - b[q]
      if (k === m - 2) s1 = c[q] - b[q]
      const D = c[q] - b[q], L = 3 * abs(D)
      s0 = D * s0 <= 0 ? s0 * 0.35 : sign(s0) * min(abs(s0), L)
      s1 = D * s1 <= 0 ? s1 * 0.35 : sign(s1) * min(abs(s1), L)
      const u2 = u * u, u3 = u2 * u
      return b[q] * (2 * u3 - 3 * u2 + 1) + s0 * (u3 - 2 * u2 + u) + c[q] * (3 * u2 - 2 * u3) + s1 * (u3 - u2)
    }))
  }
  return out
}

// ---- fields: f(x ≥ 0, f, y) ----------------------------------------------------------------------------------------
/**
 * Body with a changing cross-section along a line in side view. stations: { t: [f, y] top, b: [f, y] bottom, w: half width, x: side offset,
 * c: where between bottom (0) and top (1) it is widest, e: roundness of the upper half, eb: of the lower half (2 = ellipse, more = boxier, less = ridge) }.
 * Ends are closed by half eggs of the given length. Returns a field with .param(x,f,y) → { s (metres along), a (angle, 0 top … π bottom), r, t }.
 */
export function loft(stations, { n = 0, caps = [0.5, 0.5] } = {}) {
  const N = n || max(12, (stations.length - 1) * 5 + 1)
  const rows = resample(stations.map((s) => {
    const c = s.c ?? 0.5
    return [mix(s.b[0], s.t[0], c), mix(s.b[1], s.t[1], c), s.t[0], s.t[1], s.b[0], s.b[1], s.w, s.x ?? 0, s.e ?? 2, s.eb ?? s.e ?? 2]
  }), N)
  const cf = new Float64Array(N), cy = new Float64Array(N), cx = new Float64Array(N), uf = new Float64Array(N), uy = new Float64Array(N), ru = new Float64Array(N), rd = new Float64Array(N), w = new Float64Array(N), e1 = new Float64Array(N), e2 = new Float64Array(N), S = new Float64Array(N)
  rows.forEach((r, i) => {
    cf[i] = r[0]; cy[i] = r[1]; w[i] = r[6]; cx[i] = r[7]; e1[i] = r[8]; e2[i] = r[9]
    const L = hypot(r[2] - r[4], r[3] - r[5]) || 1
    uf[i] = (r[2] - r[4]) / L; uy[i] = (r[3] - r[5]) / L
    ru[i] = hypot(r[2] - r[0], r[3] - r[1]); rd[i] = hypot(r[4] - r[0], r[5] - r[1])
    if (i) S[i] = S[i - 1] + hypot(cf[i] - cf[i - 1], cy[i] - cy[i - 1], cx[i] - cx[i - 1])
  })
  const R = max(...ru, ...rd, ...w), lo = [min(...cf) - R, min(...cy) - R], hi = [max(...cf) + R, max(...cy) + R], xr = [min(...cx) - R, max(...cx) + R]
  const o = { s: 0, a: 0, r: 0, t: 0, d: 0 }
  // planes of the sections: along the line, at right angles to the line top–bottom
  const pf0 = new Float64Array(N), py0 = new Float64Array(N)
  for (let i = 0; i < N; i++) { const a = max(i - 1, 0), b = min(i + 1, N - 1), k = (cf[b] - cf[a]) * uy[i] - (cy[b] - cy[a]) * uf[i] < 0 ? -1 : 1; pf0[i] = uy[i] * k; py0[i] = -uf[i] * k }
  const gs = new Float64Array(N)
  const solve = (x, f, y) => {
    // the section whose plane goes through the point; of several the one whose middle is nearest
    let best = 1e9, bi = -1, bt = 0
    for (let i = 0; i < N; i++) gs[i] = (f - cf[i]) * pf0[i] + (y - cy[i]) * py0[i]
    for (let i = 0; i < N - 1; i++) {
      const a = gs[i], b = gs[i + 1]
      if (a < 0 || b > 0 || a === b) continue
      const t = a / (a - b), u = f - cf[i] - (cf[i + 1] - cf[i]) * t, v = y - cy[i] - (cy[i + 1] - cy[i]) * t, d = u * u + v * v
      if (d < best) { best = d; bi = i; bt = t }
    }
    if (gs[0] < 0) { const u = f - cf[0], v = y - cy[0], d = u * u + v * v; if (d < best) { best = d; bi = 0; bt = -1 } }
    if (gs[N - 1] > 0) { const u = f - cf[N - 1], v = y - cy[N - 1], d = u * u + v * v; if (d < best) { best = d; bi = N - 2; bt = 2 } }
    if (bi < 0) for (let i = 0; i < N; i++) { const u = f - cf[i], v = y - cy[i], d = u * u + v * v; if (d < best) { best = d; bi = min(i, N - 2); bt = i === N - 1 ? 1 : 0 } }
    const i = bi, t = clamp(bt), q = 1 - t
    const Uf = uf[i] * q + uf[i + 1] * t, Uy = uy[i] * q + uy[i + 1] * t, Ul = hypot(Uf, Uy) || 1
    const Cf = cf[i] * q + cf[i + 1] * t, Cy = cy[i] * q + cy[i + 1] * t, Cx = cx[i] * q + cx[i + 1] * t
    const pf = f - Cf, py = y - Cy, px = x - Cx
    let b = (pf * Uf + py * Uy) / Ul
    const seg = S[i + 1] - S[i] || 1e-9
    let over = 0, along = 0
    // beyond an end the section shrinks like an egg
    if (bt < 0) along = -1; else if (bt > 1) along = 1
    if (along) { const l = pf * pf + py * py - b * b; over = sqrt(max(l, 0)) }
    const up = b > 0, B = up ? ru[i] * q + ru[i + 1] * t : rd[i] * q + rd[i + 1] * t, W = w[i] * q + w[i + 1] * t, E = up ? e1[i] * q + e1[i + 1] * t : e2[i] * q + e2[i + 1] * t
    const A = abs(px) / W, Bb = abs(b) / B
    let k = E === 2 ? sqrt(A * A + Bb * Bb) : pow(pow(A, E) + pow(Bb, E), 1 / E), r = hypot(px, b)
    if (along) { const cap = (along < 0 ? caps[0] : caps[1]) * min(W, (ru[i] + rd[i]) * 0.5) * 2, z = over / max(cap, 1e-4); k = sqrt(k * k + z * z); r = hypot(r, over) }
    o.d = k < 1e-6 ? -min(W, B) : r > 1e-9 ? r * (1 - 1 / k) : -min(W, B)
    o.s = S[i] + seg * t; o.t = o.s / S[N - 1]; o.r = (W + B) / 2
    o.a = atan2(px / W, b / B); o.over = over * along
    return o
  }
  const field = (x, f, y) => {
    // far away a box is good enough
    const bf = max(lo[0] - f, f - hi[0], 0), by = max(lo[1] - y, y - hi[1], 0), bx = max(xr[0] - x, x - xr[1], 0), far = hypot(bf, by, bx)
    return far > REACH ? far : solve(x, f, y).d
  }
  field.param = (x, f, y) => { const q = solve(x, f, y); return { s: q.s + q.over, a: q.a, r: q.r, t: q.t, over: q.over, d: q.d } }
  field.len = S[N - 1]
  field.at = (t) => { const v = clamp(t) * (N - 1), i = min(floor(v), N - 2), u = v - i; return { f: mix(cf[i], cf[i + 1], u), y: mix(cy[i], cy[i + 1], u), x: mix(cx[i], cx[i + 1], u), ru: mix(ru[i], ru[i + 1], u), rd: mix(rd[i], rd[i + 1], u), w: mix(w[i], w[i + 1], u), uf: mix(uf[i], uf[i + 1], u), uy: mix(uy[i], uy[i + 1], u) } }
  return field
}
/** Egg: centre [f, y, x], half axes [along, across in side view, sideways], turned by `turn` (radians, nose up). */
export function egg(c, r, turn = 0) {
  const C = cos(turn), S = sin(turn), R = max(...r), m = min(...r)
  return (x, f, y) => {
    const df = f - c[0], dy = y - c[1], dx = x - (c[2] ?? 0), far = hypot(df, dy, dx) - R
    if (far > REACH) return far
    const u = (df * C + dy * S) / r[0], v = (dy * C - df * S) / r[1], w = dx / r[2], k = sqrt(u * u + v * v + w * w), g = hypot(u / r[0], v / r[1], w / r[2])
    return k < 1e-6 ? -m : (k * (k - 1)) / g
  }
}
/** Rod from a to b ([f, y, x]) with radii ra, rb; flat < 1 makes it thinner sideways. */
export function rod(a, b, ra, rb = ra, flat = 1) {
  const bf = b[0] - a[0], by = b[1] - a[1], bx = (b[2] ?? 0) - (a[2] ?? 0), q = 1 / (bf * bf + by * by + bx * bx || 1e-9), ax = a[2] ?? 0
  return (x, f, y) => {
    const pf = f - a[0], py = y - a[1], px = x - ax, t = clamp((pf * bf + py * by + px * bx) * q)
    return (hypot(pf - bf * t, py - by * t, (px - bx * t) / flat) - (ra + (rb - ra) * t)) * (flat < 1 ? flat * 0.5 + 0.5 : 1)
  }
}
/** Runs a field in a turned frame: origin o = [f, y], x′ axis (along) points at `turn` radians above forwards. Inner coordinates: s along, v across (up), x. */
export const inFrame = (o, turn, g) => { const C = cos(turn), S = sin(turn); return (x, f, y) => { const a = f - o[0], b = y - o[1]; return g(x, a * C + b * S, b * C - a * S) } }
export const fromFrame = (o, turn, s, v) => [o[0] + s * cos(turn) - v * sin(turn), o[1] + s * sin(turn) + v * cos(turn)]

// ---- mesh of the right half ----------------------------------------------------------------------------------------
/** Surface nets for x ≥ 0 of a mirror-symmetric field. lo, hi in [x, f, y]; result { P: Float64Array xyz (world), F: Int32Array }. */
export function halfMesh(field, lo, hi, cell) {
  const nx = ceil((hi[0] + cell / 2) / cell) + 2, ny = ceil((hi[2] - lo[2]) / cell) + 1, nz = ceil((hi[1] - lo[1]) / cell) + 1
  const V = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => (k * ny + j) * nx + i
  const X = (i) => (i - 0.5) * cell, Y = (j) => lo[2] + j * cell, Fz = (k) => lo[1] + k * cell
  const B = 8, reach = B * cell * 0.87 * 1.35 + cell
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = field(abs(X(i + B / 2 - 0.5)), Fz(k + B / 2 - 0.5), Y(j + B / 2 - 0.5))
    if (abs(d) > reach) {
      if (d < 0) for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) V[id(a, b, c)] = -1
      continue
    }
    for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) V[id(a, b, c)] = field(abs(X(a)), Fz(c), Y(b))
  }
  const at = new Int32Array(nx * ny * nz).fill(-1), P = [], F = [], c = new Float64Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const b = id(i, j, k)
    let mask = 0
    for (let q = 0; q < 8; q++) { c[q] = V[b + (q & 1) + ((q >> 1) & 1) * nx + (q >> 2) * nx * ny]; if (c[q] < 0) mask |= 1 << q }
    if (!mask || mask === 255) continue
    let sx = 0, sy = 0, sz = 0, m = 0
    for (let e = 0; e < 12; e++) {
      const a = EA[e], d = EB[e]
      if (c[a] < 0 === c[d] < 0) continue
      const t = c[a] / (c[a] - c[d])
      sx += (a & 1) + ((d & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((d >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((d >> 2) - (a >> 2)) * t
      m++
    }
    at[b] = P.length / 3
    P.push(i === 0 ? 0 : X(i) + (sx / m) * cell, Y(j) + (sy / m) * cell, -(Fz(k) + (sz / m) * cell))
  }
  // World Z = −f turns the winding round.
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? F.push(a, b, c, a, c, d) : F.push(a, c, b, a, d, c) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0
    if (s !== V[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s)
    if (!i) continue
    if (s !== V[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s)
    if (s !== V[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s)
  }
  return { P: Float64Array.from(P), F: Int32Array.from(F) }
}
const EA = [], EB = []
for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { EA.push(a); EB.push(a | b) }

/** Keeps the largest connected piece and every piece with more than `keep` triangles. */
export function dropCrumbs({ P, F }, keep = 60) {
  const n = P.length / 3, p = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (p[i] !== i) i = p[i] = p[p[i]]; return i }
  for (let i = 0; i < F.length; i += 3) { p[find(F[i])] = find(F[i + 1]); p[find(F[i + 1])] = find(F[i + 2]) }
  const c = new Map()
  for (let i = 0; i < F.length; i += 3) { const r = find(F[i]); c.set(r, (c.get(r) ?? 0) + 1) }
  const G = []
  for (let i = 0; i < F.length; i += 3) if (c.get(find(F[i])) > keep) G.push(F[i], F[i + 1], F[i + 2])
  return { P, F: Int32Array.from(G), pieces: [...c.values()].sort((a, b) => b - a) }
}

/** Gradient of the field at a world point, as a world vector. */
export const gradient = (field, X, Y, Z, e) => {
  const x = abs(X), s = X < 0 ? -1 : 1, f = -Z
  const gx = field(abs(x + e), f, Y) - field(abs(x - e), f, Y), gf = field(x, f + e, Y) - field(x, f - e, Y), gy = field(x, f, Y + e) - field(x, f, Y - e), l = hypot(gx, gf, gy) || 1
  return [(s * gx) / l, gy / l, -gf / l]
}

// ---- simplifier: quadric edge collapse on the half mesh -------------------------------------------------------------
/**
 * Reduces to each target (triangle counts of the half, descending) and returns a mesh for each. weight(x, y, z) ≥ 0 makes places dearer to simplify.
 * Vertices with x = 0 stay on the mirror plane.
 */
export function simplify({ P, F }, targets, weight = () => 1, stretch = 1e-7) {
  const nv = P.length / 3, nf = F.length / 3
  P = P.slice(); F = F.slice()
  const Q = new Float64Array(nv * 10), alive = new Uint8Array(nf).fill(1), mid = new Uint8Array(nv), stamp = new Int32Array(nv), W = new Float64Array(nv)
  const ring = Array.from({ length: nv }, () => [])
  for (let i = 0; i < nv; i++) { mid[i] = P[i * 3] === 0 ? 1 : 0; W[i] = weight(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) }
  const plane = (v, a, b, c, d, k) => { const q = v * 10; Q[q] += k * a * a; Q[q + 1] += k * a * b; Q[q + 2] += k * a * c; Q[q + 3] += k * a * d; Q[q + 4] += k * b * b; Q[q + 5] += k * b * c; Q[q + 6] += k * b * d; Q[q + 7] += k * c * c; Q[q + 8] += k * c * d; Q[q + 9] += k * d * d }
  const normal = (a, b, c, o) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]
    o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx
    return hypot(o[0], o[1], o[2])
  }
  const n = [0, 0, 0], n2 = [0, 0, 0]
  for (let t = 0; t < nf; t++) {
    const a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2], l = normal(a, b, c, n)
    ring[a].push(t); ring[b].push(t); ring[c].push(t)
    if (l < 1e-14) continue
    const x = n[0] / l, y = n[1] / l, z = n[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]), k = l * 0.5
    for (const v of [a, b, c]) { plane(v, x, y, z, d, k * W[v]); if (mid[v]) plane(v, -x, y, z, d, k * W[v]) }
  }
  // heap of candidate edges
  const hc = [], ha = [], hb = [], hs = [], hp = []
  const swap = (i, j) => { for (const h of [hc, ha, hb, hs, hp]) { const t = h[i]; h[i] = h[j]; h[j] = t } }
  const push = (c, a, b, s, p) => { let i = hc.length; hc.push(c); ha.push(a); hb.push(b); hs.push(s); hp.push(p); while (i) { const q = (i - 1) >> 1; if (hc[q] <= hc[i]) break; swap(i, q); i = q } }
  const pop = () => {
    const r = [hc[0], ha[0], hb[0], hs[0], hp[0]], m = hc.length - 1
    swap(0, m); hc.pop(); ha.pop(); hb.pop(); hs.pop(); hp.pop()
    for (let i = 0; ;) { let l = i * 2 + 1; if (l >= m) break; if (l + 1 < m && hc[l + 1] < hc[l]) l++; if (hc[i] <= hc[l]) break; swap(i, l); i = l }
    return r
  }
  const q = new Float64Array(10)
  const cost = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]
  const consider = (a, b) => {
    for (let i = 0; i < 10; i++) q[i] = Q[a * 10 + i] + Q[b * 10 + i]
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], L2 = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2
    let p = null
    if (!mid[a] && !mid[b]) {
      const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = q, c0 = m4 * m7 - m5 * m5, c1 = m2 * m5 - m1 * m7, c2 = m1 * m5 - m2 * m4, det = m0 * c0 + m1 * c1 + m2 * c2
      const tr = m0 + m4 + m7
      if (abs(det) > 1e-6 * tr * tr * tr) {
        const x = -(c0 * m3 + c1 * m6 + c2 * m8) / det, y = -(c1 * m3 + (m0 * m7 - m2 * m2) * m6 + (m1 * m2 - m0 * m5) * m8) / det, z = -(c2 * m3 + (m1 * m2 - m0 * m5) * m6 + (m0 * m4 - m1 * m1) * m8) / det
        if ((x - (ax + bx) / 2) ** 2 + (y - (ay + by) / 2) ** 2 + (z - (az + bz) / 2) ** 2 < L2 * 1.2 && x > 0) p = [x, y, z]
      }
    } else if (mid[a] && mid[b]) {
      const det = q[4] * q[7] - q[5] * q[5], tr = q[4] + q[7]
      if (det > 1e-6 * tr * tr) { const y = (-q[6] * q[7] + q[8] * q[5]) / det, z = (-q[8] * q[4] + q[6] * q[5]) / det; if ((y - (ay + by) / 2) ** 2 + (z - (az + bz) / 2) ** 2 < L2 * 1.2) p = [0, y, z] }
    }
    if (!p) {
      const cand = mid[a] === mid[b] ? [[ax, ay, az], [bx, by, bz], [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2]] : [mid[a] ? [ax, ay, az] : [bx, by, bz]]
      let best = 1e9
      for (const c of cand) { const e = cost(...c); if (e < best) { best = e; p = c } }
    }
    push(max(cost(...p), 0) + stretch * L2 * L2 * (W[a] + W[b]) + 1e-16, a, b, stamp[a] + stamp[b], p)
  }
  const neighbours = (v) => { const s = new Set(); for (const t of ring[v]) if (alive[t]) for (let i = 0; i < 3; i++) if (F[t * 3 + i] !== v) s.add(F[t * 3 + i]); return s }
  for (let t = 0; t < nf; t++) for (let i = 0; i < 3; i++) { const a = F[t * 3 + i], b = F[t * 3 + ((i + 1) % 3)]; if (a < b || (mid[a] && mid[b])) consider(a, b) }
  let left = nf
  const out = []
  const snapshot = () => {
    const map = new Map(), p = [], f = []
    for (let t = 0; t < nf; t++) if (alive[t]) for (let i = 0; i < 3; i++) { const v = F[t * 3 + i]; if (!map.has(v)) { map.set(v, p.length / 3); p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) } f.push(map.get(v)) }
    return { P: Float64Array.from(p), F: Int32Array.from(f) }
  }
  let steep = 0.25, tries = 0
  const again = () => { // everything left was refused: look at all edges once more and be less strict about bending
    if (++tries > 12) return false
    steep -= 0.12
    for (let t = 0; t < nf; t++) if (alive[t]) for (let i = 0; i < 3; i++) { const a = F[t * 3 + i], b = F[t * 3 + ((i + 1) % 3)]; if (a < b || (mid[a] && mid[b])) consider(a, b) }
    return hc.length > 0
  }
  for (const target of targets) {
    while (left > target && (hc.length || again())) {
      const [, a, b, s, p] = pop()
      if (stamp[a] < 0 || stamp[b] < 0 || stamp[a] + stamp[b] !== s) continue
      const na = neighbours(a), nb = neighbours(b)
      if (!na.has(b)) continue
      let common = 0
      for (const v of na) if (nb.has(v)) common++
      let shared = 0
      for (const t of ring[a]) if (alive[t] && (F[t * 3] === b || F[t * 3 + 1] === b || F[t * 3 + 2] === b)) shared++
      if ((common !== shared && tries < 4) || (mid[a] && mid[b] && shared !== 1) || (!(mid[a] && mid[b]) && shared !== 2)) continue
      // no triangle may turn over
      let bad = false
      for (const [v, w] of [[a, b], [b, a]]) {
        for (const t of ring[v]) {
          if (!alive[t]) continue
          const i0 = F[t * 3], i1 = F[t * 3 + 1], i2 = F[t * 3 + 2]
          if (i0 === w || i1 === w || i2 === w) continue
          const l0 = normal(i0, i1, i2, n), sx = P[v * 3], sy = P[v * 3 + 1], sz = P[v * 3 + 2]
          P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]
          const l1 = normal(i0, i1, i2, n2)
          P[v * 3] = sx; P[v * 3 + 1] = sy; P[v * 3 + 2] = sz
          if (n[0] * n2[0] + n[1] * n2[1] + n[2] * n2[2] < steep * l0 * l1 || l1 < 1e-12) { bad = true; break }
        }
        if (bad) break
      }
      if (bad) continue
      P[a * 3] = p[0]; P[a * 3 + 1] = p[1]; P[a * 3 + 2] = p[2]
      for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]
      if (mid[b]) mid[a] = 1
      W[a] = max(W[a], W[b])
      stamp[b] = -1e9; stamp[a]++
      for (const t of ring[b]) {
        if (!alive[t]) continue
        const o = t * 3
        if (F[o] === a || F[o + 1] === a || F[o + 2] === a) { alive[t] = 0; left--; continue }
        for (let i = 0; i < 3; i++) if (F[o + i] === b) F[o + i] = a
        ring[a].push(t)
      }
      ring[a] = ring[a].filter((t) => alive[t])
      ring[b] = []
      for (const v of neighbours(a)) consider(a, v)
    }
    out.push(snapshot())
  }
  return out
}

/** Pulls the vertices of a simplified mesh onto the field. */
export function snap({ P }, field, reach = 0.02) {
  for (let i = 0; i < P.length; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2]
    const ox = x, oy = y, oz = z, mid = x === 0
    for (let k = 0; k < 4; k++) {
      const d = field(x, -z, y)
      if (abs(d) < 1e-5) break
      const g = gradient(field, x, y, z, 0.002)
      x = mid ? 0 : max(x - g[0] * d * 0.8, 1e-5); y -= g[1] * d * 0.8; z -= g[2] * d * 0.8
    }
    if (hypot(x - ox, y - oy, z - oz) < reach) { P[i] = x; P[i + 1] = y; P[i + 2] = z }
  }
}
