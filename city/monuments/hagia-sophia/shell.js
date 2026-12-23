// The outside: walls, buttresses, roofs, domes. Every piece is built at three levels of detail.
// Marble slabs (facing.js) cover the walls up to the eaves of the galleries; everything above their roofs is brick under lime plaster.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, TAU, abs, acos, asin, atan2, cos, floor, hypot, lerp, max, min, round, sin, smooth, sqrt } from './math.js'
import { D, DOME, EXEDRA, BEMA, RAMP } from './dims.js'
import { DOORS, SOUTH, WIN } from './openings.js'
import { bar, drumOut, four, grille, mirror, panes, patch, plane, reveal, skin } from './lib.js'
import { LEAD, flash, leadDome, leads, ridge, spout } from './lead.js'
import { CROWN, PLASTER, ROWS, aged, clad, farHole, here, pilaster, plainWindow, plinth, rendered, string } from './facing.js'

const { exp, log } = Math

const FAR = [300, 1500]
/** Registers fn(g, level) three times with one shared bounding box, so that all levels switch at the same distance. */
export function ext(m, name, fn, levels = 3) {
  const first = m.parts.length
  here.m = m
  for (let L = 0; L < levels; L++) m.part(name + '-' + L, { near: L ? FAR[L - 1] : 0, far: L < levels - 1 ? FAR[L] : 1e9 }, (g) => fn(g, L))
  const list = m.parts.slice(first), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const { g } of list) for (let i = 0; i < g.pos.length; i++) (lo[i % 3] = min(lo[i % 3], g.pos[i])), (hi[i % 3] = max(hi[i % 3], g.pos[i]))
  for (const { g } of list) {
    const k = g.pos.length / 3
    for (const p of [lo, hi]) g.pos.push(...p), g.nor.push(0, 1, 0), g.uv.push(0, 0), g.col.push(255, 255, 255, 255), g.mat.push(M.lead)
    g.idx.push(k, k + 1, k)
  }
}
const BRICK = [M.brick, 0xfff4e6]
export const brickArch = (g, P, h, w = 0.55, d = 0.035, L = 0) => {
  const r = h.w / 2, len = PI * (r + w / 2)
  g.use(M.brick, 0xf3dccb)
  const at = (s, q, k) => P(h.x + (r + q) * cos(PI * (1 - s)), h.y + h.h + (r + q) * (h.arch || 1) * sin(PI * (1 - s)), k)
  g.surf(L ? (r > 1 ? 7 : 4) : 14, 1, (s, t) => at(s, t * w, d), { uv: (s, t) => [t * w, s * len] })
  if (L) return
  g.surf(14, 1, (s, t) => at(s, w, d * (1 - t)), { uv: (s, t) => [t * d, s * len] })
}
/**
 * Outer wall face with openings, reveals, glass and grilles. depth = distance of the glass behind the face.
 * Without a material it gets the marble facing of the corner towers.
 */
export function face(g, L, P, u0, u1, y0, y1, holes, { mat = null, depth = 0.55, arch = 0.5, posts = 0, transom = false, step = 0.32, frame = true, du, jamb = null, glass = true, flat = P.flat } = {}) {
  if (!mat) {
    // A tower wall that starts or ends at the wall of the aisle meets it in an inner corner, all its other corners are outer ones.
    const e = [P(u0, 0), P(u1, 0)].map((p) => (abs(p[0] - D.OX) < 0.01 ? 0 : 1))
    return clad(g, L, P, u0, u1, y0, y1, ROWS.tower(y1), holes, { depth, posts, transom, step, e })
  }
  g.use(...mat)
  // Large weather, and soot under the eave.
  const W = Object.assign(aged(g, P, (u, v) => 1 - 0.26 * exp(-max(0, y1 - v) / 0.9)), { flat: P.flat, len: P.len }), cell = P.flat ? 2.6 : du
  if (L > 0) {
    skin(g, W, u0, u1, y0, y1, [], { du: P.flat ? 5 * L : du && du * (L + 1), dv: 3 * L })
    if (L === 1) for (const h of holes) { farHole(g, P, h, 0.05); if (h.arch && arch) brickArch(g, P, h, arch, 0.05, 1) }
    return
  }
  skin(g, W, u0, u1, y0, y1, holes, { du: cell, dv: 2.6, seg: 14 })
  for (const h of holes) {
    if (flat && glass && !h.door) {
      if (h.arch && arch) brickArch(g, P, h, arch)
      const n = h.w > 4 ? 2 : h.w > 2.6 ? 1 : 0
      plainWindow(g, P, h, depth, { mat: jamb ?? mat, n: posts || n, transom, step, frame })
      continue
    }
    g.use(...(jamb ?? mat))
    if (h.door) { g.use(M.marble, 0xf0e9da); reveal(g, P, h, -1.05, { sill: false }); continue }
    reveal(g, P, h, -depth, { seg: 14 })
    if (h.arch && arch) brickArch(g, P, h, arch)
    if (!glass) continue
    panes(g, P, h, -depth)
    const n = h.w > 4 ? 2 : h.w > 2.6 ? 1 : 0
    grille(g, P, h, -depth, { posts: posts || n, transom: transom && n ? h.y + h.h : 0, step, w: h.w > 4 ? 0.34 : 0.24, t: 0.3 })
    if (frame) g.use(M.marble, 0xe9e2d4), bar(g, P, h.x - h.w / 2 - 0.2, h.x + h.w / 2 + 0.2, h.y - 0.16, h.y, -0.1, 0.1, { back: false })
  }
}
/** String course or cornice along a plan path seen from outside (left to right). */
export const course = (g, L, path, y, h, out, mat = [M.marble, 0xe4dccb], kind = 'string', ends = [0, 0]) => {
  if (kind === 'coping') return plinth(g, L, path, y)
  g.use(...mat)
  if (L === 2) return
  if (kind === 'string' && !L) return string(g, path, y, undefined, ends)
  g.sweep(L ? [[0, 0], [out, h * 0.5], [out, h], [0, h]] : K.prof(kind, h, out), path, { y, crease: 0.4 })
}
/** Marble cornice under the lead of the gallery roofs. */
export const crown = (g, L, path, y, lead = true, ends = [0, 0]) => {
  if (L > 1) return
  if (L) g.use(M.marble, 0xddd4c3).sweep([[0, 0], [0.12, 0.1], [0.35, 0.5], [0.35, 0.63], [0, 0.63]], path, { y: y - 0.62 })
  else string(g, path, y - 0.62, CROWN, ends)
  if (lead) g.use(...LEAD).sweep([[0.3, 0.02], [0.41, 0.02], [0.41, 0.1], [0, 0.17]], path, { y, crease: 0.2 })
}
/** Dentil brick cornice under a lead roof. */
const eave = (g, L, path, y) => {
  if (L > 1) return
  g.use(M.brick, 0xeed9c8).sweep([[0, -0.55], [0.1, -0.5], [0.1, -0.32], [0.2, -0.3], [0.2, -0.12], [0.3, -0.1], [0.3, 0.02], [0, 0.02]], path, { y, crease: 0.2 })
  g.use(...LEAD).sweep([[0.3, 0.0], [0.4, 0.0], [0.4, 0.08], [0, 0.16]], path, { y, crease: 0.2 })
}
/** Shallow lead cap over a circle or half circle: from the eave (r,y0) to the crown (0,y1). */
function cap(g, L, x, z, r, y0, y1, a0, a1, { rows = 9, e = 0.35 } = {}) {
  const R = (r * r + (y1 - y0) ** 2) / (2 * (y1 - y0)), c = y1 - R, t1 = asin(r / R)
  const seg = [round((a1 - a0) * 12), 12, 7][L]
  leadDome(g, L, (t) => { const q = lerp(t1, 0, t); return [R * sin(q), c + R * cos(q)] }, a0, a1, { x, z, n: round(((a1 - a0) * r) / 4.8) * 8, rows, far: [[12, 5], [7, 3]] })
  g.use(...LEAD)
  if (L < 2) g.lathe([[r - 0.3, y0 - 0.45], [r + e * 0.4, y0 - 0.4], [r + e, y0 - 0.12], [r + e, y0], [r, y0 + 0.02]], { x, z, seg, start: a0, sweep: a1 - a0, crease: 0.3 })
}

// ---------------------------------------------------------------- dome

function dome(g, L, bay = false) {
  const W = WIN.dome, n = W.n, S = TAU / n
  const ring = 16.75, out = 18.35, Ro = 16.62, c = DOME.y
  const top = W.y + W.h + W.w / 2 + 0.45, slope = 1.15
  // Drum below the windows.
  if (!bay) {
  g.use(...PLASTER).lathe([[18.6, 40.2], [18.6, W.y - 0.35]], { seg: [80, 40, 20][L], crease: 0.2 })
  if (L < 2) g.use(M.marble, 0xe0d8c8).lathe([[18.6, W.y - 0.35], [18.85, W.y - 0.28], [18.85, W.y - 0.08], [ring, W.y]], { seg: [80, 40, 20][L], crease: 0.2 })
  else g.use(...LEAD).lathe([[18.6, W.y - 0.35], [ring, W.y + 0.2]], { seg: 20 })
  }
  if (L === 2) {
    g.use(M.plaster, 0xb9a794).lathe([[17.9, W.y], [17.9, top + 0.2]], { seg: 20 })
  } else
    for (let i = 0; i < n; i++) {
      // The forty bays are one piece. Near by they stand in the model as copies of it, from afar as part of the dome.
      if (!L && !bay) {
        const { m } = here
        if (!m.protos.has('x-dome-bay')) m.proto('x-dome-bay', [{ far: 370, build: (g) => dome(g, 0, true) }], { interior: false })
        m.instance('x-dome-bay', 0, 0, 0, (i + 0.5) * S, { tint: [0xffffff, 0xf3efe8, 0xf9f6ee, 0xece9e4][floor(g.rand() * 4)] })
        continue
      }
      g.at(0, 0, 0, bay ? 0 : (i + 0.5) * S, () => {
        // Pier between two windows (radial buttress with a leaded, sloping top).
        const w = 0.72
        g.at(0, 0, 0, S / 2, () => {
          g.use(PLASTER[0], PLASTER[1], 0.93 + 0.1 * g.rand())
          const zz = [ring - 0.3, out]
          g.quad([-w, W.y - 0.2, zz[1]], [w, W.y - 0.2, zz[1]], [w, top, zz[1]], [-w, top, zz[1]])
          for (const s of [-1, 1]) {
            const q = [[s * w, W.y - 0.2, zz[1]], [s * w, W.y - 0.2, zz[0]], [s * w, top + slope, zz[0]], [s * w, top, zz[1]]]
            g.poly(s > 0 ? q : q.reverse())
          }
          g.use(...LEAD)
          const e = 0.1
          g.quad([-w - e, top - 0.02, zz[1] + e], [w + e, top - 0.02, zz[1] + e], [w + e, top + slope + 0.1, zz[0]], [-w - e, top + slope + 0.1, zz[0]], [[0, 0], [1.6, 0], [1.6, 2.6], [0, 2.6]])
          if (!L) {
            g.quad([-w - e, top - 0.14, zz[1] + e], [w + e, top - 0.14, zz[1] + e], [w + e, top - 0.02, zz[1] + e], [-w - e, top - 0.02, zz[1] + e])
            g.use(M.marble, 0xe0d8c8).box(0, W.y + W.h - 0.05, (zz[0] + zz[1]) / 2 + 0.02, w * 2 + 0.12, 0.16, zz[1] - zz[0] + 0.1)
          }
        })
        // Window bay.
        const P = drumOut(0, 0, ring, -S / 2, S / 2), h = { x: P.len / 2, y: W.y, w: W.w, h: W.h, arch: 1 }
        face(g, L, P, 0, P.len, W.y, top + slope, [h], { mat: PLASTER, depth: 0.75, arch: 0.38, step: L ? 0 : 0.36, frame: false })
      })
      if (bay) return
    }
  // Shell with 40 faint ribs in the lead.
  const e0 = asin((top + slope - c) / Ro)
  g.use(...LEAD)
  if (L < 2) g.lathe([[ring + 0.02, top + slope], [Ro * cos(e0) - 0.02, top + slope + 0.35]], { seg: 80 })
  leadDome(g, L, (t) => { const e = lerp(e0, PI / 2, t); return [Ro * cos(e), c + Ro * sin(e)] }, 0, TAU, { n: 160, rows: 12, far: [[80, 12], [24, 6]], rib: (a, t) => 0.1 * smooth(0.82, 1, abs(cos((a * n) / 2))) * (1 - t) })
  // Cross on the crown.
  g.at(0, c + Ro - 0.15, 0, PI / 2, () => {
    if (L < 2) {
      g.use(M.gilt).lathe([[0.9, 0], [0.75, 0.25], [0.3, 0.4], [0.22, 0.8], [0.42, 1.0], [0.42, 1.25], [0.14, 1.45], [0.12, 1.6]], { seg: L ? 8 : 24 })
      g.at(0, 1.5, 0, () => K.cross(g, 3.1))
    } else g.use(M.gilt).box(0, 0, 0, 0.3, 4.5, 0.3)
  })
}

// ---------------------------------------------------------------- the square under the dome

const TOP = 22.75 // eaves of the galleries
const BZ = 19.35 // half depth of the square mass, east to west
function base(g, L) {
  const X = D.PX, top = 40.2, cy = 28, r = D.PZ
  for (const sx of [-1, 1])
    mirror(g, sx, 1, () => {
      // Side face with the great arch, seen from the south (+X): u runs from +z to −z.
      const P = plane([X, BZ], [X, -BZ]), h = { x: BZ, y: 20, w: 2 * r, h: cy - 20, arch: 1 }
      // Below, the brickwork begins above the gallery vaults and under the lead: it must not show inside.
      rendered(g, L === 2 ? [[0, 22], [0, top], [2 * BZ, top], [2 * BZ, 22]] : [[0, 22], [BZ - r, 22], [BZ - r, cy], ...Array.from({ length: 23 }, (_, i) => [BZ - r * cos((PI * (i + 1)) / 24), cy + r * sin((PI * (i + 1)) / 24)]), [BZ + r, cy], [BZ + r, 22], [2 * BZ, 22], [2 * BZ, top], [0, top]], [], P, { spots: L ? 0 : 5, size: 1.1, ledge: () => top, holed: L ? null : (u, v) => v > 34 && hypot(u - BZ, v - cy) > r + 1.6 })
      const T = plane([D.AX + 1.22, r + 0.1], [D.AX + 1.22, -r - 0.1])
      const holes = WIN.tymp.flatMap((t) => Array.from({ length: t.n }, (_, i) => ({ x: r + 0.1 + (i - (t.n - 1) / 2) * t.step, y: t.y, w: t.w, h: t.h, arch: 1 })))
      if (L < 2) {
        // Soffit of the arch, two brick rings, and the window wall set back in it.
        const depth = X - D.AX - 1.22
        const pt = (s, q, d) => P(BZ + (r + q) * cos(PI * s), cy + (r + q) * sin(PI * s), d)
        g.use(M.brick, 0xf6e4d6)
        g.surf(L ? 14 : 36, 1, (s, t) => pt(s, 0, -depth * t), { uv: (s, t) => [t * depth, s * PI * r] })
        for (const [s, e] of [[0, 1], [1, -1]]) g.surf(1, 1, (a, t) => P(BZ + r * cos(PI * s), lerp(22.75, cy, e > 0 ? a : 1 - a), -depth * t))
        {
          for (const [q0, q1, d0] of L ? [[0, 1.5, 0.09]] : [[0, 0.75, 0.05], [0.78, 1.5, 0.09]]) {
            g.use(M.brick, q0 ? 0xe9cdbb : 0xf7dfd0)
            g.surf(L ? 14 : 36, 1, (s, t) => pt(1 - s, lerp(q0, q1, t), d0), { uv: (s, t) => [t * 0.75, s * PI * r] })
          }
          if (!L) g.surf(36, 1, (s, t) => pt(1 - s, 1.5, lerp(0.09, 0, t)), { uv: (s, t) => [t * 0.1, s * PI * r] })
        }
        face(g, L, T, 0, 2 * r + 0.2, 23, 40, holes, { mat: PLASTER, depth: 0.55, arch: 0.42 })
        course(g, L, [[D.AX + 1.22, r], [D.AX + 1.22, -r]], 27.35, 0.3, 0.22)
      } else {
        for (const h2 of holes) farHole(g, T, h2, X - D.AX - 1.1)
      }
    })
  for (const sz of [-1, 1])
    mirror(g, 1, sz, () => {
      const P = plane([-X, BZ], [X, BZ]), n = [28, 14, 8][L], r0 = 15.35
      // Open where the half dome joins the great arch.
      rendered(g, [[0, 22.75], [X - r0, 22.75], ...Array.from({ length: n + 1 }, (_, i) => [X - r0 * cos((PI * i) / n), 24.05 + r0 * sin((PI * i) / n)]), [X + r0, 22.75], [2 * X, 22.75], [2 * X, top], [0, top]], [], P, { spots: L ? 0 : 5, size: 1.1, ledge: () => top })
    })
  const edge = [[X, BZ], [X, -BZ], [-X, -BZ], [-X, BZ]]
  if (L < 2) g.use(M.marble, 0xe0d8c8).sweep(L ? [[0, 0], [0.4, 0.3], [0.4, 0.5], [0, 0.5]] : K.prof('string', 0.55, 0.6), edge, { y: top - 0.45, closed: true })
  // Leaded roof from the square to the drum.
  g.use(...LEAD)
  for (let k = 0; k < 4; k++)
    g.at(0, 0, 0, (k * PI) / 2, () => {
      const A = k % 2 ? BZ : X, B = k % 2 ? X : BZ // half width, distance
      const at = (u, v) => {
        const x = lerp(-A, A, u), a = atan2(x, B), q = 18.4, e = 0.42 * (1 - v)
        return [lerp(x + (x / A) * e, q * sin(a), v), lerp(top + 0.1, 41.75, v ** 1.25), lerp(B + e, q * cos(a), v)]
      }
      const len = (u) => { const p = at(u, 0), q = at(u, 1); return hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
      leads(g, L, (u, d) => at(u, min(1, d / len(u))), { n: round((2 * A) / 0.6), len, far: [[8, 2], [4, 1]] })
      if (!L) ridge(g, at(1, 0), at(1, 1))
    })
}

// ---------------------------------------------------------------- half domes to the east and west

function halfdome(g, L, sz) {
  mirror(g, 1, sz, () => {
    const Z = D.PE, W = WIN.semi, r = 16.0, y0 = 27, y1 = 35.75, A = PI / 2 + 0.06
    const P = drumOut(0, Z, r, -A, A), at = (deg) => (A + (deg * PI) / 180) * r
    face(g, L, P, 0, P.len, 31.2, y1, W.angles.map((d) => ({ x: at(d), y: W.y, w: W.w, h: W.h, arch: 1 })), { mat: PLASTER, du: 1.4, depth: 0.7, arch: 0.45 })
    // Below the windows the wall stops at the vaults of the exedrae and the bema, so that nothing stands inside them.
    const cut = (u) => {
      const [x, , z] = P(u, 0), d2 = min(hypot(x - EXEDRA.x, z - EXEDRA.z), hypot(x + EXEDRA.x, z - EXEDRA.z))
      return min(31.2, max(y0, d2 < 6.6 ? 24.05 + sqrt(6.6 ** 2 - d2 * d2) : 0, abs(x) < 7.5 && z > Z ? 24.05 + sqrt(7.5 ** 2 - x * x) : 0))
    }
    g.use(...PLASTER)
    patch(g, P, 0, P.len, cut, 31.2, [72, 24, 10][L], 1)
    if (!L) {
      // Buttress strips between the windows.
      g.use(...PLASTER)
      for (const d of [-65, -39, -13, 13, 39, 65]) {
        const u = at(d)
        bar(g, P, u - 0.75, u + 0.75, abs(d) === 39 ? 28 : 31.2, y1 - 0.7, -0.1, 0.55, { back: false })
        g.use(...LEAD)
        g.surf(1, 1, (s, t) => P(u + lerp(-0.85, 0.85, s), lerp(y1 - 0.72, y1 - 0.15, t), lerp(0.65, 0, t)))
        g.use(...PLASTER)
      }
    }
    cap(g, L, 0, Z, r + 0.25, y1, 39.75, -PI / 2, PI / 2, { rows: 10 })
    // Exedrae.
    for (const sx of [-1, 1])
      mirror(g, sx, 1, () => {
        // Towards the main pier the wall dies into the square mass; further on it would stand inside the nave.
        const r2 = 7.45, w = WIN.conch, B = PI / 2 + 0.05, a = EXEDRA.yaw
        const Q = drumOut(EXEDRA.x, EXEDRA.z, r2, a - B, acos((BZ - 0.05 - EXEDRA.z) / r2))
        face(g, L, Q, 0, Q.len, 22.6, 28.1, w.angles.map((d) => ({ x: (B + (d * PI) / 180) * r2, y: w.y, w: w.w, h: w.h, arch: 1 })), { mat: PLASTER, du: 1.2, depth: 0.6, arch: 0.35 })
        cap(g, L, EXEDRA.x, EXEDRA.z, r2 + 0.2, 28.1, 31.0, a - B, a + B, { rows: 5 })
      })
    // Barrel over the bema or the western bay.
    const R = 8.25, z0 = BEMA.z - 0.2, foot = sz < 0 ? 21 : 23.4, z1 = sz < 0 ? 38.07 : 38.35
    g.use(...LEAD)
    leads(g, L, (u, d) => [R * cos(d / R), 24.05 + R * sin(d / R), lerp(z1 + 0.15, z0, u)], { n: round((z1 + 0.15 - z0) / 0.6), len: PI * R, step: 1.62, far: [[1, 12], [1, 8]] })
    g.use(...PLASTER)
    for (const s of [-1, 1]) mirror(g, s, 1, () => skin(g, plane([R - 0.1, z1], [R - 0.1, z0]), 0, z1 - z0, 21, 24.3))
    // End wall with, on the west, the great half-round window.
    const E = plane([-R, z1], [R, z1])
    const arc = Array.from({ length: 21 }, (_, i) => [R - R * cos((PI * i) / 20), 24.05 + R * sin((PI * i) / 20)])
    if (sz < 0) {
      // Only the strip round the conch of the apse.
      const q = 7.2, inner = Array.from({ length: 21 }, (_, i) => [R - q * cos((PI * i) / 20), 24.05 + q * sin((PI * i) / 20)])
      g.shape([[0, foot], [R - q, foot], ...inner, [R + q, foot], [2 * R, foot], ...arc.reverse()], [], (u, v) => E(u, v))
    } else if (L) {
      g.shape([[0, foot], [2 * R, foot], ...arc.reverse()], [], (u, v) => E(u, v))
      if (sz > 0) brickArch(g, E, { x: R, y: WIN.west.y, w: WIN.west.w, h: WIN.west.h, arch: 1 }, 0.7, 0.05, 1), g.use(M.marble, 0xc6c2ba, 1, 0.85), patch(g, E, R - 5.4, R + 5.4, WIN.west.y, (u) => WIN.west.y + sqrt(max(0, 5.6 ** 2 - (u - R) ** 2)), 8, 1, { d: 0.05 })
    } else {
      const h = { x: R, y: WIN.west.y, w: WIN.west.w, h: WIN.west.h, arch: 1 }
      const hole = [[R - h.w / 2, h.y], [R + h.w / 2, h.y], ...Array.from({ length: 25 }, (_, i) => [R + (h.w / 2) * cos((PI * i) / 24), h.y + h.h + (h.w / 2) * sin((PI * i) / 24)])]
      g.shape([[0, foot], [2 * R, foot], ...arc.reverse()], [hole], (u, v) => E(u, v))
      reveal(g, E, h, -0.75, { seg: 24 })
      brickArch(g, E, h, 0.7)
      panes(g, E, h, -0.75, { seg: 20 })
      grille(g, E, h, -0.75, { posts: 2, transom: h.y + 1.75, step: 0.36, w: 0.42, t: 0.42 })
    }
    if (!L) g.use(...LEAD).surf(24, 1, (u, v) => [lerp(R - 0.1, R + 0.12, v) * cos(PI * u), 24.05 + lerp(R - 0.1, R + 0.12, v) * sin(PI * u), z1 + 0.16], { flip: true })
  })
}
function apse(g, L) {
  mirror(g, 1, -1, () => {
    // Three sides of a hexagon outside.
    const a = 8.15, R = a / cos(PI / 6), v = [-90, -30, 30, 90].map((d) => [R * sin((d * PI) / 180), D.AZ + R * cos((d * PI) / 180)])
    v[0][1] = v[3][1] = 37.5
    const A = WIN.apse, top = 22.7
    for (let i = 0; i < 3; i++) {
      const P = plane(v[i], v[i + 1]), c = i === 1 ? P.len / 2 : i === 0 ? P.len - R / 2 : R / 2
      clad(g, L, P, 0, P.len, -3, top, ROWS.apse, A.tiers.map((t) => ({ x: c, y: t.y, w: A.w, h: t.h, arch: 1 })), { depth: 1.0, posts: 1, e: [i ? 0.577 : 0, i < 2 ? 0.577 : 0] })
    }
    const path = v.map((p) => [...p])
    course(g, L, path, 13.0, 0.35, 0.28)
    course(g, L, path, -3, 3.6, 0.2, [M.ashlar, 0xf3ead9], 'coping')
    crown(g, L, path, top)
    // Roof up to the drum of the half dome.
    g.use(...LEAD)
    const r = 7.55
    for (let i = 0; i < 3; i++)
{
      const at = (s, t) => {
        const p = [lerp(v[i][0], v[i + 1][0], s), lerp(v[i][1], v[i + 1][1], s)], an = atan2(p[0], p[1] - D.AZ), e = 1.045
        return [lerp(p[0] * e, r * sin(an), t), lerp(top + 0.08, top + 0.9, t), lerp(D.AZ + (p[1] - D.AZ) * e, D.AZ + r * cos(an), t)]
      }
      const len = (s) => { const p = at(s, 0), q = at(s, 1); return hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
      leads(g, L, (s, d) => at(s, min(1, d / len(s))), { n: 15, len, far: [[2, 1], [1, 1]] })
      if (!L && i) ridge(g, at(0, 0), at(0, 1), 0.05)
    }
    const w = WIN.apseDome, P = drumOut(0, D.AZ, r, -PI / 2, PI / 2)
    face(g, L, P, 0, P.len, top, 27.6, w.angles.map((d) => ({ x: ((90 + d) * PI * r) / 180, y: w.y, w: w.w, h: w.h, arch: 1 })), { mat: PLASTER, du: 1.2, depth: 0.55, arch: 0.35 })
    cap(g, L, 0, D.AZ, r + 0.2, 27.6, 31.4, -PI / 2, PI / 2, { rows: 6 })
  })
}

// ---------------------------------------------------------------- buttress masses, one per quarter

function buttress(g, L, sx, sz) {
  mirror(g, sx, sz, () => {
    const x0 = D.PX - 0.05, x1 = D.OX + 0.35, z0 = D.PZ, z1 = BZ, zm = (z0 + z1) / 2
    const eaveY = 34.6, peak = 36.2
    const side = (a, b, from) => {
      const P = plane(a, b)
      const n = 12, foot = Array.from({ length: n + 1 }, (_, i) => [(P.len * i) / n, from(P((P.len * i) / n, 0)[0])])
      rendered(g, [...foot, [P.len, eaveY], [0, eaveY]], [], P, { spots: L ? 0 : 2, ledge: () => eaveY, holed: L ? null : (u, v) => v > 24.8 && abs(hypot(u - P.len / 2, v - 24.9) - 5.4) > 1.4 })
      if (L > 1) return
      // Relieving arches that keep the load off the gallery vaults, showing as brick rings.
      const c = P.len / 2
      brickArch(g, P, { x: c, y: 22, w: 9.2, h: 2.6, arch: 1 }, 0.75, 0.06, L)
      brickArch(g, P, { x: c, y: 22, w: 10.9, h: 3.4, arch: 1 }, 0.7, 0.03 + 0.03 * L, L)
    }
    // Between the crowns of the gallery vaults and the lead: seen neither from below nor from outside.
    const above = (x) => (x > 34 ? 22 : x > 29.45 ? lerp(22, 22.95, min(1, (34 - x) / 1.6)) : 23.15)
    side([x1, z0], [x0, z0], (x) => max(22.1, above(x) - 0.75)) // faces the window wall
    side([x0, z1], [x1, z1], above)
    // Outer end, from the ground up: marble to the height of the gallery eaves, plastered brick above, stair windows.
    const O = plane([x1, z1], [x1, z0]), w = z1 - z0, c = w / 2
    const slit = [5, 9.4, 14.5, 18.6, 26, 30.2].map((y) => ({ x: c + (y < 20 ? -2.1 : 1.9), y, w: 0.75, h: 1.25, arch: 1 }))
    clad(g, L, O, 0, w, -3, TOP, ROWS.main, slit.slice(0, 4), { depth: 0.45, step: L ? 0 : 0.25, e: [1, 1] })
    const gable = [[0, TOP], [w, TOP], [w, eaveY], [w / 2, peak], [0, eaveY]]
    if (L) {
      g.use(...PLASTER).shape(gable, [], (u, v) => O(u, v))
      if (L === 1) brickArch(g, O, { x: c, y: 23.6, w: 5.2, h: 7, arch: 1 }, 0.55, 0.05, 1)
    }
    else {
      const outline = (h, n = 10) => [[h.x - h.w / 2, h.y], [h.x + h.w / 2, h.y], ...Array.from({ length: n + 1 }, (_, i) => [h.x + (h.w / 2) * cos((PI * i) / n), h.y + h.h + (h.w / 2) * sin((PI * i) / n)])]
      // A tall blind arch gives the end wall some relief.
      const niche = { x: c, y: 23.6, w: 5.2, h: 7, arch: 1 }, n = outline(niche, 16), hs = slit.slice(4), Q = (u, v, d = 0) => O(u, v, d - 0.45)
      rendered(g, gable, [n], O, { spots: 2, size: 0.8, ledge: () => eaveY, holed: (u, v) => v > 24 && abs(u - c) > 3.3 })
      g.use(...PLASTER)
      reveal(g, O, niche, -0.45, { seg: 16 })
      brickArch(g, O, niche, 0.55)
      rendered(g, n, hs.map((h) => outline(h)), Q, { spots: 2, size: 0.8 })
      for (const h of hs) {
        g.use(...PLASTER)
        reveal(g, Q, h, -0.4)
        brickArch(g, Q, h, 0.3)
        panes(g, Q, h, -0.4, { seg: 6 })
      }
    }
    const ring = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]
    for (const s of [0, 1]) clad(g, L, s ? plane([D.OX, z1], [x1, z1]) : plane([x1, z0], [D.OX, z0]), 0, x1 - D.OX, -3, TOP, ROWS.main, [], { e: s ? [0, 1] : [1, 0], loss: 0, crack: 0, mend: 0 })
    const front = [[D.OX, z1], [x1, z1], [x1, z0], [D.OX, z0]]
    course(g, L, front, 13.0, 0.4, 0.3)
    course(g, L, front, -3, 3.9, 0.22, [M.ashlar, 0xf1e8d8], 'coping')
    crown(g, L, front, TOP, false)
    eave(g, L, ring, eaveY + 0.05)
    // Saddle roof in lead and a higher stair head against the dome base.
    g.use(...LEAD)
    const e = 0.38
    const half = hypot(z1 + e - zm, peak - eaveY), ns = round((x1 + e - x0) / 0.6)
    leads(g, L, (s, d) => [lerp(x0, x1 + e, s), lerp(eaveY + 0.1, peak + 0.1, d / half), lerp(z1 + e, zm, d / half)], { n: ns, len: half, flat: true, ends: true, far: [[4, 1], [1, 1]] })
    leads(g, L, (s, d) => [lerp(x1 + e, x0, s), lerp(eaveY + 0.1, peak + 0.1, d / half), lerp(z0 - e, zm, d / half)], { n: ns, len: half, flat: true, ends: true, far: [[4, 1], [1, 1]] })
    if (!L) ridge(g, [x0, peak + 0.11, zm], [x1 + e, peak + 0.11, zm])
    const hx = x0 + 4.6, hz0 = z0 + 1.6, hz1 = z1 - 1.6, hy = 37.6
    g.use(...PLASTER)
    skin(g, plane([x0, hz1], [hx, hz1]), 0, 4.6, 34, hy)
    skin(g, plane([hx, hz0], [x0, hz0]), 0, 4.6, 34, hy)
    const F = plane([hx, hz1], [hx, hz0])
    face(g, min(L, 1), F, 0, hz1 - hz0, 34, hy, [], { mat: PLASTER })
    if (!L) brickArch(g, F, { x: (hz1 - hz0) / 2, y: 35.8, w: 1.2, h: 0.6, arch: 1 }, 0.3)
    g.use(...LEAD)
    const up = hypot(hx + 0.3 - x0, 1.35)
    leads(g, L, (s, d) => [lerp(hx + 0.3, x0, d / up), lerp(hy, hy + 1.35, d / up), lerp(hz1 + 0.3, hz0 - 0.3, s)], { n: round((hz1 - hz0 + 0.6) / 0.6), len: up, flat: true, ends: true, far: [[1, 1], [1, 1]] })
    g.use(...LEAD)
    if (L < 2) for (const z of [hz1 + 0.3, hz0 - 0.3]) for (const f of [1, -1]) g.poly((f > 0 ? [0, 1, 2] : [2, 1, 0]).map((i) => [[hx + 0.3, hy - 0.02, z], [x0, hy - 0.02, z], [x0, hy + 1.35, z]][i]))
  })
}

// ---------------------------------------------------------------- outer walls and gallery roofs

const lights = (list, toU) => WIN.tiers.flatMap((t) => list.map((w) => ({ x: toU(w), y: t.y, w: w.w, h: t.h, arch: 1 })))
// Lead over the gallery vaults: a lean-to that flattens towards the nave and follows the vaults below with a faint swell.
// The crowns of the vaults reach 23.1 m; the windows of the exedrae begin at 25.0 m.
const EAVE = 22.9, XE = D.OX + 0.36
const fall = (d) => { const k = 0.25, f = (a, b) => -k * log(exp(-a / k) + exp(-b / k)); return f(0.115 * d, 1.72 + 0.006 * d) - f(0, 1.72) }
const swell = (x, z) => [0, 6.85, 20.4, 27.35, 34.5].reduce((h, c) => h + 0.2 * exp(-(((z - c) / 2.3) ** 2) - ((x - 25.4) / 4.5) ** 2), 0)
const leanTo = (x, z) => EAVE + fall(XE - x) + swell(x, z)
const ZE = 38.07 + 0.36, HIP = 0.3
/** Height of the roof over an end quarter; sz < 0 is the eastern half, which also slopes to the east. */
const endRoof = (x, z, sz) => (sz < 0 ? min(leanTo(x, z), EAVE + HIP * (ZE - z)) : leanTo(x, z))
function side(g, L, sx, sz) {
  mirror(g, sx, sz, () => {
    const X = D.OX, zEnd = sz < 0 ? 38.07 : 38.2
    // From the end wall to the middle; the buttress pier interrupts it.
    const A = plane([X, zEnd], [X, BZ]), B = plane([X, D.PZ], [X, 0])
    const w = WIN.side, rows = ROWS.main, out = { transom: true }
    // The corner towers stand against the ends of this wall: no slabs behind them, and the window there keeps only its glass.
    const zc = sz < 0 ? 30.2 : RAMP.z - RAMP.out, yc = sz < 0 ? 17.6 : 18.4
    const jets = (list, U) => list.map((z) => [U(z), TOP - 0.62]), sa = [31, 23.4]
    if (!L) for (const z of sa) spout(g, A, zEnd - z, TOP + 0.01)
    clad(g, L, A, 0, A.len, -3, TOP, rows, lights(w.slice(2), (q) => zEnd - q.z).map((h) => (h.x < zEnd - zc && h.y < 13 ? { ...h, buried: true } : h)), { ...out, e: [1, 0], hidden: [zEnd - zc, yc], spouts: jets(sa, (z) => zEnd - z) })
    const mid = lights(w.slice(1, 2), (q) => D.PZ - q.z)
    // The middle window is shared by two quarters: the slabs of both keep clear of it.
    // On the south side a door to the patriarchal palace opens beside the middle window.
    const way = sx > 0 && sz > 0, zd = SOUTH.z + 1.1
    const shared = WIN.tiers.map((t) => ({ x: B.len, y: t.y, w: 2.2, h: t.h, arch: 1, blank: true }))
    const sb = { ...out, spouts: jets([2.75], (z) => D.PZ - z) }
    if (!L) spout(g, B, D.PZ - 2.75, TOP + 0.01)
    clad(g, L, B, 0, B.len - (way ? zd : 1.1), -3, way ? 13 : TOP, rows, way ? mid.slice(0, 1) : [...mid, ...shared], sb)
    if (way) {
      const E = plane([X, zd], [X, -1.1]), t = WIN.tiers[0]
      clad(g, L, B, 0, B.len - 1.1, 13, TOP, rows, [mid[1], shared[1]], sb)
      clad(g, L, E, 0, E.len, -3, 13, rows, [{ x: zd, y: t.y, w: 2.2, h: t.h, arch: 1 }, { x: zd - SOUTH.z, y: 0, w: SOUTH.w, h: SOUTH.h, door: true, f: 0.21 }], out)
      // Block between the frame of the door and the sill course over it.
      if (!L) g.use(M.marble, 0xe9e1d1), bar(g, E, zd - SOUTH.z - SOUTH.w / 2 - 0.21, zd - SOUTH.z + SOUTH.w / 2 + 0.21, SOUTH.h + 0.2, 2.655, 0, 0.115, { back: false })
    }
    for (const t of WIN.tiers) {
      if (sz > 0 && !(way && t.y < 10)) {
        const C = plane([X, 1.1], [X, -1.1]), [lo, hi] = t.y < 10 ? [-3, 13] : [13, TOP]
        clad(g, L, C, 0, 2.2, lo, hi, rows, [{ x: 1.1, y: t.y, w: 2.2, h: t.h, arch: 1 }], out)
      }
    }
    const p2 = [[X, D.PZ], [X, 0]]
    for (const p of [[[X, zc], [X, BZ]], p2]) {
      course(g, L, p, 13.0, 0.35, 0.26)
      const e = SOUTH.w / 2 + 0.24
      for (const q of way && p === p2 ? [[p[0], [X, SOUTH.z + e]], [[X, SOUTH.z - e], p[1]]] : [p]) course(g, L, q, -3, 3.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
    }
    crown(g, L, [[X, zEnd], [X, BZ]], TOP, true, [1, 0])
    crown(g, L, p2, TOP)
    const h1 = leanTo, xi = D.AX + 1.2
    leads(g, L, (s, d) => { const z = lerp(D.PZ, 0, s); return [XE - d, h1(XE - d, z), z] }, { n: 18, len: XE - xi, far: [[4, 4], [1, 2]] })
    const h2 = (x, z) => endRoof(x, z, sz), xo = XE
    // The roof ends against the drum of the exedra; on the east it is hipped, with sheets that fall to the east.
    const zx = EXEDRA.z + 7.2, rim = (z) => EXEDRA.x + sqrt(max(0, 7.3 ** 2 - (z - EXEDRA.z) ** 2)), ze = sz < 0 ? ZE : zEnd + 0.02
    leads(g, L, (s, d) => { const z = lerp(zx, BZ, s); return [xo - d, h2(xo - d, z), z] }, { n: 22, len: (s) => xo - rim(lerp(zx, BZ, s)), far: [[8, 5], [3, 2]] })
    const hip = (z) => { let a = 0, b = xo - 8.1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; fall(m) + swell(xo - m, z) < HIP * (ZE - z) ? (a = m) : (b = m) } return b }
    leads(g, L, (s, d) => { const z = lerp(ze, zx, s); return [xo - d, h2(xo - d, z), z] }, { n: 10, len: sz < 0 ? (s) => hip(lerp(ze, zx, s)) : xo - 8.1, far: [[3, 5], [1, 2]] })
    if (sz < 0) {
      const xk = xo - hip(zx), drum = (x) => EXEDRA.z + sqrt(max(0, 7.3 ** 2 - (x - EXEDRA.x) ** 2)), end = (x) => { if (x < rim(zx)) return drum(x); if (x < xk) return zx; let a = zx, b = ZE; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; leanTo(x, m) < EAVE + HIP * (ZE - m) ? (a = m) : (b = m) } return a }
      leads(g, L, (s, d) => { const x = lerp(8.1, xo, s); return [x, h2(x, ZE - d), ZE - d] }, { n: 46, len: (s) => ZE - end(lerp(8.1, xo, s)), step: 1.9, far: [[12, 2], [4, 1]] })
      if (!L) for (let i = 0; i < 9; i++) { const q = (t) => { const x = lerp(xk, xo - 0.02, t), z = end(x); return [x, h2(x, z) + 0.01, z] }; ridge(g, q(i / 9), q((i + 1) / 9), 0.06) }
    }
    // Lead turned up against the walls that rise out of the roof.
    if (!L) {
      const run = (n, f, out) => flash(g, Array.from({ length: n + 1 }, (_, i) => f(i / n)), out)
      run(12, (t) => { const x = lerp(XE - 0.1, D.PX - 0.05, t); return [x, h1(x, D.PZ), D.PZ] }, () => [0, 0, -1])
      run(12, (t) => { const x = lerp(XE - 0.1, D.PX - 0.05, t); return [x, h2(x, BZ), BZ] }, () => [0, 0, 1])
      const r = 7.47, t0 = asin((BZ - EXEDRA.z) / r), t1 = sz < 0 ? 1.75 : 1.3
      run(20, (t) => { const a = lerp(t0, t1, t), x = EXEDRA.x + r * cos(a), z = EXEDRA.z + r * sin(a); return [x, h2(x, z), z] }, (p) => [(p[0] - EXEDRA.x) / r, 0, (p[2] - EXEDRA.z) / r])
    }
    // Turned-down edges of the lead over the eaves.
    if (L < 2) {
      for (const [a, b, h] of [[ze, BZ, h2], [D.PZ, 0, h1]]) g.surf([24, 6][L], 1, (u, v) => { const z = lerp(a, b, u); return [xo, lerp(TOP + 0.02, h(xo, z), v), z] })
      if (sz < 0) g.surf([24, 6][L], 1, (u, v) => { const x = lerp(8.1, xo, u); return [x, lerp(TOP + 0.02, h2(x, ze), v), ze] })
    }
  })
}
function east(g, L, sx) {
  mirror(g, sx, -1, () => {
    const Z = 38.07, x0 = 8.9
    const P = plane([x0, Z], [D.OX, Z])
    clad(g, L, P, 0, P.len, -3, TOP, ROWS.main, lights(WIN.end, (q) => q.x - x0), { transom: true, e: [0, 1], spouts: [12.2, 20.6, 29.1].map((x) => [x - x0, TOP - 0.62]) })
    if (!L) for (const x of [12.2, 20.6, 29.1]) spout(g, P, x - x0, TOP + 0.01)
    const p = [[x0, Z], [D.OX, Z]]
    course(g, L, p, 13.0, 0.35, 0.26)
    course(g, L, p, -3, 3.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
    crown(g, L, p, TOP, true, [0, 1])
  })
}

// ---------------------------------------------------------------- west end

/** Small round stair towers beside the western barrel, and the upper wall of the inner narthex with the west gallery. */
function west(g, L) {
  for (const sx of [-1, 1]) {
    const x = sx * 10.35, z = 36.4
    g.use(...PLASTER).lathe([[1.75, 23.4], [1.75, 32.4]], { x, z, seg: [28, 12, 6][L] })
    if (!L) g.use(M.brick, 0xeed9c8).lathe([[1.75, 32.0], [1.95, 32.15], [1.95, 32.35], [2.1, 32.4], [2.1, 32.6], [1.6, 32.6]], { x, z, seg: 28, crease: 0.2 })
    leadDome(g, L, (t) => [2.15 * cos((t * PI) / 2), 32.55 + 1.95 * sin((t * PI) / 2)], 0, TAU, { x, z, n: 24, rows: 3, far: [[12, 3], [6, 2]] })
  }
  const N = WIN.narthex, X = 31.6, Z = D.XZ0
  const P = plane([-X, Z], [X, Z])
  const holes = Array.from({ length: N.n }, (_, i) => ({ x: X + (i - (N.n - 1) / 2) * N.step, y: N.gallery.y, w: N.w, h: N.gallery.h, arch: 1 }))
  const lower = holes.map((h) => ({ ...h, ...N.lower }))
  const strips = Array.from({ length: N.n + 1 }, (_, i) => ({ x: X + (i - N.n / 2) * N.step, w: 1.1 }))
  const jets = [0.5, 2.5, 3.5, 5.5, 6.5, 8.5].map((i) => [X + (i + 0.5 - N.n / 2) * N.step + 0.95, TOP - 0.62])
  clad(g, L, P, 0, 2 * X, 8.2, TOP, ROWS.west, [...holes, ...lower], { transom: true, depth: 0.7, posts2: strips, e: [1, 1], foot: 9.2, spouts: jets })
  if (!L) for (const [x] of jets) spout(g, P, x, TOP + 0.01)
  if (!L) for (const { x, w } of strips) pilaster(g, P, x, w, 8.4, TOP - 0.61, 0.28)
  course(g, L, [[-X, Z], [X, Z]], 14.6, 0.32, 0.25, undefined, undefined, [1, 1])
  for (const s of [-1, 1])
    mirror(g, s, 1, () => {
      const E = plane([X, Z], [X, 38.2])
      const h = [{ x: E.len / 2, y: 16.0, w: 3.0, h: 2.0, arch: 1 }]
      const door = { x: Z - DOORS.ends.z, y: -0.3, w: DOORS.ends.w, h: DOORS.ends.h + 0.3 }
      // Bare brick inside the vestibule and under its roof, slabs above.
      const yv = 8.9, S = plane([X, 38.2], [D.OX, 38.2])
      g.use(...BRICK)
      skin(g, E, 0, E.len, -0.3, yv, L ? [] : [door])
      skin(g, S, 0, S.len, -3, yv)
      clad(g, L, E, 0, E.len, yv, TOP, ROWS.main, h, { transom: true, e: [1, 0], foot: 9.2 })
      clad(g, L, S, 0, S.len, yv, TOP, ROWS.main, [], { e: [0, 1], foot: 9.2 })
      const p = [[X, Z], [X, 38.2], [D.OX, 38.2]]
      crown(g, L, p, TOP, true, [1, 1])
      course(g, L, p, 13.0, 0.35, 0.26, undefined, undefined, [1, 1])
    })
  crown(g, L, [[-X, Z], [X, Z]], TOP, true, [1, 1])
  g.use(...LEAD)
  const lid = (x, v) => lerp(TOP + 0.16, 24.38, v) + 0.1 * sin(PI * v) * (0.5 + 0.5 * cos((x / N.step) * TAU)), Zv = (v) => lerp(Z + 0.36, 38.2, v)
  const wide = Z + 0.36 - 38.2
  leads(g, L, (u, d) => { const x = lerp(-X - 0.36, X + 0.36, u); return [x, lid(x, d / wide), Zv(d / wide)] }, { n: 106, len: wide, step: 2.4, ends: true, far: [[10, 2], [2, 1]] })
  for (const s of [-1, 1])
    mirror(g, s, 1, () => {
      // Gable at the end of the gallery roof, and the step between this roof and the lower one behind it.
      const n = [8, 3, 1][L], xe = X + 0.36
      g.use(...PLASTER)
      g.surf(n, 1, (u, v) => { const t = lerp(0.034, 1, u); return [X, lerp(TOP - 0.1, lid(xe, t) - 0.01, v), Zv(t)] })
      g.use(...LEAD)
      if (L < 2) {
        g.surf(n, 1, (u, v) => [xe, lid(xe, u) - 0.14 * (1 - v), Zv(u)])
        g.surf(n, 1, (u, v) => [lerp(X, xe, v), lid(xe, u) - 0.14, Zv(u)])
      }
      const k = [24, 8, 3][L], xs = (u) => lerp(8.1, D.OX + 0.36, u), top = (x) => (x > xe ? TOP : 24.35)
      const lo = (x) => min(top(x), endRoof(x, 38.22, 1)) - 0.06, hi = (x) => max(top(x), endRoof(x, 38.22, 1))
      g.use(...PLASTER)
      for (const f of [false, true]) g.surf(k, 1, (u, v) => { const x = xs(u); return [x, lerp(lo(x), hi(x), v), 38.21] }, { flip: f })
    })
}

/** Slabs and marble cornices on the corner towers and on the lobbies at the ends of the narthex (their brick is built in ramps.js). */
function corners(g, L, sx) {
  mirror(g, sx, 1, () => {
    const xo = 46.25, zw = 48.3, zt = RAMP.z + RAMP.out, top = 7.7, E = plane([xo, zw], [xo, zt]), S = plane([31.6, zw], [xo, zw]), rows = ROWS.low(top), core = !!L
    clad(g, L, E, 0, E.len, -3, top, rows, [{ x: zw - 45.75, y: -1, w: 2.7, h: 5.7, f: 0.4, door: true }], { e: [1, 0], core })
    clad(g, L, S, 0, S.len, -3, top, rows, [], { e: [0, 1], core })
    if (L === 1) g.use(M.window, 0x3a3430), patch(g, E, zw - 45.75 - 1.35, zw - 45.75 + 1.35, 0, 4.3, 1, 1, { d: 0.14 })
    crown(g, L, [[31.6, zw], [xo, zw], [xo, zt]], top - 0.01, false)
    // Lead of the lobby: over the front part a lean-to, behind it a nearly flat piece up to the wall.
    const up = hypot(48.72 - zt, 1.17), s2 = hypot(5, 0.3)
    leads(g, L, (s, d) => [lerp(31.6, xo + 0.42, s), lerp(top + 0.07, 8.94, d / up), lerp(48.72, zt, d / up)], { n: 25, len: up, flat: true, ends: true, step: 1.9, far: [[4, 1], [1, 1]] })
    leads(g, L, (s, d) => [lerp(31.6, 35.32, s), lerp(8.94, 9.24, d / s2), lerp(zt, 38.2, d / s2)], { n: 6, len: s2, flat: true, step: 1.9, far: [[1, 1], [1, 1]] })
    if (L < 2) g.use(...LEAD).sweep([[0.36, -0.02], [0.44, -0.02], [0.44, 0.09]], [[31.6, zw], [xo, zw], [xo, zt]], { y: top, crease: 0.2 })
  })
  for (const [x1, z0, z1, top, sz] of [[RAMP.x + RAMP.out, RAMP.z - RAMP.out, RAMP.z + RAMP.out, 18.4, 1], [45.2, 30.2, 38.4, 17.6, -1]]) mirror(g, sx, sz, () => {
    crown(g, L, [[D.OX, z1], [x1, z1], [x1, z0], [D.OX, z0]], top - 0.01, false)
    // Hipped lead roof against the wall of the church.
    const x0 = D.OX, e = 0.44, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, h = 2.07, y = top + 0.07, run = z1 + e - mz, a = hypot(run, h), ro = x1 + e - mx, b = hypot(ro, h), w = x1 + e - x0
    const cutX = (s) => { const x = lerp(x0, x1 + e, s); return x < mx ? a : (a * (x1 + e - x)) / ro }, cutZ = (s) => b * (1 - abs(2 * s - 1))
    leads(g, L, (s, d) => [lerp(x0, x1 + e, s), y + (h * d) / a, z1 + e - (run * d) / a], { n: round(w / 0.6), len: cutX, flat: true, step: 1.8, far: [[4, 1], [4, 1]] })
    leads(g, L, (s, d) => [lerp(x1 + e, x0, s), y + (h * d) / a, z0 - e + (run * d) / a], { n: round(w / 0.6), len: (s) => cutX(1 - s), flat: true, step: 1.8, far: [[4, 1], [4, 1]] })
    leads(g, L, (s, d) => [x1 + e - (ro * d) / b, y + (h * d) / b, lerp(z1 + e, z0 - e, s)], { n: 2 * round((z1 - z0 + 2 * e) / 1.2), len: cutZ, flat: true, step: 1.8, far: [[2, 1], [2, 1]] })
    if (!L) for (const q of [[[x1 + e, y, z1 + e], [mx, y + h, mz]], [[x1 + e, y, z0 - e], [mx, y + h, mz]], [[x0, y + h, mz], [mx, y + h, mz]]]) ridge(g, ...q, 0.065)
    if (L < 2) g.use(...LEAD).sweep([[0.36, -0.02], [0.46, -0.02], [0.46, 0.09]], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], { y: top, crease: 0.2 })
  })
}

export function shell(m) {
  ext(m, 'x-dome', dome)
  ext(m, 'x-base', base)
  ext(m, 'x-half-e', (g, L) => halfdome(g, L, -1))
  ext(m, 'x-half-w', (g, L) => halfdome(g, L, 1))
  ext(m, 'x-apse', apse)
  four((sx, sz, id) => {
    ext(m, 'x-buttress-' + id, (g, L) => buttress(g, L, sx, sz))
    ext(m, 'x-side-' + id, (g, L) => side(g, L, sx, sz))
  })
  for (const sx of [-1, 1]) ext(m, 'x-east-' + sx, (g, L) => east(g, L, sx)), ext(m, 'x-corners-' + sx, (g, L) => corners(g, L, sx))
  ext(m, 'x-west', west)
}
