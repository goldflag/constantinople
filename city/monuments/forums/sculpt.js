// Sculpture: figures are described as smooth distance fields and meshed with surface nets,
// so statues, horses, lions and masks come out as rounded, continuous bodies instead of stacked primitives.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, clamp, cos, hypot, lerp, max, min, pow, sin, smooth, sqrt, floor } from '../../kit/geom.js'

// ------------------------------------------------------------------ fields. A field is f(x,y,z) → metres to the surface.

export const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}
export const smax = (a, b, k) => -smin(-a, -b, k)
/** Rod from a to b with radii ra and rb. */
export const rod = (a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], q = 1 / (bx * bx + by * by + bz * bz || 1e-9)
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) * q, 0, 1)
    return hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t)
  }
}
export const egg = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]
  const k = hypot(a, b, d), g = hypot(a / r[0], b / r[1], d / r[2])
  return k < 1e-6 ? -min(...r) : (k * (k - 1)) / g
}
export const block = (c, h, r = 0.02) => (x, y, z) => {
  const a = abs(x - c[0]) - h[0] + r, b = abs(y - c[1]) - h[1] + r, d = abs(z - c[2]) - h[2] + r
  return hypot(max(a, 0), max(b, 0), max(d, 0)) + min(max(a, b, d), 0) - r
}
export const join = (k, ...f) => (x, y, z) => {
  let d = f[0](x, y, z)
  for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k)
  return d
}
/** Cloth ridge: round backs, sharp valleys. */
const ridge = (t) => pow(abs(sin(t)), 0.75)

// ------------------------------------------------------------------ mesher

/**
 * Surface nets over the box min..max with the given cell. normal: step for the gradient (smaller than the cell keeps detail in the shading).
 */
export function sculpt(g, f, lo, hi, cell, { eps = min(cell * 0.5, 0.012) } = {}) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), [nx, ny, nz] = n
  const v = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[id(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell)
  const at = new Int32Array(nx * ny * nz).fill(-1), P = [], N = []
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0
        const c = []
        for (let q = 0; q < 8; q++) {
          const d = v[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]
          c.push(d)
          if (d < 0) mask |= 1 << q
        }
        if (!mask || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, m = 0
        for (const [a, b] of edges) {
          if ((c[a] < 0) === (c[b] < 0)) continue
          const t = c[a] / (c[a] - c[b])
          sx += (a & 1) + ((b & 1) - (a & 1)) * t
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t
          m++
        }
        const p = [lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell]
        const e = eps, G = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)]
        const l = hypot(...G) || 1
        at[id(i, j, k)] = P.length
        P.push(p)
        N.push(G.map((q) => q / l))
      }
  // Vertices are split by the axis their triangle projects along, so that the scan never stretches.
  const made = new Map(), [ou, ov] = g.grain()
  const vert = (i, axis) => {
    const key = i * 3 + axis
    if (!made.has(key)) {
      const [x, y, z] = P[i]
      const uv = axis === 0 ? [z, y] : axis === 1 ? [x, z] : [x, y]
      made.set(key, g.vertex(P[i], N[i], uv[0] + ou, uv[1] + ov))
    }
    return made.get(key)
  }
  const tri = (a, b, c) => {
    if (a < 0 || b < 0 || c < 0) return
    const s = [0, 1, 2].map((q) => abs(N[a][q] + N[b][q] + N[c][q]))
    const axis = s[0] > s[1] && s[0] > s[2] ? 0 : s[1] > s[2] ? 1 : 2
    g.face(vert(a, axis), vert(b, axis), vert(c, axis))
  }
  const quad = (a, b, c, d, flip) => (flip ? (tri(a, c, b), tri(a, d, c)) : (tri(a, b, c), tri(a, c, d)))
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = v[id(i, j, k)] < 0
        if (s !== v[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s)
        if (s !== v[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s)
        if (s !== v[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s)
      }
  return g
}
const edges = []
for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b])

// ------------------------------------------------------------------ people in stone and bronze (1.8 m, facing +Z, left hand at +X)

/** Head centred on its own origin (chin about −0.12, crown +0.13), facing +Z. */
export function head({ beard = 0, hair = 1, wreath = false, rays = false, veil = false, helmet = false } = {}) {
  const skull = egg([0, 0.035, -0.015], [0.077, 0.098, 0.098]), jaw = egg([0, -0.045, 0.022], [0.056, 0.076, 0.068]), chin = egg([0, -0.098, 0.052], [0.026, 0.021, 0.022])
  const nose = rod([0, 0.022, 0.082], [0, -0.022, 0.105], 0.007, 0.0125), brow = rod([-0.036, 0.031, 0.072], [0.036, 0.031, 0.072], 0.012), lips = egg([0, -0.055, 0.084], [0.023, 0.0095, 0.012])
  const eyeL = egg([0.03, 0.012, 0.07], [0.0145, 0.0085, 0.011]), eyeR = egg([-0.03, 0.012, 0.07], [0.0145, 0.0085, 0.011])
  const neck = rod([0, -0.21, -0.02], [0, -0.05, -0.015], 0.056, 0.05), ears = [-1, 1].map((s) => egg([s * 0.078, 0.0, -0.01], [0.011, 0.03, 0.018]))
  return (x, y, z) => {
    let d = smin(skull(x, y, z), jaw(x, y, z), 0.04)
    d = smin(d, chin(x, y, z), 0.03)
    // eye sockets
    d = smax(d, -egg0(abs(x) - 0.031, y - 0.012, z - 0.093, 0.021, 0.0125, 0.02), 0.012)
    d = smin(d, smin(nose(x, y, z), brow(x, y, z), 0.014), 0.014)
    d = smin(d, lips(x, y, z), 0.006)
    d = max(d, -egg0(x, y + 0.055, z - 0.099, 0.021, 0.0016, 0.012))
    d = min(d, eyeL(x, y, z), eyeR(x, y, z))
    d = min(d, ears[0](x, y, z), ears[1](x, y, z))
    if (beard) {
      const c = 0.006 * sin(x * 190 + sin(y * 90) * 1.5) * sin(y * 150 + x * 60)
      d = smin(d, egg0(x, y + 0.092, z - 0.05, 0.05, 0.055 * beard, 0.042) + c, 0.02)
    }
    if (hair && !helmet) {
      const a = atan2(x, z), q = 0.0085 * sin(a * 13 + sin(y * 60) * 1.4) * sin(y * 95 + a * 3)
      const cap = egg0(x, y - 0.045, z + 0.022, 0.092, 0.099, 0.108) + q
      // hairline over the brow, cut away from the face
      const face = 0.0 + (z - 0.045) * 0.8 - (y - 0.075) * 0.9 + abs(x) * -0.35
      d = smin(d, smax(cap, face, 0.012), 0.008)
    }
    if (helmet) d = min(d, smax(egg0(x, y - 0.05, z + 0.015, 0.098, 0.105, 0.115), max(z * 0.6 - y + 0.045 - 0.01, -y - 0.03), 0.01), rodTo(x, y, z, 0, 0.14, 0.06, 0, 0.13, -0.11, 0.02))
    if (wreath) {
      const r = hypot(x * 1.12, z + 0.015), a = atan2(x, z + 0.015)
      d = min(d, hypot(r - 0.1, (y - 0.075 - z * 0.12) * 0.75) - 0.012 - 0.008 * abs(sin(a * 15)))
    }
    if (veil) d = smin(d, smax(egg0(x, y - 0.02, z + 0.03, 0.115, 0.135, 0.125), z - 0.03 - y * 0.15, 0.02), 0.01)
    if (rays) {
      // seven rays of the sun's crown
      const r = hypot(x, y - 0.03), a = atan2(x, y - 0.03)
      if (abs(a) < 1.6) {
        const w = ((a / 0.49 + 0.5) % 1 + 1) % 1 - 0.5
        d = min(d, max(abs(w) * 0.49 * r - 0.0125 * clamp((0.36 - r) / 0.24, 0, 1), abs(z + 0.02) - 0.009, r - 0.36, 0.07 - r))
      }
      d = min(d, hypot(hypot(x, (y - 0.03) * 0.98) - 0.108, z + 0.02) - 0.013)
    }
    return smin(d, neck(x, y, z), 0.025)
  }
}
const egg0 = (x, y, z, a, b, c) => {
  const p = x / a, q = y / b, r = z / c, k = hypot(p, q, r), g = hypot(p / a, q / b, r / c)
  return k < 1e-6 ? -min(a, b, c) : (k * (k - 1)) / g
}
const rodTo = (x, y, z, ax, ay, az, bx, by, bz, r) => rod([ax, ay, az], [bx, by, bz], r)(x, y, z)

/**
 * Standing figure. dress: 'nude' | 'toga' | 'chiton' | 'cuirass' | 'robe'. arms: [right, left] each { elbow, hand } in body coordinates.
 */
export function figure({ dress = 'toga', right = {}, left = {}, head: h = {}, turn = 0.2, seed = 0, cloak = dress === 'cuirass', globe = 0, wings = false } = {}) {
  const RE = right.elbow ?? [-0.27, 1.18, 0.02], RH = right.hand ?? [-0.24, 0.98, 0.17], LE = left.elbow ?? [0.27, 1.17, 0.02], LH = left.hand ?? [0.2, 1.04, 0.22]
  const flesh = join(0.05,
    egg([0, 1.31, 0.0], [0.172, 0.19, 0.118]), egg([0, 1.1, 0.0], [0.142, 0.18, 0.1]), egg([0, 0.95, -0.005], [0.166, 0.125, 0.12]),
    egg([-0.075, 1.36, 0.075], [0.085, 0.06, 0.05]), egg([0.075, 1.36, 0.075], [0.085, 0.06, 0.05]),
    rod([-0.1, 1.47, -0.01], [-0.185, 1.44, 0], 0.055, 0.062), rod([0.1, 1.47, -0.01], [0.185, 1.44, 0], 0.055, 0.062))
  const legs = join(0.04,
    rod([-0.095, 0.93, 0], [-0.105, 0.5, 0.02], 0.09, 0.056), rod([-0.105, 0.5, 0.02], [-0.1, 0.09, -0.01], 0.056, 0.036), egg([-0.105, 0.36, -0.02], [0.054, 0.12, 0.054]),
    rod([0.095, 0.93, 0], [0.135, 0.52, 0.09], 0.088, 0.055), rod([0.135, 0.52, 0.09], [0.175, 0.1, -0.05], 0.055, 0.035), egg([0.15, 0.38, 0.015], [0.052, 0.12, 0.053]),
    rod([-0.1, 0.045, -0.03], [-0.125, 0.03, 0.14], 0.036, 0.028), rod([0.175, 0.06, -0.08], [0.215, 0.03, 0.08], 0.036, 0.028))
  const arms = join(0.03,
    rod([-0.2, 1.44, 0], RE, 0.055, 0.041), rod(RE, RH, 0.042, 0.028), egg(RH, [0.034, 0.045, 0.034]),
    rod([0.2, 1.44, 0], LE, 0.055, 0.041), rod(LE, LH, 0.042, 0.028), egg(LH, [0.034, 0.045, 0.034]))
  const H = head(h), ct = cos(turn), st = sin(turn)
  const ph = seed * 1.7
  // Long garment around the legs: an oval tube that widens to the hem, pushed out by the bent knee.
  const skirt = (x, y, z, hem, waist, n, flare) => {
    const t = clamp((waist - y) / (waist - hem), 0, 1)
    const cx = 0.025 * t, cz = 0.02 * sin(t * PI)
    const a = atan2(x - cx, z - cz)
    const R = lerp(0.155, 0.2 + flare, pow(t, 0.8)), Z = lerp(0.115, 0.165 + flare, pow(t, 0.75))
    const knee = 0.035 * Math.exp(-((x - 0.13) ** 2 + (y - 0.53) ** 2 * 0.6) / 0.012) * (z > 0 ? 1 : 0)
    const r = hypot((x - cx) / R, (z - cz) / Z)
    const k = lerp(0.3, 1, t)
    const f = (0.024 * ridge(a * n * 0.5 + sin(y * 4 + ph) * 0.5 + ph) + 0.012 * ridge(a * n * 1.1 + y * 5 + ph)) * k
    const d = (r - 1) * min(R, Z) * 0.92 - f - knee
    return smax(smax(d, y - waist, 0.03), hem - y + 0.012 * sin(a * n), 0.012)
  }
  const mantle = join(0.05,
    rod([-0.13, 0.98, 0.09], [0.04, 1.14, 0.135], 0.05, 0.05), rod([0.04, 1.14, 0.135], [0.17, 1.4, 0.07], 0.05, 0.055), rod([0.17, 1.4, 0.07], [0.17, 1.42, -0.08], 0.055, 0.06),
    rod([0.17, 1.42, -0.08], [-0.02, 1.15, -0.13], 0.055, 0.05), rod([-0.02, 1.15, -0.13], [-0.15, 0.98, -0.05], 0.05, 0.05), rod([-0.15, 0.98, -0.05], [-0.13, 0.98, 0.09], 0.05))
  const fall = LH // cloth hanging from the left forearm
  return (x, y, z) => {
    let d = 1e9
    const T = flesh(x, y, z)
    if (dress === 'nude') {
      d = smin(T, legs(x, y, z), 0.04)
      // abdomen and hip lines
      d += 0.006 * smooth(0.02, 0, abs(x)) * (z > 0 && y > 0.98 && y < 1.4 ? 1 : 0)
    } else if (dress === 'cuirass') {
      d = min(T - 0.018, legs(x, y, z))
      // pteryges: two rows of leather straps
      const a = atan2(x, z), r = hypot(x / 0.195, z / 0.155), strip = 0.012 * ridge(a * 11)
      d = min(d, max((r - 1 - clamp((1.0 - y) * 0.5, 0, 0.2)) * 0.15 - strip, y - 1.0, 0.68 - y))
      d = min(d, rodTo(x, y, z, -0.16, 1.03, 0.0, 0.16, 1.03, 0.0, 0.05) + 0.01)
      d = min(d, max(legs(x, y, z) - 0.012, y - 0.42)) // boots
    } else {
      const waist = dress === 'robe' ? 1.42 : 1.16
      const c = dress === 'robe' ? skirt(x, y, z, 0.05, waist, 9, 0.02) : skirt(x, y, z, 0.07, waist, 11, 0.005)
      const folds = 0.014 * ridge(x * 34 + y * 9 + z * 12 + ph) * smooth(1.5, 1.2, y)
      d = smin(min(T - 0.014 - folds, legs(x, y, z)), c, 0.03)
      if (dress === 'toga' || dress === 'robe') {
        const w = mantle(x, y, z), s = (x * 0.55 - y * 0.83) * 62
        d = smin(d, w - 0.016 * ridge(s + z * 20 + ph), 0.02)
        // apron of cloth from the hip to the left arm
        const e = hypot(x * 0.9, z * 1.18) - lerp(0.225, 0.2, clamp((y - 0.5) / 0.6, 0, 1)) - 0.02 * ridge((y * 0.75 + x * 0.65 + (z < 0 ? -0.2 : 0)) * 26 + ph)
        d = smin(d, max(e, 0.42 + x * -0.55 - y, y - 1.2 - x * 0.75), 0.02)
      } else {
        // girdle and overfold of a woman's dress
        const a = atan2(x, z)
        d = smin(d, max(hypot(x / 0.195, z / 0.15) * 0.15 - 0.158 - 0.012 * ridge(a * 9 + ph), y - 1.2, 0.9 + 0.02 * sin(a * 7) - y), 0.02)
        d = smin(d, egg0(abs(x) - 0.07, y - 1.35, z - 0.09, 0.062, 0.062, 0.055) - 0.008 * ridge(x * 40 + y * 18), 0.03)
      }
      if (dress !== 'chiton') {
        const q = max(abs(x - fall[0] - 0.03) - 0.05 - 0.02 * sin(y * 7), abs(z - fall[2] + 0.06) - 0.09, y - fall[1] - 0.02, fall[1] - 0.62 - y) - 0.014 * ridge(z * 52 + ph)
        d = smin(d, q, 0.03)
      }
    }
    d = smin(d, arms(x, y, z) - (dress === 'toga' || dress === 'robe' ? 0.012 * smooth(1.12, 1.25, y) : 0), 0.025)
    if (cloak) {
      const a = 0.02 * ridge(x * 26 + ph) * smooth(1.45, 1.1, y)
      const s = block0(x, y - 0.95, z + 0.15 + (1.45 - y) * 0.07 + 0.35 * x * x, 0.2 + (1.45 - y) * 0.06, 0.5, 0.018) - a
      d = smin(d, s * 0.9, 0.03)
      d = smin(d, max(hypot(hypot(x, z) - 0.12, y - 1.46 + z * 0.2) - 0.035, 0) - 0.004, 0.02)
    }
    if (wings) d = min(d, wing(abs(x), y, z + 0.13 + abs(x) * 0.4))
    const hx = x * ct - z * st, hz = x * st + z * ct
    d = smin(d, H(hx, y - 1.665, hz - 0.012), 0.03)
    if (globe) d = min(d, hypot(x - LH[0], y - LH[1] - 0.04 - globe, z - LH[2] - 0.01) - globe)
    return d
  }
}
// One wing in its own plane: a bent fore edge from the shoulder and two rows of long feathers.
const feathers = []
for (let i = 0; i < 12; i++) {
  const t = i / 11, a = [lerp(0.1, 0.56, pow(t, 0.8)), 1.4 + 0.42 * sin(t * PI * 0.62)], L = lerp(0.42, 0.95, pow(t, 0.7)), q = lerp(-0.1, 0.42, t)
  feathers.push([a[0], a[1], a[0] + sin(q) * L, a[1] - cos(q) * L, 0.045, 0.004 * (i % 2)])
  feathers.push([a[0], a[1], a[0] + sin(q) * L * 0.5, a[1] - cos(q) * L * 0.5, 0.04, 0.016 + 0.004 * (i % 2)])
}
const wing = (x, y, z) => {
  let d = 1e9
  for (const [ax, ay, bx, by, r, lift] of feathers) {
    const px = x - ax, py = y - ay, ex = bx - ax, ey = by - ay, t = clamp((px * ex + py * ey) / (ex * ex + ey * ey), 0, 1)
    const w = hypot(px - ex * t, py - ey * t) - r
    d = min(d, max(w, abs(z - lift) - 0.013 - 0.008 * clamp(-w / r, 0, 1)))
  }
  return min(d, rodTo(x, y, z, 0.05, 1.36, 0.0, 0.34, 1.78, 0.0, 0.05), rodTo(x, y, z, 0.34, 1.78, 0.0, 0.58, 1.8, 0, 0.045))
}
const block0 = (x, y, z, a, b, c) => hypot(max(abs(x) - a, 0), max(abs(y) - b, 0), max(abs(z) - c, 0)) + min(max(abs(x) - a, abs(y) - b, abs(z) - c), 0) - 0.012

/** Horse, 1.65 m at the withers, walking towards +Z. lift: raised fore leg. */
export function horse({ lift = 1, rider = false } = {}) {
  const mirror = (f) => (x, y, z) => f(abs(x), y, z)
  const body = join(0.12,
    egg([0, 1.2, -0.05], [0.29, 0.32, 0.62]), egg([0, 1.25, 0.42], [0.25, 0.33, 0.3]), egg([0, 1.27, -0.55], [0.28, 0.31, 0.32]),
    rod([0, 1.36, 0.5], [0, 1.78, 0.78], 0.23, 0.15), rod([0, 1.78, 0.78], [0, 2.0, 0.88], 0.15, 0.12))
  const skull = join(0.045, rod([0, 2.02, 0.92], [0, 1.52, 1.22], 0.11, 0.068), egg([0, 1.84, 0.94], [0.082, 0.17, 0.13]), egg([0, 1.5, 1.24], [0.062, 0.07, 0.075]), rod([0, 1.76, 0.98], [0, 1.5, 1.17], 0.075, 0.045))
  const leg = (s, z, k) => {
    // hip, knee, fetlock, hoof
    const p = k
    return join(0.05, rod([s * 0.15, 1.12, z], p[0], 0.135, 0.068), rod(p[0], p[1], 0.066, 0.042), rod(p[1], p[2], 0.042, 0.04), rod(p[2], [p[2][0], p[2][1] - 0.07, p[2][2] + 0.03], 0.05, 0.065))
  }
  const legs = join(0.02,
    leg(-1, 0.45, [[-0.16, 0.66, 0.44], [-0.16, 0.2, 0.43], [-0.16, 0.1, 0.47]]),
    leg(1, 0.45, lift ? [[0.17, 0.82, 0.78], [0.17, 0.46, 0.66], [0.17, 0.4, 0.58]] : [[0.17, 0.66, 0.5], [0.17, 0.2, 0.5], [0.17, 0.1, 0.54]]),
    leg(-1, -0.58, [[-0.17, 0.68, -0.52], [-0.17, 0.24, -0.72], [-0.17, 0.1, -0.66]]),
    leg(1, -0.58, [[0.17, 0.68, -0.74], [0.17, 0.24, -0.98], [0.17, 0.1, -0.93]]))
  const tail = join(0.08, rod([0, 1.42, -0.84], [0, 1.2, -1.05], 0.07, 0.09), rod([0, 1.2, -1.05], [0.02, 0.72, -1.08], 0.09, 0.055))
  const ears = mirror(rod([0.055, 2.08, 0.87], [0.08, 2.24, 0.88], 0.036, 0.008))
  const man = rider ? join(0.05, egg([0, 1.98, -0.03], [0.17, 0.2, 0.12]), egg([0, 1.75, -0.05], [0.15, 0.18, 0.12]),
    mirror(join(0.04, rod([0.1, 1.6, -0.02], [0.33, 1.42, 0.24], 0.095, 0.065), rod([0.33, 1.42, 0.24], [0.36, 0.98, 0.1], 0.062, 0.042), rod([0.36, 0.95, 0.08], [0.37, 0.9, 0.26], 0.042, 0.032))),
    rod([-0.1, 2.12, -0.03], [-0.2, 2.1, -0.02], 0.06), rod([0.1, 2.12, -0.03], [0.2, 2.1, -0.02], 0.06),
    // the right hand points east, the left holds the globe
    rod([-0.21, 2.1, -0.02], [-0.42, 2.12, 0.2], 0.055, 0.042), rod([-0.42, 2.12, 0.2], [-0.5, 2.32, 0.46], 0.042, 0.028), egg([-0.51, 2.36, 0.5], [0.03, 0.06, 0.035]),
    rod([0.21, 2.1, -0.02], [0.33, 1.87, 0.05], 0.055, 0.042), rod([0.33, 1.87, 0.05], [0.3, 1.86, 0.32], 0.042, 0.028)) : null
  const face = rider ? head({ hair: 1, wreath: true }) : null
  return (x, y, z) => {
    let d = smin(body(x, y, z), skull(x, y, z), 0.07)
    // jaw, eyes and nostrils
    d = smax(d, -egg0(abs(x) - 0.045, y - 1.525, z - 1.31, 0.018, 0.022, 0.03), 0.012)
    d = max(d, -egg0(x, y - 1.475, z - 1.285, 0.07, 0.007, 0.07))
    d = smin(d, egg0(abs(x) - 0.095, y - 1.9, z - 1.03, 0.022, 0.028, 0.034), 0.012)
    d = smin(d, legs(x, y, z), 0.05)
    // mane: upright locks along the crest
    const t = clamp((y - 1.42) / 0.68, 0, 1), mz = lerp(0.3, 0.76, t)
    d = smin(d, max(abs(x) - 0.032 - 0.01 * ridge(y * 42), abs(z - mz + 0.08) - 0.13 - 0.02 * ridge(y * 42), y - 2.12, 1.4 - y), 0.03)
    d = smin(d, tail(x, y, z) - 0.018 * ridge(x * 34 + y * 7) , 0.04)
    d = min(d, ears(x, y, z))
    if (rider) {
      d = min(d, man(x, y, z) - 0.008 * ridge(y * 30 + x * 18) * (y > 1.6 ? 1 : 0))
      d = smin(d, face(x * 0.95, y - 2.36, z + 0.0), 0.03)
      // saddle cloth and cloak over the horse's back
      d = min(d, max(egg([0, 1.2, -0.08], [0.315, 0.345, 0.66])(x, y, z) - 0.01 * ridge(z * 20), 1.0 - y, abs(z + 0.08) - 0.36))
      const c = max(abs(z + 0.17 + (2.1 - y) * 0.42) - 0.045, abs(x) - 0.2 - (2.1 - y) * 0.22, 1.35 - y, y - 2.14) - 0.02 * ridge(x * 30)
      d = smin(d, c * 0.85, 0.04)
      d = min(d, hypot(x - 0.3, y - 2.0, z - 0.36) - 0.11, max(abs(x - 0.3) - 0.012, abs(y - 2.17) - 0.07, abs(z - 0.36) - 0.012), max(abs(x - 0.3) - 0.045, abs(y - 2.18) - 0.012, abs(z - 0.36) - 0.012))
    }
    return d
  }
}
/** Lion sitting or standing, about 1.1 m high, facing +Z. */
export function lion({ sit = true } = {}) {
  const b = sit
    ? join(0.1, egg([0, 0.38, -0.3], [0.23, 0.33, 0.33]), egg([0, 0.62, 0.0], [0.2, 0.32, 0.22]), rod([-0.12, 0.6, 0.12], [-0.13, 0.08, 0.2], 0.1, 0.06), rod([0.12, 0.6, 0.12], [0.13, 0.08, 0.2], 0.1, 0.06),
      egg([-0.13, 0.05, 0.27], [0.07, 0.055, 0.11]), egg([0.13, 0.05, 0.27], [0.07, 0.055, 0.11]), egg([-0.2, 0.2, -0.2], [0.1, 0.19, 0.24]), egg([0.2, 0.2, -0.2], [0.1, 0.19, 0.24]), rod([0.05, 0.06, -0.55], [0.34, 0.05, -0.2], 0.035, 0.04))
    : join(0.1, egg([0, 0.62, -0.1], [0.2, 0.22, 0.5]), egg([0, 0.68, 0.32], [0.2, 0.26, 0.22]), ...[[-0.12, 0.42], [0.12, 0.36], [-0.12, -0.45], [0.12, -0.52]].flatMap(([x, z]) => [rod([x, 0.6, z], [x, 0.08, z + 0.02], 0.09, 0.055), egg([x, 0.05, z + 0.07], [0.065, 0.05, 0.1])]), rod([0, 0.7, -0.58], [0, 0.3, -0.8], 0.035, 0.045))
  const oz = sit ? 0.12 : 0.55, oy = sit ? 0.98 : 0.95
  return (x, y, z) => {
    let d = b(x, y, z)
    const Y = y - oy, Z = z - oz, a = atan2(x, Y)
    const mane = egg0(x, Y + 0.09, Z + 0.09, 0.225, 0.28, 0.19) - 0.022 * ridge(a * 8 + sin(Z * 26) * 0.7) - 0.01 * ridge(Z * 40 + a * 3)
    d = smin(d, mane, 0.05)
    let f = smin(egg0(x, Y, Z, 0.125, 0.135, 0.13), egg0(x, Y + 0.05, Z - 0.13, 0.075, 0.065, 0.1), 0.05)
    f = smin(f, rodTo(x, Y, Z, 0, 0.05, 0.1, 0, -0.015, 0.215, 0.028), 0.02)
    f = smax(f, -egg0(abs(x) - 0.055, Y - 0.035, Z - 0.13, 0.02, 0.013, 0.02), 0.01)
    f = max(f, -egg0(x, Y + 0.075, Z - 0.2, 0.055, 0.012 + 0.012, 0.06))
    d = min(d, f, egg0(abs(x) - 0.1, Y - 0.12, Z + 0.02, 0.035, 0.04, 0.02))
    return d
  }
}
/** Colossal ox head, muzzle towards +Z, about 1 m wide at the horns (scale it up). */
export function oxHead() {
  const skull = join(0.1, egg([0, 0, 0], [0.24, 0.25, 0.27]), rod([0, -0.05, 0.12], [0, -0.3, 0.52], 0.19, 0.125), egg([0, -0.34, 0.6], [0.15, 0.115, 0.12]), rod([0, 0.05, -0.1], [0, -0.05, -0.6], 0.27, 0.34), rod([0, -0.2, -0.2], [0, -0.45, -0.5], 0.14, 0.2))
  const horn = join(0.03, rod([0.17, 0.2, -0.02], [0.4, 0.27, 0], 0.075, 0.06), rod([0.4, 0.27, 0], [0.55, 0.42, 0.06], 0.06, 0.042), rod([0.55, 0.42, 0.06], [0.56, 0.62, 0.12], 0.042, 0.012))
  const ear = join(0.03, rod([0.2, 0.08, -0.06], [0.42, 0.03, -0.1], 0.05, 0.075), rod([0.42, 0.03, -0.1], [0.52, -0.01, -0.09], 0.07, 0.02))
  return (x, y, z) => {
    const s = abs(x)
    let d = skull(x, y, z)
    d = smin(d, egg0(x, y - 0.2, z - 0.05, 0.15, 0.09, 0.13) - 0.022 * ridge(x * 34 + sin(y * 30)) * ridge(z * 26 + 1), 0.04)
    d = smin(d, smin(horn(s, y, z), ear(s, y, z), 0.02), 0.04)
    d = smin(d, egg0(s - 0.185, y + 0.02, z - 0.2, 0.045, 0.05, 0.07), 0.03)
    d = smax(d, -egg0(s - 0.075, y + 0.31, z - 0.72, 0.028, 0.022, 0.05), 0.015)
    d = max(d, -egg0(x, y + 0.4, z - 0.62, 0.12, 0.008, 0.14))
    // dewlap folds of the neck
    if (z < -0.12) d -= 0.014 * ridge(z * 26 + y * 6)
    return max(d, -z - 0.72)
  }
}
/** Medusa mask as a column base: a rough block 1.2 × 1.0 × 1.1 m with the face on +Z (chin down before you turn it). */
export function medusa() {
  const face = join(0.08, egg([0, 0.02, 0.28], [0.29, 0.37, 0.27]), egg([0, -0.2, 0.33], [0.21, 0.19, 0.22]), egg([-0.15, -0.05, 0.45], [0.11, 0.1, 0.08]), egg([0.15, -0.05, 0.45], [0.11, 0.1, 0.08]), egg([0, -0.33, 0.47], [0.085, 0.06, 0.055]))
  const nose = rod([0, 0.1, 0.53], [0, -0.08, 0.615], 0.03, 0.047), core = block([0, 0, -0.12], [0.56, 0.47, 0.42], 0.09)
  // two snakes knotted under the chin and coils of hair around the face
  const locks = []
  for (let i = 0; i < 17; i++) {
    const a = -2.35 + (4.7 * i) / 16, r0 = 0.33, r1 = 0.6
    const p = (r, w, z) => [sin(a + w) * r * 0.92, cos(a + w) * r * 0.9 + 0.01, z]
    locks.push(join(0.02, rod(p(r0, 0, 0.34), p(0.45, 0.16, 0.38), 0.05, 0.055), rod(p(0.45, 0.16, 0.38), p(0.54, -0.05, 0.27), 0.055, 0.05), rod(p(0.54, -0.05, 0.27), p(r1, 0.1, 0.1), 0.05, 0.045)))
  }
  const hair = join(0.015, ...locks), snake = join(0.03, rod([-0.3, -0.36, 0.3], [0.07, -0.46, 0.42], 0.045, 0.045), rod([0.3, -0.36, 0.3], [-0.07, -0.46, 0.42], 0.045, 0.045))
  return (x, y, z) => {
    let d = face(x, y, z)
    d = smin(d, smin(nose(x, y, z), rodTo(abs(x), y, z, 0.02, 0.13, 0.53, 0.17, 0.12, 0.47, 0.022), 0.03), 0.035)
    d = smax(d, -egg0(abs(x) - 0.12, y - 0.06, z - 0.555, 0.075, 0.042, 0.06), 0.03)
    d = min(d, smin(egg0(abs(x) - 0.12, y - 0.058, z - 0.465, 0.056, 0.032, 0.045), 1, 0.01))
    d = smin(d, egg0(x, y + 0.205, z - 0.545, 0.085, 0.022, 0.035), 0.012)
    d = smin(d, egg0(x, y + 0.245, z - 0.535, 0.066, 0.022, 0.035), 0.012)
    d = max(d, -egg0(x, y + 0.224, z - 0.565, 0.075, 0.005, 0.03))
    d = smin(d, min(hair(x, y, z), snake(x, y, z)) - 0.007 * ridge((x + y) * 70 + z * 40), 0.02)
    return smin(d, core(x, y, z) + 0.012 * sin(x * 17 + y * 9) * sin(z * 15 + y * 7), 0.05)
  }
}
/** Hand gripping a round shaft (axis +Y at the origin, radius r): palm behind, four fingers curling round to +X. About 0.4 r-units large. */
export function grip(r, size = 0.5) {
  const parts = [rod([-r * 0.75, -size * 1.25, -r * 0.95], [-r * 0.72, -size * 0.2, -r * 0.86], size * 0.33, size * 0.27)]
  const ring = (y, a0, a1, q, rad) => {
    const p = []
    for (let i = 0; i <= 5; i++) {
      const a = lerp(a0, a1, i / 5)
      p.push([(r + rad * 0.55) * sin(a), y + q * (i / 5), (r + rad * 0.55) * cos(a)])
    }
    for (let i = 0; i < 5; i++) parts.push(rod(p[i], p[i + 1], rad * (1 - i * 0.05), rad * (0.97 - i * 0.05)))
  }
  for (let k = 0; k < 4; k++) ring(size * (-0.28 + 0.24 * k), PI * 1.2, PI * (1.98 + (k === 1 || k === 2 ? 0.07 : 0)), 0.02, size * 0.115)
  ring(-size * 0.32, PI * 1.18, PI * 0.72, size * 0.32, size * 0.13)
  const palm = egg([-r * 0.72, 0, -r * 0.85], [size * 0.4, size * 0.62, size * 0.26])
  return join(size * 0.09, palm, ...parts)
}

/** Registers a sculpture as an instanced prototype with four levels. cell is the finest mesh size in metres (for a 1.8 m figure). */
export function statue(m, name, f, { lo = [-0.7, -0.02, -0.55], hi = [0.7, 1.95, 0.6], cell = 0.02, mat = M.bronze, tint = 0xffffff, reach = [16, 45, 130], scale = 1, headBox = null, base = null, shadow = 2 } = {}) {
  const level = (c, eps) => (g) => {
    g.use(mat, tint)
    g.at(0, 0, 0, 0, () => sculpt(g, f, lo, hi, c, { eps }), { scale })
    base?.(g, c)
  }
  return m.proto(name, [
    { far: reach[0], build: level(cell, 0.004) },
    { far: reach[1], build: level(cell * 2, 0.012) },
    { far: reach[2], build: level(cell * 4, 0.03) },
    { build: level(cell * 8, 0.06) },
  ], { shadow })
}
/** Spear with a leaf blade standing beside a figure, for statue({ base }). */
export const spear = (x, z, h, r = 0.013) => (g) => g.tube([[x, 0.01, z], [x, h, z]], r, { seg: 6 }).lathe([[r, 0], [0.034, 0.08], [0.022, 0.16], [0.001, 0.32]], { x, y: h, z, seg: 6 })
/** Moulded statue pedestal, standing on y = 0. */
export function pedestal(g, w, h, d = w, { mat = M.marble, tint = 0xf0eadd, panel = true } = {}) {
  g.use(mat, tint)
  g.box(0, 0, 0, w * 1.34, h * 0.1, d * 1.34, { bevel: 0.015 })
  g.box(0, h * 0.1, 0, w * 1.2, h * 0.07, d * 1.2, { bevel: 0.02 })
  g.box(0, h * 0.17, 0, w, h * 0.66, d, { bevel: 0.012 })
  if (panel) for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
    const L = (k % 2 ? d : w), D = (k % 2 ? w : d) / 2
    for (const [x, y, a, b] of [[0, h * 0.23, L * 0.8, 0.03], [0, h * 0.74, L * 0.8, 0.03], [-L * 0.385, h * 0.23, 0.03, h * 0.54], [L * 0.385, h * 0.23, 0.03, h * 0.54]]) g.box(x, y, D, a, b, 0.03, { bevel: 0.006 })
  })
  g.box(0, h * 0.83, 0, w * 1.12, h * 0.05, d * 1.12, { bevel: 0.015 })
  g.box(0, h * 0.88, 0, w * 1.28, h * 0.06, d * 1.28, { bevel: 0.02 })
  g.box(0, h * 0.94, 0, w * 1.18, h * 0.06, d * 1.18, { bevel: 0.012 })
  return g
}
