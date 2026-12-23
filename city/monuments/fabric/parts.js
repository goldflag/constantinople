// Small parts of ordinary houses: beams, boards, pan tiles, walls with peeling plaster, windows, doors, balconies.
// Everything takes `g` and a level: 0 = seen from a few metres, 1 = across the street, 2 = across the quarter, 3 = skyline.
// Facades are drawn in their own frame: x to the right seen from outside, y up, the wall face at z = 0, outside towards +Z.
import { M } from '../../kit/materials.js'
import { PI, abs, ceil, clamp, cos, floor, hypot, lerp, max, min, random, round, sin, sqrt, vec } from '../../kit/geom.js'
const { sub, cross, norm } = vec

export const WOOD = [0xb9a48c, 0xa38f79, 0x8f7b66, 0xc2b19b, 0x9c8a78] // tints for planks: greyed oak, chestnut, pine
export const BEAM = [0xc9b299, 0xb39c84, 0xd8c6b0, 0xa9927b]
export const PAINT = [0x7d8f86, 0x8a5a43, 0x6f7f8f, 0x9c8b5e, 0x7a4f3a, 0x5f7468] // worn paint on shutters and doors
const DARK = 0x2b221b

/** Unlit inside of a house seen through an opening. */
export const inside = (g, shade = 1) => g.use(M.plaster, DARK, shade, 0.25)

/** Squared timber from a to b, w wide (sideways), h high. Grain runs along it. */
export function beam(g, a, b, w, h, { ends = true, skip = '' } = {}) {
  const d = sub(b, a), L = hypot(...d) || 1e-6, t = d.map((c) => c / L)
  const s = norm(abs(t[1]) > 0.97 ? cross(t, [0, 0, 1]) : cross(t, [0, 1, 0])), u = cross(s, t)
  const P = (o, i, j) => [0, 1, 2].map((k) => o[k] + s[k] * i * w * 0.5 + u[k] * j * h * 0.5)
  const [ou, ov] = [g.rand() * 9, g.rand() * 9]
  const face = (i0, j0, i1, j1, size) => g.poly([P(a, i0, j0), P(b, i0, j0), P(b, i1, j1), P(a, i1, j1)], [[ou, ov], [ou, ov + L], [ou + size, ov + L], [ou + size, ov]])
  if (!skip.includes('t')) face(1, 1, -1, 1, w)
  if (!skip.includes('b')) face(-1, -1, 1, -1, w)
  if (!skip.includes('r')) face(1, -1, 1, 1, h)
  if (!skip.includes('l')) face(-1, 1, -1, -1, h)
  if (ends) {
    g.poly([P(a, 1, -1), P(a, 1, 1), P(a, -1, 1), P(a, -1, -1)])
    g.poly([P(b, -1, -1), P(b, -1, 1), P(b, 1, 1), P(b, 1, -1)])
  }
  return g
}
/** Upright board in the facade plane: x centre, y foot, z back. Grain vertical. */
export const board = (g, x, y, z, w, h, t, skip = 'back bottom') => {
  const X = w / 2, ou = g.rand() * 9, ov = g.rand() * 9
  g.poly([[x - X, y, z + t], [x + X, y, z + t], [x + X, y + h, z + t], [x - X, y + h, z + t]], [[ou, ov], [ou + w, ov], [ou + w, ov + h], [ou, ov + h]])
  if (!skip.includes('back')) g.poly([[x + X, y, z], [x - X, y, z], [x - X, y + h, z], [x + X, y + h, z]], [[ou, ov], [ou + w, ov], [ou + w, ov + h], [ou, ov + h]])
  if (t > 0.004) {
    g.poly([[x + X, y, z + t], [x + X, y, z], [x + X, y + h, z], [x + X, y + h, z + t]], [[ou, ov], [ou + t, ov], [ou + t, ov + h], [ou, ov + h]])
    g.poly([[x - X, y, z], [x - X, y, z + t], [x - X, y + h, z + t], [x - X, y + h, z]], [[ou, ov], [ou + t, ov], [ou + t, ov + h], [ou, ov + h]])
    if (!skip.includes('top')) g.quad([x - X, y + h, z + t], [x + X, y + h, z + t], [x + X, y + h, z], [x - X, y + h, z])
    if (!skip.includes('bottom')) g.quad([x - X, y, z], [x + X, y, z], [x + X, y, z + t], [x - X, y, z + t])
  }
  return g
}
/** Level board of planks (floors, table tops): top at y, planks run along x or z. */
export function decking(g, x0, x1, z0, z1, y, t, { along = 'z', w = 0.2, gap = 0.012, level = 0, tint = 0xb3a08a } = {}) {
  if (level) {
    g.use(M.planks, tint)
    const [W, D] = [x1 - x0, z1 - z0], uv = along === 'z' ? [[0, 0], [W, 0], [W, D], [0, D]] : [[0, 0], [0, W], [D, W], [D, 0]]
    g.poly([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], uv)
    g.poly([[x0, y - t, z0], [x1, y - t, z0], [x1, y - t, z1], [x0, y - t, z1]], uv)
    g.quad([x0, y - t, z1], [x1, y - t, z1], [x1, y, z1], [x0, y, z1])
    g.quad([x1, y - t, z1], [x1, y - t, z0], [x1, y, z0], [x1, y, z1])
    g.quad([x0, y - t, z0], [x0, y - t, z1], [x0, y, z1], [x0, y, z0])
    return g
  }
  const S = along === 'z' ? x1 - x0 : z1 - z0, n = max(1, round(S / w)), q = S / n
  for (let i = 0; i < n; i++) {
    const c = (i + 0.5) * q, j = (g.rand() - 0.5) * 0.05, dy = (g.rand() - 0.5) * 0.008
    g.use(M.planks, tint, 0.86 + g.rand() * 0.26)
    if (along === 'z') beam(g, [x0 + c, y - t / 2 + dy, z0], [x0 + c, y - t / 2 + dy, z1 + j], q - gap, t)
    else beam(g, [x0 + j, y - t / 2 + dy, z0 + c], [x1 + j, y - t / 2 + dy, z0 + c], q - gap, t)
  }
  return g
}

// ------------------------------------------------------------------ roofs

const CLAY = [0xd98f68, 0xcf8159, 0xe0a37c, 0xc77852, 0xb97a5c, 0xd6a585, 0xa9826a, 0xe3b08c, 0x9d8473, 0xc58a6b]
export const TILE = 0xe9d8cb // tint on the scanned roof
/**
 * One slope of hand-made pan tiles. A, B = eave corners (left, right from outside), C, D = upper right, upper left; the top edge
 * is parallel to the eave. Triangles (hips) are fine. Level 0 lays every tile, 1 and up is flat.
 * top: the upper edge stands free (lean-to roofs) and is closed too.
 * Closed on all sides: boards below, mortar along the gables and under the first course, so that no sky shows between the tiles.
 */
export function pantiles(g, A, B, C, D, { level = 0, pitch = 0.3, course = 0.44, shade = 1, eave = true, lite = false, top = false } = {}) {
  if (lite) course = 0.8
  const n = norm(cross(sub(B, A), sub(hypot(...sub(C, B)) > 0.01 ? C : D, A)))
  const ux = norm(sub(B, A)), vx = cross(n, ux)
  const W = hypot(...sub(B, A)), uv = (p) => { const d = sub(p, A); return [d[0] * ux[0] + d[1] * ux[1] + d[2] * ux[2], d[0] * vx[0] + d[1] * vx[1] + d[2] * vx[2]] }
  const c = uv(C), d = uv(D), L = max(c[1], d[1]), tri = hypot(...sub(C, D)) < 0.01
  const flat = tri ? [A, B, C] : [A, B, C, D], coords = tri ? [[0, 0], [W, 0], c] : [[0, 0], [W, 0], c, d]
  const P = (u, v, h) => [0, 1, 2].map((k) => A[k] + ux[k] * u + vx[k] * v + n[k] * h)
  // Flat layer in strips, so that it follows the sagging of the whole roof.
  const sheet = (h) => {
    const m = level > 1 ? 1 : max(1, round(W / 1.7))
    if (m === 1) return g.poly(flat.map((p) => p.map((x, k) => x + n[k] * h)), coords)
    for (let i = 0; i < m; i++) {
      const s = i / m, e = (i + 1) / m, q = [[s * W, 0], [e * W, 0], [lerp(d[0], c[0], e), L], [lerp(d[0], c[0], s), L]]
      g.poly((tri ? q.slice(0, 3) : q).map(([u, v]) => P(u, v, h)), tri ? q.slice(0, 3) : q)
    }
  }
  // Boards, seen from below wherever the roof stands out over a wall
  const boards = () => {
    const m = max(1, round(W / 1.7)), h = -0.02
    g.use(M.planks, 0x94826e, 0.85 * shade, 0.55)
    for (let i = 0; i < m; i++) {
      const s = i / m, e = (i + 1) / m, q = [[lerp(d[0], c[0], s), L], [lerp(d[0], c[0], e), L], [e * W, 0], [s * W, 0]]
      g.poly((tri ? q.slice(1) : q).map(([u, v]) => P(u, v, h)), tri ? q.slice(1) : q)
    }
  }
  if (level < 2) boards()
  if (level) {
    g.use(M.rooftile, TILE, shade)
    sheet(0)
    if (eave && level === 1) g.quad(P(0, 0, -0.07), P(W, 0, -0.07), B, A, [[0, 0], [W, 0], [W, 0.07], [0, 0.07]])
    return g
  }
  const L0 = (v) => lerp(0, d[0], v / L), R0 = (v) => lerp(W, c[0], v / L)
  const rows = max(1, ceil(L / course)), cols = max(1, round(W / pitch)), q = W / cols, r = g.rand
  const old = random(floor(r() * 1e6) + 3)
  // The eye can lie almost in the plane of a flat roof, and would look through the open ends of its tiles.
  const low = n[1] > 0.95
  // Roofs are repaired in patches: some areas have newer or salvaged tiles.
  const patch = Array.from({ length: 5 }, () => [old() * W, old() * L, 0.5 + old() * 1.6, floor(old() * CLAY.length)])
  const clay = (u, v, k) => {
    const p = patch.find(([a, b, s]) => hypot(u - a, v - b) < s)
    g.use(M.terracotta, CLAY[p && r() < 0.75 ? p[3] : floor(r() * CLAY.length)], k * shade * (0.72 + r() * 0.36), 1)
  }
  for (let j = 0; j < rows; j++) {
    const v0 = j * course, v1 = min(L + 0.02, v0 + course * 1.12), l = L0(v0), e = R0(v0)
    for (let i = 0; i <= cols; i++) {
      const u = i * q
      if (!lite && i < cols && u + q * 0.4 > l - 0.02 && u + q * 0.6 < e + 0.02) {
        // Pan: slightly dished, front edge resting on the course below.
        clay(u, v0, 0.86)
        const h = (r() - 0.5) * 0.008, a = u + 0.03, b = u + q - 0.03
        const k = [P(a, v0 - 0.03, 0.045 + h), P(b, v0 - 0.03, 0.045 + h), P(b, v1, 0.012), P(a, v1, 0.012)]
        g.quad(...k)
        if (j < 2 || low) g.quad(P(a, v0 - 0.03, 0.012), P(b, v0 - 0.03, 0.012), k[1], k[0])
        if (j === 0) g.quad(P(a, 0, 0.012), P(b, 0, 0.012), P(b, -0.03, 0.012), P(a, -0.03, 0.012))
      }
      if (u > l - q * 0.3 && u < e + q * 0.3) {
        clay(u, v0, 1)
        const dx = (r() - 0.5) * 0.02, sk = (r() - 0.5) * 0.024, lift = 0.05 + (r() - 0.5) * 0.012, seg = j < 2 && !lite ? 4 : 3
        const R1 = 0.082 + r() * 0.008, R2 = 0.064, a0 = v0 - 0.045 + (r() - 0.5) * 0.03
        const ring = [], ring2 = [], ou = r() * 7
        for (let k = 0; k <= seg; k++) {
          const a = PI - (PI * k) / seg, cc = cos(a), ss = sin(a)
          const nn = [0, 1, 2].map((m) => ux[m] * cc + n[m] * ss)
          ring.push(vert(g, P(u + dx + cc * R1, a0, lift + ss * R1 * 0.92), nn, ou + k * 0.06, 0))
          ring2.push(vert(g, P(u + dx + sk + cc * R2, v1, lift - 0.022 + ss * R2 * 0.92), nn, ou + k * 0.06, course))
        }
        for (let k = 0; k < seg; k++) {
          g.face(ring[k], ring[k + 1], ring2[k + 1])
          g.face(ring[k], ring2[k + 1], ring2[k])
        }
        // The outermost tiles are seen from below, so they are filled with mortar.
        const rim = i === 0 || i === cols
        if (rim) g.use(M.plaster, 0xb8a791, 0.75, 0.7).quad(P(u + dx + sk - R2, v1, lift - 0.022), P(u + dx + sk + R2, v1, lift - 0.022), P(u + dx + R1, a0, lift), P(u + dx - R1, a0, lift))
        if (rim || low || (j === 0 && eave)) {
          rim || j === 0 ? g.use(M.plaster, 0xb8a791, 0.75, 0.7) : g.use(M.terracotta, 0x6b4a3a, 0.55, 0.4)
          g.poly(Array.from({ length: seg + 1 }, (_, k) => {
            const a = (PI * k) / seg
            return P(u + dx + cos(a) * R1 * 0.95, a0 + 0.012, lift + sin(a) * R1 * 0.86)
          }))
          // Mortar under the overhang of the tile
          if (!rim && j === 0) g.quad(P(u + dx - R1, 0, lift), P(u + dx + R1, 0, lift), P(u + dx + R1, a0 + 0.012, lift), P(u + dx - R1, a0 + 0.012, lift))
        }
      }
    }
  }
  // Bed of mortar and boards below, so that no gap shows the sky.
  if (lite) g.use(M.rooftile, TILE, 0.8 * shade, 0.8)
  else g.use(M.terracotta, 0x9b7a64, 0.8 * shade, 0.7)
  sheet(lite ? 0.02 : 0)
  if (eave) {
    const m = max(1, round(W / 1.7))
    g.use(M.terracotta, 0x8a6b57, 0.7 * shade, 0.6)
    for (let i = 0; i < m; i++) g.quad(P((i * W) / m, 0, -0.1), P(((i + 1) * W) / m, 0, -0.1), P(((i + 1) * W) / m, 0, 0.055), P((i * W) / m, 0, 0.055))
  }
  // Mortar under the last tiles at a gable
  g.use(M.plaster, 0xb8a791, 0.75 * shade, 0.7)
  // In short pieces like the roof itself, which sags
  if (top) for (let i = 0, m = max(1, round(W / 1.7)); i < m; i++) {
    const a = lerp(d[0], c[0], i / m), b = lerp(d[0], c[0], (i + 1) / m), e = L + 0.02
    g.quad(P(b, e, -0.1), P(a, e, -0.1), P(a, e, 0.095), P(b, e, 0.095)).quad(P(a, L - 0.06, 0.095), P(b, L - 0.06, 0.095), P(b, e, 0.095), P(a, e, 0.095))
  }
  if (!tri && abs(d[0]) < 0.05) g.quad(P(d[0], L, -0.03), P(0, 0, -0.03), P(0, 0, 0.075), P(d[0], L, 0.075))
  if (!tri && abs(c[0] - W) < 0.05) g.quad(P(W, 0, -0.03), P(c[0], L, -0.03), P(c[0], L, 0.075), P(W, 0, 0.075))
  return g
}
const vert = (g, p, n, u, v) => g.vertex(p, n, u, v)
/** Row of capping tiles along a ridge or hip from a to b. */
export function ridge(g, a, b, level = 0, r = 0.12) {
  const d = sub(b, a), L = hypot(...d), t = d.map((c) => c / L), s = norm(cross(t, [0, 1, 0])), u = cross(s, t)
  const P = (at, x, h) => [0, 1, 2].map((k) => a[k] + t[k] * at + s[k] * x + u[k] * h)
  if (level > 1) return g
  if (level) {
    g.use(M.terracotta, 0xc79072, 0.9)
    g.quad(P(0, -r, -0.02), P(0, 0, r * 0.95), P(L, 0, r * 0.95), P(L, -r, -0.02))
    g.quad(P(0, r, -0.02), P(L, r, -0.02), P(L, 0, r * 0.95), P(0, 0, r * 0.95))
    g.tri(P(0, -r, -0.02), P(0, r, -0.02), P(0, 0, r * 0.95)).tri(P(L, r, -0.02), P(L, -r, -0.02), P(L, 0, r * 0.95))
    return g
  }
  const n = max(1, round(L / 0.42)), q = L / n
  g.use(M.plaster, 0xcbb9a2, 0.8).quad(P(0, -r * 1.05, -0.03), P(0, -r * 0.7, 0.05), P(L, -r * 0.7, 0.05), P(L, -r * 1.05, -0.03))
  g.quad(P(0, r * 1.05, -0.03), P(L, r * 1.05, -0.03), P(L, r * 0.7, 0.05), P(0, r * 0.7, 0.05))
  // Both ends stopped with mortar
  const arc = (at, k) => [[-1.05, -0.03], [1.05, -0.03], [0.97, 0.01], [0.7, 0.01 + 0.62 * k], [0, 0.01 + 0.88 * k], [-0.7, 0.01 + 0.62 * k], [-0.97, 0.01]].map(([x, h], i) => P(at, x * (i > 1 ? k : 1) * r, i > 2 && i < 6 ? 0.01 + (h - 0.01) * r : h))
  g.poly(arc(0.012, 1)).poly(arc(L + 0.035, 0.82).reverse())
  for (let i = 0; i < n; i++) {
    g.use(M.terracotta, CLAY[floor(g.rand() * CLAY.length)], 0.75 + g.rand() * 0.35)
    const x = (g.rand() - 0.5) * 0.02, y = (g.rand() - 0.5) * 0.014, A = [], B = [], ou = g.rand() * 7
    for (let k = 0; k <= 4; k++) {
      const w = PI - (PI * k) / 4, nn = [0, 1, 2].map((m) => s[m] * cos(w) + u[m] * sin(w))
      A.push(vert(g, P(i * q, x + cos(w) * r, y + 0.01 + sin(w) * r * 0.9), nn, ou + k * 0.08, 0))
      B.push(vert(g, P((i + 1) * q + 0.05, x + cos(w) * r * 0.82, y - 0.005 + sin(w) * r * 0.76), nn, ou + k * 0.08, q))
    }
    // a→b runs along t; the ring runs from −s to +s over the top.
    for (let k = 0; k < 4; k++) g.face(A[k], B[k + 1], B[k]), g.face(A[k], A[k + 1], B[k + 1])
  }
  return g
}
/** Rafter tails and boarding seen from the street. a→b runs along the wall top (left to right from outside), out = overhang. */
export function eaves(g, x0, x1, y, z, out, drop, level = 0) {
  if (level > 1) return g
  // Underside
  g.use(M.planks, 0x94826e, 0.9, 0.55)
  const m = max(1, round((x1 - x0) / 1.7))
  for (let i = 0; i < m; i++) {
    const a = lerp(x0, x1, i / m), b = lerp(x0, x1, (i + 1) / m)
    g.poly([[a, y - 0.04, z - 0.1], [b, y - 0.04, z - 0.1], [b, y - drop - 0.02, z + out], [a, y - drop - 0.02, z + out]], [[a, 0], [b, 0], [b, 0.5], [a, 0.5]])
  }
  if (level) return g
  const n = max(2, round((x1 - x0) / 0.52))
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0 + 0.08, x1 - 0.08, i / n) + (g.rand() - 0.5) * 0.04
    g.use(M.timber, BEAM[floor(g.rand() * 4)], 0.8 + g.rand() * 0.2, 0.8)
    beam(g, [x, y - 0.1, z - 0.02], [x, y - drop - 0.095, z + out - 0.05 + (g.rand() - 0.5) * 0.05], 0.085, 0.1, { skip: 't' })
  }
  return g
}
/** Byzantine cornice of bricks: two flat courses with a row set at 45° between them. Rises h ≈ 0.26, steps out. */
export function dentil(g, x0, x1, y, level = 0, tint = 0xffffff) {
  const w = x1 - x0, x = (x0 + x1) / 2
  g.use(M.terracotta, 0xc98d6d, 0.92)
  if (level > 1) return g
  if (level) return g.box(x, y, 0.05, w, 0.24, 0.12, { skip: 'back bottom' })
  g.box(x, y, 0.02, w, 0.045, 0.1, { skip: 'back' })
  g.use(M.plaster, 0xc9b7a0, 0.7, 0.6).quad([x0, y + 0.045, 0.03], [x1, y + 0.045, 0.03], [x1, y + 0.16, 0.03], [x0, y + 0.16, 0.03])
  const n = round(w / 0.17)
  for (let i = 0; i < n; i++) {
    const c = x0 + ((i + 0.5) * w) / n, k = 0.078
    g.use(M.terracotta, CLAY[floor(g.rand() * 5)], 0.8 + g.rand() * 0.25)
    g.quad([c - k, y + 0.05, 0.03], [c, y + 0.05, 0.1], [c, y + 0.15, 0.1], [c - k, y + 0.15, 0.03])
    g.quad([c, y + 0.05, 0.1], [c + k, y + 0.05, 0.03], [c + k, y + 0.15, 0.03], [c, y + 0.15, 0.1])
  }
  g.use(M.terracotta, 0xc98d6d, 0.92).box(x, y + 0.155, 0.06, w, 0.05, 0.16, { skip: 'back' })
  return g.box(x, y + 0.21, 0.08, w, 0.05, 0.22, { skip: 'back' })
}

// ------------------------------------------------------------------ walls

export const outlineOf = (o, seg) => {
  const W = o.w / 2, p = [[o.x - W, o.y], [o.x + W, o.y], [o.x + W, o.y + o.h]]
  if (o.arch) for (let i = 1; i < seg; i++) p.push([o.x + W * cos((PI * i) / seg), o.y + o.h + W * o.arch * sin((PI * i) / seg)])
  p.push([o.x - W, o.y + o.h])
  return p
}
export const topOf = (o) => o.y + o.h + (o.arch ? (o.w / 2) * o.arch : 0)
/**
 * One storey of an outside wall, from x 0..len and y0..y1 at z = 0. Openings standing on y0 notch the wall.
 * skin: { mat, tint, under: [mat, tint], peel: 0..1, base: height of bare masonry }. top: optional roof line [[x,y]…] left to right.
 */
export function facade(g, level, len, y0, y1, openings, skin, { top = null, inset = 0, reveal = 0.24 } = {}) {
  const { mat, tint = 0xffffff, under = [M.brick, 0xffffff], peel = 0 } = skin
  const seg = level ? 5 : 9, a = inset, b = len - inset
  const notch = openings.filter((o) => o.y <= y0 + 1e-3).sort((p, q) => p.x - q.x), holes = openings.filter((o) => o.y > y0 + 1e-3)
  const roof = top ? [...top].reverse() : [[b, y1], [a, y1]]
  if (level >= 2) {
    g.use(mat, tint).shape([[a, y0], [b, y0], ...roof], [], (x, y) => [x, y, 0])
    return g
  }
  // Lower edge from left to right, going up and over every door.
  const lower = (line) => {
    const out = []
    let x = a
    for (const o of [...notch, null]) {
      const e = o ? o.x - o.w / 2 : b
      out.push(...line(x, e))
      if (o) {
        out.push(...outlineOf({ ...o, y: y0 }, seg).slice(2).reverse().map((p) => p))
        x = o.x + o.w / 2
      }
    }
    return out
  }
  const bare = peel > 0 && mat !== under[0], grounded = skin.foot !== false
  const low = holes.reduce((m, o) => min(m, o.y), y1), ph = min(low - 0.12, y0 + (skin.base ?? 0.25) + peel * 0.75) - y0
  if (!bare) {
    g.use(mat, tint).shape([...lower((p, q) => [[p, y0], [q, y0]]), ...roof], holes.map((o) => outlineOf(o, seg)), (x, y) => [x, y, 0])
  } else {
    // The plaster is a sheet 25 mm thick with a ragged foot and ragged holes; the wall behind shows through.
    // Both levels draw the same holes, so they are made with their own random numbers.
    const T = 0.025, own = random(floor((skin.seed ?? 1) * 9973 + len * 131 + y0 * 77) >>> 0), seed = own() * 50, foot = []
    // Mostly a hand or two above the ground, here and there climbing higher
    const climb = (x) => { const v = 0.5 + 0.28 * sin(x * 0.9 + seed) + 0.22 * sin(x * 2.3 + seed * 2.7); return v * v * v }
    const rag = (x) => y0 + clamp(ph * (0.2 + 0.72 * climb(x) + 0.1 * sin(x * 6.1 + seed * 3) + 0.06 * sin(x * 13 + seed * 5)) + (own() - 0.5) * 0.09, 0.03, ph)
    const line = (p, q) => {
      const n = max(1, round((q - p) / 0.1)), l = []
      for (let i = 0; i <= n; i++) l.push([lerp(p, q, i / n) + (i && i < n ? (own() - 0.5) * 0.08 : 0), rag(lerp(p, q, i / n))])
      foot.push(l)
      return l
    }
    const edge = lower(grounded && ph > 0.08 ? line : (p, q) => [[p, y0], [q, y0]]), cuts = []
    const free = (x, y, rx, ry) => x - rx > a + 0.1 && x + rx < b - 0.1 && y - ry > y0 + (grounded ? ph : 0) + 0.05 && y + ry < y1 - 0.12 &&
      openings.every((o) => x + rx < o.x - o.w / 2 - 0.1 || x - rx > o.x + o.w / 2 + 0.1 || y + ry < o.y - 0.12 || y - ry > topOf(o) + 0.15) &&
      cuts.every((c) => hypot(c.x - x, c.y - y) > c.r + max(rx, ry) + 0.1)
    for (let i = 0; i < (grounded ? 14 : 20) * peel; i++) {
      const rx = 0.12 + own() * own() * 0.75, ry = rx * (0.5 + own() * 0.8), x = lerp(a, b, own()), y = lerp(y0, y1, own())
      const n = 11 + floor(rx * 22), z0 = own() * 9, p = Array.from({ length: n }, (_, k) => {
        const w = (k / n) * PI * 2, q = 0.7 + 0.16 * sin(w * 2 + z0) + 0.13 * sin(w * 5 + z0 * 3) + own() * 0.2
        return [x + cos(w) * rx * q, y + sin(w) * ry * q]
      })
      if (free(x, y, rx * 1.1, ry * 1.1)) cuts.push({ x, y, r: max(rx, ry), p })
    }
    if (level) {
      g.use(mat, tint).shape([...lower((p, q) => [[p, y0], [q, y0]]), ...roof], holes.map((o) => outlineOf(o, seg)), (x, y) => [x, y, 0])
      g.use(...under)
      for (const { p, r } of cuts) if (r > 0.2) g.shape(p.filter((_, i) => i % 3 === 0), [], (x, y) => [x, y, 0.008])
      for (const l of foot) {
        const c = l.filter((_, i) => i % 5 === 0 || i === l.length - 1)
        g.shape([[c[0][0], y0], [c[c.length - 1][0], y0], ...[...c].reverse()], [], (x, y) => [x, y, 0.008])
      }
    } else {
      g.use(mat, tint).shape([...edge, ...roof], [...holes.map((o) => outlineOf(o, seg)), ...cuts.map((c) => c.p)], (x, y) => [x, y, 0])
      // Broken edges of the plaster, lighter than its face.
      g.use(M.plaster, 0xe6dac6, 0.95, 0.85)
      for (const l of foot) for (let i = 0; i + 1 < l.length; i++) g.quad([l[i][0], l[i][1], -T], [l[i + 1][0], l[i + 1][1], -T], [l[i + 1][0], l[i + 1][1], 0], [l[i][0], l[i][1], 0])
      for (const { p } of cuts) for (let i = 0; i < p.length; i++) {
        const s = p[i], e = p[(i + 1) % p.length]
        g.quad([s[0], s[1], 0], [e[0], e[1], 0], [e[0], e[1], -T], [s[0], s[1], -T])
      }
      g.use(...under)
      for (const { p } of cuts) g.shape(p, [], (x, y) => [x, y, -T])
      const t = y0 + ph + 0.05
      if (foot.length) g.shape([...lower((p, q) => [[p, y0], [q, y0]]).map(([x, y]) => [x, min(y, t)]).filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]), [b, t], [a, t]], [], (x, y) => [x, y, -T])
    }
  }
  // Reveals and the dark room behind.
  for (const o of openings) {
    const p = outlineOf(o.y <= y0 + 1e-3 ? { ...o, y: y0 } : o, seg), t = o.deep ?? reveal
    if (o.raw) g.use(...o.raw)
    else g.use(mat, tint, 0.92, 0.85)
    if (!o.open) for (let i = 0; i < p.length; i++) {
      const s = p[i], e = p[(i + 1) % p.length]
      if (i === 0 && level) continue
      g.quad([s[0], s[1], 0], [e[0], e[1], 0], [e[0], e[1], -t], [s[0], s[1], -t])
    }
    if (o.back !== false) {
      if (o.room) g.use(...o.room)
      else inside(g)
      g.shape(p, [], (x, y) => [x, y, -t])
    }
  }
  return g
}
/** Rounded outer corner between two facades that were inset by r. n1, n2: outward normals [x,z] of the walls left and right of it. */
export function corner(g, x, z, y0, y1, n1, n2, r, skin, level = 0) {
  if (level > 1) return g
  g.use(skin.mat, skin.tint ?? 0xffffff)
  // The corner point lies at x,z; the walls stop r before it.
  const n = level ? 1 : 2, at = (t) => {
    const w = t * PI * 0.5, N = [n1[0] * cos(w) + n2[0] * sin(w), n1[1] * cos(w) + n2[1] * sin(w)]
    return [[x - (n1[0] + n2[0]) * r + N[0] * r, z - (n1[1] + n2[1]) * r + N[1] * r], N]
  }
  const rows = []
  for (let i = 0; i <= n; i++) {
    const [p, N] = at(i / n)
    rows.push([y0, y1].map((y) => g.vertex([p[0], y, p[1]], [N[0], 0, N[1]], p[0] - p[1] + i * 0.02, y)))
  }
  for (let i = 0; i < n; i++) g.face(rows[i][0], rows[i + 1][0], rows[i + 1][1]), g.face(rows[i][0], rows[i + 1][1], rows[i][1])
  return g
}

// ------------------------------------------------------------------ openings

/** One shutter leaf hinged at x (side s = -1 left, 1 right), standing at y, w × h, open angle in radians (0 = shut). */
function leaf(g, level, x, y, z, w, h, s, open, tint) {
  g.at(x, y, z, s * open, () => {
    const c = (-s * w) / 2
    if (level) return g.use(M.planks, tint).box(c, 0, 0, w, h, 0.04, { skip: 'top bottom' })
    const n = w > 0.5 ? 4 : 3, q = w / n
    for (let i = 0; i < n; i++) {
      g.use(M.planks, tint, 0.85 + g.rand() * 0.25)
      board(g, c - w / 2 + (i + 0.5) * q, (g.rand() - 0.5) * 0.014, -0.012, q - 0.008, h, 0.024, 'bottom')
    }
    for (const k of [0.17, 0.8]) {
      g.use(M.planks, tint, 0.8)
      beam(g, [c - w * 0.46, h * k, 0.022], [c + w * 0.46, h * k, 0.022], 0.02, 0.07, { ends: false })
      g.use(M.iron, 0x8d7f72)
      beam(g, [c + s * w * 0.5, h * k + 0.05, 0.016], [c - s * w * 0.1, h * k + 0.05, 0.016], 0.008, 0.026, { ends: false, skip: 'l' })
    }
  })
}
/** Window furniture for an opening `o` cut by facade(). kinds: shutters, closed, lattice, reed, glass, bars, bare. */
export function windowFill(g, level, o, { kind = 'shutters', tint = WOOD[0], frame = 'timber', brick = 0, sill = true } = {}) {
  const { x, y, w, h } = o, X = w / 2, top = topOf(o), r = g.rand
  if (level >= 2) {
    g.use(M.plaster, DARK, 1.6)
    const z = 0.03
    g.quad([x - X, y, z], [x + X, y, z], [x + X, top, z], [x - X, top, z])
    if (level === 2 && kind === 'shutters') {
      g.use(M.planks, tint)
      for (const s of [-1, 1]) g.quad([x + s * X * 1.5 - X * 0.42, y, z], [x + s * X * 1.5 + X * 0.42, y, z], [x + s * X * 1.5 + X * 0.42, y + h, z], [x + s * X * 1.5 - X * 0.42, y + h, z])
    }
    return g
  }
  if (o.arch && brick) {
    g.use(M.brick, 0xf3dccb).arch(x, y + h, 0, X, brick, 0.06, { seg: level ? 5 : 12, rise: o.arch, soffit: false })
  } else if (frame === 'timber' && !o.arch) {
    g.use(M.timber, BEAM[floor(r() * 4)])
    beam(g, [x - X - 0.17, y + h + 0.07, -0.02], [x + X + 0.17, y + h + 0.07, -0.02], 0.1, 0.14, { ends: !level, skip: 'l' })
  } else if (frame === 'stone') {
    g.use(M.limestone, 0xe9dfcd)
    g.box(x, y + h, 0, w + 0.3, 0.17, 0.09, { bevel: level ? 0 : 0.012, skip: 'back' })
    if (!level) for (const s of [-1, 1]) g.box(x + s * (X + 0.06), y, 0, 0.12, h, 0.07, { bevel: 0.01, skip: 'back' })
  }
  if (sill) g.use(frame === 'stone' ? M.limestone : M.planks, frame === 'stone' ? 0xe4d9c6 : tint, 0.95).box(x, y - 0.055, 0.03, w + 0.16, 0.055, 0.17, { bevel: level ? 0 : 0.008, skip: 'back' })
  if (!level && frame !== 'none' && !o.arch) {
    // Inner frame
    g.use(M.timber, 0xb7a18a, 0.9)
    for (const s of [-1, 1]) board(g, x + s * (X - 0.03), y, -0.14, 0.06, h, 0.05)
    beam(g, [x - X, y + h - 0.03, -0.115], [x + X, y + h - 0.03, -0.115], 0.05, 0.06, { ends: false })
  }
  if (kind === 'shutters') {
    const lh = o.arch ? h + X * o.arch * 0.75 : h
    for (const s of [-1, 1]) {
      const k = ((o.v ?? r()) * (s > 0 ? 7.31 : 13.7)) % 1, open = k < 0.14 ? 0.12 : 1.95 + k
      leaf(g, level, x + s * X, y + 0.01, 0.025, X - 0.01, lh - 0.02, s, open, tint)
    }
  } else if (kind === 'closed') {
    for (const s of [-1, 1]) leaf(g, level, x + s * (X - 0.01), y + 0.01, -0.05, X - 0.015, h - 0.02 + (o.arch ? X * o.arch * 0.5 : 0), s, r() * 0.12, tint)
  } else if (kind === 'lattice') {
    g.use(M.planks, tint, 0.8)
    const z = -0.07, step = level ? 0.2 : 0.085, nx = max(2, round(w / step)), ny = max(2, round((top - y) / step)), t = level ? 0.05 : 0.022
    for (let i = 1; i < nx; i++) {
      const px = x - X + (i * w) / nx, hh = o.arch ? h + X * o.arch * sqrt(max(0, 1 - ((px - x) / X) ** 2)) : h
      board(g, px, y, z, t, hh, level ? 0 : 0.016, 'back bottom top')
    }
    for (let j = 1; j < ny; j++) {
      const py = y + (j * (top - y)) / ny, k = py > y + h ? X * sqrt(max(0.02, 1 - ((py - y - h) / (X * (o.arch || 1))) ** 2)) : X
      beam(g, [x - k, py, z + 0.02], [x + k, py, z + 0.02], level ? 0.002 : 0.014, t, { ends: false, skip: level ? 'ltb' : 'l' })
    }
  } else if (kind === 'reed') {
    const drop = (0.35 + r() * 0.4) * h, z = 0.02
    g.use(M.reed, 0xe2cfa4)
    g.quad([x - X - 0.03, y + h - drop, z + 0.03], [x + X + 0.03, y + h - drop, z + 0.03], [x + X + 0.03, y + h + 0.02, z], [x - X - 0.03, y + h + 0.02, z])
    g.at(x - X - 0.05, y + h - drop, z + 0.05, 0, () => g.cyl(0, 0, 0, 0.055, w + 0.1, { seg: level ? 4 : 8 }), { roll: -PI / 2 })
  } else if (kind === 'glass') {
    g.use(M.window)
    const seg = level ? 5 : 9
    g.shape(outlineOf(o, seg), [], (a, b) => [a, b, -0.12])
  } else if (kind === 'bars') {
    g.use(M.iron, 0x9c8c7c)
    const n = max(2, round(w / 0.16))
    for (let i = 1; i < n; i++) beam(g, [x - X + (i * w) / n, y, -0.08], [x - X + (i * w) / n, y + h, -0.08], 0.02, 0.02, { ends: false })
    if (!level) for (let j = 1; j < 3; j++) beam(g, [x - X, y + (j * h) / 3, -0.075], [x + X, y + (j * h) / 3, -0.075], 0.02, 0.02, { ends: false })
  }
  return g
}
/** Two round-headed lights with a colonnette between. o is the whole opening (cut as one, arch 0); fills its head with brick. */
export function biforium(g, level, o, { tint = 0xf0e8da } = {}) {
  const { x, y, w, h } = o
  if (level >= 2) return windowFill(g, level, o, { kind: 'bare' })
  const q = (w - 0.16) / 2, r = q / 2, spring = h - r - 0.06, seg = level ? 5 : 9
  g.use(M.brick, 0xf0d8c6)
  // Tympanum with two arched cut-outs
  const p = [[x - w / 2, y + h], [x - w / 2, y + spring]]
  for (const c of [x - w / 2 + r, x + w / 2 - r]) for (let i = 0; i <= seg; i++) p.push([c - r * cos((PI * i) / seg), y + spring + r * sin((PI * i) / seg)])
  p.push([x + w / 2, y + spring], [x + w / 2, y + h])
  g.shape(p.filter((v, i) => !i || hypot(v[0] - p[i - 1][0], v[1] - p[i - 1][1]) > 1e-4), [], (a, b) => [a, b, -0.05])
  g.use(M.marble, tint)
  g.box(x, y + spring - 0.13, -0.12, 0.2, 0.13, 0.26, { bevel: level ? 0 : 0.02 })
  g.lathe([[0.075, 0], [0.075, 0.06], [0.058, 0.09], [0.054, spring - 0.13]], { x, y, z: -0.12, seg: level ? 5 : 12 })
  g.use(M.limestone, 0xe9dfcd).box(x, y - 0.08, 0.02, w + 0.24, 0.08, 0.2, { bevel: level ? 0 : 0.012, skip: 'back' })
  return g
}
/** Plank door standing in opening `o`. style: stone, timber, arch, gate. */
export function doorFill(g, level, o, { tint = WOOD[1], style = 'stone', ajar = 0, step = 0.12, hood = false, swing = null } = {}) {
  const { x, y, w, h } = o, X = w / 2, r = g.rand
  if (level >= 2) {
    g.use(M.planks, tint, swing ? 0.3 : 0.62).quad([x - X, y, 0.03], [x + X, y, 0.03], [x + X, topOf(o), 0.03], [x - X, topOf(o), 0.03])
    return g
  }
  const b = level ? 0 : 0.014
  if (style === 'stone') {
    g.use(M.limestone, 0xe8dccb)
    if (o.arch) {
      g.use(M.brick, 0xf0d6c2).arch(x, y + h, 0, X, 0.24, 0.07, { seg: level ? 6 : 14, rise: o.arch, soffit: false })
      g.use(M.limestone, 0xe8dccb)
      for (const s of [-1, 1]) g.box(x + s * (X + 0.1), y + h - 0.16, 0, 0.26, 0.16, 0.12, { bevel: b, skip: 'back' })
    } else {
      g.box(x, y + h, 0, w + 0.56, 0.26, 0.11, { bevel: b, skip: 'back' })
      if (!level) g.use(M.brick, 0xf0d6c2).arch(x, y + h + 0.27, 0, X * 0.92, 0.18, 0.045, { seg: 10, rise: 0.42, soffit: false }).use(M.limestone, 0xe8dccb)
    }
    let q = y
    for (const [k, t] of [[0.42, 0.21], [0.36, 0.17], [1, 0.2]]) {
      const hh = k === 1 ? y + h - q - (o.arch ? 0.16 : 0) : h * k
      for (const s of [-1, 1]) g.use(M.limestone, 0xe8dccb, 0.92 + r() * 0.12).box(x + s * (X + t / 2 - 0.02), q, 0, t, hh, 0.1, { bevel: b, skip: 'back' })
      q += hh
    }
  } else if (style === 'timber' || style === 'gate') {
    g.use(M.timber, BEAM[1])
    const t = style === 'gate' ? 0.2 : 0.14
    beam(g, [x - X - 0.2, topOf(o) + t / 2, 0], [x + X + 0.2, topOf(o) + t / 2, 0], 0.16, t)
    for (const s of [-1, 1]) board(g, x + s * (X + 0.05), y, -0.04, 0.12, h, 0.09)
  }
  if (step) g.use(M.limestone, 0xd9cdb9).box(x, y - 1.1, 0.14, w + 0.34, 1.1 + 0.02, 0.46, { bevel: level ? 0 : 0.025, skip: 'back bottom' })
  // Leaves
  const two = w > 1.5, lw = two ? X : w, z = -0.13
  for (const s of two ? [-1, 1] : [r() < 0.5 ? 1 : -1])
    g.at(x + s * X, y + 0.02, z, s * -(swing ?? ajar * (0.6 + r() * 0.6)), () => {
      const c = (-s * lw) / 2, H = h - 0.03
      const height = (px) => (o.arch ? H + X * o.arch * sqrt(max(0, 1 - ((px + s * X) / X) ** 2)) : H)
      if (level) return g.use(M.planks, tint, 0.9).quad([c - lw / 2, 0, 0.03], [c + lw / 2, 0, 0.03], [c + lw / 2, height(c), 0.03], [c - lw / 2, height(c), 0.03])
      const n = max(3, round(lw / 0.19)), q = lw / n
      for (let i = 0; i < n; i++) {
        const px = c - lw / 2 + (i + 0.5) * q
        g.use(M.planks, tint, 0.78 + r() * 0.3)
        board(g, px, 0, -0.03 + r() * 0.006, q - 0.007, height(px), 0.05, 'back bottom')
      }
      g.use(M.planks, tint, 0.72)
      for (const k of [0.13, 0.5, 0.86]) beam(g, [c - lw * 0.47, H * k, 0.035], [c + lw * 0.47, H * k, 0.035], 0.03, 0.11, { ends: false, skip: 'l' })
      g.use(M.iron, 0x8a7c70)
      for (const k of [0.13, 0.86]) for (let i = 0; i < n; i++) g.box(c - lw / 2 + (i + 0.5) * q, H * k - 0.018, 0.05, 0.036, 0.036, 0.028, { skip: 'back' })
      // Ring handle
      const hx = c - s * lw * 0.34
      g.at(hx, H * 0.45, 0.075, 0, () => g.tube(Array.from({ length: 10 }, (_, i) => [0.055 * sin((i / 10) * PI * 2), 0.055 * cos((i / 10) * PI * 2), 0]), 0.009, { seg: 4, closed: true }))
    })
  if (hood) {
    const y1 = topOf(o) + 0.75, d = 0.75, a = X + 0.45
    g.at(x, 0, 0, () => {
      pantiles(g, [-a, y1 - 0.3, d], [a, y1 - 0.3, d], [a, y1, 0], [-a, y1, 0], { level })
      eaves(g, -a, a, y1, 0, d, 0.3, level)
      if (!level) {
        g.use(M.timber, BEAM[0])
        for (const s of [-1, 1]) {
          beam(g, [s * (a - 0.12), y1 - 0.95, 0], [s * (a - 0.12), y1 - 0.38, d - 0.12], 0.08, 0.09)
          beam(g, [s * (a - 0.12), y1 - 0.4, 0], [s * (a - 0.12), y1 - 0.4, d - 0.05], 0.09, 0.1)
        }
      }
    })
  }
  return g
}

// ------------------------------------------------------------------ projections

/** Beam ends, soffit and front plate of an upper storey that juts from z0 to z1 at floor height y, x0..x1. */
export function jetty(g, level, x0, x1, z0, z1, y, { struts = false, tint = BEAM[1] } = {}) {
  if (level > 1 || z1 - z0 < 0.05) return g
  g.use(M.planks, 0x9a8772, 0.85, 0.5)
  g.poly([[x0, y - 0.02, z0], [x1, y - 0.02, z0], [x1, y - 0.02, z1], [x0, y - 0.02, z1]], [[0, 0], [x1 - x0, 0], [x1 - x0, z1 - z0], [0, z1 - z0]])
  if (level) return g.use(M.timber, tint).box((x0 + x1) / 2, y - 0.17, z1 - 0.06, x1 - x0, 0.2, 0.14, { skip: 'top back' })
  const n = max(2, round((x1 - x0) / 0.55))
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0 + 0.09, x1 - 0.09, i / n) + (g.rand() - 0.5) * 0.06
    g.use(M.timber, BEAM[floor(g.rand() * 4)], 0.8 + g.rand() * 0.25)
    beam(g, [x, y - 0.11, z0 - 0.05], [x, y - 0.11 + (g.rand() - 0.5) * 0.02, z1 + 0.05 + g.rand() * 0.05], 0.13, 0.17, { skip: 't' })
  }
  g.use(M.timber, tint)
  beam(g, [x0, y + 0.06, z1 + 0.012], [x1, y + 0.06, z1 + 0.012], 0.06, 0.15)
  if (struts) {
    const m = max(2, round((x1 - x0) / 2.2)), dz = z1 - z0
    for (let i = 0; i <= m; i++) {
      const x = lerp(x0 + 0.2, x1 - 0.2, i / m)
      g.use(M.timber, BEAM[floor(g.rand() * 4)], 0.9)
      beam(g, [x, y - 0.35 - dz * 1.1, z0 - 0.03], [x, y - 0.19, z1 - 0.08], 0.12, 0.13)
    }
  }
  return g
}
/** Open timber balcony on struts: x centre, floor height y, width w, depth d. roof adds posts and a tiled lean-to. */
export function balcony(g, level, x, y, w, d, { rail = 'bars', roof = 0, tint = WOOD[2], cloth = null, z = 0, struts = true, pots = true } = {}) {
  const X = w / 2, H = 0.98, r = g.rand
  if (level >= 2) {
    g.use(M.planks, tint, 0.75).box(x, y - 0.12, z + d / 2, w, H * 0.75 + 0.12, d, { skip: level > 2 ? 'back top' : 'back' })
    if (roof) g.use(M.rooftile, TILE).quad([x - X - 0.1, y + roof - 0.3, z + d + 0.25], [x + X + 0.1, y + roof - 0.3, z + d + 0.25], [x + X + 0.1, y + roof, z], [x - X - 0.1, y + roof, z])
    return g
  }
  g.at(x, y, z, 0, () => {
    decking(g, -X, X, 0.01, d, 0, 0.04, { level, along: 'x', tint })
    g.use(M.timber, BEAM[1])
    const n = max(1, round(w / 1.3))
    for (let i = 0; i <= n; i++) {
      const px = lerp(-X + 0.08, X - 0.08, i / n)
      beam(g, [px, -0.12, -0.05], [px, -0.12, d + 0.06], 0.1, 0.15, { skip: 't' })
      if (struts && (!level || i % n === 0)) beam(g, [px, -0.2 - d * 0.95, 0], [px, -0.18, d * 0.86], 0.09, 0.1)
    }
    const posts = roof ? roof - 0.42 : H, m = max(1, round(w / (roof ? 1.7 : 1.5)))
    g.use(M.timber, tint)
    for (let i = 0; i <= m; i++) board(g, lerp(-X + 0.05, X - 0.05, i / m), 0, d - 0.12, 0.09, posts, 0.09, 'bottom')
    // Rails: front and both sides
    const sides = [[[-X + 0.05, d - 0.07], [X - 0.05, d - 0.07]], [[X - 0.05, d - 0.07], [X - 0.05, 0]], [[-X + 0.05, 0], [-X + 0.05, d - 0.07]]]
    for (const [a, b] of sides) {
      beam(g, [a[0], H, a[1]], [b[0], H, b[1]], 0.08, 0.06)
      if (!level) beam(g, [a[0], 0.12, a[1]], [b[0], 0.12, b[1]], 0.05, 0.06, { ends: false })
      const L = hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
      g.at(a[0], 0, a[1], yaw, () => {
        if (rail === 'boards' || level) {
          if (level) return g.use(M.planks, tint, 0.8).quad([0, 0.12, 0], [L, 0.12, 0], [L, H, 0], [0, H, 0])
          const k = max(2, round(L / 0.17))
          for (let i = 0; i < k; i++) g.use(M.planks, tint, 0.8 + r() * 0.3), board(g, ((i + 0.5) * L) / k, 0.08, -0.012, L / k - 0.012, H - 0.12, 0.022, 'bottom top')
        } else if (rail === 'cross') {
          const k = max(1, round(L / 0.8))
          g.use(M.planks, tint)
          for (let i = 0; i < k; i++) {
            const p = (i * L) / k, q = ((i + 1) * L) / k
            beam(g, [p, 0.14, 0], [q, H - 0.03, 0], 0.03, 0.055, { ends: false })
            beam(g, [q, 0.14, 0.01], [p, H - 0.03, 0.01], 0.03, 0.055, { ends: false })
          }
        } else {
          const k = max(2, round(L / 0.13))
          g.use(M.planks, tint)
          for (let i = 1; i < k; i++) beam(g, [(i * L) / k, 0.12, 0], [(i * L) / k, H, 0], 0.03, 0.03, { ends: false })
        }
      })
    }
    if (roof) {
      const a = X + 0.15, e = d + 0.28
      pantiles(g, [-a, roof - 0.38, e], [a, roof - 0.38, e], [a, roof + 0.08, 0], [-a, roof + 0.08, 0], { level })
      eaves(g, -a, a, roof + 0.05, 0, e, 0.44, level)
      if (!level) g.use(M.timber, BEAM[2]), beam(g, [-X, roof - 0.37, d - 0.07], [X, roof - 0.37, d - 0.07], 0.1, 0.12)
    }
    if (cloth !== null) hanging(g, level, lerp(-X + 0.6, X - 0.6, r()), H + 0.035, d - 0.07, min(1.1, w * 0.6), 0.75, cloth)
    if (pots && !level) for (let i = 0; i < 2 + r() * 2; i++) pot(g, 0, lerp(-X + 0.25, X - 0.25, r()), 0, d - 0.3, 0.13 + r() * 0.07)
  })
  return g
}
/** Cloth thrown over a rail at height y: hangs down in front, with folds. */
export function hanging(g, level, x, y, z, w, h, tint) {
  g.use(M.cloth, tint)
  const seed = g.rand() * 9, nu = level ? 2 : 10
  const f = (u, v) => [x + (u - 0.5) * w, y - h * v - (v > 0.9 ? 0.03 * sin(u * 9 + seed) : 0), z + 0.055 + 0.025 * sin(u * 14 + seed) * v + 0.02 * sin(u * 5 + seed * 2) * v]
  g.surf(nu, level ? 1 : 4, (u, v) => f(u, 1 - v), { uv: (u, v) => [u * w, v * h] })
  g.surf(nu, level ? 1 : 4, (u, v) => { const p = f(u, 1 - v); return [p[0], p[1], p[2] - 0.004] }, { flip: true, uv: (u, v) => [u * w, v * h] }) // the other side of the cloth
  g.surf(level ? 1 : 6, 1, (u, v) => [x + (u - 0.5) * w, y - h * 0.3 * v, z - 0.045], { flip: false, uv: (u, v) => [u * w, v * 0.3] })
  g.quad([x - w / 2, y, z + 0.055], [x + w / 2, y, z + 0.055], [x + w / 2, y, z - 0.045], [x - w / 2, y, z - 0.045])
  return g
}
/** Clay pot with a plant or just earth. */
export function pot(g, level, x, y, z, r, { plant = true, tint = 0xd89a76 } = {}) {
  const h = r * 1.7
  g.use(M.terracotta, tint, 0.85 + g.rand() * 0.2)
  g.lathe([[r * 0.62, 0], [r * 0.95, h * 0.55], [r, h * 0.82], [r * 1.12, h * 0.84], [r * 1.12, h], [r * 0.9, h], [r * 0.86, h * 0.8], [0, h * 0.8]].slice(0, level ? 3 : 8), { x, y, z, seg: level ? 6 : 12 })
  if (!plant || level > 1) return g
  g.use(M.grass, 0x9db877, 0.8)
  const n = level ? 5 : 11
  for (let i = 0; i < n; i++) {
    const a = g.rand() * PI * 2, l = r * (1 + g.rand() * 1.6), t = 0.25 + g.rand() * 0.8, o = [x + sin(a) * r * 0.4, y + h * 0.8, z + cos(a) * r * 0.4]
    const tip = [o[0] + sin(a) * l * t, o[1] + l, o[2] + cos(a) * l * t], s = [cos(a) * r * 0.32, 0, -sin(a) * r * 0.32]
    const mid = [0, 1, 2].map((k) => lerp(o[k], tip[k], 0.55) + (k === 1 ? r * 0.25 : 0))
    g.poly([o, mid.map((c, k) => c + s[k]), tip, mid.map((c, k) => c - s[k])])
    g.poly([o, mid.map((c, k) => c - s[k]), tip, mid.map((c, k) => c + s[k])])
  }
  return g
}
/** Low chimney of brick with a little tiled hat. */
export function chimney(g, level, x, y, z, { h = 1.2, w = 0.55, mat = M.brick, tint = 0xf0dccd, smoke = true } = {}) {
  if (level > 2) return g
  g.use(mat, tint).box(x, y - 0.9, z, w, h + 0.9, w * 0.8, { skip: 'bottom' })
  if (level > 1) return g
  g.use(M.terracotta, 0xc98d6d, 0.9).box(x, y + h, z, w + 0.12, 0.06, w * 0.8 + 0.12)
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.use(mat, tint).box(x + a * (w * 0.5 - 0.06), y + h + 0.06, z + b * (w * 0.4 - 0.06), 0.11, 0.24, 0.11, { skip: 'bottom top' })
  g.use(M.terracotta, 0xd39a78, 0.95)
  const A = w * 0.62, D = w * 0.52, t = y + h + 0.3
  g.quad([x - A, t, z + D], [x + A, t, z + D], [x + A, t + 0.2, z], [x - A, t + 0.2, z])
  g.quad([x + A, t, z - D], [x - A, t, z - D], [x - A, t + 0.2, z], [x + A, t + 0.2, z])
  g.tri([x + A, t, z + D], [x + A, t, z - D], [x + A, t + 0.2, z]).tri([x - A, t, z - D], [x - A, t, z + D], [x - A, t + 0.2, z])
  return g.quad([x - A, t, z - D], [x + A, t, z - D], [x + A, t, z + D], [x - A, t, z + D])
}
