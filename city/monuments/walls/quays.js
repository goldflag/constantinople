// Quays, moles, jetties and what belongs to them. World coordinates, y = 0 is the sea.
import { M } from '../../kit/materials.js'
import { PI, abs, cos, hypot, lerp, max, min, pow, random, sin } from '../../kit/geom.js'
import { bandRows, face, weather } from './masonry.js'
import { beam as hewn, log } from '../forums/timber.js'
import { cloud, repaint, sheet, span } from '../forums/cistern-skin.js'
import { noise1, noise2 } from '../forums/masonry.js'

const GRANITE = 0xded6c8
/** Offset of an open polyline by d along its outward normals (sign s), mitred at the corners. */
export function offset(pts, d, s = 1) {
  const n = pts.length, dir = pts.slice(1).map((b, i) => { const a = pts[i], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] })
  return pts.map((p, i) => {
    const a = dir[max(0, i - 1)], b = dir[min(n - 2, i)], u = [s * (a[1] + b[1]), -s * (a[0] + b[0])], k = (2 * d) / max(0.5, u[0] ** 2 + u[1] ** 2)
    return [p[0] + u[0] * k, p[1] + u[1] * k]
  })
}
/** Squared timber whose axis runs from a to b, with the grain along it. */
export const bar = (g, a, b, w, h, o) => hewn(g, [a[0], a[1] - h / 2, a[2]], [b[0], b[1] - h / 2, b[2]], w, h, o)
const yawTo = (nx, nz) => Math.atan2(nx, nz)
/** Ashlar face from a to b looking along (nx, nz), from y0 to y1 with a coping of large blocks. */
export function wallFace(g, a, b, nx, nz, y0, y1, L, seed) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), yaw = yawTo(nx, nz), left = (b[0] - a[0]) * cos(yaw) - (b[1] - a[1]) * sin(yaw) > 0 ? a : b
  g.at(left[0], 0, left[1], yaw, () => {
    face(g, { x0: 0, x1: l, rows: bandRows(y0, y1 - 0.34, { top: y1 - 0.34, first: 1.3, brick: 0, stone: 1.5, tint: 0xd9d0c1 }), cols: L ? 40 : 2.75, ledge: false, u0: seed * 1.7, tone: L < 2 ? weather({ foot: 0.35, top: 9, seed, damp: 2.2 }) : null })
    if (L) g.use(M.limestone, GRANITE, 0.98).box(l / 2, y1 - 0.34, -0.36, l, 0.34, 0.92, { skip: 'back' })
    else coping(g, l, y1, seed)
    // Seaweed line; the ragged upper edge is a piece of its own ('weed')
    if (L < 2 && y0 < -0.5) g.use(M.grass, 0x6f7a4a, 0.7).quad([0, -0.5, 0.012], [l, -0.5, 0.012], [l, 0.02, 0.012], [0, 0.02, 0.012])
  })
}
/** Edge stones of a quay along x, top at y: uneven lengths, the arris worn round by feet and ropes, here and there a deep groove or a broken corner. */
function coping(g, l, y, seed) {
  const r = random(seed * 5 + 1), h = 0.34, zf = 0.1, zb = -0.82, xs = [0]
  while (xs.at(-1) < l - 0.01) { const w = r.range(1.05, 2.7); xs.push(l - xs.at(-1) - w < 0.8 ? l : xs.at(-1) + w) }
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i] + r.range(0.003, 0.014), b = xs[i + 1] - r.range(0.003, 0.014), t = y - r() * 0.022, f = zf - r() * 0.03, k = [0, 1, 2, 3].map(() => r.range(0.03, 0.085)), u = r.range(0.25, 0.75)
    if (r() < 0.3) k[1] = k[2] = r.range(0.1, 0.17) // groove cut by mooring ropes
    if (r() < 0.22) k[r() < 0.5 ? 0 : 3] = r.range(0.12, 0.24)
    const st = [a, lerp(a, b, u) - 0.06 - r() * 0.1, lerp(a, b, u) + 0.06 + r() * 0.1, b], tint = r.pick([0xded6c8, 0xcfc7b8, 0xc4bdb0, 0xe4ddd0, 0xd3c6b2]), T = (j) => [st[j], t, f - k[j]], F = (j) => [st[j], t - k[j] * 0.8, f]
    g.use(M.limestone, tint, 0.97).poly([T(0), T(1), T(2), T(3), [b, t, zb], [a, t, zb]])
    for (let j = 0; j < 3; j++) { g.use(M.limestone, tint, 0.9).quad(F(j), F(j + 1), T(j + 1), T(j)); g.use(M.limestone, tint, 0.8).quad([st[j], y - h, f], [st[j + 1], y - h, f], F(j + 1), F(j)) }
    g.use(M.limestone, tint, 0.6, 0.6).quad([a, y - h, 0], [b, y - h, 0], [b, y - h, f], [a, y - h, f])
    for (const [x, e] of [[a, 0], [b, 3]]) { const q = [[x, y - h, zb], [x, y - h, f], F(e), T(e), [x, t, zb]]; g.use(M.limestone, tint, 0.55, 0.5).poly(e ? q.reverse() : q) }
  }
}
/** Weed and barnacles where the swell touches a wall: 4 m along x on the plane z = 0, y = 0 the sea. */
function weedProtos(m) {
  for (let v = 0; v < 3; v++) m.proto('weed-' + v, [{ far: 30, build: weed(v, 0) }, { far: 110, build: weed(v, 1) }], { shadow: false })
}
const weed = (v, L) => (g) => {
  const r = random(v * 13 + 5), us = span(-2, 2, L ? 14 : 40), edge = (x) => 0.02 + 0.3 * noise1(x * 1.4 + 20, v) + 0.16 * noise1(x * 5 + 9, v + 4)
  g.use(M.grass, 0x7f8a4c)
  sheet(g, us, span(-0.3, 0.5, L ? 4 : 10), (x, y) => [x, y, 0.02 + (L ? 0 : 0.035 * noise2(x * 6, y * 6, v))], {
    nor: () => [0, 0, 1], uv: (x, y) => [x, y], field: (x, y) => edge(x) - y - 0.12 * cloud(x * 7, y * 7, v), rim: L ? 0 : 0.02,
    tone: (x, y) => { const d = 0.42 + 0.35 * cloud(x * 3, y * 5, v + 2) + 0.12 * smoothUp(y, edge(x)); return [d * (0.9 + 0.25 * noise1(x * 0.9, v + 9)), d, d * 0.62, 1] },
  })
  // barnacles above it, in clusters
  if (!L) for (let i = 0; i < 210; i++) {
    const x = r.range(-1.95, 1.95), y = 0.36 + 0.2 * (r() + r() - 1), k = 0.008 + 0.016 * r()
    if (noise2(x * 3.1, y * 6, v + 21) < 0.5) continue
    g.use(M.plaster, r.pick([0xc9c2b2, 0xb3ab9a, 0xd8d2c4]), r.range(0.7, 1)).quad([x - k, y, 0.012], [x, y - k, 0.012], [x + k, y, 0.012], [x, y + k, 0.012])
  }
  if (L) return
  // fronds hanging from the edge
  for (let i = 0; i < 90; i++) {
    const x = r.range(-1.95, 1.95), y = edge(x) * r.range(0.3, 1.0) + 0.02, w = r.range(0.012, 0.035), h = r.range(0.12, 0.34), d = r.range(-0.06, 0.06), z = r.range(0.03, 0.09)
    g.use(M.grass, r.pick([0x8a9450, 0x6d7a3c, 0x9a8f4a, 0x7c6f3a]), r.range(0.5, 0.95), 0.9).quad([x - w * 0.4 + d, y - h, z], [x + w * 0.4 + d, y - h, z], [x + w, y, 0.03], [x - w, y, 0.03])
  }
}
const smoothUp = (y, e) => max(0, min(1, 1 - (e - y) * 5))
/** Weed along the face from a to b that looks along (nx, nz). */
function grow(m, a, b, nx, nz, r) {
  const l = hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / 3.7)
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; m.instance('weed-' + r.int(3), lerp(a[0], b[0], t), 0, lerp(a[1], b[1], t), yawTo(nx, nz), { scale: [r.pick([-1, 1]) === 1 ? 1 : 1, r.range(0.85, 1.25), 1], tint: r.pick([0xffffff, 0xe8e2c8, 0xd8e4c8]) }) }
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
    const wet = random(seed * 11 + i)
    grow(m, A[i], A[i + 1], -nx, -nz, wet)
    if (double) grow(m, B[i], B[i + 1], nx, nz, wet)
    ends.forEach((on, e) => { if (on && i === (e ? n - 1 : 0)) { const p = e ? n : 0, k = (e ? 1 : -1) / l; grow(m, A[p], B[p], k * (line[i + 1][0] - line[i][0]), k * (line[i + 1][1] - line[i][1]), wet) } })
    // Reused column shafts as bollards, iron rings in the face
    const k = max(1, Math.floor(l / 10.5)), q = hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]), ux = (A[i + 1][0] - A[i][0]) / q, uz = (A[i + 1][1] - A[i][1]) / q, r = random(seed * 3 + i)
    for (let j = 0; j < k; j++) {
      const t = ((j + 0.5) * q) / k, x = A[i][0] + ux * t, z = A[i][1] + uz * t
      m.instance('bollard', x + nx * 1.15, y, z + nz * 1.15, r() * 6, { scale: 0.9 + r() * 0.25, tint: r.pick([0xffffff, 0xe6dccb, 0xcfc4b4]), pitch: (r() - 0.5) * 0.12 })
      m.instance('mooring', x + ux * 2.4 - nx * 0.02, y - 0.62, z + uz * 2.4 - nz * 0.02, yawTo(-nx, -nz))
      if (wet() < 0.6 && q > 9) m.instance(BOLLARDS[1 + wet.int(2)], x + ux * (q / k) * 0.47 + nx * (1.1 + wet() * 0.2), y, z + uz * (q / k) * 0.47 + nz * (1.1 + wet() * 0.2), wet() * 6, { scale: 0.88 + wet() * 0.24, tint: wet.pick([0xffffff, 0xe0d8c8]), pitch: (wet() - 0.5) * 0.16 })
    }
    m.collide((g) => {
      const v = (p, h) => [p[0], h, p[1]], F = double && wall ? C : B
      g.quad(v(A[i], y), v(A[i + 1], y), v(F[i + 1], y), v(F[i], y))
      g.quad(v(A[i], bed), v(A[i + 1], bed), v(A[i + 1], y - 0.02), v(A[i], y - 0.02))
      if (double) { g.quad(v(B[i], bed), v(B[i + 1], bed), v(B[i + 1], y + (wall ? 1.7 : -0.02)), v(B[i], y + (wall ? 1.7 : -0.02))); if (wall) g.quad(v(C[i], y - 0.4), v(C[i + 1], y - 0.4), v(C[i + 1], y + 1.7), v(C[i], y + 1.7)).quad(v(C[i], y + 1.7), v(C[i + 1], y + 1.7), v(B[i + 1], y + 1.7), v(B[i], y + 1.7)) }
      else { const G = offset(line, d1 + 2.6, s); g.quad(v(B[i], y), v(B[i + 1], y), v(G[i + 1], y - 1.3), v(G[i], y - 1.3)) }
    })
  }
  return { A, B, nor, d0, at: (i, t, d) => { const O = offset(line, d, s); return [lerp(O[i][0], O[i + 1][0], t), lerp(O[i][1], O[i + 1][1], t)] } }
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

export const BOLLARDS = ['bollard', 'bollard-b', 'bollard-c']
const smoothIn = (x, a, b) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Small things: bollards, rings, steps down to the water, timber jetties, sheds, timber. */
export function harbourProtos(m) {
  // Stumps of old shafts set into the paving: a plain one worn thin by ropes, a broken fluted one, and a rough post of oak
  const stump = (v, L) => (g) => {
    const seg = L ? 8 : 24, H = [0.98, 0.86, 1.05][v], R = [0.27, 0.3, 0.19][v], r = random(v + 3), from = g.b.pos.length / 3
    const rad = (a, h) => { const waist = smoothIn(h, 0.22, 0.42) * smoothIn(-h, -0.72, -0.5), n = L ? 0 : 0.012 * (noise2(a * 3.1 + 7, h * 9, v) - 0.5); return R * (1 - 0.1 * waist) + n - (v === 1 && !L ? 0.016 * Math.max(0, cos(a * 12)) * (1 - waist) : 0) - (v === 2 ? 0.02 * h : 0) }
    const top = (a, q) => v === 1 ? H - (0.16 * noise1(a * 1.1 + 3, 5) + 0.05 * noise1(a * 5, 8)) * (0.4 + 0.6 * q) - 0.03 * (1 - q) : H + 0.012 * (1 - q) - 0.035 * q ** 6
    const P = (a, h) => { const q = rad(a, h); return [q * cos(a), h, -q * sin(a)] }
    g.use(v === 2 ? M.timber : v ? M.proconnesian : M.marble, v === 2 ? 0xb8a488 : 0xc9c2b4)
    const rows = L ? 4 : 13
    g.surf(seg, rows, (u, t) => { const a = u * 2 * PI, h = lerp(-0.3, top(a, 1), t); return P(a, h) })
    g.surf(seg, L ? 1 : 3, (u, t) => { const a = u * 2 * PI, q = 1 - t, e = rad(a, top(a, 1)) * q; return [e * cos(a), lerp(top(a, 0), top(a, 1), q ** 3), -e * sin(a)] })
    // Grime at the foot, a dark polished belt where the ropes run, salt and gull lime on top
    repaint(g, from, (x, y, z, nx, ny) => { const a = Math.atan2(z, x), belt = smoothIn(y, 0.2, 0.36) * smoothIn(-y, -0.62, -0.46), k = lerp(0.62, 1, smoothIn(y, -0.02, 0.3 + 0.2 * noise1(a * 2, v))) * (0.86 + 0.22 * noise2(a * 2.2, y * 5, v)) * (1 - 0.34 * belt) * (ny > 0.8 ? 0.92 + 0.2 * noise2(x * 14, z * 14, v) : 1); return [k, k * 0.985, k * 0.95, 1] })
    if (L) return
    // Two turns of a rope and its loose end
    g.use(M.reed, 0xa88d60)
    if (v !== 1) { const q = R * 0.95 + 0.018; g.tube(Array.from({ length: 33 }, (_, k) => [q * cos((k * PI) / 8), 0.34 + k * 0.0045 + 0.012 * sin(k * 2.2), q * sin((k * PI) / 8)]).concat([[q * 1.3, 0.3, 0.12], [q * 1.7, 0.06, 0.3], [q * 2.6, 0.03, 0.42], [q * 3.3, 0.03, 0.2]]), 0.021, { seg: 5 }) }
  }
  BOLLARDS.forEach((name, v) => m.proto(name, [{ far: 32, build: stump(v, 0) }, { far: 160, build: stump(v, 1) }], { shadow: 1, solid: 'cylinder', solidScale: v === 1 ? 1 : 0.42 }))
  weedProtos(m)
  m.proto('mooring', [{ far: 70, build: (g) => { g.use(M.limestone, 0xd6ccbb).box(0, -0.2, 0, 0.5, 0.45, 0.16, { bevel: 0.02 }); g.use(M.iron, 0x6a5040).tube(Array.from({ length: 15 }, (_, k) => [0.17 * sin((k * PI) / 7), -0.12 + 0.17 * cos((k * PI) / 7), 0.13]), 0.026, { seg: 7, closed: true }).box(0, 0.02, 0.06, 0.09, 0.09, 0.14) } }], { shadow: false })
  // Steps along the face: origin on the edge of the quay (its top at y = 0), outwards +Z, going down towards +X.
  // A net in a heap: folds of dark twine, floats of cork and sinkers of clay on its cords
  m.proto('net-heap', [0, 1].map((L) => ({ far: [40, 150][L], build: (g) => {
    const r = random(23), H = (a, q) => 0.4 * max(0, 1 - q * q) ** 0.8 * (0.75 + 0.5 * noise1(a * 1.3 + 4, 2)) + 0.07 * (noise2(q * 7 + cos(a) * 3, sin(a) * 3, 9) - 0.3) * (1 - q ** 4), P = (a, q) => { const k = q * (1 + 0.16 * sin(a * 3 + 1) + 0.07 * sin(a * 7)); return [1.25 * k * cos(a), max(0.004, H(a, q)), -0.8 * k * sin(a)] }, from = g.b.pos.length / 3
    g.use(M.reed, 0x9a7f58).surf(L ? 12 : 34, L ? 4 : 12, (u, v) => P(u * 2 * PI, 1 - v))
    repaint(g, from, (x, y, z) => { const k = 0.4 + 0.5 * cloud(x * 6, z * 6 + y * 4, 3) + 0.4 * Math.min(0.3, y); return [k, k * 0.93, k * 0.82, 1] })
    if (L) return
    // cords wandering over the heap, floats threaded on two of them
    for (let i = 0; i < 9; i++) { let a = r() * 6.3, q = r.range(0.2, 0.9); const p = []; for (let k = 0; k < 16; k++) { a += 0.26; q = max(0.05, Math.min(1.02, q + r.range(-0.12, 0.12))); const o = P(a, q); p.push([o[0], o[1] + 0.012, o[2]]) } g.use(M.reed, r.pick([0xb89c6c, 0x8f7650, 0xc8ad7c])).tube(p, 0.009, { seg: 4 }); if (i < 4) for (let k = 1; k < 16; k += 3) g.use(i < 3 ? M.planks : M.terracotta, i < 3 ? 0xcdb088 : 0xb98a6c).ball(p[k][0], p[k][1] + 0.02, p[k][2], 0.042, { seg: 7, sy: 0.7 }) }
  } })), { shadow: false })
  // Coil of rope, dropped without much care
  m.proto('coil', [{ far: 40, build: (g) => { const r = random(5); g.use(M.reed, 0xb0956a, 0.95).tube(Array.from({ length: 76 }, (_, k) => { const a = k * 0.42, t = Math.floor(k / 15), q = 0.4 - 0.035 * (t % 3) + 0.03 * sin(k * 0.31) + r() * 0.01; return [q * cos(a), 0.024 + t * 0.03 + 0.008 * sin(k), q * 0.92 * sin(a)] }).concat([[0.5, 0.03, 0.3], [0.8, 0.022, 0.42], [1.15, 0.022, 0.3], [1.4, 0.022, 0.42]]), 0.021, { seg: 5 }) } }], { shadow: false })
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
      g.use(M.timber, 0x92806a, 0.85); bar(g, [-w / 2 - 0.15, -0.3, z], [w / 2 + 0.15, -0.3, z], 0.22, 0.24, { bevel: L ? 0 : 0.02 })
      if (!L) for (const s of [-1, 1]) g.tube([[s * (w / 2 - 0.1), -2.4, z + 0.05], [-s * (w / 2 - 0.1), -0.4, z + 0.05]], 0.06, { seg: 6 })
    }
    for (const x of [-1.2, 0, 1.2]) { g.use(M.timber, 0x8d7a63, 0.8); bar(g, [x, -0.13, 0], [x, -0.13, len], 0.18, 0.14) }
    const n = L ? 12 : 72
    for (let i = 0; i < n; i++) g.use(M.planks, r.pick([0xb8a68c, 0xa8967c, 0xc4b298, 0x9c8a72]), 0.88 + r() * 0.16).box((r() - 0.5) * 0.12, -0.06, ((i + 0.5) * len) / n, w + (L ? 0 : r() * 0.2), 0.06, len / n - (L ? 0 : 0.02), { skip: 'bottom' })
  }
  m.proto('jetty', [{ far: 55, build: jetty(0) }, { far: 240, build: jetty(1) }, { far: 1200, build: jetty(2) }], { shadow: 1 })
  // Open shed with a tiled roof, 12 × 6 m.
  const shed = (L) => (g) => {
    const w = 12, d = 6, h = 3
    for (let i = 0; i < 5; i++) for (const z of [-d / 2, d / 2]) { const x = -w / 2 + (i * w) / 4; g.use(M.timber, 0x9b866b, 0.92).box(x, 0, z, 0.24, h, 0.24, { bevel: L ? 0 : 0.02 }); if (L < 2) g.use(M.limestone, 0xd0c7b6).box(x, 0, z, 0.5, 0.22, 0.5, { bevel: L ? 0 : 0.03 }) }
    g.use(M.timber, 0x927d63, 0.9)
    for (const z of [-d / 2, d / 2]) bar(g, [-w / 2 - 0.3, h + 0.12, z], [w / 2 + 0.3, h + 0.12, z], 0.24, 0.24)
    if (L < 2) for (let i = 0; i < 5; i++) { const x = -w / 2 + (i * w) / 4; bar(g, [x, h + 0.11, -d / 2 - 0.15], [x, h + 0.11, d / 2 + 0.15], 0.2, 0.22); for (const s of [-1, 1]) g.tube([[x, h + 0.24, (s * d) / 2], [x, h + 1.6, 0]], 0.09, { seg: 5 }) }
    for (const s of [-1, 1]) { const e = s * (d / 2 + 0.55), q = [[-w / 2 - 0.5, h + 0.05, e], [w / 2 + 0.5, h + 0.05, e], [w / 2 + 0.5, h + 1.72, 0], [-w / 2 - 0.5, h + 1.72, 0]]; g.use(M.rooftile, 0xf0e2d2).quad(...(s > 0 ? q : [...q].reverse())); const u = q.map(([x, y, z]) => [x, y - 0.1, z]); g.use(M.planks, 0x8c7860, 0.6, 0.5).quad(...(s > 0 ? u.reverse() : u)) }
    if (L < 2) g.use(M.rooftile, 0xe6d6c4).box(0, h + 1.68, 0, w + 1, 0.12, 0.3, { bevel: L ? 0 : 0.04 })
    // Goods against the back
    if (L < 2) { const r = random(9); for (let i = 0; i < 9; i++) { const x = -5 + i * 1.2; r.chance(0.5) ? g.use(M.planks, 0xb59a78).box(x, 0, -2.2 + r() * 0.5, 0.9, 0.8 + r() * 0.5, 0.8, { bevel: L ? 0 : 0.02 }) : g.use(M.cloth, 0xc7b48e).at(x, 0.36, -2.1, r(), () => g.ball(0, 0, 0, 0.46, { seg: L ? 6 : 10, sy: 0.85 })) } }
  }
  m.proto('shed', [{ far: 60, build: shed(0) }, { far: 260, build: shed(1) }, { far: 1300, build: shed(2) }], { shadow: 1, solid: null })
  const logs = (L) => (g) => { const r = random(3); for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - j; i++) g.use(M.timber, r.pick([0xb79f80, 0xa38c6e, 0xc4ad8d]), 0.85 + r() * 0.15).at(-4 + r() * 0.5, 0.24 + j * 0.42, (i - (5 - j) / 2) * 0.5, 0, () => log(g, 0, 0, 0, 0.24, 7.5 + r(), { seg: L ? 6 : 11, top: 0.2 }), { roll: -PI / 2 }) }
  m.proto('logs', [{ far: 60, build: logs(0) }, { far: 260, build: logs(1) }], { shadow: 1, solid: 'box' })
  const boards = (L) => (g) => { const r = random(6); if (L) return g.use(M.planks, 0xb39c7c, 0.85).box(0, 0.02, 0, 6.2, 1.14, 1.4, { skip: 'bottom' }); for (let j = 0; j < 9; j++) { if (!L && j % 3 === 0) for (const x of [-2.4, 0, 2.4]) { g.use(M.timber, 0x9a866c); bar(g, [x, j * 0.13 + 0.035, -0.75], [x, j * 0.13 + 0.035, 0.75], 0.1, 0.07) }; for (let i = 0; i < (L ? 1 : 4); i++) g.use(M.planks, r.pick([0xd0b48e, 0xc2a680, 0xdcc29c]), 0.9 + r() * 0.1).box((r() - 0.5) * 0.3, j * 0.13 + 0.07, L ? 0 : (i - 1.5) * 0.36, 6.2, 0.055, L ? 1.4 : 0.33) } }
  m.proto('boards', [{ far: 24, build: boards(0) }, { far: 200, build: boards(1) }], { shadow: 1, solid: 'box' })
}

/** Lighthouse on a mole: a stepped tower with an open fire on top. Origin at its foot, door towards +X. */
export function lighthouse(m, x, y, z, yaw, { id = 'light', h = 15 } = {}) {
  const mid = h * 0.55
  const build = (L) => (g) => g.at(x, y, z, yaw, () => {
    const stage = (w, y0, y1, seed) => { for (let k = 0; k < 4; k++) g.at((w / 2) * [-1, 1, 1, -1][k], 0, (w / 2) * [1, 1, -1, -1][k], [0, PI / 2, PI, -PI / 2][k], () => {
      const r = random(seed * 7 + k)
      face(g, { x0: 0, x1: w, rows: bandRows(y0, y1, { top: y1, first: 0.9, stone: 1.5, courses: 4 }), cols: L ? 40 : 2, ledge: !L, tone: L < 2 ? weather({ foot: 0, top: y1, seed: seed + k, damp: y0 < 1 ? 1.8 : 0 }) : null })
      // Corner stones, long and short by turns
      if (L < 2) for (let i = 0, a = max(0.8, y0 + 0.5); a < y1 - 0.5; i++) { const c = r.range(0.42, 0.56), long = (i + k) % 2, b = long ? r.range(0.85, 1.1) : r.range(0.4, 0.55); g.use(M.limestone, r.pick([0xcfc8ba, 0xbfb8aa, 0xdcd5c7, 0xb5ad9e]), 0.95); g.box(b / 2 - 0.03, a, -0.1, b + 0.06, c - 0.015, 0.26, { bevel: L ? 0 : 0.02, skip: 'back' }); const e = long ? r.range(0.4, 0.55) : r.range(0.85, 1.1); g.box(w - e / 2 + 0.03, a, -0.1, e + 0.06, c - 0.015, 0.26, { bevel: L ? 0 : 0.02, skip: 'back' }); a += c }
      // Window for the stair: a round-headed slit in a frame of stone
      if (L < 2) for (const v of y1 - y0 > 7 ? [y0 + 3.4 + (k % 2) * 1.5] : [y0 + 2.2 + (k % 2) * 1.2]) {
        const c = w / 2, n = L ? 4 : 9, a = 0.21, t = 0.9
        g.use(M.limestone, 0x15120f, 1, 0.1).shape([[c - a, v], [c + a, v], [c + a, v + t], ...Array.from({ length: n - 1 }, (_, i) => [c + a * cos(((i + 1) * PI) / n), v + t + a * sin(((i + 1) * PI) / n)]), [c - a, v + t]], [], (p, q) => [p, q, 0.035])
        g.use(M.limestone, 0xd6cfc1, 0.98)
        for (const e of [-1, 1]) g.box(c + e * (a + 0.09), v, 0.05, 0.18, t, 0.14, { bevel: L ? 0 : 0.015, skip: 'back' })
        g.box(c, v - 0.16, 0.07, 1.0, 0.16, 0.22, { bevel: L ? 0 : 0.02, skip: 'back' })
        g.use(M.brick, 0xe6cbb8).arch(c, v + t, 0.05, a, 0.26, 0.14, { seg: L ? 4 : 9, soffit: false })
      }
      // Cornice of single stones, a little out of line
      const n = L ? 1 : Math.round((w + 0.5) / 1.15)
      for (let i = 0; i < n; i++) { const q = (w + 0.5) / n; g.use(M.limestone, r.pick([0xe3dac9, 0xd2c9b8, 0xc6bdac])).box(-0.25 + (i + 0.5) * q, y1 - 0.12 + (L ? 0 : r() * 0.02), 0.02 - (L ? 0 : r() * 0.05), q - (L ? 0 : 0.02), 0.34, 0.5, { bevel: L ? 0 : 0.04 }) }
      // Foundation course of big rough blocks
      if (y0 < 0 && L < 2) for (let p = -0.3, i = 0; p < w + 0.29; i++) { const q = min(w + 0.3 - p, r.range(0.9, 1.6)), d = 0.24 + r() * 0.09; if (!(k === 1 && abs(p + q / 2 - w / 2) < 1.25)) g.use(M.limestone, r.pick([0xb9b2a4, 0xa9a294, 0xc8c0b1]), 0.92).box(p + q / 2, -0.4, d / 2 - 0.02, q - 0.02, 0.4 + 0.42 + r() * 0.07, d + 0.05, { bevel: L ? 0 : 0.04, skip: 'back bottom' }); p += q }
    }) }
    const from = g.b.pos.length / 3
    stage(5.6, -1, mid, 3)
    stage(4, mid, h, 9)
    g.use(M.paving, 0xd9d0c0).quad([-2.8, mid + 0.2, 2.8], [2.8, mid + 0.2, 2.8], [2.8, mid + 0.2, -2.8], [-2.8, mid + 0.2, -2.8]).quad([-2.2, h + 0.2, 2.2], [2.2, h + 0.2, 2.2], [2.2, h + 0.2, -2.2], [-2.2, h + 0.2, -2.2])
    // Lantern: four piers under arches, a small dome of lead, the fire basket
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.use(M.ashlar, 0xe6ddcc).box(a * 1.45, h + 0.2, b * 1.45, 0.6, 1.5, 0.6, { bevel: L ? 0 : 0.03 }).use(M.limestone, 0xd0c8b8).box(a * 1.45, h + 1.7, b * 1.45, 0.72, 0.14, 0.72, { bevel: L ? 0 : 0.02 })
    if (L < 2) for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * PI) / 2, () => g.at(-1.75, 0, 1.68, 0, () => g.use(M.brick, 0xe2cab6).wall(3.5, h + 1.84, 1.35, 0.46, [{ x: 1.75, y: h + 1.84, w: 2.3, h: 0.02, arch: 1 }], { seg: L ? 6 : 14, caps: false })))
    else g.use(M.brick, 0xe2cab6).box(0, h + 2.7, 0, 3.5, 0.5, 3.5)
    g.use(M.limestone, 0xe3dac9).box(0, h + 3.16, 0, 3.9, 0.22, 3.9, { bevel: L ? 0 : 0.04 })
    g.use(M.lead, 0xc9ccd0).lathe(Array.from({ length: 9 }, (_, i) => [1.75 * cos((i * PI) / 16), h + 3.38 + 1.4 * sin((i * PI) / 16)]), { seg: L ? 10 : 28 })
    if (!L) { g.use(M.lead, 0xb4b8bc); for (let i = 0; i < 12; i++) g.tube(Array.from({ length: 7 }, (_, k) => { const a = (k * PI) / 13, q = 1.765 * cos(a); return [q * cos((i * PI) / 6), h + 3.38 + 1.41 * sin(a), q * sin((i * PI) / 6)] }), 0.028, { seg: 4 }); g.use(M.iron, 0x5a4a3c).cyl(0, h + 4.74, 0, 0.03, 0.75, { seg: 6 }).box(0, h + 5.2, 0, 0.36, 0.045, 0.045) }
    if (L < 2) {
      // Smoke has blackened everything over the fire
      repaint(g, from, (px, py, pz) => { const o = y, q = py - o - h, k = 1 - 0.62 * smoothIn(q, 0.9, 3.0) * (0.75 + 0.5 * noise2(px * 1.3 + pz, py * 0.9, 5)), d = q > 3.3 ? 1 - 0.25 * noise2(px * 2, pz * 2, 3) : k; return [d, d * 0.985, d * 0.96, 1] })
      g.use(M.iron, 0x4a3b30).lathe([[0.2, h + 0.9], [0.62, h + 1.45], [0.6, h + 1.45], [0.16, h + 0.92]], { seg: 14 }).cyl(0, h + 0.2, 0, 0.08, 0.75, { seg: 8 }); g.use(M.timber, 0x4a3a2c); for (let i = 0; i < 6; i++) g.tube([[0.4 * cos(i), h + 1.3, 0.4 * sin(i)], [-0.3 * cos(i), h + 1.75, -0.3 * sin(i)]], 0.06, { seg: 5 })
      g.at(2.82, 0, 0, PI / 2, () => {
        g.use(M.limestone, 0xd8d0c0)
        for (const e of [-1, 1]) g.box(e * 0.7, 0.36, 0.02, 0.3, 2.05, 0.3, { bevel: L ? 0 : 0.025 })
        g.box(0, 2.41, 0.03, 2.0, 0.34, 0.34, { bevel: L ? 0 : 0.03 }).use(M.brick, 0xe6cbb8).arch(0, 2.76, -0.02, 0.62, 0.3, 0.16, { seg: L ? 5 : 11, rise: 0.5, soffit: false })
        for (let i = 0; i < 6; i++) g.use(M.planks, [0x86705a, 0x776350, 0x927b64][i % 3]).box(-0.46 + i * 0.184, 0.36, -0.02, 0.178, 2.05, 0.08 + (i % 2) * 0.008)
        g.use(M.iron, 0x4a3d32); for (const v of [0.85, 1.95]) g.box(0, v, 0.04, 1.06, 0.07, 0.035); if (!L) g.tube(Array.from({ length: 11 }, (_, k) => [0.34 + 0.07 * sin((k * PI) / 5), 1.35 + 0.07 * cos((k * PI) / 5), 0.07]), 0.012, { seg: 4, closed: true })
        for (let i = 0; i < 2; i++) g.use(M.limestone, 0xc4bcac, 0.96).box(0, i * 0.18 - 0.02, 0.33 - i * 0.17 + 0.0, 1.9 - i * 0.3, 0.2, 0.86 - i * 0.34, { bevel: L ? 0 : 0.03, skip: 'back bottom' })
      })
      // Wood for the fire, stacked against the tower
      if (!L) { const r = random(17); g.use(M.planks, 0xcdb594); for (let j = 0; j < 5; j++) for (let i = 0; i < 13 - (j % 2); i++) g.use(j % 2 && i % 4 === 0 ? M.timber : M.planks, r.pick([0xcdb594, 0xb79f7e, 0xa68e70, 0xd9c3a2]), 0.9).at(-2.0 + i * 0.165 + (j % 2) * 0.08, 0.09 + j * 0.15, 3.22 + r() * 0.05, 0, () => g.tube([[0, 0, -0.33], [0, 0, 0.3 + r() * 0.09]], 0.07 + r() * 0.018, { seg: 7 })) }
    }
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
  // Strakes of long planks with their joints staggered, dark tarred seams between them
  const rows = [12, 6, 1][L], nu = [26, 12, 7][L], r = random(12)
  for (let j = 0; j < rows; j++) {
    const v0 = (j / rows) * planked, v1 = ((j + 1) / rows) * planked, late = max(0, j - rows + 3), gap = L ? 0 : 0.0035
    for (const s of [-1, 1]) {
      const a = late ? 0.1 * late + r() * 0.06 : 0.012, b = 1 - (late ? 0.14 * late + r() * 0.08 : 0.012), run = r() * 9, row = r.int(9) * 0.2
      let next = 3 + r.int(6)
      g.use(M.planks, r.pick([0xd9ba90, 0xc9a97e, 0xe3c69e, 0xd2b189]), 0.95)
      for (let i = 0; i < nu; i++) {
        const u0 = lerp(a, b, i / nu), u1 = lerp(a, b, (i + 1) / nu), cut = !L && i === next
        if (cut) { next += 5 + r.int(5); g.use(M.planks, r.pick([0xd9ba90, 0xc9a97e, 0xe3c69e, 0xd2b189, 0xb8986f]), 0.92 + r() * 0.08) }
        const w0 = u0 + (cut ? 0.0009 : 0), q = [at(w0, v0 + gap, s, 0.02), at(u1, v0 + gap, s, 0.02), at(u1, v1 - gap, s, 0.02), at(w0, v1 - gap, s, 0.02)], p = [at(u0, v0, s, -0.02), at(u1, v0, s, -0.02), at(u1, v1, s, -0.02), at(u0, v1, s, -0.02)], l0 = run + u0 * len, l1 = run + u1 * len
        const uv = [[row, l0], [row, l1], [row + 0.19, l1], [row + 0.19, l0]]
        g.quad(...(s > 0 ? q : [...q].reverse()), s > 0 ? uv : [...uv].reverse())
        const keep = [g.id, g.rgb, g.wear]
        if (!L) { const d = [at(u0, v0, s, 0.004), at(u1, v0, s, 0.004), at(u1, v1, s, 0.004), at(u0, v1, s, 0.004)]; g.use(M.timber, 0x2a2018, 0.7, 0.6).quad(...(s > 0 ? d : [...d].reverse())) }
        ;[g.id, g.rgb, g.wear] = keep
        g.quad(...(s > 0 ? [...p].reverse() : p), s > 0 ? [...uv].reverse() : uv)
      }
    }
  }
  g.use(M.timber, 0xb0946f)
  for (let i = 0; i < 4; i++) bar(g, [0, -0.12, (i / 4 - 0.5) * len * 0.82], [0, -0.12, ((i + 1) / 4 - 0.5) * len * 0.82 - 0.01], 0.26, 0.32, { bevel: L ? 0 : 0.02 })
  for (const e of [0, 1]) g.tube(Array.from({ length: 8 }, (_, k) => { const u = e ? 0.9 + 0.1 * (k / 7) : 0.1 - 0.1 * (k / 7), v = k / 7; const p = at(u, v * v, 1); return [0, p[1] - 0.12 * (1 - v) + 0.5 * v * v * v, p[2]] }), 0.15, { seg: L ? 5 : 8, end: 0.11 })
  for (const s of [-1, 1]) g.tube(Array.from({ length: 19 }, (_, i) => at(0.02 + (0.96 * i) / 18, 1, s, -0.02)), 0.075, { seg: L ? 4 : 6 })
  if (L < 2) for (let i = 0; i < 7; i++) { const u = 0.2 + i * 0.1, p = at(u, 0.92, 1), q = at(u, 0.92, -1); g.use(M.timber, 0xbda078).tube([p, q], 0.085, { seg: L ? 4 : 7 }) }
  // Shores and blocks
  if (L < 2) for (let i = 0; i < 8; i++) { const u = 0.12 + i * 0.11; { g.use(M.timber, r.pick([0x9b8468, 0xab9478, 0x877259]), 0.85); const z = (u - 0.5) * len; for (let k = 0; k < 4; k++) k % 2 ? bar(g, [0, -1.26 + k * 0.28, z - 0.42], [0, -1.26 + k * 0.28, z + 0.42], 0.3, 0.27, { bevel: L ? 0 : 0.02 }) : bar(g, [-0.5 - r() * 0.08, -1.26 + k * 0.28, z], [0.5 + r() * 0.08, -1.26 + k * 0.28, z], 0.32, 0.27, { bevel: L ? 0 : 0.02 }) } for (const s of [-1, 1]) { const p = at(u, 0.55, s, 0.05); g.tube([[p[0] + s * 1.5, -1.45, p[2]], p], 0.075, { seg: L ? 4 : 7 }) } }
}
