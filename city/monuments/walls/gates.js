// A gate of the triple wall: arched passage between two inner towers, walled road across the peribolos,
// smaller gate with two turrets in the outer wall, causeway over the moat.
import { M } from '../../kit/materials.js'
import * as P from '../../kit/parts.js'
import { PI, abs, ceil, lerp, max, min, random, sin, smooth } from '../../kit/geom.js'
import { RING, STONE, bandRows, face, outline, reveal, weather } from './masonry.js'
import { D, road } from './ground.js'
import { G, RANGE, terraces } from './theodosian.js'
import { letters, slab } from './parts.js'

export const GATE = { half: 3.6, block: 7.6, lane: 3.3, door: 4 }
const arc = (r, y, n = 14) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((PI * i) / n), y + r * Math.sin((PI * i) / n)])

/** Marble door-case: jambs, lintel or arch, origin in the middle of the threshold, face towards +Z at z = 0. */
export function doorcase(g, w, h, { L = 0, f = 0.55, depth = 0.7, mat = M.proconnesian, tint = 0xf1ebdf, arch = false } = {}) {
  const bevel = L ? 0 : 0.03
  g.use(mat, tint)
  for (const s of [-1, 1]) {
    g.box(s * (w / 2 + f / 2), -0.3, -depth / 2 + 0.12, f, h + 0.3, depth, { bevel })
    if (!L) g.box(s * (w / 2 + f * 0.72), -0.3, 0.14, f * 0.5, h + 0.3, 0.12, { bevel: 0.02 })
    g.box(s * (w / 2 + f / 2), -0.3, -depth / 2 + 0.17, f + 0.16, 0.6, depth + 0.1, { bevel })
  }
  if (arch) {
    g.arch(0, h, -depth / 2 + 0.12, w / 2, f, depth, { seg: L ? 8 : 24 })
    if (!L) g.arch(0, h, 0.14, w / 2 + f * 0.55, f * 0.5, 0.12, { seg: 24 })
    for (const s of [-1, 1]) g.box(s * (w / 2 + f / 2), h - 0.12, -depth / 2 + 0.17, f + 0.2, 0.24, depth + 0.12, { bevel })
    g.box(0, h + w / 2 - 0.05, -depth / 2 + 0.2, 0.5, f + 0.2, depth + 0.1, { bevel })
  } else {
    g.box(0, h, -depth / 2 + 0.12, w + 2 * f + 0.3, f * 1.05, depth, { bevel })
    if (!L) g.use(mat, tint).at(0, h + f * 1.05, 0.12, () => g.sweep(P.prof('cornice', 0.26, 0.24), [[-w / 2 - f - 0.15, 0], [w / 2 + f + 0.15, 0]]))
  }
}
/** Oak leaves plated with iron straps, standing open. */
export function leaves(g, w, h, { open = 1.42, L = 0, mat = M.planks, tint = 0x8a7258 } = {}) {
  for (const s of [-1, 1])
    g.at((s * w) / 2, 0, 0, s * open, () => {
      const l = w / 2 - 0.01, x = (-s * l) / 2
      g.use(mat, tint).box(x, 0.03, 0, l, h - 0.05, 0.12, { bevel: L ? 0 : 0.01 })
      if (L) return
      g.use(M.iron, 0x7a6a58)
      const n = Math.round(h / 0.52)
      for (const f of [-1, 1])
        for (let i = 0; i < n; i++) {
          const y = 0.2 + (i * (h - 0.4)) / (n - 1)
          g.box(x, y - 0.045, f * 0.066, l - 0.03, 0.09, 0.016)
          for (let k = 0; k < 6; k++) g.at(x - l / 2 + 0.12 + (k * (l - 0.24)) / 5, y, f * 0.074, f > 0 ? 0 : PI, () => g.ball(0, 0, 0, 0.022, { seg: 6 }), {})
        }
    })
}

/** Door leaves of the two gates, shared by all gates. */
export function gateLeaves(m) {
  const lods = (w, h) => [{ far: 45, build: (g) => leaves(g, w, h) }, { far: 400, build: (g) => leaves(g, w, h, { L: 1 }) }]
  m.proto('leaves-in', lods(4.26, 5.0), { shadow: 1 })
  m.proto('leaves-out', lods(3.3, 3.3), { shadow: 1 })
}
/**
 * o: { name, stop texts, text: [lines] on the outer lintel, inner: [lines], arch }. tower: names of protos for the turrets.
 */
export function gate(m, run, q, id, { seed = 1, ranges = RANGE, lines = null, innerLines = null, cross = true, ditch = true, bridge = true, only = false, axis = null, slope = null, turret = 'ot-square' } = {}) {
  const s0 = q.s, [cx, cz] = run.point(s0), yaw = axis ?? run.yaw(s0), p0 = run.P(s0)
  const dO = run.dO(s0), dS = run.dS(s0), dC = run.dC(s0), Q = run.Q(s0) - p0, K = run.K(s0) - p0, F = run.F(s0) - p0, W = D.height
  const R = slope ?? ((z) => road(run, q, z) - p0) // `only`: just the bridge and the ground from the outer wall outwards
  const t = G.t, { half, block, lane } = GATE, open = bridge ? lane : 0, ot = G.ot, O = G.walk2
  const w1 = 3.9, h1 = 3.9, w2 = 4.9, h2 = 4.2 // door-case and vaulted passage of the inner gate
  const RO = R(dO), wo = 3.2, ho = 3.3, topO = max(O, RO + 5.6)
  const here = (g, fn) => g.at(cx, p0, cz, yaw, fn)
  // Where the straight gate block meets the curved run: side ±1, offset d, level y (name of a curve, or a function of the station).
  const seam = (side, d, y, e = 0) => {
    const st = s0 - side * block, [x, z] = run.point(st, d(st)), a = x - cx, b = z - cz, c = Math.cos(yaw), n = Math.sin(yaw)
    return [a * c - b * n, run[y](st) - p0 + e, a * n + b * c]
  }
  const { dO: cO, dS: cS, dC: cC } = run, plus = (f, k) => (st) => f(st) + k
  const build = (L) => (g) => here(g, () => {
    const cols = L ? 40 : 2.4, tone = (o) => (L < 2 ? weather(o) : null), bev = L ? 0 : 0.025
    if (!only) {
    // ---- inner gate
    const rows = bandRows(-1.6, W + G.parapet, { top: W })
    const front = { x: half, y: -2, w: w1 + 0.9, h: h1 + 2, arch: 1 }, city = { x: half, y: -2, w: w2, h: h2 + 2, arch: 1 }
    g.at(-half, 0, t, 0, () => face(g, { x0: 0, x1: half * 2, rows, holes: [front], cols, ledge: !L, arcs: L ? 6 : 16, tone: tone({ foot: 0, top: W + 0.9, seed }) }))
    g.at(half, 0, -t, PI, () => face(g, { x0: 0, x1: half * 2, rows: bandRows(-1.6, W, { top: W }), holes: [city], cols, ledge: !L, arcs: L ? 6 : 16, tone: tone({ foot: 0, top: W, seed: seed + 1 }) }))
    g.at(0, 0, t, 0, () => {
      doorcase(g, w1, h1, { L, arch: true, depth: 0.9 })
      if (L < 2) g.use(M.brick, 0xf3dccb).arch(0, h1, RING, w1 / 2 + 0.55, 0.42, 0.045, { seg: L ? 8 : 24 })
    })
    // City side: brick arch in two rings.
    if (L < 2) for (const [r, d] of [[w2 / 2, 0.045], [w2 / 2 + 0.37, 0.03]]) g.use(M.brick, 0xf3dccb).at(0, 0, -t, PI, () => g.arch(0, h2, d / 2 - 0.005, r, 0.36, d, { seg: L ? 8 : 24 }))
    // Passage: vault, side walls, the step behind the door-case.
    const zi = t - 0.82
    if (L < 2) {
      g.use(M.brick, 0xe6d4c4, 1, 0.5).barrel(0, h2, (zi - t) / 2, w2 / 2, zi + t, { seg: L ? 8 : 20 })
      for (const s of [-1, 1]) g.at((s * w2) / 2, 0, s < 0 ? zi : -t, s < 0 ? PI / 2 : -PI / 2, () => face(g, { x0: 0, x1: zi + t, rows: bandRows(-1.6, h2, { top: h2, first: 0.6, stone: 1.3, courses: 4 }), cols, ledge: !L, tone: () => [0.95, 0.95, 0.95, 0.55] }))
      const ring = [...arc(w2 / 2, h2), [-w2 / 2, -1.6], [w2 / 2, -1.6]], hole = [...arc(w1 / 2, h1), [-w1 / 2, -1.6], [w1 / 2, -1.6]]
      g.use(M.ashlar, STONE, 0.95, 0.5).shape(ring, [hole], (a, b) => [a, b, zi], true)
    }
    // Walk over the gate.
    g.use(M.paving, 0xddd3c2).quad([-half, W, t - G.pt], [half, W, t - G.pt], [half, W, -t + 0.42], [-half, W, -t + 0.42])
    g.use(M.rubble, 0xeae1d2).quad([half, W, t - G.pt], [-half, W, t - G.pt], [-half, W + G.parapet, t - G.pt], [half, W + G.parapet, t - G.pt])
    g.use(M.limestone, 0xddd4c4).quad([-half, W + G.parapet, t], [half, W + G.parapet, t], [half, W + G.parapet, t - G.pt], [-half, W + G.parapet, t - G.pt])
    g.use(M.ashlar, STONE).box(0, W, -t + 0.21, half * 2, G.kerb, 0.42, { bevel: bev, skip: 'bottom' })
    // ---- signs over the arch
    if (L < 2) {
      if (cross) g.at(0, h1 + w1 / 2 + 1.55, t + 0.02, () => { g.use(M.marble, 0xf1ebdf).box(0, -0.15, 0, 1.3, 1.6, 0.12, { bevel: 0.02 }); g.at(0, 0, 0.09, () => P.cross(g, 1.3, { mat: M.marble, tint: 0xd8cfbf, t: 0.06 })) })
      if (innerLines && !L) g.at(0, h1 + w1 / 2 + (cross ? 3.3 : 1.5), t, () => slab(g, innerLines, { h: 0.17 }))
      for (const s of [-1, 1]) g.use(M.limestone, 0x15120f, 1, 0.08).quad([s * 1.7 - 0.2, 8.2, t + 0.012], [s * 1.7 + 0.2, 8.2, t + 0.012], [s * 1.7 + 0.2, 9.3, t + 0.012], [s * 1.7 - 0.2, 9.3, t + 0.012])
    }
    // ---- cross walls that close off the peribolos, with a side door and steps up to the terrace
    const z0 = t + 9.6, z1 = dO - ot, dz = [z0 + 0.9 + 0.65, 1.3], th = 0.85, topC = 2.75
    for (const s of [-1, 1]) {
      const len = z1 - z0, door = { x: dz[0] - z0, y: 0, w: dz[1], h: 1.9, arch: 1 }
      // Face to the road, face to the terrace.
      g.at(s * half, 0, s > 0 ? z1 : z0, s > 0 ? -PI / 2 : PI / 2, () => {
        const o = s > 0 ? { ...door, x: len - door.x } : door
        const rr = bandRows(-4.5, topC, { top: topC, first: 0.8 })
        face(g, { x0: 0, x1: len, rows: rr, holes: [o], cols, ledge: !L, arcs: L ? 5 : 10, tone: tone({ foot: -1, top: topC, seed: seed + 4 }) })
        face(g, { x0: 0, x1: len, rows: [{ a: -0.6, b: topC, mat: M.rubble, tint: 0xe9e0d0, out: 0 }], holes: [{ ...o, x: len - o.x }], cols: 40, map: (x, y) => [len - x, y, -th], nor: () => [0, 0, -1], arcs: L ? 5 : 10 })
        g.use(M.limestone, 0xe6decd, 1, 0.8)
        reveal(g, o, th, { ground: 0, seg: L ? 5 : 10 })
        if (!L) g.use(M.brick, 0xf3dccb).arch(o.x, o.h, RING, o.w / 2, 0.3, 0.045, { seg: 12 })
        g.use(M.limestone, 0xe0d7c6).box(len / 2, topC, -th / 2, len, 0.16, th + 0.16, { bevel: bev })
        g.use(M.paving, 0xd8cfbf).box(o.x, -0.25, -th / 2 + 0.02, dz[1] - 0.02, 0.255, th, { skip: 'bottom' })
      })
      const drop = -R(dz[0]), n = max(1, Math.round(drop / 0.18))
      if (drop > 0.05) g.use(M.limestone, 0xe0d8c8).at(s * (half - n * 0.3), -drop - 0.001, dz[0], (-s * PI) / 2, () => g.stairs(0, 0, 0, 1.5, n, drop / n, 0.3, { bevel: bev, ramp: false }))
    }
    // ---- outer gate
    g.at(0, 0, dO, () => {
      const H = topO, rr = bandRows(RO - 2, H + 0.95, { top: H, first: 0.9 }), a = wo / 2 + 0.4, hole = { x: 2.8, y: RO - 3, w: wo + 0.8, h: ho + 3 + 0.5 }
      const W2 = 5.6
      for (const s of [1, -1])
        g.at(-s * 2.8, 0, s * ot, s > 0 ? 0 : PI, () => face(g, { x0: 0, x1: W2, rows: s > 0 ? rr : rr.filter((r) => r.a < H).map((r) => ({ ...r, b: min(r.b, H + 0.5) })), holes: [hole], cols, ledge: !L, tone: tone({ foot: RO, top: H + 0.9, seed: seed + 6 }) }))
      // Reveals and soffit
      g.use(M.ashlar, STONE, 0.95, 0.6)
      for (const s of [-1, 1]) {
        const x = s * a, f = [[x, RO - 0.6, ot], [x, RO - 0.6, -ot], [x, RO + ho + 0.5, -ot], [x, RO + ho + 0.5, ot]]
        g.quad(...(s < 0 ? f : f.reverse()))
      }
      g.use(M.planks, 0xa08a6c, 0.8, 0.5).quad([-a, RO + ho + 0.5, -ot], [a, RO + ho + 0.5, -ot], [a, RO + ho + 0.5, ot], [-a, RO + ho + 0.5, ot])
      // Flat top with battlements
      g.use(M.paving, 0xd8cebc).quad([-2.8, H, ot], [2.8, H, ot], [2.8, H, -ot], [-2.8, H, -ot])
      g.use(M.ashlar, STONE).box(0, H, ot - 0.29, W2, 0.95, 0.58, { skip: 'bottomfront' }).box(0, H, -ot + 0.2, W2, 0.5, 0.4, { skip: 'bottomback' })
      for (const s of [-1, 1]) {
        const f = [[s * 2.8, O - 0.4, ot], [s * 2.8, O - 0.4, -ot], [s * 2.8, H + 0.5, -ot], [s * 2.8, H + 0.5, ot]]
        g.quad(...(s > 0 ? f : f.reverse()))
      }
      if (L < 3) for (const x of [-1.95, 0, 1.95]) g.use(M.ashlar, STONE, 0.98).box(x, H + 0.95, ot - 0.29, 1.35, 0.95, 0.58, { bevel: bev, skip: 'bottom' }).use(M.limestone, 0xdcd4c3).box(x, H + 1.9, ot - 0.29, 1.45, 0.12, 0.68, { bevel: bev })
      g.at(0, RO, ot, () => {
        doorcase(g, wo, ho, { L, f: 0.42, depth: 0.8 })
        if (L < 2) g.use(M.brick, 0xf3dccb).arch(0, ho + 0.62, RING, wo / 2 + 0.1, 0.36, 0.045, { seg: L ? 8 : 20, rise: 0.62 })
        if (!L && lines) lines.forEach((l, i) => g.at(0, ho + 0.3 - i * 0.13, 0.126, () => letters(g, l, 0.085)))
        if (!L) g.at(0, ho + 0.78, 0.02, () => P.cross(g, 0.62, { mat: M.marble, tint: 0xf1ebdf, t: 0.08 }))
      })
    })
    }
    // Outer wall behind the turrets and the ground between.
    for (const s of [-1, 1]) {
      const xa = 2.8, xb = block, x = (s * (xa + xb)) / 2, w = xb - xa
      if (!only) {
      g.use(M.ashlar, STONE, 0.97).box(x, -1.2, dO, w, O + 1.2, 2 * ot, { skip: 'bottomtop' })
      g.use(M.paving, 0xd8cebc).quad([x - w / 2, O, dO + ot], [x + w / 2, O, dO + ot], [x + w / 2, O, dO - ot], [x - w / 2, O, dO - ot])
      } else {
        // The road comes down from the threshold on a low embankment.
        const e = lane + 0.45, za = dO + ot - 0.2, q = [[s * e, Q - 0.3, za], [s * e, Q - 0.3, dS], [s * e, R(dS) + 0.02, dS], [s * e, R(za) + 0.02, za]]
        g.use(M.rubble, 0xe4dccd).quad(...(s < 0 ? q : q.reverse()))
      }
      // Breastwork up to the causeway
      const bw = block - open
      g.use(M.ashlar, STONE).box(s * (open + bw / 2), Q - 0.4, dS - G.bt / 2, bw, 0.4 + G.breast, G.bt, { bevel: bev, skip: 'bottom' })
      if (L < 2) for (const k of bridge ? [0.75, 2.45] : [0.75, 2.45, 4.15, 5.85]) g.box(s * (open + 0.2 + k), Q + G.breast, dS - G.bt / 2, 1.15, 0.72, 0.5, { bevel: bev, skip: 'bottom' })
    }
    // ---- causeway
    if (ditch && bridge) {
      const zs = dS - 0.4, ze = dC + 0.7, yq = (z) => R(z) + 0.02, m1 = L ? 2 : 6
      for (const s of [-1, 1]) {
        // Solid masonry fill; the shoulders outside the parapets end at the dams of the moat.
        for (let i = 0; i < m1; i++) {
          const e = (k) => { const d = (st) => lerp(cS(st), cC(st), k), o = seam(s, d, 'P'), z = lerp(dS, dC, k), y = yq(z) - 0.42; return [[o[0], y, o[2]], [s * (lane + 0.2), y, z]] }
          const [a0, a1] = e(i / m1), [b0, b1] = e((i + 1) / m1), f = [a0, b0, b1, a1]
          g.use(M.rubble, 0xe2d8c6, 0.9 + 0.08 * sin(i * 2.7 + s)).quad(...(s < 0 ? f : f.reverse()))
          // Coping of long slabs on the outer edge
          if (abs(a0[0] - a1[0]) < 0.7) continue
          const dx = b0[0] - a0[0], dy = b0[1] - a0[1], dz = b0[2] - a0[2], l = Math.hypot(dx, dz), q = L ? 1 : max(1, Math.round(l / 1.3))
          for (let k = 0; k < q; k++) { const v = (k + 0.5) / q; g.use(M.limestone, 0xe0d7c6, 0.92 + 0.08 * sin(i * 5.1 + k * 2.3)).at(a0[0] + dx * v - s * 0.2, a0[1] + dy * v, a0[2] + dz * v, Math.atan2(dx, dz), () => g.box(0, -0.14, 0, 0.5, 0.24, l / q - 0.012, { bevel: bev, skip: 'bottom' }), { pitch: -Math.atan2(dy, l) }) }
        }
        // Parapets follow the slope.
        const m0 = 8
        for (let i = 0; i < m0; i++) {
          const a = lerp(zs, ze, i / m0), b = lerp(zs, ze, (i + 1) / m0), len2 = b - a, tilt = Math.atan2(yq(b) - yq(a), len2)
          g.use(M.limestone, 0xe6decd, 0.92 + 0.1 * sin(i * 2.4 + s)).at(s * (lane + 0.13), (yq(a) + yq(b)) / 2, (a + b) / 2, 0, () => g.box(0, -0.1, 0, 0.44, 0.95, len2 - 0.015, { bevel: bev, skip: 'bottom' }), { pitch: -tilt })
        }
      }
    }
    // ---- road
    const zl = [...(only ? [dO + ot - 0.2] : [-9, -t, t, t + 9.6, t + 11.15, dO - ot, dO + ot]), bridge ? dS : dO + 9, ...(bridge ? [...[1, 2, 3].map((k) => lerp(dS, dC, k / 4)), dC, dC + D.berm] : [])]
    for (let i = 0; i + 1 < zl.length; i++) {
      const parts = L ? 1 : max(1, Math.round((zl[i + 1] - zl[i]) / 1.6)), inDoor = zl[i] >= -t && zl[i] < t
      for (let k = 0; k < parts; k++) {
        const a = lerp(zl[i], zl[i + 1], k / parts), b = lerp(zl[i], zl[i + 1], (k + 1) / parts), end = (z) => (z < -t ? -0.1 * smooth(-t, -9, z) : z > dC ? 0.09 - 0.2 * smooth(dC + 4, dC + D.berm, z) : 0.02)
        const e = lane + 0.05, ya = R(a) + end(a), yb = R(b) + end(b), c = 0.92 + 0.12 * sin(a * 5.1)
        g.use(M.paving, 0xe4dccd, c)
        const u = L ? 0 : 0.22 * sin(a * 1.9), v = L ? 0 : 0.22 * sin(b * 1.9), w = a < -t || a >= dC - 0.1 ? 2.5 : inDoor ? 2.5 : 2.7
        g.quad([-w - u, ya, b === a ? a : a], [-w - v, yb, b], [w + v, yb, b], [w + u, ya, a])
        g.use(M.gravel, 0xe2d6c2)
        const out = a >= dO - 0.1 || a < -t ? e + 0.4 : half + 0.05
        g.quad([-out, ya - 0.02, a], [-out, yb - 0.02, b], [-w - v, yb, b], [-w - u, ya, a])
        g.quad([w + u, ya, a], [w + v, yb, b], [out, yb - 0.02, b], [out, ya - 0.02, a])
      }
    }
    // Counterscarp kerb and berm beside the causeway, and the scarp where there is no bridge.
    if (ditch)
      for (const s of [-1, 1]) {
        const lo = max(0, open - 0.3), inn = open + (bridge ? 0.35 : 0)
        const strip = (d0, d1, h0, h1, z0, z1) => {
          const f = [seam(s, d0, 'K', h0), seam(s, d1, 'K', h1), [s * inn, K + h1, z1], [s * inn, K + h0, z0]]
          g.quad(...(s < 0 ? f : f.reverse()))
        }
        g.use(M.limestone, 0xd6ccba)
        strip(cC, plus(cC, 0.5), 0.42, 0.42, dC, dC + 0.5)
        g.use(M.ashlar, 0xe0d7c6)
        strip(plus(cC, 0.5), plus(cC, 0.5), 0.42, -0.3, dC + 0.5, dC + 0.5)
        strip(cC, cC, -0.7, 0.42, dC, dC)
        if (bridge) continue
        const w = block, x = s > 0 ? 0 : -block
        g.at(x, Q, dS, 0, () => face(g, { x0: 0, x1: w, rows: bandRows(-8.4, -0.3, { top: -0.4, first: 0.7, mat: M.rubble, tint: 0xeee6d8, stone: 1.9 }), cols, ledge: !L, map: (a, y, o) => [a, y, o - 0.05 * y], tone: tone({ foot: F - Q, top: 0.9, seed: seed + 22, damp: 1.5 }) }))
        g.at(x + w, K, dC, PI, () => face(g, { x0: 0, x1: w, rows: bandRows(-9.5, -0.3, { top: 0, first: 0.6, mat: M.rubble, tint: 0xe9e0d0, brick: 0, stone: 2.2 }), cols, ledge: !L, map: (a, y, o) => [a, y, o - 0.05 * y], tone: tone({ foot: F - K, top: 0.5, seed: seed + 23, damp: 1.5 }) }))
      }
  })
  // Ground beside the road, up to its shoulders
  for (const s of [-1, 1]) for (const [only2, inner] of only ? [['QK', open - 0.3]] : [['P', half + 0.4], ['QK', max(0, open - 0.3)]]) {
    if (!only || bridge) terraces(m, run, min(s0 - s * inner, s0 - s * block), max(s0 - s * inner, s0 - s * block), id + '-pad' + only2 + (s > 0 ? 1 : 0), { ditch, only: only2, r0: ranges[0] })
  }
  m.part(id + '-near', { far: ranges[0] + 10 }, build(0))
  m.part(id + '-mid', { near: ranges[0] + 10, far: ranges[1] }, build(1))
  m.part(id + '-far', { near: ranges[1] }, build(2))
  const at = (x, z) => [cx + x * Math.cos(yaw) + z * Math.sin(yaw), cz - x * Math.sin(yaw) + z * Math.cos(yaw)]
  if (!only) for (const s of [-1, 1]) {
    const [x, z] = at(s * 5, dO + ot)
    m.instance(turret, x, p0 + O, z, yaw, { tint: 0xfaf4ea })
  }
  if (!only) for (const [name, z, y] of [['leaves-in', t - 0.96, R(t - 0.96)], ['leaves-out', dO + 0.35, RO]]) {
    const [x, q] = at(0, z)
    m.instance(name, x, p0 + y, q, yaw)
  }
  if (!only) for (const k of [-1, 0, 1]) {
    const [x, z] = at(k * 2.16, t - 0.31)
    m.instance('merlon' + (k + 1), x, p0 + W + G.parapet - 0.03, z, yaw)
  }
  m.collide((g) => here(g, () => {
    const box = (x0, x1, y0, y1, z0, z1) => g.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0)
    for (const s of [-1, 1]) {
      const b = (x0, x1, ...r) => (s > 0 ? box(x0, x1, ...r) : box(-x1, -x0, ...r))
      const z0 = t + 9.6, z1 = dO - ot
      if (!only) {
      b(w2 / 2, half, -2, W, -t, t)
      b(w1 / 2, w2 / 2, -2, W, t - 0.82, t)
      b(w1 / 2, w2 / 2, -2, 5, t - 2.7, t - 0.82) // open leaf
      b(half, half + 0.85, -4, 3, z0 - 0.6, z0 + 0.9)
      b(half, half + 0.85, -4, 3, z0 + 2.2, z1)
      b(half, half + 0.85, -0.4, 0, z0 + 0.9, z0 + 2.2)
      b(wo / 2, 2.8, RO - 2, topO, dO - ot, dO + ot)
      b(wo / 2 - 0.05, wo / 2 + 0.15, RO - 2, RO + ho, dO - 1.25, dO + 0.4)
      b(2.8, block, -4, O, dO - ot, dO + ot)
      }
      b(max(0, open - 0.1), block, Q - 1, Q + 1.8, dS - G.bt, dS)
      const pad = (x0, x1, y, za, zb, yb = y) => g.quad([s * x0, y, za], [s * x1, y, za], [s * x1, yb, zb], [s * x0, yb, zb])
      if (!only) pad(half, block, 0, t, dO - ot)
      pad(0, block, Q, dO + ot, dS)
      pad(0, block, K + 0.04, dC, dC + D.berm, K - 0.1)
      if (bridge) pad(lane, block + 0.4, Q - 0.4, dS, dC, K - 0.4)
      else pad(0, block, F, dS, dC)
      const drop = -R(z0 + 1.55), n = max(1, Math.round(drop / 0.18))
      if (drop > 0.05 && !only) g.quad([s * (half - n * 0.3 - 0.2), -drop, z0 + 0.8], [s * half, 0, z0 + 0.8], [s * half, 0, z0 + 2.3], [s * (half - n * 0.3 - 0.2), -drop, z0 + 2.3])
      if (ditch && !bridge) g.quad([0, F - 1.5, dC], [s * block, F - 1.5, dC], [s * block, K + 1.1, dC], [0, K + 1.1, dC])
      if (ditch && bridge) {
        // Parapets of the causeway, its flank, moat walls
        g.quad([s * lane, F - 1.5, dS - 0.4], [s * lane, F - 1.5, dC + 0.7], [s * lane, K + 1.2, dC + 0.7], [s * lane, Q + 1.2, dS - 0.4])
        g.quad([s * (lane + 0.45), F - 1.5, dS - 0.4], [s * (lane + 0.45), F - 1.5, dC + 0.7], [s * (lane + 0.45), K + 1.2, dC + 0.7], [s * (lane + 0.45), Q + 1.2, dS - 0.4])
        g.quad([s * lane, F - 1.5, dC], [s * block, F - 1.5, dC], [s * block, K + 1.1, dC], [s * lane, K + 1.1, dC])
      }
    }
    if (!only) {
      box(-w2 / 2, w2 / 2, h2 + w2 / 2, W, -t, t)
      box(-half, half, W, W + 2, t - G.pt, t)
      box(-half, half, W, W + 1.15, -t, -t + 0.42)
    }
    const zl = only ? [dO + ot - 0.2, lerp(dO + ot, dS, 0.5), dS, dC, dC + D.berm] : [-9, -t, t, dO + ot, dS, dC, dC + D.berm]
    for (let i = 0; i + 1 < (bridge ? zl.length : 5); i++) g.quad([-half, R(zl[i]) + (i ? 0.02 : -0.1), zl[i]], [half, R(zl[i]) + (i ? 0.02 : -0.1), zl[i]], [half, R(zl[i + 1]) + (i < 5 ? 0.02 : -0.1), zl[i + 1]], [-half, R(zl[i + 1]) + (i < 5 ? 0.02 : -0.1), zl[i + 1]])
  }))
  return { at, R, p0, yaw, dO, dS, dC, W }
}
export { abs, ceil, random }
