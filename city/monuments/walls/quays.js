// Quays, moles, jetties and what belongs to them. World coordinates, y = 0 is the sea.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, hypot, lerp, max, min, pow, random, sin } from '../../kit/geom.js'
import { bandRows, face, weather } from './masonry.js'

const GRANITE = 0xded6c8
/** Offset of an open polyline by d along its outward normals (sign s), mitred at the corners. */
export function offset(pts, d, s = 1) {
  const n = pts.length, dir = pts.slice(1).map((b, i) => { const a = pts[i], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] })
  return pts.map((p, i) => {
    const a = dir[max(0, i - 1)], b = dir[min(n - 2, i)], u = [s * (a[1] + b[1]), -s * (a[0] + b[0])], k = (2 * d) / max(0.5, u[0] ** 2 + u[1] ** 2)
    return [p[0] + u[0] * k, p[1] + u[1] * k]
  })
}
const yawTo = (nx, nz) => Math.atan2(nx, nz)
/** Ashlar face from a to b looking along (nx, nz), from y0 to y1 with a coping of large blocks. */
export function wallFace(g, a, b, nx, nz, y0, y1, L, seed) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), yaw = yawTo(nx, nz), left = (b[0] - a[0]) * cos(yaw) - (b[1] - a[1]) * sin(yaw) > 0 ? a : b
  g.at(left[0], 0, left[1], yaw, () => {
    face(g, { x0: 0, x1: l, rows: bandRows(y0, y1 - 0.34, { top: y1 - 0.34, first: 1.3, brick: 0, stone: 1.5, tint: 0xd9d0c1 }), cols: L ? 40 : 2.75, ledge: false, u0: seed * 1.7, tone: L < 2 ? weather({ foot: 0.35, top: 9, seed, damp: 2.2 }) : null })
    const n = L ? 1 : max(1, Math.round(l / 2.3)), r = random(seed)
    for (let i = 0; i < n; i++) g.use(M.limestone, GRANITE, 0.92 + r() * 0.12).box(((i + 0.5) * l) / n, y1 - 0.34, -0.36, l / n - (L ? 0 : 0.015), 0.34, 0.92, { bevel: L ? 0 : 0.03, skip: 'back' })
    // Seaweed line
    if (L < 2) g.use(M.grass, 0x6f7a4a, 0.7).quad([0, -0.5, 0.012], [l, -0.5, 0.012], [l, 0.16, 0.012], [0, 0.16, 0.012])
  })
}
/**
 * Quay along an open polyline. d0: water face, d1: rear edge, both measured outwards (away from the basin). double: water on both sides
 * (a mole) with a breakwater wall along the outer edge. ends: [start, end] closed with a face.
 */
export function quay(m, id, line, { s = 1, d0 = -3, d1 = 6.5, y = 1.75, double = false, ends = [false, false], seed = 1, bed = -4.6, wall = double } = {}) {
  const A = offset(line, d0, s), B = offset(line, d1, s), C = offset(line, d1 - 1.7, s), n = line.length - 1, nor = (i) => { const a = line[i], b = line[i + 1], l = hypot(b[0] - a[0], b[1] - a[1]); return [(s * (b[1] - a[1])) / l, (-s * (b[0] - a[0])) / l] }
  for (let i = 0; i < n; i++) {
    const [nx, nz] = nor(i), l = hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1])
    const build = (L) => (g) => {
      wallFace(g, A[i], A[i + 1], -nx, -nz, bed, y, L, seed + i)
      const k = L ? 1 : max(1, Math.round(l / 5)), r = random(seed * 7 + i), P = (Q, t) => [lerp(Q[i][0], Q[i + 1][0], t), lerp(Q[i][1], Q[i + 1][1], t)], E = offset(line, d0 + 0.8, s), F = double ? C : B
      const quad = (a, b, c, d, ya, yb) => { const q = [[a[0], ya, a[1]], [b[0], ya, b[1]], [c[0], yb, c[1]], [d[0], yb, d[1]]]; s > 0 ? g.quad(...q) : g.quad(...q.reverse()) }
      for (let j = 0; j < k; j++) { g.use(M.paving, 0xd9d0c0, 0.9 + r() * 0.14); quad(P(E, j / k), P(E, (j + 1) / k), P(F, (j + 1) / k), P(F, j / k), y - 0.015, y) }
      if (!double) { const G = offset(line, d1 + 2.6, s); g.use(M.gravel, 0xd8cebc); quad(P(B, 0), P(B, 1), P(G, 1), P(G, 0), y, y - 1.3) } else {
        // Breakwater wall
        const top = y + (wall ? 1.7 : 0)
        wallFace(g, B[i], B[i + 1], nx, nz, bed - 1, top, L, seed + i + 40)
        if (wall) wallFace(g, C[i], C[i + 1], -nx, -nz, y - 0.4, top, L, seed + i + 60)
        else { g.use(M.paving, 0xd9d0c0); quad(P(C, 0), P(C, 1), P(B, 1), P(B, 0), y, y) }
      }
      ends.forEach((on, e) => {
        if (!on || i !== (e ? n - 1 : 0)) return
        const p = e ? n : 0, dx = (e ? 1 : -1) * (line[i + 1][0] - line[i][0]), dz = (e ? 1 : -1) * (line[i + 1][1] - line[i][1])
        wallFace(g, A[p], double ? C[p] : B[p], dx / l, dz / l, bed, y, L, seed + 80 + e)
        if (double) wallFace(g, C[p], B[p], dx / l, dz / l, bed, y + (wall ? 1.7 : 0), L, seed + 90 + e)
      })
    }
    m.part(`${id}-${i}-near`, { far: 85 }, build(0))
    m.part(`${id}-${i}-mid`, { near: 85, far: 420 }, build(1))
    m.part(`${id}-${i}-far`, { near: 420 }, build(2))
    // Reused column shafts as bollards, iron rings in the face
    const k = max(1, Math.floor(l / 10.5)), q = hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]), ux = (A[i + 1][0] - A[i][0]) / q, uz = (A[i + 1][1] - A[i][1]) / q, r = random(seed * 3 + i)
    for (let j = 0; j < k; j++) {
      const t = ((j + 0.5) * q) / k, x = A[i][0] + ux * t, z = A[i][1] + uz * t
      m.instance('bollard', x + nx * 1.15, y, z + nz * 1.15, r() * 6, { scale: 0.9 + r() * 0.25, tint: r.pick([0xffffff, 0xe6dccb, 0xcfc4b4]), pitch: (r() - 0.5) * 0.12 })
      m.instance('mooring', x + ux * 2.4 - nx * 0.02, y - 0.62, z + uz * 2.4 - nz * 0.02, yawTo(-nx, -nz))
    }
    m.collide((g) => {
      const v = (p, h) => [p[0], h, p[1]], F = double && wall ? C : B
      g.quad(v(A[i], y), v(A[i + 1], y), v(F[i + 1], y), v(F[i], y))
      g.quad(v(A[i], bed), v(A[i + 1], bed), v(A[i + 1], y - 0.02), v(A[i], y - 0.02))
      if (double) { g.quad(v(B[i], bed), v(B[i + 1], bed), v(B[i + 1], y + (wall ? 1.7 : -0.02)), v(B[i], y + (wall ? 1.7 : -0.02))); if (wall) g.quad(v(C[i], y - 0.4), v(C[i + 1], y - 0.4), v(C[i + 1], y + 1.7), v(C[i], y + 1.7)).quad(v(C[i], y + 1.7), v(C[i + 1], y + 1.7), v(B[i + 1], y + 1.7), v(B[i], y + 1.7)) }
      else { const G = offset(line, d1 + 2.6, s); g.quad(v(B[i], y), v(B[i + 1], y), v(G[i + 1], y - 1.3), v(G[i], y - 1.3)) }
    })
  }
  return { A, B, nor, at: (i, t, d) => { const O = offset(line, d, s); return [lerp(O[i][0], O[i + 1][0], t), lerp(O[i][1], O[i + 1][1], t)] } }
}
/** Mole on arches from a to b (the old way of keeping a harbour from silting): water flows through. */
export function arcade(m, id, a, b, { w = 6.4, y = 3, span = 4.4, pier = 3.2, seed = 1 } = {}) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.round((l - pier) / (span + pier)), p = (l - n * span) / (n + 1), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), spring = 0.35, r = span / 2, top = y - 0.34
  const build = (L) => (g) => g.at(a[0], 0, a[1], yaw, () => {
    const seg = [16, 8, 4][L], holes = Array.from({ length: n }, (_, i) => ({ x: p + r + i * (span + p), y: -7, w: span, h: 7 + spring, arch: 1 }))
    for (const f of [1, -1]) g.at(f > 0 ? 0 : l, 0, (f * w) / 2, f > 0 ? 0 : PI, () => {
      const H = f > 0 ? holes : holes.map((o) => ({ ...o, x: l - o.x }))
      face(g, { x0: 0, x1: l, rows: bandRows(-6, top, { top, first: 1.1, brick: 0, stone: 1.5, tint: 0xd9d0c1 }), holes: H, cols: L ? 40 : 2.75, ledge: false, arcs: seg, tone: L < 2 ? weather({ foot: 0.3, top: 9, seed: seed + f, damp: 2.2 }) : null })
      if (L < 2) for (const o of H) g.use(M.limestone, 0xe0d7c6).arch(o.x, spring, 0.02, r, 0.5, 0.06, { seg })
      const k = L ? 1 : Math.round(l / 2.3)
      for (let i = 0; i < k; i++) g.use(M.limestone, GRANITE, 0.94 + 0.08 * sin(i * 5)).box(((i + 0.5) * l) / k, top, -0.36, l / k - (L ? 0 : 0.015), 0.34, 0.92, { bevel: L ? 0 : 0.03 })
    })
    for (const o of holes) {
      g.use(M.ashlar, 0xcfc5b5, 0.85, 0.7).barrel(o.x, spring, 0, r, w, { seg })
      for (const s of [-1, 1]) { const x = o.x + s * r, q = [[x, -6, w / 2], [x, -6, -w / 2], [x, spring, -w / 2], [x, spring, w / 2]]; g.quad(...(s < 0 ? q : q.reverse())) }
    }
    // Pointed cutwaters towards the sea
    if (L < 2) for (let i = 0; i <= n; i++) { const x = p / 2 + i * (span + p); g.use(M.ashlar, 0xd6ccbc, 0.9).at(x, -6, w / 2, 0, () => g.prismY([[-p / 2 + 0.2, 0], [0, 1.7], [p / 2 - 0.2, 0]], 6.9, { bevel: 0 })) }
    g.use(M.paving, 0xd9d0c0).quad([0, y, w / 2 - 0.8], [l, y, w / 2 - 0.8], [l, y, -w / 2 + 0.8], [0, y, -w / 2 + 0.8])
    for (const [x, q] of [[0, -PI / 2], [l, PI / 2]]) g.at(x, 0, x ? w / 2 : -w / 2, q, () => face(g, { x0: 0, x1: w, rows: bandRows(-6, y, { top, brick: 0, stone: 1.5, tint: 0xd9d0c1 }), cols: 3, ledge: false }))
  })
  m.part(id + '-near', { far: 110 }, build(0))
  m.part(id + '-mid', { near: 110, far: 450 }, build(1))
  m.part(id + '-far', { near: 450 }, build(2))
  m.collide((g) => g.at(a[0], 0, a[1], yaw, () => { g.box(l / 2, y - 1.4, 0, l, 1.4, w); for (let i = 0; i <= n; i++) g.box(p / 2 + i * (span + p), -6, 0, p, y + 5, w) }))
  for (let i = 0; i <= n; i += 2) for (const s of [1, -1]) { const x = p / 2 + i * (span + p), z = s * (w / 2 - 0.9); m.instance('bollard', a[0] + x * cos(yaw) + z * sin(yaw), y, a[1] - x * sin(yaw) + z * cos(yaw), i) }
}

/** Small things: bollards, rings, steps down to the water, timber jetties, sheds, timber. */
export function harbourProtos(m) {
  m.proto('bollard', [{ far: 60, build: (g) => { g.use(M.marble, 0xcfc6b6).cyl(0, -0.3, 0, 0.27, 1.12, { seg: 18, top: 0.25 }); g.lathe([[0.25, 0.8], [0.3, 0.84], [0.3, 0.92], [0.2, 0.96], [0, 0.96]], { seg: 18 }); g.use(M.reed, 0xb59a6c); for (let i = 0; i < 3; i++) g.tube(Array.from({ length: 13 }, (_, k) => [0.285 * cos((k * PI) / 6), 0.3 + i * 0.045, 0.285 * sin((k * PI) / 6)]), 0.022, { seg: 5, closed: true }) } }, { far: 260, build: (g) => g.use(M.marble, 0xcfc6b6).cyl(0, 0, 0, 0.27, 0.94, { seg: 7 }) }], { shadow: 1, solid: 'cylinder' })
  m.proto('mooring', [{ far: 70, build: (g) => { g.use(M.limestone, 0xd6ccbb).box(0, -0.2, 0, 0.5, 0.45, 0.16, { bevel: 0.02 }); g.use(M.iron, 0x6a5040).tube(Array.from({ length: 15 }, (_, k) => [0.17 * sin((k * PI) / 7), -0.12 + 0.17 * cos((k * PI) / 7), 0.13]), 0.026, { seg: 7, closed: true }).box(0, 0.02, 0.06, 0.09, 0.09, 0.14) } }], { shadow: false })
  // Steps along the face: origin on the edge of the quay (its top at y = 0), outwards +Z, going down towards +X.
  const steps = (L) => (g) => {
    const n = 9
    for (let i = 0; i < n; i++) g.use(M.limestone, 0xd3c9b9, lerp(1, 0.68, i / n)).box(-2.2 + i * 0.36, -5 , 0.72, 0.38, 5 - 0.24 * (i + 1), 1.5, { bevel: L ? 0 : 0.02, skip: 'bottom' })
    g.use(M.limestone, 0xb9b09f, 0.7).box(1.95, -5, 0.72, 1.5, 5 - 0.24 * (n + 1), 1.5, { bevel: L ? 0 : 0.02, skip: 'bottom' })
  }
  m.proto('water-steps', [{ far: 70, build: steps(0) }, { far: 350, build: steps(1) }], { shadow: 1 })
  const jetty = (L) => (g) => {
    const len = 24, w = 3.4, r = random(4)
    if (L === 2) { g.use(M.timber, 0xa28d72, 0.9).box(0, -0.35, len / 2, w, 0.35, len); for (let z = 3; z < len; z += 7) for (const s of [-1, 1]) g.box((s * w) / 2, -4, z, 0.3, 4.5, 0.3); return }
    for (let z = 0.6; z < len + 0.1; z += 3.35) {
      for (const s of [-1, 1]) { const high = (Math.round(z) + (s > 0 ? 2 : 0)) % 3 === 0; g.use(M.timber, r.pick([0x8f7b64, 0x9d8970, 0x7f6d58]), 0.85).cyl(s * (w / 2 - 0.08), -5.5, z, 0.17, 5.5 + (high ? 0.85 : -0.1), { seg: L ? 6 : 11, top: 0.15 }) }
      g.use(M.timber, 0x92806a, 0.85).box(0, -0.42, z, w + 0.3, 0.24, 0.22, { bevel: L ? 0 : 0.02 })
      if (!L) for (const s of [-1, 1]) g.tube([[s * (w / 2 - 0.1), -2.4, z + 0.05], [-s * (w / 2 - 0.1), -0.4, z + 0.05]], 0.06, { seg: 6 })
    }
    for (const x of [-1.2, 0, 1.2]) g.use(M.timber, 0x8d7a63, 0.8).box(x, -0.2, len / 2, 0.18, 0.14, len, { bevel: 0 })
    const n = L ? 12 : 72
    for (let i = 0; i < n; i++) g.use(M.planks, r.pick([0xb8a68c, 0xa8967c, 0xc4b298, 0x9c8a72]), 0.88 + r() * 0.16).box((r() - 0.5) * 0.12, -0.06, ((i + 0.5) * len) / n, w + (L ? 0 : r() * 0.2), 0.06, len / n - (L ? 0 : 0.02), { skip: 'bottom' })
  }
  m.proto('jetty', [{ far: 55, build: jetty(0) }, { far: 240, build: jetty(1) }, { far: 1200, build: jetty(2) }], { shadow: 1 })
  // Open shed with a tiled roof, 12 × 6 m.
  const shed = (L) => (g) => {
    const w = 12, d = 6, h = 3
    for (let i = 0; i < 5; i++) for (const z of [-d / 2, d / 2]) { const x = -w / 2 + (i * w) / 4; g.use(M.timber, 0x9b866b, 0.92).box(x, 0, z, 0.24, h, 0.24, { bevel: L ? 0 : 0.02 }); if (L < 2) g.use(M.limestone, 0xd0c7b6).box(x, 0, z, 0.5, 0.22, 0.5, { bevel: L ? 0 : 0.03 }) }
    g.use(M.timber, 0x927d63, 0.9)
    for (const z of [-d / 2, d / 2]) g.box(0, h, z, w + 0.6, 0.24, 0.24)
    if (L < 2) for (let i = 0; i < 5; i++) { const x = -w / 2 + (i * w) / 4; g.box(x, h, 0, 0.2, 0.22, d + 0.3); for (const s of [-1, 1]) g.tube([[x, h + 0.24, (s * d) / 2], [x, h + 1.6, 0]], 0.09, { seg: 5 }) }
    for (const s of [-1, 1]) { const e = s * (d / 2 + 0.55), q = [[-w / 2 - 0.5, h + 0.05, e], [w / 2 + 0.5, h + 0.05, e], [w / 2 + 0.5, h + 1.72, 0], [-w / 2 - 0.5, h + 1.72, 0]]; g.use(M.rooftile, 0xf0e2d2).quad(...(s > 0 ? q : q.reverse())); const u = q.map(([x, y, z]) => [x, y - 0.1, z]); g.use(M.planks, 0x8c7860, 0.6, 0.5).quad(...(s > 0 ? u.reverse() : u)) }
    if (L < 2) g.use(M.rooftile, 0xe6d6c4).box(0, h + 1.68, 0, w + 1, 0.12, 0.3, { bevel: L ? 0 : 0.04 })
    // Goods against the back
    if (L < 2) { const r = random(9); for (let i = 0; i < 9; i++) { const x = -5 + i * 1.2; r.chance(0.5) ? g.use(M.planks, 0xb59a78).box(x, 0, -2.2 + r() * 0.5, 0.9, 0.8 + r() * 0.5, 0.8, { bevel: L ? 0 : 0.02 }) : g.use(M.cloth, 0xc7b48e).at(x, 0.36, -2.1, r(), () => g.ball(0, 0, 0, 0.46, { seg: L ? 6 : 10, sy: 0.85 })) } }
  }
  m.proto('shed', [{ far: 60, build: shed(0) }, { far: 260, build: shed(1) }, { far: 1300, build: shed(2) }], { shadow: 1, solid: null })
  const logs = (L) => (g) => { const r = random(3); for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) g.use(M.timber, r.pick([0xb79f80, 0xa38c6e, 0xc4ad8d]), 0.85 + r() * 0.15).at(-4 + r() * 0.5, 0.24 + j * 0.42, (i - (5 - j) / 2) * 0.5, 0, () => g.cyl(0, 0, 0, 0.24, 7.5 + r(), { seg: L ? 6 : 11, top: 0.2 }), { roll: -PI / 2 }) }
  m.proto('logs', [{ far: 60, build: logs(0) }, { far: 260, build: logs(1) }], { shadow: 1, solid: 'box' })
  const boards = (L) => (g) => { const r = random(6); for (let j = 0; j < 9; j++) { if (!L && j % 3 === 0) for (const x of [-2.4, 0, 2.4]) g.use(M.timber, 0x9a866c).box(x, j * 0.13, 0, 0.1, 0.07, 1.5); for (let i = 0; i < (L ? 1 : 4); i++) g.use(M.planks, r.pick([0xd0b48e, 0xc2a680, 0xdcc29c]), 0.9 + r() * 0.1).box((r() - 0.5) * 0.3, j * 0.13 + 0.07, L ? 0 : (i - 1.5) * 0.36, 6.2, 0.055, L ? 1.4 : 0.33) } }
  m.proto('boards', [{ far: 50, build: boards(0) }, { far: 200, build: boards(1) }], { shadow: 1, solid: 'box' })
}

/** Lighthouse on a mole: a stepped tower with an open fire on top. Origin at its foot, door towards +X. */
export function lighthouse(m, x, y, z, yaw, { id = 'light', h = 15 } = {}) {
  const build = (L) => (g) => g.at(x, y, z, yaw, () => {
    const stage = (w, y0, y1, seed) => { for (let k = 0; k < 4; k++) g.at((w / 2) * [-1, 1, 1, -1][k], 0, (w / 2) * [1, 1, -1, -1][k], [0, PI / 2, PI, -PI / 2][k], () => {
      face(g, { x0: 0, x1: w, rows: bandRows(y0, y1, { top: y1, first: 0.9, stone: 1.5, courses: 4 }), cols: L ? 40 : 2.4, ledge: !L, tone: L < 2 ? weather({ foot: 0, top: y1, seed: seed + k }) : null })
      if (L < 2) { g.use(M.limestone, 0x15120f, 1, 0.1).quad([w / 2 - 0.2, y0 + 2.4, 0.03], [w / 2 + 0.2, y0 + 2.4, 0.03], [w / 2 + 0.2, y0 + 3.5, 0.03], [w / 2 - 0.2, y0 + 3.5, 0.03]) }
      g.use(M.limestone, 0xe3dac9).box(w / 2, y1 - 0.12, 0.02, w + 0.5, 0.34, 0.5, { bevel: L ? 0 : 0.03 })
    }) }
    stage(5.6, -1, h * 0.55, 3)
    stage(4, h * 0.55, h, 9)
    g.use(M.paving, 0xd9d0c0).quad([-2.8, h * 0.55 + 0.2, 2.8], [2.8, h * 0.55 + 0.2, 2.8], [2.8, h * 0.55 + 0.2, -2.8], [-2.8, h * 0.55 + 0.2, -2.8]).quad([-2.2, h + 0.2, 2.2], [2.2, h + 0.2, 2.2], [2.2, h + 0.2, -2.2], [-2.2, h + 0.2, -2.2])
    // Lantern: four piers, a small dome of lead, the fire basket
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.use(M.ashlar, 0xe6ddcc).box(a * 1.45, h + 0.2, b * 1.45, 0.6, 2.3, 0.6, { bevel: L ? 0 : 0.03 })
    g.use(M.limestone, 0xe3dac9).box(0, h + 2.5, 0, 3.9, 0.3, 3.9, { bevel: L ? 0 : 0.04 })
    g.use(M.lead, 0xd8dbe0).lathe(Array.from({ length: 9 }, (_, i) => [1.75 * cos((i * PI) / 16), h + 2.8 + 1.5 * sin((i * PI) / 16)]), { seg: L ? 10 : 24 })
    if (L < 2) { g.use(M.iron, 0x4a3b30).lathe([[0.2, h + 0.9], [0.62, h + 1.45], [0.6, h + 1.45], [0.16, h + 0.92]], { seg: 14 }).cyl(0, h + 0.2, 0, 0.08, 0.75, { seg: 8 }); g.use(M.timber, 0x4a3a2c); for (let i = 0; i < 6; i++) g.tube([[0.4 * cos(i), h + 1.3, 0.4 * sin(i)], [-0.3 * cos(i), h + 1.75, -0.3 * sin(i)]], 0.06, { seg: 5 }) }
    if (L < 2) g.at(2.82, 0, 0, PI / 2, () => { g.use(M.limestone, 0xe6ddcc).box(-0.65, 0, 0, 0.24, 2.1, 0.24).box(0.65, 0, 0, 0.24, 2.1, 0.24).box(0, 2.1, 0, 1.7, 0.3, 0.28); g.use(M.planks, 0x86705a).box(0, 0, -0.02, 1.1, 2.1, 0.08) })
  })
  m.part(id + '-near', { far: 90 }, build(0))
  m.part(id + '-mid', { near: 90, far: 450 }, build(1))
  m.part(id + '-far', { near: 450 }, build(2))
  m.collide((g) => g.at(x, y, z, yaw, () => { g.box(0, -1, 0, 5.6, h * 0.55 + 1, 5.6); g.box(0, h * 0.5, 0, 4, h * 0.5 + 3, 4) }))
}

/** Hull on the stocks, bow towards −Z … length runs along Z, keel on y = 0. planked: how far up the planking has got. */
export function hullOnStocks(g, L, { len = 25, beam = 4.5, depth = 2.3, planked = 0.62 } = {}) {
  const half = (u) => (beam / 2) * pow(max(0, 1 - pow(abs(2 * u - 1), 2.4)), 0.62) + 0.03, rail = (u) => depth + 1.5 * pow(abs(2 * u - 1), 3.2), keel = (u) => (rail(u) * 0.62) * pow(abs(2 * u - 1), 8)
  const at = (u, v, s, o = 0) => [s * (half(u) * pow(max(0, v), 0.4) + o), lerp(keel(u), rail(u), v), (u - 0.5) * len + 1.1 * pow(2 * u - 1, 5) * v]
  const nr = [44, 20, 0][L]
  g.use(M.planks, 0xcfae84, 0.9)
  for (let i = 1; i < nr; i++) { const u = i / nr; for (const s of [-1, 1]) g.tube(Array.from({ length: L ? 5 : 8 }, (_, k, n = L ? 4 : 7) => at(u, k / n, s, -0.07)), 0.055, { seg: L ? 3 : 5 }) }
  const rows = L > 1 ? 1 : 8, nu = [26, 12, 7][L], r = random(12)
  for (let j = 0; j < rows; j++) {
    const v0 = (j / rows) * planked, v1 = ((j + 1) / rows) * planked, a = j > rows - 3 ? 0.1 * (j - rows + 3) : 0.012, b = 1 - (j > rows - 3 ? 0.16 * (j - rows + 3) : 0.012)
    for (const s of [-1, 1]) for (let i = 0; i < nu; i++) {
      const u0 = lerp(a, b, i / nu), u1 = lerp(a, b, (i + 1) / nu), q = [at(u0, v0, s, 0.02), at(u1, v0, s, 0.02), at(u1, v1, s, 0.02), at(u0, v1, s, 0.02)], p = [at(u0, v0, s, -0.02), at(u1, v0, s, -0.02), at(u1, v1, s, -0.02), at(u0, v1, s, -0.02)]
      if (i % 6 === 0) g.use(M.planks, r.pick([0xd9ba90, 0xc9a97e, 0xe3c69e]), 0.95)
      g.quad(...(s > 0 ? q : [...q].reverse())).quad(...(s > 0 ? [...p].reverse() : p))
    }
  }
  g.use(M.timber, 0xb0946f)
  g.box(0, -0.28, 0, 0.26, 0.32, len * 0.82, { bevel: L ? 0 : 0.02 })
  for (const e of [0, 1]) g.tube(Array.from({ length: 8 }, (_, k) => { const u = e ? 0.9 + 0.1 * (k / 7) : 0.1 - 0.1 * (k / 7), v = k / 7; const p = at(u, v * v, 1); return [0, p[1] - 0.12 * (1 - v) + 0.5 * v * v * v, p[2]] }), 0.15, { seg: L ? 5 : 8, end: 0.11 })
  for (const s of [-1, 1]) g.tube(Array.from({ length: 19 }, (_, i) => at(0.02 + (0.96 * i) / 18, 1, s, -0.02)), 0.075, { seg: L ? 4 : 6 })
  if (L < 2) for (let i = 0; i < 7; i++) { const u = 0.2 + i * 0.1, p = at(u, 0.92, 1), q = at(u, 0.92, -1); g.use(M.timber, 0xbda078).tube([p, q], 0.085, { seg: L ? 4 : 7 }) }
  // Shores and blocks
  if (L < 2) for (let i = 0; i < 8; i++) { const u = 0.12 + i * 0.11; g.use(M.timber, 0x9b8468, 0.85).box(0, -0.9, (u - 0.5) * len, 0.9, 0.62, 0.34, { bevel: L ? 0 : 0.02 }); for (const s of [-1, 1]) { const p = at(u, 0.55, s, 0.05); g.tube([[p[0] + s * 1.3, -0.95, p[2]], p], 0.075, { seg: L ? 4 : 7 }) } }
}
