// Columns with cheap distant levels, vaults, small furniture. Shared by the forums, the Mese and the cisterns.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, clamp, cos, floor, hypot, lerp, max, min, pow, random, round, sin, smooth, sqrt } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as C from '../../kit/columns.js'

/**
 * Column proto with four levels. only: 'shaft' or 'stone' (base and capital), to share capitals between shafts of different marbles. Like P.column, plus:
 * zones: [[y, material, tint]…] bands of the shaft from the foot up (y = upper limit as a fraction of the shaft),
 * cuts(level): heights of extra rings on the shaft, paint(g, from, level): colours the finished vertices again (stains),
 * pattern(g, r, y0, h, level): draws the shaft itself (give its `taper` as well: 1 - taper is the radius at the top, in r), foot(g, level): draws something else instead of the base (height `base`).
 */
export function column(m, name, { h, r, shaft = M.marble, tint = 0xffffff, kind = 'corinthian', stone = M.marble, stoneTint = 0xf2ede2, cap = r * (kind === 'ionic' ? 1.5 : 2.5), base = r * 1.05, impost = 0, pedestal = 0,
  reach = [13, 42, 150], last = 1e9, shadow = 2, solid = 'cylinder', zones = null, pattern = null, foot = null, ao = 1, interior = false, taper = 0.14, solidScale = 0.8, flutes = 0, only = null, cuts = null, paint = null } = {}) {
  const build = (level) => (g) => {
    const from = g.b.pos.length / 3
    draw(level)(g)
    paint?.(g, from, level)
  }
  const draw = (level) => (g) => {
    const seg = [32, 14, 8, 4][level], y0 = pedestal + base, sh = h - y0 - cap - impost
    const start = level === 3 ? PI / 4 : 0
    g.use(stone, stoneTint, 1, ao)
    if (only === 'shaft') {} else if (pedestal) {
      if (level < 2) {
        const w = r * 2.7, p = pedestal
        g.box(0, 0, 0, w * 1.24, p * 0.14, w * 1.24, { bevel: level ? 0 : 0.015 }).box(0, p * 0.14, 0, w, p * 0.72, w, { bevel: level ? 0 : 0.012 }).box(0, p * 0.86, 0, w * 1.22, p * 0.14, w * 1.22, { bevel: level ? 0 : 0.015 })
      } else g.box(0, 0, 0, r * 2.9, pedestal, r * 2.9, { skip: 'bottom top' })
    }
    if (only === 'shaft') {} else if (foot) g.at(0, pedestal, 0, () => foot(g, level))
    else g.at(0, pedestal, 0, () => C.base(g, r, base, level, { seg: max(6, seg) }))
    // shaft
    const rad = (t) => r * (1 - taper * pow(t, 1.8))
    const list = zones ?? [[1, shaft, tint]]
    if (only === 'stone') {} else if (pattern) {
      pattern(g, r, y0, sh, level)
      const y = y0 + sh, n = r * (1 - taper) * 1.02 // ring under the capital, closing the top of the shaft
      if (level < 2) g.use(stone, stoneTint, 1, ao).lathe([[n * 0.7, y - r * 0.16], [n, y - r * 0.16], [n * 1.06, y - r * 0.12], [n * 1.06, y - r * 0.05], [n, y], [n * 0.5, y]], { seg })
    }
    else {
      let t0 = 0
      for (const [t1, mat, c] of list) {
        g.use(mat, c, 1, ao)
        // One band of the shaft, or all of it: foot and neck only where the shaft begins and ends.
        const a = y0 + sh * t0, b = y0 + sh * t1, first = t0 === 0, end = t1 === 1, k = level > 1 ? 1 : max(1, round((level ? 3 : 10) * (t1 - t0)))
        const whole = C.shaft(r, y0, y0 + sh, level, { taper, n: 1 }), lo = first ? (level ? y0 : y0 + r * 0.26) : a, hi = end ? (level ? y0 + sh : y0 + sh - r * 0.34) : b
        const rings = Array.from({ length: k + 1 }, (_, i) => lerp(lo, hi, i / k)), more = cuts?.(level) ?? []
        const body = [...rings.filter((y) => !more.some((c) => abs(c - y) < 0.02) || y === lo || y === hi), ...more.filter((y) => y > lo + 0.02 && y < hi - 0.02)].sort((p, q) => p - q).map((y) => [rad((y - y0) / sh), y])
        const below = first ? whole.filter(([, y]) => y < lo - 1e-6 || (level && y === y0)).slice(0, level ? 1 : undefined) : [], above = end ? (level ? whole.slice(-1) : whole.filter(([, y]) => y > hi + 1e-6)) : []
        if (flutes && !level) {
          if (first) g.lathe([...below, body[0]], { seg, crease: 0.9, start })
          if (end) g.lathe([body.at(-1), ...above], { seg, crease: 0.9, start })
          g.surf(flutes * 6, 8, (u, v) => C.ringPoint(u, C.fluted(u, rad((lerp(lo, hi, v) - y0) / sh), flutes), lerp(lo, hi, v)))
        } else g.lathe([...below, ...body, ...above], { seg, crease: 0.9, start })
        t0 = t1
      }
    }
    if (only === 'shaft') return
    const c = r * (1 - taper) * (pattern ? 0.96 : 1.02)
    const low = kind === 'ionic' && impost ? min(cap, r * 0.95) : cap, top = h - y0 - sh - low // only one block over an ionic cushion
    g.at(0, y0 + sh, 0, () => P.capital(g, c, low, kind, stone, level))
    if (impost) g.at(0, h - top, 0, () => P.imposed(g.use(stone, stoneTint, 1, ao), r, top, level, kind === 'cistern' || impost < r * 0.3))
  }
  return m.proto(name, [{ far: reach[0], build: build(0) }, { far: reach[1], build: build(1) }, { far: reach[2], build: build(2) }, { far: last, build: build(3) }], { shadow, solid, solidScale, interior })
}

/** Peacock-eye pattern of the club columns of the Forum Tauri and of the "tears" column in the cistern: drops in quincunx, points up. */
export const peacock = (rows, cols, depth = 0.06, { mat = M.marble, tint = 0xf2ede2, taper = 0.06, ao = 1 } = {}) => (g, r, y0, h, level) => {
  g.use(mat, tint, 1, ao)
  if (level > 1) return g.lathe([[r, y0], [r * (1 - taper), y0 + h]], { seg: level === 3 ? 6 : 10 })
  const nu = cols * (level ? 7 : 12), nv = rows * (level ? 6 : 12)
  g.surf(nu, nv, (u, v) => {
    const row = v * rows, i = floor(min(row, rows - 1e-6)), f = row - i
    const a = ((u * cols + (i % 2) * 0.5) % 1) - 0.5, y = f - 0.36
    // an eye: drop with a round foot and a pointed head; rim, hollow, and a smaller drop inside
    const drop = (k) => { const R = 0.36 * k, t = y / (0.6 * k); return y < 0 ? hypot(a, y) - R : abs(a) - R * sqrt(max(0, 1 - t)) * (1 - 0.35 * max(0, t)) + max(0, t - 1) * 0.6 }
    const d = drop(1), q = drop(0.52)
    const e = 0.9 * Math.exp(-((d / 0.055) ** 2)) + 0.6 * smooth(0.03, -0.1, q) - 0.25 * smooth(0, -0.08, d) * smooth(-0.02, 0.05, q)
    const R = r * (1 - taper * v) * (1 + depth * e)
    return [R * sin(u * TAU), y0 + h * v, R * cos(u * TAU)]
  })
}

/**
 * Groin vault bay with brick courses parallel to the springing, its extrados and an optional square light well at the crown (half-size q as a fraction).
 */
export function vault(g, w, d, rise, { seg = 6, mat = M.brick, tint = 0xffffff, ao = 0.8, well = 0, top = 0.4, rib = 0 } = {}) {
  const H = (t) => rise * sqrt(max(0, 1 - t * t)), arc = (t) => Math.asin(clamp(t, -1, 1))
  g.use(mat, tint, 1, ao)
  const web = (along) => {
    for (const s of [-1, 1])
      g.surf(seg * 2, seg, (u, v) => {
        const q = lerp(well, 1, v), a = lerp(-1, 1, u) * q
        return along ? [(a * w) / 2, H(a), (s * q * d) / 2] : [(s * q * w) / 2, H(a), (a * d) / 2]
      }, { flip: along ? s < 0 : s > 0, uv: (u, v) => {
        const q = lerp(well, 1, v), a = lerp(-1, 1, u) * q
        return along ? [(s * q * d) / 2, arc(a) * (w / 2)] : [(s * q * w) / 2, arc(a) * (d / 2)]
      } })
  }
  web(true)
  web(false)
  g.use(M.rubble, 0xffffff, 0.8)
  const Y = rise + top, W = w / 2, D = d / 2
  if (!well) return g.quad([-W, Y, D], [W, Y, D], [W, Y, -D], [-W, Y, -D])
  const a = W * well, b = D * well
  g.shape([[-W, -D], [W, -D], [W, D], [-W, D]], [[[-a, -b], [a, -b], [a, b], [-a, b]]], (x, y) => [x, Y, -y])
  return g
}

/** Hewn beam from a to b ([x,y,z], y = underside), width w, height h, grain running along it. skip: 'top', 'ends'. */
export function beam(g, a, b, w, h, { skip = '', bevel = 0 } = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), e = min(bevel, w / 3, h / 3), k = g.rand() * 9
  const X = d.map((q) => q / l), n = hypot(X[0], X[2]) || 1, Z = [X[2] / n, 0, -X[0] / n]
  const P = (t, y, z) => [0, 1, 2].map((i) => a[i] + X[i] * t + (i === 1 ? y : 0) + Z[i] * z)
  // section, counter-clockwise when looking against the direction of the beam
  const W = w / 2, s = e ? [[-W + e, 0], [W - e, 0], [W, e], [W, h - e], [W - e, h], [-W + e, h], [-W, h - e], [-W, e]] : [[-W, 0], [W, 0], [W, h], [-W, h]]
  let v = 0
  for (let i = 0; i < s.length; i++) {
    const p = s[i], q = s[(i + 1) % s.length], c = hypot(q[0] - p[0], q[1] - p[1])
    const isTop = p[1] > h - 1e-6 && q[1] > h - 1e-6
    if (!(isTop && skip.includes('top'))) g.quad(P(0, p[1], p[0]), P(0, q[1], q[0]), P(l, q[1], q[0]), P(l, p[1], p[0]), [[v, k], [v + c, k], [v + c, k + l], [v, k + l]])
    v += c
  }
  if (!skip.includes('ends')) {
    g.poly(s.map(([z, y]) => P(l, y, z)))
    g.poly([...s].reverse().map(([z, y]) => P(0, y, z)))
  }
  return g
}
/** Weathered board deck between x = 0 and len, width w, top at y = 0: planks lie across the walk. */
export function deck(g, len, w, rand, level = 0, { ao = 1 } = {}) {
  if (level) return g.use(M.planks, 0xa89078, 0.8, ao).box(len / 2, -0.05, 0, len, 0.05, w)
  let x = 0
  while (x < len - 0.03) {
    const b = min(rand.range(0.17, 0.27), len - x), e = rand.range(-0.04, 0.04)
    g.use(M.planks, 0xffffff, rand.range(0.55, 0.85), ao)
    g.at(x + b / 2, rand.range(-0.006, 0.006), e, rand.range(-0.012, 0.012), () => g.frame([0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0], () => g.box(0, -0.045, 0, w + rand.range(-0.03, 0.05), 0.045, b - 0.012, { bevel: 0.006 })))
    x += b
  }
  return g
}
/** Small clay or bronze oil lamp on a wall bracket: origin at the wall, reaching out along +Z. */
export function bracketLamp(m, name) {
  const build = (level) => (g) => {
    g.use(M.iron, 0x8a7a68).tube([[0, 0, 0], [0, 0.03, 0.16], [0, 0.12, 0.27], [0, 0.1, 0.34]], 0.011, { seg: level ? 4 : 7 })
    g.box(0, -0.09, 0.008, 0.07, 0.2, 0.016)
    g.tube([[0, 0.1, 0.34], [0, -0.03, 0.34]], 0.004, { seg: 4, caps: false })
    g.use(M.bronze, 0xc79a60).lathe([[0.01, -0.16], [0.045, -0.145], [0.062, -0.1], [0.058, -0.06], [0.05, -0.045]], { z: 0.34, seg: level ? 7 : 16 })
    g.use(M.flame, 0xffae52).lathe([[0, -0.055], [0.014, -0.03], [0.01, 0.0], [0, 0.045]], { z: 0.34, seg: 6 })
  }
  return m.proto(name, [{ far: 14, build: build(0) }, { far: 140, build: build(1) }], { shadow: false })
}

/** Tiled slope like g.tiles, over a plain surface: the courses tilt outwards, so at a grazing angle one would look between them. */
export function tiled(g, a, b, c, d, o = {}) {
  const under = ([x, y, z]) => [x, y - 0.012, z]
  if (o.relief !== 0) g.tiles(under(a), under(b), under(c), under(d), { relief: 0 })
  return g.tiles(a, b, c, d, o)
}
