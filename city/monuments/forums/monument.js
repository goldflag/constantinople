// Honorific columns, arches, fountains and paving for the public squares.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, clamp, cos, floor, hypot, lerp, max, min, random, round, sin, smooth, sqrt } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import * as S from './sculpt.js'
import { figure, relief } from './figures.js'
import { leaves } from './bronze.js'
import { blocks, faced } from '../walls/marble.js'

/** One object with levels of detail. lods = [[far, build(g)]…]. */
export function one(m, name, x, y, z, yaw, lods, { shadow = Math.min(1, lods.length - 1), scale = 1 } = {}) {
  m.proto(name, lods.map(([far, build]) => ({ far, build })), { shadow })
  return m.instance(name, x, y, z, yaw, { scale })
}
/** Square platform of n steps: width w at the bottom, tread `run`. Returns the width of its top. */
export function podium(g, w, n, rise, run, { mat = M.marble, tint = 0xeae0cf, level = 0, y = 0 } = {}) {
  g.use(mat, tint)
  for (let i = 0; i < n; i++) {
    const s = w - 2 * run * i
    if (level) { g.box(0, y + i * rise, 0, s, rise, s, { skip: 'bottom' }); continue }
    // each step from blocks, so that joints show
    const k = max(2, round(s / 1.9))
    for (let q = 0; q < 4; q++) g.at(0, 0, 0, (q * PI) / 2, () => {
      for (let j = 0; j < k; j++) g.use(mat, tint, 0.93 + 0.07 * g.rand()).box(-s / 2 + ((j + 0.5) * s) / k, y + i * rise + 0.004 * g.rand(), s / 2 - run * 0.75, s / k - 0.006, rise, run * 1.5, { bevel: 0.016, skip: 'bottom back' })
    })
    if (i === n - 1) g.use(mat, tint).quad([-s / 2 + run, y + n * rise - 0.004, s / 2 - run], [s / 2 - run, y + n * rise - 0.004, s / 2 - run], [s / 2 - run, y + n * rise - 0.004, -s / 2 + run], [-s / 2 + run, y + n * rise - 0.004, -s / 2 + run])
  }
  return w - 2 * run * (n - 1)
}
export const podiumCollider = (m, x, z, w, n, rise, run, y = 0, yaw = 0) => m.collide((g) => g.at(x, y, z, yaw, () => { for (let i = 0; i < n; i++) { const s = w - 2 * run * i; g.box(0, i * rise, 0, s, rise, s) } }))
/** Laurel wreath bound round a column of radius r. */
export function wreathRing(g, r, y, h, level = 0, mat = M.porphyry, tint = 0xffffff) {
  g.use(mat, tint)
  if (level > 1) return g.lathe([[r, -h / 2], [r + h * 0.4, 0], [r, h / 2]].map(([a, b]) => [a, b]), { y, seg: 12, crease: 2 })
  g.lathe([[r, -h / 2], [r + h * 0.3, -h * 0.32], [r + h * 0.4, 0], [r + h * 0.3, h * 0.32], [r, h / 2]], { y, seg: level ? 20 : 40, crease: 2 })
  if (level) return g
  // overlapping laurel leaves in three rows, tips to the front; a band over the knot
  const n = round((TAU * r) / (h * 0.42))
  for (let i = 0; i < n; i++) for (const row of [-1, 0, 1]) {
    const a = ((i + (row ? 0.5 : 0)) / n) * TAU, dir = sin(a) > 0 ? 1 : -1
    g.at((r + h * (row ? 0.33 : 0.42)) * sin(a), y + row * h * 0.27, (r + h * (row ? 0.33 : 0.42)) * cos(a), a, () => {
      const s = h * 0.42
      g.surf(4, 2, (u, v) => { const w = sin(PI * (0.08 + 0.84 * u)) * s * 0.3 * (v * 2 - 1); return [dir * (u - 0.35) * s * 1.7, w, s * 0.16 * (1 - (v * 2 - 1) ** 2) + s * 0.22 * u] }, { flip: dir < 0 })
    })
  }
  return g
}

// ------------------------------------------------------------------ triumphal arch
/**
 * Arch with passages along Z, centred on the origin. bays: [{ x, w, h }] (h = springing), W × T plan, h = height under the entablature,
 * columns: x positions of the free-standing columns on both faces (a proto name and its height), attic height.
 */
export function arch(m, id, x, y, z, yaw, { bays, W, T, h, ent = 1.5, attic = 3, columns = [], column = null, stand = 0.95, mat = M.marble, tint = 0xf0e8da, statues = null, carved = true, panels = ['cuirass', 'lady', 'chlamys', 'orator'] }) {
  const build = (level) => (g) => {
    const seg = [26, 12, 6][level], o = bays.map((b) => ({ x: b.x + W / 2, y: 0, w: b.w, h: b.h, arch: 1 }))
    g.use(mat, tint)
    const H = h + ent + attic, laid = (len, x, z, a, o, back) => g.at(x, 0, z, a, () => (back ? faced(g, len, 0, H, T, o, { L: level, back: false, seed: id.length + 3, seg, caps: false, mats: { reveal: [mat, tint, 0.96, 0.85] } }) : blocks(g, len, 0, H, { L: level, holes: o.map((q) => ({ ...q, x: len - q.x, y: q.y - 1, h: q.h + 1 })), seed: id.length + 5 + a })))
    if (mat === M.marble) {
      // Blocks on all four sides; the back of the wall is left out, because the second face lies there.
      laid(W, -W / 2, T / 2, 0, o, true)
      laid(W, W / 2, -T / 2, PI, o, false)
      laid(T, W / 2, T / 2, PI / 2, [], false)
      laid(T, -W / 2, -T / 2, -PI / 2, [], false)
      if (level < 2) for (const b of bays) for (const s of [-1, 1]) g.at(b.x + s * (b.w / 2 - 0.008), 0, s < 0 ? T / 2 : -T / 2, (s < 0 ? 1 : -1) * (PI / 2), () => blocks(g, T, 0, b.h - 0.42, { L: level, bare: true, seed: id.length + 11 + s, ch: [0.8, 1.05] }))
      g.use(mat, tint).quad([-W / 2, H, T / 2], [W / 2, H, T / 2], [W / 2, H, -T / 2], [-W / 2, H, -T / 2])
    } else g.at(-W / 2, 0, T / 2, 0, () => g.wall(W, 0, H, T, o, { seg, caps: true, mats: { reveal: [mat, tint, 0.96, 0.85] } }))
    for (const f of [0, PI]) g.at(0, 0, 0, f, () => {
      const zf = T / 2, sg = f ? -1 : 1
      if (level < 2) {
        // socle of the piers
        const edges = [-W / 2, ...bays.flatMap((b) => [sg * b.x - b.w / 2, sg * b.x + b.w / 2]).sort((a, b) => a - b), W / 2]
        for (let i = 0; i < edges.length; i += 2) {
          const [a, b] = [edges[i], edges[i + 1]]
          g.use(mat, tint, 0.98).box((a + b) / 2, 0, zf + 0.09, b - a + 0.24, 0.55, 0.22, { bevel: level ? 0 : 0.03, skip: 'back' }).box((a + b) / 2, 0.55, zf + 0.05, b - a + 0.12, 0.18, 0.12, { bevel: level ? 0 : 0.03, skip: 'back' })
        }
        for (const b of bays) {
          const w = b.w / 2, bx = sg * b.x
          g.use(mat, tint).arch(bx, b.h, zf, w, min(0.62, w * 0.22), 0.14, { seg, soffit: false })
          if (!level) g.arch(bx, b.h, zf, w + min(0.62, w * 0.22), 0.12, 0.24, { seg, soffit: false })
          for (const s of [-1, 1]) g.box(bx + s * (w + 0.3), b.h - 0.42, zf + 0.05, 0.62, 0.42, 0.3, { bevel: level ? 0 : 0.04, skip: 'back' })
          g.with(M.carved, tint, () => g.box(bx, b.h + w - 0.1, zf + 0.12, 0.5, 0.95, 0.42, { bevel: level ? 0 : 0.05, skip: 'back' }))
          if (b.h + w + 1.6 < h && carved) {
            // square relief panel over the lower passages
            const y0 = b.h + w + 0.9, y1 = h - 0.45
            g.use(mat, tint, 0.96).box(bx, y0, zf + 0.04, b.w * 0.94, y1 - y0, 0.14, { bevel: level ? 0 : 0.03, skip: 'back' })
            g.use(mat, 0xdcd2c0, 0.86, 0.75).quad([bx - b.w * 0.41, y0 + 0.16, zf + 0.112], [bx + b.w * 0.41, y0 + 0.16, zf + 0.112], [bx + b.w * 0.41, y1 - 0.16, zf + 0.112], [bx - b.w * 0.41, y1 - 0.16, zf + 0.112])
            const who = panels[(bays.indexOf(b) + (f ? 1 : 0)) % panels.length], q = figure(who), k = min((y1 - y0 - 0.42) / (q.max[1] - q.min[1]), (b.w * 0.8) / (q.max[0] - q.min[0]))
            relief(g.use(mat, 0xeee3d1, 0.98), who, bx, y0 + 0.17, { k, yaw: bx > 0 ? -0.35 : 0.35, flip: bx > 0, z: zf + 0.112, level: level ? 2 : 1 })
            for (const [qx, qy, qw, qh] of [[bx, y0, b.w * 0.94, 0.16], [bx, y1 - 0.16, b.w * 0.94, 0.16], [bx - b.w * 0.44, y0 + 0.16, b.w * 0.06, y1 - y0 - 0.32], [bx + b.w * 0.44, y0 + 0.16, b.w * 0.06, y1 - y0 - 0.32]]) g.use(mat, tint).box(qx, qy, zf + 0.13, qw, qh, 0.1, { bevel: level ? 0 : 0.02, skip: 'back' })
          }
        }
      }
      // forward breaks of the entablature and pedestals for statues over each column
      for (const c of columns) {
        const w = 1.5
        g.use(mat, tint).box(c, h, zf + stand / 2 + 0.3, w, ent * 0.68, stand + 0.9, { skip: 'back' })
        if (level < 2) { g.box(c, h + ent * 0.68, zf + stand / 2 + 0.36, w + 0.3, ent * 0.14, stand + 1.1, { bevel: level ? 0 : 0.03, skip: 'back' }).box(c, h + ent * 0.82, zf + stand / 2 + 0.46, w + 0.7, ent * 0.18, stand + 1.4, { bevel: level ? 0 : 0.04, skip: 'back' }); g.with(M.carved, tint, () => g.quad([c - w / 2, h + ent * 0.36, zf + stand + 0.756], [c + w / 2, h + ent * 0.36, zf + stand + 0.756], [c + w / 2, h + ent * 0.66, zf + stand + 0.756], [c - w / 2, h + ent * 0.66, zf + stand + 0.756])) } else g.box(c, h + ent * 0.68, zf + stand / 2 + 0.46, w + 0.6, ent * 0.32, stand + 1.3, { skip: 'back' })
        g.use(mat, tint, 0.98).box(c, h + ent, zf + 0.22, 1.1, attic * 0.86, 0.5, { skip: 'back' })
      }
      // attic: inscription over the middle
      if (level < 2) {
        g.use(mat, tint, 0.98).box(0, h + ent + 0.4, zf + 0.05, max(...bays.map((b) => b.w)) * 1.05, attic - 1.0, 0.14, { bevel: level ? 0 : 0.03, skip: 'back' })
      }
    })
    // mouldings round the whole block
    const ring = [[-W / 2, T / 2], [W / 2, T / 2], [W / 2, -T / 2], [-W / 2, -T / 2]]
    g.use(mat, tint)
    if (level < 2) {
      g.sweep(P.prof('architrave', ent * 0.36, 0.3), ring, { y: h, closed: true })
      g.with(M.carved, tint, () => g.sweep([[0.03, 0], [0.03, ent * 0.28]], ring, { y: h + ent * 0.37, closed: true }))
      g.sweep(P.prof('cornice', ent * 0.36, 0.62), ring, { y: h + ent * 0.65, closed: true })
      g.sweep(P.prof('cornice', 0.42, 0.42), ring, { y: h + ent + attic - 0.42, closed: true })
      // coffered vaults
      for (const b of bays) if (!level) {
        const r = b.w / 2, n = 9, k = max(2, round(T / 1.3))
        g.use(mat, tint, 0.95, 0.75)
        for (let i = 0; i <= n; i++) { const a = (PI * i) / n; g.at(b.x + r * cos(a) * 0.985, b.h + r * sin(a) * 0.985, 0, 0, () => g.box(0, -0.05, 0, 0.24, 0.1, T - 0.06, { bevel: 0.02 }), { roll: a - PI / 2 }) }
        for (let j = 0; j <= k; j++) g.at(b.x, b.h, -T / 2 + 0.14 + (j * (T - 0.28)) / k, 0, () => g.arch(0, 0, 0.12, r - 0.1, 0.11, 0.24, { seg: 24 }))
      }
    } else for (const [yy, hh, oo] of [[h, ent, 0.55], [h + ent + attic - 0.4, 0.4, 0.35]]) g.box(0, yy, 0, W + 2 * oo, hh, T + 2 * oo)
    statues?.(g, level, h + ent + attic)
  }
  if ((m.m ?? m).protos.has(id)) m.instance(id, x, y, z, yaw)
  else one(m, id, x, y, z, yaw, [[60, build(0)], [260, build(1)], [1e9, build(2)]], { shadow: 1 })
  const c = cos(yaw), s = sin(yaw)
  if (column) for (const q of columns) for (const f of [-1, 1]) { const u = q, v = f * (T / 2 + stand); m.instance(column, x + u * c + v * s, y, z - u * s + v * c, yaw + (f < 0 ? PI : 0)) }
  m.collide((g) => g.at(x, y, z, yaw, () => {
    const e = [-W / 2, ...bays.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]).sort((a, b) => a - b), W / 2]
    for (let i = 0; i < e.length; i += 2) g.box((e[i] + e[i + 1]) / 2, 0, 0, e[i + 1] - e[i], h, T)
  }))
}

// ------------------------------------------------------------------ historiated columns
const cap2 = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1); return hypot(px - ax - dx * t, py - ay - dy * t) }
/** Height over the ground of a limb lying in the relief: a half cylinder of radius r. */
const limb = (px, py, ax, ay, bx, by, r, k = 1) => { const d = cap2(px, py, ax, ay, bx, by); return d < r ? sqrt(r * r - d * d) * k : 0 }
const oval = (px, py, x, y, a, b, h) => { const q = ((px - x) / a) ** 2 + ((py - y) / b) ** 2; return q < 1 ? h * sqrt(1 - q) : 0 }
// Every stamp is a function (u, v) → relief depth in metres, u centred on the figure, v up from the ground line.
const stamps = {
  soldier: (r, f) => {
    const st = r.range(0.06, 0.2), arm = r.range(-0.05, 0.15), sh = r.chance(0.6), hh = r.range(1.5, 1.64), k = hh / 1.6, lean = r.range(-0.02, 0.05), sy = r.range(0.82, 0.98)
    return [0.45, (u, v) => {
      u *= f; v /= k
      let h = max(limb(u, v, -0.05, 0.78, -st, 0.42, 0.085), limb(u, v, -st, 0.42, -st - 0.06, 0.05, 0.062), limb(u, v, 0.05, 0.78, st * 1.1, 0.43, 0.09), limb(u, v, st * 1.1, 0.43, st * 1.05, 0.05, 0.062), limb(u, v, -st - 0.06, 0.03, -st + 0.06, 0.03, 0.035), limb(u, v, st, 0.03, st + 0.12, 0.03, 0.035))
      const skirt = v > 0.62 && v < 0.95 && abs(u) < 0.1 + (0.95 - v) * 0.32 ? 0.11 + 0.016 * sin(u * 70) : 0
      h = max(h, skirt, limb(u, v, lean, 0.92, lean * 2, 1.2, 0.145, 0.85), limb(u, v, lean * 2 - 0.12, 1.24, lean * 2 + 0.12, 1.24, 0.085), oval(u, v, lean * 3 + 0.02, 1.46, 0.085, 0.11, 0.1), v > 1.47 ? oval(u, v, lean * 3, 1.48, 0.105, 0.12, 0.115) : 0, limb(u, v, 0.15, 1.24, 0.27, 1.02 + arm, 0.05, 1.2), limb(u, v, 0.27, 1.02 + arm, 0.33, 1.2 + arm, 0.042, 1.3), limb(u, v, 0.33, 0.25, 0.33, 2.0, 0.015, 3))
      if (sh) { const q = hypot((u + 0.02) / 0.25, (v - sy) / 0.36); if (q < 1) h = max(h, 0.15 + 0.03 * sqrt(1 - q * q) + (q > 0.86 ? 0.018 : 0) + (hypot(u + 0.02, v - sy) < 0.065 ? 0.03 : 0)) }
      return h
    }]
  },
  gown: (r, f) => { // officials, captives in cloaks
    const w = r.range(0.17, 0.23), bow = r.range(0, 0.12), k = r.range(0.93, 1.02), hand = r.range(0.95, 1.2), p = r() * 6
    return [0.42, (u, v) => {
      u *= f; v /= k
      const c = bow * smooth(0.8, 1.5, v), a = w * (v < 0.9 ? 1 : 1 - 0.35 * (v - 0.9)), q = (u - c) / a
      let h = v > 0.04 && v < 1.3 && abs(q) < 1 ? 0.14 * sqrt(1 - q * q) + 0.016 * sin(u * 46 + v * 5 * sin(p) + p) : 0
      return max(h, oval(u, v, bow + 0.02, 1.44, 0.08, 0.105, 0.11), limb(u, v, c + 0.1, 1.2, 0.26, hand, 0.05, 1.25), limb(u, v, 0.26, hand, 0.34, hand + 0.12, 0.038, 1.3), limb(u, v, -0.08, 0.03, 0.12, 0.03, 0.04))
    }]
  },
  rider: (r, f) => {
    const g1 = r.range(-0.1, 0.12), g2 = r.range(-0.12, 0.1), arm = r.chance(0.5)
    return [1.05, (u, v) => {
      u *= f
      let h = max(limb(u, v, -0.4, 0.85, 0.32, 0.88, 0.2, 0.8), limb(u, v, 0.36, 0.95, 0.62, 1.3, 0.13), limb(u, v, 0.62, 1.32, 0.86, 1.1, 0.075, 1.2), limb(u, v, -0.42, 0.8, -0.5 + g1, 0.42, 0.075), limb(u, v, -0.5 + g1, 0.42, -0.42 + g1, 0.06, 0.045, 1.2), limb(u, v, -0.3, 0.8, -0.22 + g2, 0.4, 0.07), limb(u, v, -0.22 + g2, 0.4, -0.3 + g2, 0.06, 0.042, 1.2), limb(u, v, 0.34, 0.8, 0.55 + g1, 0.5, 0.065), limb(u, v, 0.55 + g1, 0.5, 0.42 + g1, 0.24, 0.04, 1.3), limb(u, v, 0.28, 0.78, 0.26 + g2, 0.4, 0.062), limb(u, v, 0.26 + g2, 0.4, 0.3 + g2, 0.06, 0.04, 1.3), limb(u, v, -0.58, 0.92, -0.72, 0.5, 0.045))
      h = max(h, limb(u, v, 0.02, 1.02, 0.0, 1.42, 0.12, 1.25), oval(u, v, 0.03, 1.66, 0.08, 0.105, 0.13), limb(u, v, 0.02, 1.02, 0.14, 0.68, 0.07, 2.2), limb(u, v, 0.14, 0.68, 0.1, 0.44, 0.048, 2.6), arm ? limb(u, v, 0.08, 1.42, 0.36, 1.62, 0.045, 1.8) : limb(u, v, 0.08, 1.4, 0.3, 1.2, 0.045, 1.8), arm ? limb(u, v, 0.05, 1.75, 0.62, 1.52, 0.014, 4) : 0)
      const c = v > 1 && v < 1.42 && u < 0 && u > -0.34 && v > 1.42 + u * 1.2 ? 0.1 + 0.015 * sin((u + v) * 50) : 0 // blown cloak
      return max(h, c)
    }]
  },
  tree: (r) => {
    const b = Array.from({ length: 9 }, () => [r.range(-0.3, 0.3), r.range(1.0, 1.7), r.range(0.1, 0.17)])
    return [0.6, (u, v) => { let h = max(limb(u, v, 0, 0, 0.04, 0.9, 0.05), limb(u, v, 0.03, 0.8, -0.18, 1.2, 0.035), limb(u, v, 0.03, 0.8, 0.22, 1.3, 0.035)); for (const [x, y, q] of b) h = max(h, limb(u, v, x, y, x, y, q, 0.6) * (0.85 + 0.15 * sin(u * 60) * sin(v * 60))); return h }]
  },
  tower: (r) => {
    const w = r.range(0.34, 0.5), h1 = r.range(1.25, 1.6)
    return [w * 2 + 0.15, (u, v) => {
      if (abs(u) > w) return 0
      if (v > h1 + 0.16) return 0
      if (v > h1) return ((u + w) / (w * 2)) * 7 % 2 < 1 ? 0.1 : 0
      const door = v < 0.62 && abs(u) < 0.15 && (v < 0.47 || hypot(u, v - 0.47) < 0.15)
      if (door) return 0.02
      return 0.085 + (v > h1 - 0.1 ? 0.03 : 0) - ((v * 5.2) % 1 < 0.1 || (u * 4 + (floor(v * 5.2) % 2) * 0.5 + 10) % 1 < 0.07 ? 0.016 : 0) - (abs(u) > 0.18 && abs(abs(u) - 0.26) < 0.05 && abs(v - 0.95) < 0.12 ? 0.05 : 0)
    }]
  },
  cart: (r, f) => [1.5, (u, v) => {
    u *= f
    const w = hypot(u + 0.42, v - 0.3), spoke = abs(sin(atan2(v - 0.3, u + 0.42) * 4)) > 0.93
    return max(w < 0.3 && (w > 0.24 || w < 0.06 || spoke) ? 0.13 : 0, abs(u + 0.42) < 0.42 && v > 0.52 && v < 0.88 ? 0.1 + 0.014 * sin(u * 40) : 0, limb(u, v, -0.7, 0.98, -0.2, 1.02, 0.13), limb(u, v, 0, 0.5, 0.4, 0.62, 0.03, 2), limb(u, v, 0.3, 0.72, 0.85, 0.74, 0.17, 0.85), limb(u, v, 0.9, 0.82, 1.08, 0.66, 0.1), limb(u, v, 1.0, 0.92, 1.1, 1.1, 0.022, 2.5), limb(u, v, 0.32, 0.6, 0.3, 0.06, 0.055), limb(u, v, 0.48, 0.6, 0.5, 0.06, 0.05), limb(u, v, 0.8, 0.6, 0.78, 0.06, 0.055), limb(u, v, 0.92, 0.62, 0.98, 0.06, 0.05))
  }],
  ship: (r, f) => {
    const n = [stamps.soldier(r, 1)[1], stamps.soldier(r, 1)[1], stamps.soldier(r, 1)[1]]
    return [2.0, (u, v) => {
      u *= f
      const keel = 0.22 + 0.5 * (abs(u) / 0.95) ** 3, rail = 0.62 + 0.55 * (abs(u) / 0.95) ** 4
      let h = abs(u) < 0.95 && v > keel && v < rail ? 0.13 + ((v * 9) % 1 < 0.14 ? -0.02 : 0) : 0
      if (v < 0.3) h = max(h, 0.035 + 0.03 * sin(u * 16 + 3 * sin(v * 30)))
      if (v > 0.6) for (let i = 0; i < 3; i++) h = max(h, n[i](u - (i - 1) * 0.5, (v - 0.35)) * 0.8)
      for (let i = -3; i < 4; i++) h = max(h, limb(u, v, i * 0.22, 0.6, i * 0.22 - 0.2, 0.12, 0.018, 3.5))
      return h
    }]
  },
}
/** Relief frieze of length S and height B: returns f(s, v) in metres above the ground. */
export function frieze(S, B, seed, mix = 'war', border = true) {
  const r = random(seed), list = [], k = B / 2.2
  const order = mix === 'war' ? ['soldier', 'soldier', 'soldier', 'soldier', 'rider', 'rider', 'gown', 'tree', 'tower', 'cart', 'ship'] : ['gown', 'soldier']
  let s = 0.2, run = 0, kind = 'soldier', f = 1
  while (s < S) {
    if (run-- <= 0) { kind = r.pick(order); run = kind === 'soldier' ? r.int(7) + 3 : kind === 'gown' ? r.int(5) + 2 : kind === 'rider' ? r.int(4) + 1 : 0; if (r.chance(0.3)) f = -f }
    const [w, h] = stamps[kind](r, f)
    list.push([s + (w * k) / 2, w * k, h, 0])
    // a second rank of heads behind
    if (kind === 'soldier' || kind === 'gown') { const [, q] = stamps.soldier(r, f); list.push([s + w * k, 0.5 * k, q, 1]) }
    s += w * k * (kind === 'soldier' || kind === 'gown' ? r.range(0.92, 1.15) : r.range(0.85, 0.98))
  }
  const cell = 0.5, bins = Array.from({ length: Math.ceil(S / cell) + 1 }, () => [])
  for (const q of list) for (let i = floor((q[0] - q[1] * 0.75) / cell); i <= (q[0] + q[1] * 0.75) / cell; i++) if (bins[i]) bins[i].push(q)
  return (u, v) => { // v in metres above the lower edge of the band
    const y = v / k - 0.13
    let h = 0
    for (const [c, , f, back] of bins[clamp(floor(u / cell), 0, bins.length - 1)]) h = max(h, back ? f((u - c) / k, y - 0.27) * 0.55 : y > 0 ? f((u - c) / k, y) : 0)
    // rocky ground line and the rounded border between the windings
    const e = min(v, B - v)
    return max(h * 0.95 * k, 0.05 * k * (1 - smooth(0, 0.06, y + 0.02 * sin(u * 5.1))), border && e < 0.075 * k ? 0.12 * k * sqrt(1 - (e / (0.075 * k)) ** 2) : 0)
  }
}
/** Mean of a field over a cell of du × dv: carving finer than the mesh turns soft instead of ragged. */
const mean = (f, du, dv, n = 3) => (u, v) => { let s = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += f(u + ((i + 0.5) / n - 0.5) * du, v + ((j + 0.5) / n - 0.5) * dv); return s / (n * n) }
/** Flat panel w × h of a relief field f(u, v), lower left corner at the origin, facing +Z. The recesses are darker. */
function plaque(g, w, h, f, nu, nv) {
  const du = w / nu, dv = h / nv, q = mean(f, du, dv), at = (i, j) => { const u = clamp(i, 0, nu) * du, v = clamp(j, 0, nv) * dv; return q(u, v) * min(1, u * 7, (w - u) * 7) }
  const val = Array.from({ length: nv + 1 }, (_, j) => Float32Array.from({ length: nu + 1 }, (_, i) => at(i, j))), V = (i, j) => val[clamp(j, 0, nv)][clamp(i, 0, nu)], id = [], wear = g.wear
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const c = V(i, j), a = (V(i + 1, j) - V(i - 1, j)) / (2 * du), b = (V(i, j + 1) - V(i, j - 1)) / (2 * dv), l = 1 / sqrt(1 + a * a + b * b)
    const round4 = (V(i - 2, j) + V(i + 2, j) + V(i, j - 2) + V(i, j + 2) + V(i - 1, j) + V(i + 1, j)) / 6
    g.wear = floor(wear * clamp(1 - max(0, round4 - c) * 8, 0.45, 1))
    id.push(g.vertex([i * du, j * dv, c], [-a * l, -b * l, l], i * du, j * dv))
  }
  g.wear = wear
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id[j * (nu + 1) + i], b = a + 1, d = a + nu + 1; g.face(a, b, d + 1), g.face(a, d + 1, d) }
}
/**
 * Column with a spiral frieze: foot at y, shaft from radius r0 to r1 over height H with n windings. Registered as parts so that only the
 * nearest drums are drawn in full. slits: windows of the inner stair.
 */
export function spiralShaft(m, id, x, y, z, { r0, r1, H, n, seed = 1, mat = M.marble, tint = 0xe9dfcf, depth = 1 }) {
  const B = H / n, C = TAU * (r0 + r1) / 2, f = frieze(C * (n + 1), B, seed)
  const rad = (t) => lerp(r0, r1, t)
  const height = (a, h) => { const w = a / TAU, t = h / B - w, i = floor(t + 1e-6); return t < 0 || t > n - 1 ? 0.05 : f((i + w) * C, (t - i) * B) * depth }
  const slit = (a, h) => { const q = h / (B * 0.5), i = round(q), c = ((i * 1.7) % TAU + TAU) % TAU, d = abs(((a - c + PI + TAU) % TAU) - PI) * r0; return i > 0 && abs(q - i) * B * 0.5 < 0.3 && d < 0.075 }
  // One winding from its lower to its upper border: the rows of the mesh run along the spiral, so that the borders stay clean.
  const strip = (g, k, step) => {
    const nu = round((TAU * r0) / step), edge = step < 0.15 ? [0, 0.012, 0.024, 0.034] : step < 0.2 ? [0, 0.02, 0.036] : [0, 0.036], inner = max(2, round((B * 0.93) / step))
    const vs = [...edge, ...Array.from({ length: inner - 1 }, (_, i) => lerp(edge.at(-1), 1 - edge.at(-1), (i + 1) / inner)), ...[...edge].reverse().map((e) => 1 - e)], nv = vs.length - 1, du = (TAU * r0) / nu
    const soft = mean(height, (TAU / nu) * 0.9, step * 0.9, step < 0.08 ? 2 : 3), H1 = (i, j) => clamp((k + i / nu + vs[j]) * B, 0, H)
    const val = vs.map((v, j) => Float32Array.from({ length: nu + 1 }, (_, i) => (j < edge.length || j > nv - edge.length ? height : soft)((i / nu) * TAU, clamp(H1(i, j), 1e-4, H - 1e-4))))
    const V = (i, j) => val[clamp(j, 0, nv)][clamp(i, 0, nu)], id = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * TAU, h = H1(i, j), q = V(i, j), s = slit(a, h) && step < 0.12, rr = rad(h / H) + (s ? -0.12 : q)
      // slope up the shaft; along a row it is the slope along the winding, which itself climbs a little
      const j0 = max(0, j - 1), j1 = min(nv, j + 1), i0 = max(0, i - 1), i1 = min(nu, i + 1), gv = (V(i, j1) - V(i, j0)) / max(0.01, H1(i, j1) - H1(i, j0)), gu = (V(i1, j) - V(i0, j)) / ((i1 - i0) * du) - (gv * B) / (TAU * r0), l = 1 / sqrt(1 + gu * gu + gv * gv)
      // recesses keep their dirt: compare with the neighbourhood
      let m = 0; const w = max(1, round(0.09 / step)); for (const [p, o] of [[-w, 0], [w, 0], [0, -w], [0, w], [-2 * w, 0], [2 * w, 0]]) m += V(i + p, j + o) / 6
      const ao = s ? 0.1 : clamp(1 - max(0, m - q) * 7, 0.42, 1), streak = 0.9 + 0.1 * sin(a * 23 + 2 * sin(a * 7))
      g.use(mat, tint, streak * (q < 0.02 ? 0.93 : 1), ao)
      const c = cos(a), d = sin(a)
      id.push(g.vertex([rr * d, h, rr * c], [d * l - c * gu * l, -gv * l, c * l + d * gu * l], a * r0, h))
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p = j * (nu + 1) + i, q = p + nu + 1, lo = [H1(i, j), H1(i + 1, j)], hi = [H1(i, j + 1), H1(i + 1, j + 1)]
      if (hi[1] - lo[1] > 1e-5) g.face(id[p], id[p + 1], id[q + 1])
      if (hi[0] - lo[0] > 1e-5) g.face(id[p], id[q + 1], id[q])
    }
  }
  for (let k = -1; k < n; k++) {
    const put = (step) => (g) => g.at(x, y, z, 0, () => strip(g, k, step))
    // the shaft stands on a pedestal 10 m high, so only its foot is ever seen from close by
    const close = k < 1
    if (close) m.part(`${id}-${k + 1}a`, { near: 0, far: 15, shadow: false }, put(0.052))
    m.part(`${id}-${k + 1}b`, { near: close ? 15 : 0, far: 45, shadow: false }, put(k * B > 14 ? 0.125 : 0.1))
    m.part(`${id}-${k + 1}c`, { near: 45, far: 260, shadow: false }, put(0.24))
  }
  // far: a plain shaft with the spiral as a ridge; also the shadow caster
  const ridge = (g, nu) => g.use(mat, tint, 0.86, 0.95).surf(nu, n * 6, (u, v) => { const h = v * H, t = h / B - u, e = min(t - floor(t), 1 - t + floor(t)), q = rad(v) + (e < 0.12 ? 0.12 : 0.04); return [q * sin(u * TAU), h, q * cos(u * TAU)] }, { uv: (u, v) => [u * C, v * H] })
  m.part(id + '-far', { near: 260, far: 1e9, shadow: true }, (g) => g.at(x, y, z, 0, () => ridge(g, 16)))
  m.part(id + '-shadow', { near: 0, far: 260, shadow: true }, (g) => g.at(x, y, z, 0, () => g.use(mat, tint).lathe([[r0 * 0.985, 0], [r1 * 0.985, H]], { seg: 24 })))
}
/** Closed ring of water inside a kerb: basin of a fountain, radius r. */
/** Floor of a basin seen through the water: marble gone green, dark enough to pass for water where the surface is no longer drawn */
export const BED = 0x5f7d74
export function basin(g, r, h, { level = 0, mat = M.marble, tint = 0xeae0d0, water = BED } = {}) {
  const seg = [64, 28, 14][level]
  g.use(mat, tint).lathe([[r + 0.16, 0], [r + 0.16, 0.12], [r + 0.04, 0.2], [r + 0.02, h - 0.2], [r + 0.12, h - 0.1], [r + 0.12, h], [r - 0.3, h], [r - 0.3, h - 0.42]], { seg })
  g.use(M.marble, water, 1, 1).lathe([[r - 0.29, h - 0.16], [0, h - 0.16]], { seg })
}
/** Threads of water, seen from close by */
export const jet = (g, path, r = 0.012) => g.use(M.marble, 0xf2fbff, 1, 0).tube(path, r, { seg: 6, caps: false })
/** Bronze lion mask with its mane and open mouth, on a wall that faces +Z; the water leaves it 0.2 m before the wall. */
export function mask(g, x, y, z, k = 1, level = 0) {
  g.use(M.bronze, 0xc8b078)
  if (level) return g.ball(x, y, z + 0.02 * k, 0.16 * k, { seg: 8 })
  for (let i = 0; i < 13; i++) { const a = (i * TAU) / 13, q = i % 2 ? 0.17 : 0.145; g.ball(x + q * k * sin(a), y + q * k * cos(a), z + 0.02 * k, 0.05 * k, { seg: 7 }) }
  g.ball(x, y, z + 0.03 * k, 0.135 * k, { seg: 16 }).ball(x, y - 0.035 * k, z + 0.13 * k, 0.07 * k, { seg: 12 })
  for (const s of [-1, 1]) g.ball(x + s * 0.09 * k, y + 0.115 * k, z + 0.08 * k, 0.035 * k, { seg: 8 }).ball(x + s * 0.038 * k, y - 0.03 * k, z + 0.165 * k, 0.038 * k, { seg: 8 })
  g.use(M.bronze, 0x2a2218).ball(x, y - 0.078 * k, z + 0.158 * k, 0.03 * k, { seg: 8 })
}
/** For m.extra('water', […]): the surface over the painted bottom of a round basin(), centre x, z and foot y in the frame of the model. */
export const pool = (x, y, z, r, h) => surface(Array.from({ length: 32 }, (_, i) => [x + (r - 0.3) * sin((i * TAU) / 32), z + (r - 0.3) * cos((i * TAU) / 32)]), y + h - 0.13)
export const surface = (poly, y) => ({ poly, y, sky: true, tint: 0xa6c4b6, ripple: 0.35, far: 120 })
/**
 * Rows of carved figures on the four faces of a pedestal, as the drawings of the lost base of Arcadius show them (Freshfield album, 1574): Victories
 * with the wreath on top, below them officials in the chlamys turned to the middle, captives led by soldiers. Who stood where is only partly known.
 */
const RANKS = [['barbarian', 'cuirass', 'r-kneel', 'barbarian', 'cuirass'], ['cuirass', 'chlamys', 'cuirass', 'chlamys', 'cuirass'], ['orator', 'chlamys', 'sage', 'orator', 'chlamys'], ['nike', 'chlamys', 'orator', 'chlamys', 'cuirass']]
function procession(m, id, x, z, { y, zf, w, bands, skip, tint }) {
  const known = new Set(), r = random(57)
  const proto = (name, s, v) => {
    const key = `${id}-fig-${name}${s < 0 ? 'l' : 'r'}${v}`
    if (!known.has(key)) {
      known.add(key)
      const f = figure(name), k = { 'r-kneel': 1.02, nike: 1.36, cuirass: 1.46 }[name] ?? 1.3, yaw = -s * [0.45, 0.8][v]
      m.proto(key, [[12, 1], [32, 2], [60, 3]].map(([far, level]) => ({ far, build: (g) => relief(g.use(M.marble, tint, 1, 0.95), name, 0, 0, { k: k / (f.max[1] - f.min[1]), yaw, deep: 0.42, sink: name === 'cuirass' ? 0.002 : 0.03, flip: s > 0, level }) })), { shadow: false })
    }
    return key
  }
  for (let k = 0; k < 4; k++) for (let b = 0; b < bands; b++) {
    if (skip(k, b)) continue
    const rank = RANKS[b === bands - 1 ? 3 : (b + (k % 2)) % 3], a = (k * PI) / 2, put = (name, u, s, v) => m.instance(proto(name, s, v), x + u * cos(a) + (zf + 0.004) * sin(a), y + b * 1.62, z - u * sin(a) + (zf + 0.004) * cos(a), a, { scale: r.range(0.96, 1.03) })
    for (const s of [-1, 1]) for (let i = 0, u = 0.12; ; i++) { const name = rank[(i + (rank === RANKS[3] ? 0 : k)) % rank.length], wide = name === 'nike' ? 1.34 : name === 'r-kneel' ? 0.66 : 0.46; if (u + wide > w / 2 + 0.05) break; put(name, s * (u + wide / 2), s, ['chlamys', 'orator', 'cuirass'].includes(name) ? r.int(2) : 0); u += wide * r.range(0.94, 1.06) }
  }
}
/**
 * A complete column with a spiral frieze: steps, tall pedestal with reliefs and the door of the inner stair, shaft, capital with a railed platform.
 * The bases on top stand empty: the statues of Theodosius (478/480) and Arcadius (740) had fallen long before 1000.
 */
export function historiated(m, id, x, y, z, { ped = 8, pw = 6.4, H = 30, r0 = 2.3, r1 = 2.05, n = 12, seed = 1, steps = 4, door = 0, tint = 0xe9dfcf }) {
  const sw = pw + 1.6 + 2 * 0.55 * steps, y0 = y + steps * 0.32, y1 = y0 + ped, base = 1.7, y2 = y1 + base, y3 = y2 + H
  const reliefs = [frieze(40, 1.5, seed + 5, 'court', false), frieze(40, 1.5, seed + 6, 'war', false), frieze(40, 1.5, seed + 7, 'court', false)]
  const build = (level) => (g) => {
    podium(g, sw, steps, 0.32, 0.55, { level, y, tint: 0xe8dcca })
    g.use(M.marble, tint)
    g.box(0, y0, 0, pw + 1.3, 0.55, pw + 1.3, { bevel: level ? 0 : 0.05 }).lathe([[(pw + 1.0) * 0.7071, 0], [(pw + 0.9) * 0.7071, 0.22], [(pw + 0.35) * 0.7071, 0.35]], { y: y0 + 0.55, seg: 4, start: PI / 4 })
    g.box(0, y0 + 0.9, 0, pw, ped - 1.9, pw, { bevel: level ? 0 : 0.03 })
    g.box(0, y1 - 1.0, 0, pw + 0.5, 0.34, pw + 0.5, { bevel: level ? 0 : 0.07 }).box(0, y1 - 0.66, 0, pw + 1.1, 0.28, pw + 1.1, { bevel: level ? 0 : 0.06 }).box(0, y1 - 0.38, 0, pw + 1.5, 0.38, pw + 1.5, { bevel: level ? 0 : 0.05 })
    // reliefs in superposed bands: heightfields lying on the faces
    if (level < 2) for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => {
      const w = pw - 0.5, zf = pw / 2, bands = Math.floor((ped - 2.6) / 1.62)
      for (let b = 0; b < bands; b++) {
        const yb = y0 + 1.25 + b * 1.62, nu = 56, nv = 15, f = reliefs[b % 3], s0 = k * 8.3 + b * 3.1 + 1
        if (k === door && yb < y0 + 3.6) continue
        // near by, carved figures stand here (procession); from further off a height field will do
        if (level) g.use(M.marble, tint, 0.97, 0.92).at(-w / 2, yb, zf + 0.012, 0, () => plaque(g, w, 1.5, (u, v) => f(s0 + u, v), nu, nv))
        // the fillets between the bands are mouldings of their own
        g.use(M.marble, tint).box(0, yb - 0.09, zf + 0.03, w + 0.1, 0.11, 0.17, { bevel: level ? 0 : 0.025, skip: 'back' })
        if (b === bands - 1) g.box(0, yb + 1.49, zf + 0.03, w + 0.1, 0.11, 0.17, { bevel: level ? 0 : 0.025, skip: 'back' })
      }
      if (k === door) { // low bronze-bound door to the stair
        g.use(M.marble, 0xf0e8da).box(0, y0 + 0.9, zf + 0.06, 1.9, 2.85, 0.24, { bevel: level ? 0 : 0.03, skip: 'back' })
        g.at(0, y0 + 0.92, zf + 0.185, 0, () => leaves(g, 1.15, 2.2, { rows: 3, level }))
      }
    })
    // torus of laurel under the shaft
    const seg = [72, 32, 14][level]
    g.use(M.marble, tint).box(0, y1, 0, r0 * 2.55, 0.6, r0 * 2.55, { bevel: level ? 0 : 0.05 }).lathe([[r0 * 1.24, 0], [r0 * 1.3, 0.28], [r0 * 1.24, 0.62], [r0 * 1.08, 0.72], [r0 * 1.06, 0.95], [r0 * 1.02, 1.1]], { y: y1 + 0.6, seg })
    if (level < 2) wreathRing(g, r0 * 1.2, y1 + 0.94, 0.62, level, M.marble, tint)
    // capital: bead, egg and dart, square slab with a parapet; drum and base of the lost statue
    const q = r1
    g.use(M.marble, tint).lathe([[q * 1.0, 0], [q * 1.07, 0.08], [q * 1.07, 0.24], [q * 1.0, 0.3], [q * 1.02, 0.5], [q * 1.22, 0.9], [q * 1.36, 1.35], [q * 1.36, 1.5]], { y: y3, seg })
    if (level < 2) for (let i = 0; i < 28; i++) g.at(0, y3, 0, (i / 28) * TAU, () => g.ball(0, 0.98, q * 1.2, 0.2, { seg: level ? 6 : 10, sy: 1.5 }))
    const yt = y3 + 1.5, s = q * 2.62
    g.box(0, yt, 0, s, 0.5, s, { bevel: level ? 0 : 0.05 }).box(0, yt + 0.5, 0, s + 0.3, 0.22, s + 0.3, { bevel: level ? 0 : 0.05 })
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.box(0, yt + 0.72, s / 2 - 0.1, s, 0.95, 0.14).box(-s / 2 + 0.12, yt + 0.72, s / 2 - 0.12, 0.3, 1.1, 0.3))
    g.lathe([[1.15, 0], [1.15, 2.1], [1.3, 2.2], [1.3, 2.4], [0, 2.4]], { y: yt + 0.72, seg: level ? 12 : 28 }).box(0, yt + 3.12, 0, 1.7, 0.9, 1.7, { bevel: level ? 0 : 0.05 })
    if (level < 2) g.use(M.iron, 0x5a5048, 1, 0.4).box(0, yt + 0.72, 1.16, 0.7, 1.5, 0.06)
  }
  procession(m, id, x, z, { y: y0 + 1.27, zf: pw / 2, w: pw - 0.5, bands: Math.floor((ped - 2.6) / 1.62), skip: (k, b) => k === door && y0 + 1.25 + b * 1.62 < y0 + 3.6, tint })
  m.proto(id + '-body', [{ far: 60, build: build(0) }, { far: 260, build: build(1) }, { far: 1e9, build: build(2) }], { shadow: 1 })
  m.instance(id + '-body', x, 0, z)
  spiralShaft(m, id + '-shaft', x, y2, z, { r0, r1, H, n, seed, tint })
  podiumCollider(m, x, z, sw, steps, 0.32, 0.55, y)
  m.collide((g) => g.box(x, y0, z, pw + 1.3, 6, pw + 1.3))
  return { width: sw, top: y3 }
}
/** Rectangular pavement of marble slabs divided by bands of coloured stone, cells of about `cell` metres. */
export function pavement(m, id, [x0, z0, x1, z1], y, { cell = 12, band = 0.55, mat = M.marblefloor, tint = 0xf2e8d8, line = M.proconnesian, lineTint = 0xc8c4c0, collide = true } = {}) {
  m.part(id, { solid: collide, shadow: false }, (g) => {
    const nx = max(1, round((x1 - x0) / cell)), nz = max(1, round((z1 - z0) / cell)), q = (a, b, c, d) => g.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c])
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz, h = band / 2
      g.use(mat, tint, 0.96 + 0.04 * (((i * 7 + j * 3) % 5) / 4)); q(a + h, b - h, c + h, d - h)
      g.use(line, lineTint); q(a, a + h, c, d); q(b - h, b, c, d); q(a + h, b - h, c, c + h); q(a + h, b - h, d - h, d)
    }
  })
}
/** Eagle with half-open wings, 1 unit high, facing +Z. */
export const eagle = (() => {
  const e = (c, r) => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d); return (k - 1) * min(...r) }
  const body = e([0, 0.42, 0], [0.17, 0.32, 0.15]), head = e([0, 0.82, 0.07], [0.085, 0.1, 0.1]), beak = e([0, 0.8, 0.19], [0.03, 0.045, 0.06]), neck = e([0, 0.68, 0.03], [0.1, 0.16, 0.1]), foot = e([0.09, 0.05, 0.06], [0.06, 0.06, 0.1])
  return (x, y, z) => {
    const s = abs(x), k = 0.07, sm = (a, b) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
    const w = e([0.27, 0.46, -0.05], [0.16, 0.42, 0.07])(s, y, z) - 0.012 * sin(y * 46 + s * 20)
    return sm(sm(sm(sm(body(x, y, z), neck(x, y, z)), head(x, y, z)), beak(x, y, z)), sm(w, foot(s, y, z)))
  }
})()

// ------------------------------------------------------------------ public halls
/**
 * Pedimented porch of six columns before a hall. Frame: columns at z = 0, +Z to the square, floor of the porch 0.86 above y.
 * column: name of a column proto of height h. windows: 'niche' (statues can stand in them) or 'bars' (iron grilles). depth: back wall.
 */
export function temple(m, id, x, y, z, yaw, { w = 22, h = 8.4, column, windows = 'niche', depth = 12, n = 6, pilaster = [M.verde, 0xe8ece4], jamb = [M.porphyry, 0xd4b8b4], wall = [M.marble, 0xf0e8da], steps = 5, figures = true } = {}) {
  const f0 = 0.86, top = f0 + h, ty = top + 1.8, ap = w * 0.15, X = w / 2 - 0.6, e = X + 1.42, u = w / 22, holes = [-8.8, -5.2, 5.2, 8.8].map((q) => q * u)
  const build = (l) => (g) => {
    const seg = l ? 6 : 14, rise = f0 / 5
    for (let i = 5 - steps; i < 5; i++) g.use(M.marble, 0xece2d1).box(0, i * rise, -2.1 + (4 - i) * 0.17, w + 0.5 + (4 - i) * 0.68, rise, 5.6 + (4 - i) * 0.34, { bevel: l ? 0 : 0.014, skip: 'bottom' })
    const bars = windows === 'bars', o = [{ x: w / 2, y: f0 + 0.01, w: 2.8, h: 5.2 }, ...holes.map((q) => (bars ? { x: w / 2 + q, y: f0 + 2.0, w: 1.5, h: 1.6, back: false, depth: 0.5, mat: [M.plaster, 0x2a2622] } : { x: w / 2 + q, y: f0 + 1.3, w: 1.6, h: 2.5, arch: 1, back: false, depth: 0.7, mat: [M.marble, 0xdcd2c2] }))]
    g.use(...wall).at(-w / 2, 0, -4.4, 0, () => (wall[0] === M.marble ? faced(g, w, f0, h + 2, 1.1, o, { L: l, seed: id.length + 9, soil: 0.5, seg, mats: { back: [M.plaster, 0x8a7a66] } }) : g.wall(w, f0, h + 2, 1.1, o, { seg, mats: { back: [M.plaster, 0x8a7a66] } })))
    if (bars && l < 2) for (const q of holes) {
      g.use(M.marble, 0xf6eee0).box(q, f0 + 1.78, -4.36, 1.9, 0.22, 0.24, { bevel: 0.03, skip: 'back' }).box(q, f0 + 3.6, -4.36, 1.9, 0.26, 0.24, { bevel: 0.03, skip: 'back' })
      if (!l) { g.use(M.iron, 0x6a6058); for (let i = 0; i < 7; i++) g.box(q - 0.63 + i * 0.21, f0 + 2.0, -4.52, 0.035, 1.6, 0.035); for (const v of [0.4, 0.8, 1.2]) g.box(q, f0 + 2.0 + v, -4.53, 1.5, 0.035, 0.05) }
    }
    if (!bars && l < 2) for (const q of holes) g.use(M.marble, 0xe6dccb).box(q, f0 + 1.3, -4.4 - 0.35, 0.86, 0.11, 0.66, { bevel: l ? 0 : 0.015, skip: 'bottom' })
    g.use(M.bronze, 0xc8a468).box(0, f0, -4.9, 2.8, 5.2, 0.14)
    if (l < 2) {
      if (!l) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(s * 0.7, f0 + 0.25 + i * 1.22, -4.8, 1.05, 1.0, 0.07, { bevel: 0.02 })
      g.use(...jamb); for (const s of [-1, 1]) g.box(s * 1.62, f0, -4.36, 0.44, 5.2, 0.24, { skip: 'back' })
      g.use(M.marble, 0xf6eee0).box(0, f0 + 5.2, -4.34, 4.2, 0.6, 0.4, { bevel: 0.06, skip: 'back' })
      for (const q of [-10.6, -7, -3.3, 3.3, 7, 10.6]) g.use(...pilaster).box(q * u, f0 + 0.6, -4.35, 0.6, h - 1.6, 0.14, { bevel: 0.02, skip: 'back' }).use(M.marble, 0xf6eee0).box(q * u, f0 + h - 1, -4.32, 0.8, 0.6, 0.26, { bevel: 0.05, skip: 'back' })
      g.use(M.planks, 0xe0c8a8, 0.95, 0.7).quad([-w / 2, top + 0.6, -4.4], [w / 2, top + 0.6, -4.4], [w / 2, top + 0.6, 0], [-w / 2, top + 0.6, 0])
    }
    g.use(M.marble, 0xf4ebdc).sweep([[-0.55, 0], [0.55, 0], [0.55, 0.28], [0.62, 0.3], [0.62, 0.58], [0.72, 0.68], [0.64, 0.7], [0.64, 1.15], [0.8, 1.22], [0.9, 1.38], [1.25, 1.44], [1.25, 1.6], [1.42, 1.8], [-0.55, 1.8], [-0.55, 0]], [[-X, -4.4], [-X, 0], [X, 0], [X, -4.4]], { y: top, crease: 0.4 })
    const len = hypot(e, ap), t = Math.atan2(ap, e)
    g.shape([[-e + 0.4, ty], [e - 0.4, ty], [0, ty + ap - 0.1]], [], (p, q) => [p, q, 0.5])
    for (const s of [-1, 1]) {
      g.use(M.marble, 0xf4ebdc).at((s * e) / 2, ty + ap / 2, 0.85, 0, () => g.box(0, -0.12, 0, len + 0.2, 0.4, 1.2, { bevel: l ? 0 : 0.05 }), { roll: -s * t })
      const q = [[0, ty + ap + 0.3, 1.45], [e + 0.1, ty + 0.25, 1.45], [e + 0.1, ty + 0.25, -depth - 0.4], [0, ty + ap + 0.3, -depth - 0.4]]
      g.use(M.lead, 0xdcd8d0).quad(...(s > 0 ? q : q.map(([a, b, c]) => [-a, b, c]).reverse()))
    }
    if (l < 2) { // laurel wreath with a cross between two Victories
      g.use(M.marble, 0xf0e6d6)
      const cy = ty + ap * 0.44, r = ap * 0.16
      for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; g.ball(sin(a) * r, cy + cos(a) * r, 0.56, r * 0.19, { seg: 8 }) }
      g.box(0, cy - r * 0.58, 0.52, r * 0.19, r * 1.15, 0.1).box(0, cy - 0.02, 0.52, r * 0.85, r * 0.19, 0.1)
      if (figures) for (const s of [-1, 1]) relief(g.use(M.marble, 0xf6eee0), 'nike', s * 1.7, ty + 0.1, { k: ap * 0.27, yaw: s * -0.3, deep: 0.6, flip: s > 0, level: l ? 2 : 1 , z: 0.5 })
    }
    // hall behind
    const hh = f0 + h + 2
    g.use(M.bands, 0xeadfcd)
    for (const s of [-1, 1]) { const q = [[s * (w / 2), -4, -5.5], [s * (w / 2), -4, -depth], [s * (w / 2), hh, -depth], [s * (w / 2), hh, -5.5]]; g.quad(...(s > 0 ? q : q.reverse())) }
    g.quad([w / 2, -4, -depth], [-w / 2, -4, -depth], [-w / 2, hh, -depth], [w / 2, hh, -depth]).shape([[-w / 2, hh], [w / 2, hh], [0, ty + ap]], [], (p, q) => [p, q, -depth], true)
  }
  one(m, id, x, y, z, yaw, [[70, build(0)], [260, build(1)], [1e9, build(2)]], { shadow: 1 })
  const c = cos(yaw), s = sin(yaw)
  for (let i = 0; i < n; i++) { const a = X - (i * 2 * X) / (n - 1); m.instance(column, x + a * c, y + f0, z - a * s, yaw) }
  m.collide((g) => g.at(x, y, z, yaw, () => { for (let i = 5 - steps; i < 5; i++) g.box(0, i * (f0 / 5), -2.1 + (4 - i) * 0.17, w + (4 - i) * 0.68, f0 / 5, 5.6 + (4 - i) * 0.34); g.box(0, 0.8, -4.4 - (depth - 4.4) / 2, w, h + 0.6, depth - 4.4) }))
}
