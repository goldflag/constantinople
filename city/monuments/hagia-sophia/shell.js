// The outside: walls, buttresses, roofs, domes. Every piece is built at three levels of detail.
import { M } from '../../kit/materials.js'
import * as K from '../../kit/parts.js'
import { PI, TAU, abs, acos, asin, atan2, cos, hypot, lerp, max, min, round, sin, smooth, sqrt } from './math.js'
import { D, DOME, EXEDRA, BEMA, RAMP } from './dims.js'
import { DOORS, SOUTH, WIN } from './openings.js'
import { archivolt, bar, drumOut, four, grille, mirror, panes, patch, plane, reveal, skin, topOf } from './lib.js'

const FAR = [300, 1500]
/** Registers fn(g, level) three times with one shared bounding box, so that all levels switch at the same distance. */
export function ext(m, name, fn, levels = 3) {
  const first = m.parts.length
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
const LEAD = [M.lead, 0xffffff]
const brickArch = (g, P, h, w = 0.55, d = 0.035) => {
  const r = h.w / 2, len = PI * (r + w / 2)
  g.use(M.brick, 0xf3dccb)
  const at = (s, q, k) => P(h.x + (r + q) * cos(PI * (1 - s)), h.y + h.h + (r + q) * (h.arch || 1) * sin(PI * (1 - s)), k)
  g.surf(14, 1, (s, t) => at(s, t * w, d), { uv: (s, t) => [t * w, s * len] })
  g.surf(14, 1, (s, t) => at(s, w, d * (1 - t)), { uv: (s, t) => [t * d, s * len] })
}
/** Outer wall face with openings, reveals, glass and grilles. depth = distance of the glass behind the face. */
export function face(g, L, P, u0, u1, y0, y1, holes, { mat = BRICK, depth = 0.55, arch = 0.5, posts = 0, transom = false, step = 0.32, frame = true, du, jamb = null, glass = true } = {}) {
  g.use(...mat)
  if (L > 0) {
    skin(g, P, u0, u1, y0, y1, [], { du: du && du * (L + 1), dv: 1e3 })
    if (L === 1) for (const h of holes) h.door ? g.use(M.planks, 0x6a5442) : g.use(M.window, 0x77706a), patch(g, P, h.x - h.w / 2, h.x + h.w / 2, h.y, topOf(h) - (h.arch ? h.w * 0.1 : 0), 1, 1, { d: 0.05 })
    return
  }
  skin(g, P, u0, u1, y0, y1, holes, { du, dv: du ? 4 : undefined, seg: 14 })
  for (const h of holes) {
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
export const course = (g, L, path, y, h, out, mat = [M.marble, 0xe4dccb], kind = 'string') => {
  g.use(...mat)
  if (L === 2) return
  g.sweep(L ? [[0, 0], [out, h * 0.5], [out, h], [0, h]] : K.prof(kind, h, out), path, { y, crease: 0.4 })
}
/** Dentil brick cornice under a lead roof. */
const eave = (g, L, path, y) => {
  if (L > 1) return
  g.use(M.brick, 0xeed9c8).sweep([[0, -0.55], [0.1, -0.5], [0.1, -0.32], [0.2, -0.3], [0.2, -0.12], [0.3, -0.1], [0.3, 0.02], [0, 0.02]], path, { y, crease: 0.2 })
  g.use(...LEAD).sweep([[0.3, 0.0], [0.4, 0.0], [0.4, 0.08], [0, 0.16]], path, { y, crease: 0.2 })
}
/** Shallow lead cap over a circle or half circle: from the eave (r,y0) to the crown (0,y1). */
function cap(g, L, x, z, r, y0, y1, a0, a1, { rows = 10, ribs = 0, e = 0.35 } = {}) {
  const R = (r * r + (y1 - y0) ** 2) / (2 * (y1 - y0)), c = y1 - R, t1 = asin(r / R)
  const seg = [round((a1 - a0) * 12), 12, 7][L], n = [rows, 5, 3][L]
  g.use(...LEAD)
  g.surf(seg, n, (u, v) => {
    const a = lerp(a0, a1, u), t = lerp(t1, 0, v), q = R * sin(t)
    return [x + q * sin(a), c + R * cos(t), z + q * cos(a)]
  }, { uv: (u, v) => [u * (a1 - a0) * r, v * t1 * R] })
  if (L < 2) g.lathe([[r - 0.3, y0 - 0.45], [r + e * 0.4, y0 - 0.4], [r + e, y0 - 0.12], [r + e, y0], [r, y0 + 0.02]], { x, z, seg, start: a0, sweep: a1 - a0, crease: 0.3 })
}

// ---------------------------------------------------------------- dome

function dome(g, L) {
  const W = WIN.dome, n = W.n, S = TAU / n
  const ring = 16.75, out = 18.35, Ro = 16.62, c = DOME.y
  // Drum below the windows.
  g.use(...BRICK).lathe([[18.6, 40.2], [18.6, W.y - 0.35]], { seg: [80, 40, 20][L], crease: 0.2 })
  if (L < 2) g.use(M.marble, 0xe0d8c8).lathe([[18.6, W.y - 0.35], [18.85, W.y - 0.28], [18.85, W.y - 0.08], [ring, W.y]], { seg: [80, 40, 20][L], crease: 0.2 })
  else g.use(...LEAD).lathe([[18.6, W.y - 0.35], [ring, W.y + 0.2]], { seg: 20 })
  const top = W.y + W.h + W.w / 2 + 0.45, slope = 1.15
  if (L === 2) {
    g.use(M.brick, 0xb8a898).lathe([[17.9, W.y], [17.9, top + 0.2]], { seg: 20 })
  } else
    for (let i = 0; i < n; i++)
      g.at(0, 0, 0, (i + 0.5) * S, () => {
        // Pier between two windows (radial buttress with a leaded, sloping top).
        const w = 0.72
        g.at(0, 0, 0, S / 2, () => {
          g.use(...BRICK)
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
        face(g, L, P, 0, P.len, W.y, top + slope, [h], { depth: 0.75, arch: 0.38, step: L ? 0 : 0.36, frame: false })
      })
  // Shell with 40 faint ribs in the lead.
  const e0 = asin((top + slope - c) / Ro)
  g.use(...LEAD)
  if (L < 2) g.lathe([[ring + 0.02, top + slope], [Ro * cos(e0) - 0.02, top + slope + 0.35]], { seg: 80 })
  g.surf([240, 80, 24][L], [26, 12, 6][L], (u, v) => {
    const a = u * TAU, e = lerp(e0, PI / 2, v), rib = L ? 0 : 0.09 * smooth(0.82, 1, abs(cos((a * n) / 2))) * cos(e)
    const q = (Ro + rib) * cos(e)
    return [q * sin(a), c + (Ro + rib) * sin(e), q * cos(a)]
  }, { uv: (u, v) => [u * TAU * 13, v * (PI / 2 - e0) * Ro] })
  // Cross on the crown.
  g.at(0, c + Ro - 0.15, 0, PI / 2, () => {
    if (L < 2) {
      g.use(M.gilt).lathe([[0.9, 0], [0.75, 0.25], [0.3, 0.4], [0.22, 0.8], [0.42, 1.0], [0.42, 1.25], [0.14, 1.45], [0.12, 1.6]], { seg: L ? 8 : 24 })
      g.at(0, 1.5, 0, () => K.cross(g, 3.1))
    } else g.use(M.gilt).box(0, 0, 0, 0.3, 4.5, 0.3)
  })
}

// ---------------------------------------------------------------- the square under the dome

const BZ = 19.35 // half depth of the square mass, east to west
function base(g, L) {
  const X = D.PX, top = 40.2, cy = 28, r = D.PZ
  for (const sx of [-1, 1])
    mirror(g, sx, 1, () => {
      // Side face with the great arch, seen from the south (+X): u runs from +z to −z.
      const P = plane([X, BZ], [X, -BZ]), h = { x: BZ, y: 20, w: 2 * r, h: cy - 20, arch: 1 }
      g.use(...BRICK)
      // Below, the brickwork begins above the gallery vaults and under the lead: it must not show inside.
      g.shape(L === 2 ? [[0, 22], [0, top], [2 * BZ, top], [2 * BZ, 22]] : [[0, 22], [BZ - r, 22], [BZ - r, cy], ...Array.from({ length: 23 }, (_, i) => [BZ - r * cos((PI * (i + 1)) / 24), cy + r * sin((PI * (i + 1)) / 24)]), [BZ + r, cy], [BZ + r, 22], [2 * BZ, 22], [2 * BZ, top], [0, top]], [], (u, v) => P(u, v))
      const T = plane([D.AX + 1.22, r + 0.1], [D.AX + 1.22, -r - 0.1])
      const holes = WIN.tymp.flatMap((t) => Array.from({ length: t.n }, (_, i) => ({ x: r + 0.1 + (i - (t.n - 1) / 2) * t.step, y: t.y, w: t.w, h: t.h, arch: 1 })))
      if (L < 2) {
        // Soffit of the arch, two brick rings, and the window wall set back in it.
        const depth = X - D.AX - 1.22
        const pt = (s, q, d) => P(BZ + (r + q) * cos(PI * s), cy + (r + q) * sin(PI * s), d)
        g.use(M.brick, 0xf6e4d6)
        g.surf(L ? 14 : 36, 1, (s, t) => pt(s, 0, -depth * t), { uv: (s, t) => [t * depth, s * PI * r] })
        for (const [s, e] of [[0, 1], [1, -1]]) g.surf(1, 1, (a, t) => P(BZ + r * cos(PI * s), lerp(22.75, cy, e > 0 ? a : 1 - a), -depth * t))
        if (!L) {
          for (const [q0, q1, d0] of [[0, 0.75, 0.05], [0.78, 1.5, 0.09]]) {
            g.use(M.brick, q0 ? 0xe9cdbb : 0xf7dfd0)
            g.surf(36, 1, (s, t) => pt(1 - s, lerp(q0, q1, t), d0), { uv: (s, t) => [t * 0.75, s * PI * r] })
          }
          g.surf(36, 1, (s, t) => pt(1 - s, 1.5, lerp(0.09, 0, t)), { uv: (s, t) => [t * 0.1, s * PI * r] })
        }
        g.use(...BRICK)
        face(g, L, T, 0, 2 * r + 0.2, 23, 40, holes, { depth: 0.55, arch: 0.42 })
        course(g, L, [[D.AX + 1.22, r], [D.AX + 1.22, -r]], 27.35, 0.3, 0.22)
      } else {
        g.use(M.window, 0x6a635c)
        for (const h2 of holes) patch(g, T, h2.x - h2.w / 2, h2.x + h2.w / 2, h2.y, topOf(h2) - 0.2, 1, 1, { d: X - D.AX - 1.1 })
      }
    })
  for (const sz of [-1, 1])
    mirror(g, 1, sz, () => {
      const P = plane([-X, BZ], [X, BZ]), n = [28, 14, 8][L], r0 = 15.35
      g.use(...BRICK)
      // Open where the half dome joins the great arch.
      g.shape([[0, 22.75], [X - r0, 22.75], ...Array.from({ length: n + 1 }, (_, i) => [X - r0 * cos((PI * i) / n), 24.05 + r0 * sin((PI * i) / n)]), [X + r0, 22.75], [2 * X, 22.75], [2 * X, top], [0, top]], [], (u, v) => P(u, v))
    })
  const edge = [[X, BZ], [X, -BZ], [-X, -BZ], [-X, BZ]]
  if (L < 2) g.use(M.marble, 0xe0d8c8).sweep(L ? [[0, 0], [0.4, 0.3], [0.4, 0.5], [0, 0.5]] : K.prof('string', 0.55, 0.6), edge, { y: top - 0.45, closed: true })
  // Leaded roof from the square to the drum.
  g.use(...LEAD)
  for (let k = 0; k < 4; k++)
    g.at(0, 0, 0, (k * PI) / 2, () => {
      const A = k % 2 ? BZ : X, B = k % 2 ? X : BZ // half width, distance
      g.surf([18, 8, 4][L], [4, 2, 1][L], (u, v) => {
        const x = lerp(-A, A, u), a = atan2(x, B), q = 18.4
        const e = 0.42 * (1 - v)
        return [lerp(x + (x / A) * e, q * sin(a), v), lerp(top + 0.1, 41.75, v ** 1.25), lerp(B + e, q * cos(a), v)]
      })
    })
}

// ---------------------------------------------------------------- half domes to the east and west

function halfdome(g, L, sz) {
  mirror(g, 1, sz, () => {
    const Z = D.PE, W = WIN.semi, r = 16.0, y0 = 27, y1 = 35.75, A = PI / 2 + 0.06
    const P = drumOut(0, Z, r, -A, A), at = (deg) => (A + (deg * PI) / 180) * r
    face(g, L, P, 0, P.len, 31.2, y1, W.angles.map((d) => ({ x: at(d), y: W.y, w: W.w, h: W.h, arch: 1 })), { du: 1.4, depth: 0.7, arch: 0.45 })
    // Below the windows the wall stops at the vaults of the exedrae and the bema, so that nothing stands inside them.
    const cut = (u) => {
      const [x, , z] = P(u, 0), d2 = min(hypot(x - EXEDRA.x, z - EXEDRA.z), hypot(x + EXEDRA.x, z - EXEDRA.z))
      return min(31.2, max(y0, d2 < 6.6 ? 24.05 + sqrt(6.6 ** 2 - d2 * d2) : 0, abs(x) < 7.5 && z > Z ? 24.05 + sqrt(7.5 ** 2 - x * x) : 0))
    }
    g.use(...BRICK)
    patch(g, P, 0, P.len, cut, 31.2, [72, 24, 10][L], 1)
    if (!L) {
      // Buttress strips between the windows.
      g.use(...BRICK)
      for (const d of [-65, -39, -13, 13, 39, 65]) {
        const u = at(d)
        bar(g, P, u - 0.75, u + 0.75, abs(d) === 39 ? 28 : 31.2, y1 - 0.7, -0.1, 0.55, { back: false })
        g.use(...LEAD)
        g.surf(1, 1, (s, t) => P(u + lerp(-0.85, 0.85, s), lerp(y1 - 0.72, y1 - 0.15, t), lerp(0.65, 0, t)))
        g.use(...BRICK)
      }
    }
    cap(g, L, 0, Z, r + 0.25, y1, 39.75, -PI / 2, PI / 2, { rows: 14 })
    // Exedrae.
    for (const sx of [-1, 1])
      mirror(g, sx, 1, () => {
        // Towards the main pier the wall dies into the square mass; further on it would stand inside the nave.
        const r2 = 7.45, w = WIN.conch, B = PI / 2 + 0.05, a = EXEDRA.yaw
        const Q = drumOut(EXEDRA.x, EXEDRA.z, r2, a - B, acos((BZ - 0.05 - EXEDRA.z) / r2))
        face(g, L, Q, 0, Q.len, 22.6, 28.1, w.angles.map((d) => ({ x: (B + (d * PI) / 180) * r2, y: w.y, w: w.w, h: w.h, arch: 1 })), { du: 1.2, depth: 0.6, arch: 0.35 })
        cap(g, L, EXEDRA.x, EXEDRA.z, r2 + 0.2, 28.1, 31.0, a - B, a + B, { rows: 8 })
      })
    // Barrel over the bema or the western bay.
    const R = 8.25, z0 = BEMA.z - 0.2, foot = sz < 0 ? 21 : 23.4, z1 = sz < 0 ? 38.07 : 38.35
    g.use(...LEAD)
    g.surf([24, 12, 8][L], 1, (u, v) => {
      const b = PI * u
      return [R * cos(b), 24.05 + R * sin(b), lerp(z1 + 0.15, z0, v)]
    }, { flip: true })
    g.use(...BRICK)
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
      if (sz > 0) g.use(M.window, 0x77706a), patch(g, E, R - 5.4, R + 5.4, WIN.west.y, (u) => WIN.west.y + sqrt(max(0, 5.6 ** 2 - (u - R) ** 2)), 8, 1, { d: 0.05 })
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
      face(g, L, P, 0, P.len, -3, top, A.tiers.map((t) => ({ x: c, y: t.y, w: A.w, h: t.h, arch: 1 })), { depth: 1.0, arch: 0.5, posts: 1 })
    }
    const path = v.map((p) => [...p])
    course(g, L, path, 13.0, 0.35, 0.28)
    course(g, L, path, -3, 3.6, 0.2, [M.ashlar, 0xf3ead9], 'coping')
    eave(g, L, path, top)
    // Roof up to the drum of the half dome.
    g.use(...LEAD)
    const r = 7.55
    for (let i = 0; i < 3; i++)
      g.surf([6, 2, 1][L], 1, (s, t) => {
        const p = [lerp(v[i][0], v[i + 1][0], s), lerp(v[i][1], v[i + 1][1], s)], an = atan2(p[0], p[1] - D.AZ), e = 1.045
        return [lerp(p[0] * e, r * sin(an), t), lerp(top + 0.08, top + 0.9, t), lerp(D.AZ + (p[1] - D.AZ) * e, D.AZ + r * cos(an), t)]
      })
    const w = WIN.apseDome, P = drumOut(0, D.AZ, r, -PI / 2, PI / 2)
    face(g, L, P, 0, P.len, top, 27.6, w.angles.map((d) => ({ x: ((90 + d) * PI * r) / 180, y: w.y, w: w.w, h: w.h, arch: 1 })), { du: 1.2, depth: 0.55, arch: 0.35 })
    cap(g, L, 0, D.AZ, r + 0.2, 27.6, 31.4, -PI / 2, PI / 2, { rows: 9 })
  })
}

// ---------------------------------------------------------------- buttress masses, one per quarter

function buttress(g, L, sx, sz) {
  mirror(g, sx, sz, () => {
    const x0 = D.PX - 0.05, x1 = D.OX + 0.35, z0 = D.PZ, z1 = BZ, zm = (z0 + z1) / 2
    const eaveY = 34.6, ridge = 36.2
    const side = (a, b, from) => {
      const P = plane(a, b)
      g.use(...BRICK)
      patch(g, P, 0, P.len, (u) => from(P(u, 0)[0]), eaveY, 12, 1)
      if (L) return
      // Relieving arches that keep the load off the gallery vaults, showing as brick rings.
      const c = P.len / 2
      brickArch(g, P, { x: c, y: 22, w: 9.2, h: 2.6, arch: 1 }, 0.75, 0.06)
      brickArch(g, P, { x: c, y: 22, w: 10.9, h: 3.4, arch: 1 }, 0.7, 0.03)
    }
    // Between the crowns of the gallery vaults and the lead: seen neither from below nor from outside.
    const above = (x) => (x > 34 ? 22 : x > 29.45 ? lerp(22, 22.95, min(1, (34 - x) / 1.6)) : 23.15)
    side([x1, z0], [x0, z0], (x) => max(22.1, above(x) - 0.75)) // faces the window wall
    side([x0, z1], [x1, z1], above)
    // Outer end, from the ground up: stone below, brick above, stair windows.
    const O = plane([x1, z1], [x1, z0]), w = z1 - z0, c = w / 2
    const slit = [5, 9.4, 14.5, 18.6, 26, 30.2].map((y) => ({ x: c + (y < 20 ? -2.1 : 1.9), y, w: 0.75, h: 1.25, arch: 1 }))
    g.use(M.ashlar, 0xf1e8d8)
    face(g, L, O, 0, w, -3, 13, slit.slice(0, 2), { mat: [M.ashlar, 0xf1e8d8], arch: 0.3, depth: 0.45, step: L ? 0 : 0.25 })
    const gable = [[0, 13], [w, 13], [w, eaveY], [w / 2, ridge], [0, eaveY]]
    if (L) g.use(...BRICK).shape(gable, [], (u, v) => O(u, v))
    else {
      g.use(...BRICK)
      const hs = slit.slice(2).map((h) => [[h.x - h.w / 2, h.y], [h.x + h.w / 2, h.y], ...Array.from({ length: 11 }, (_, i) => [h.x + (h.w / 2) * cos((PI * i) / 10), h.y + h.h + (h.w / 2) * sin((PI * i) / 10)])])
      // A tall blind arch gives the end wall some relief.
      const n = [[c - 2.6, 23.6], [c + 2.6, 23.6], ...Array.from({ length: 17 }, (_, i) => [c + 2.6 * cos((PI * i) / 16), 30.6 + 2.6 * sin((PI * i) / 16)])]
      g.shape(gable, [...hs.slice(0, 2), n], (u, v) => O(u, v))
      const niche = { x: c, y: 23.6, w: 5.2, h: 7, arch: 1 }
      reveal(g, O, niche, -0.45, { seg: 16 })
      brickArch(g, O, niche, 0.55)
      g.shape(n, hs.slice(2), (u, v) => O(u, v, -0.45))
      for (const h of slit.slice(2)) {
        const back = h.y > 20 ? -0.45 : 0, Q = (u, v, d = 0) => O(u, v, d + back)
        g.use(...BRICK)
        reveal(g, Q, h, -0.4)
        brickArch(g, Q, h, 0.3)
        panes(g, Q, h, -0.4, { seg: 6 })
      }
    }
    const ring = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]
    g.use(...BRICK)
    for (const s of [0, 1]) {
      const P = s ? plane([D.OX, z1], [x1, z1]) : plane([x1, z0], [D.OX, z0])
      skin(g, P, 0, P.len, -3, 22.5)
    }
    course(g, L, [[D.OX, z1], [x1, z1], [x1, z0], [D.OX, z0]], 13.0, 0.4, 0.3)
    course(g, L, ring, 22.6, 0.35, 0.25)
    course(g, L, [[D.OX, z1], [x1, z1], [x1, z0], [D.OX, z0]], -3, 3.9, 0.22, [M.ashlar, 0xf1e8d8], 'coping')
    eave(g, L, ring, eaveY + 0.05)
    // Saddle roof in lead and a higher stair head against the dome base.
    g.use(...LEAD)
    const e = 0.38
    g.surf([10, 4, 1][L], 1, (s, t) => [lerp(x0, x1 + e, s), lerp(eaveY + 0.1, ridge + 0.1, t), lerp(z1 + e, zm, t)])
    g.surf([10, 4, 1][L], 1, (s, t) => [lerp(x1 + e, x0, s), lerp(eaveY + 0.1, ridge + 0.1, t), lerp(z0 - e, zm, t)])
    const hx = x0 + 4.6, hz0 = z0 + 1.6, hz1 = z1 - 1.6, hy = 37.6
    g.use(...BRICK)
    skin(g, plane([x0, hz1], [hx, hz1]), 0, 4.6, 34, hy)
    skin(g, plane([hx, hz0], [x0, hz0]), 0, 4.6, 34, hy)
    const F = plane([hx, hz1], [hx, hz0])
    face(g, min(L, 1), F, 0, hz1 - hz0, 34, hy, L ? [] : [], {})
    if (!L) brickArch(g, F, { x: (hz1 - hz0) / 2, y: 35.8, w: 1.2, h: 0.6, arch: 1 }, 0.3)
    g.use(...LEAD)
    g.surf(L ? 1 : 4, 1, (s, t) => [lerp(hx + 0.3, x0, t), lerp(hy, hy + 1.35, t), lerp(hz1 + 0.3, hz0 - 0.3, s)])
    if (L < 2) for (const z of [hz1 + 0.3, hz0 - 0.3]) for (const f of [1, -1]) g.poly((f > 0 ? [0, 1, 2] : [2, 1, 0]).map((i) => [[hx + 0.3, hy - 0.02, z], [x0, hy - 0.02, z], [x0, hy + 1.35, z]][i]))
  })
}

// ---------------------------------------------------------------- outer walls and gallery roofs

const lights = (list, toU) => WIN.tiers.flatMap((t) => list.map((w) => ({ x: toU(w), y: t.y, w: w.w, h: t.h, arch: 1 })))
const TOP = 22.75
// Lead over the gallery vaults: a low slope with a swelling over every bay.
const bump = (x, z, a, b, r) => 0.95 * max(0, 1 - ((x - a) ** 2 + (z - b) ** 2) / (r * r)) ** 0.8
/** Height of the roof over an end quarter; sz < 0 is the eastern half, which also slopes to the east. */
const endRoof = (x, z, sz) => 22.95 + min(1.9 * smooth(35.7, 18, x), sz < 0 ? 1.9 * smooth(38.5, 26, z) : 9) + bump(x, z, 25.4, 27.35, 4.7) + bump(x, z, 32, 27.35, 2.2) * 0.6 + bump(x, z, 25.4, 20.4, 2.4) * 0.5 + bump(x, z, 25.4, 34.5, 2.4) * 0.5 + bump(x, z, 15, 34, 2.8) * 0.6
function side(g, L, sx, sz) {
  mirror(g, sx, sz, () => {
    const X = D.OX, zEnd = sz < 0 ? 38.07 : 38.2
    // From the end wall to the middle; the buttress pier interrupts it.
    const A = plane([X, zEnd], [X, BZ]), B = plane([X, D.PZ], [X, 0])
    const w = WIN.side
    face(g, L, A, 0, A.len, -3, TOP, lights(w.slice(2), (q) => zEnd - q.z), { transom: true })
    const mid = lights(w.slice(1, 2), (q) => D.PZ - q.z)
    // The middle window is shared by two quarters: each draws its half as a jamb.
    // On the south side a door to the patriarchal palace opens beside the middle window.
    const way = sx > 0 && sz > 0, zd = SOUTH.z + 1.1
    face(g, L, B, 0, B.len - (way ? zd : 1.1), -3, TOP, mid, { transom: true })
    if (way) {
      const E = plane([X, zd], [X, -1.1]), t = WIN.tiers[0]
      face(g, L, B, B.len - zd, B.len - 1.1, 13, TOP, [])
      face(g, L, E, 0, E.len, -3, 13, [{ x: zd, y: t.y, w: 2.2, h: t.h, arch: 1 }, { x: zd - SOUTH.z, y: 0, w: SOUTH.w, h: SOUTH.h, door: true }], { transom: true })
    }
    for (const t of WIN.tiers) {
      const h = { x: B.len, y: t.y, w: 2.2, h: t.h, arch: 1 }
      if (sz > 0 && !(way && t.y < 10)) {
        const C = plane([X, 1.1], [X, -1.1]), q = { ...h, x: 1.1 }
        const [lo, hi] = t.y < 10 ? [-3, 13] : [13, TOP]
        face(g, L, C, 0, 2.2, lo, hi, [q], { transom: true })
      }
    }
    const p1 = [[X, zEnd], [X, BZ]], p2 = [[X, D.PZ], [X, 0]]
    for (const p of [p1, p2]) {
      course(g, L, p, 13.0, 0.35, 0.26)
      const e = SOUTH.w / 2 + 0.24
      for (const q of way && p === p2 ? [[p[0], [X, SOUTH.z + e]], [[X, SOUTH.z - e], p[1]]] : [p]) course(g, L, q, -3, 3.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
      eave(g, L, p, TOP)
    }
    const h1 = (x, z) => 22.95 + 1.75 * smooth(35.7, 16, x) + bump(x, z, 25.4, 6.85, 4.6) + bump(x, z, 32, 6.85, 2.2) * 0.6 + bump(x, z, 25.4, 0, 2.6) * 0.5
    g.use(...LEAD)
    const N = [20, 6, 2][L]
    g.surf(N, N, (u, v) => {
      const z = lerp(D.PZ, 0, u), x = lerp(X + 0.36, D.AX + 1.2, v)
      return [x, h1(x, z), z]
    }, { uv: (u, v) => [u * D.PZ, v * 18] })
    const h2 = (x, z) => endRoof(x, z, sz)
    // The roof ends against the drum of the exedra. Both pieces share one row of points where they meet.
    const zx = EXEDRA.z + 7.2, rim = (z) => EXEDRA.x + sqrt(max(0, 7.3 ** 2 - (z - EXEDRA.z) ** 2)), R = [30, 8, 3][L], more = [5, 2, 1][L]
    const ze = zEnd + (sz < 0 ? 0.36 : 0.02), xo = X + 0.36
    for (const [za, zb, nv, xi] of [[ze, zx, R + more, (z, i) => (i <= R ? lerp(xo, rim(zx), i / R) : lerp(rim(zx), 8.1, (i - R) / more))], [zx, BZ, R, (z, i) => lerp(xo, rim(z), i / R)]])
      g.surf([za > zx + 0.01 ? 12 : 24, 4, 2][L], nv, (u, v) => {
        const z = lerp(za, zb, u), x = xi(z, v * nv)
        return [x, h2(x, z), z]
      }, { uv: (u, v) => [lerp(za, zb, u), v * 27] })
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
    face(g, L, P, 0, P.len, -3, TOP, lights(WIN.end, (q) => q.x - x0), { transom: true })
    const p = [[x0, Z], [D.OX, Z]]
    course(g, L, p, 13.0, 0.35, 0.26)
    course(g, L, p, -3, 3.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
    eave(g, L, p, TOP)
  })
}

// ---------------------------------------------------------------- west end

/** Small round stair towers beside the western barrel, and the upper wall of the inner narthex with the west gallery. */
function west(g, L) {
  for (const sx of [-1, 1]) {
    const x = sx * 10.35, z = 36.4
    g.use(...BRICK).lathe([[1.75, 23.4], [1.75, 32.4]], { x, z, seg: [28, 12, 6][L] })
    if (!L) g.use(M.brick, 0xeed9c8).lathe([[1.75, 32.0], [1.95, 32.15], [1.95, 32.35], [2.1, 32.4], [2.1, 32.6], [1.6, 32.6]], { x, z, seg: 28, crease: 0.2 })
    g.use(...LEAD).lathe([[2.15, 32.55], [1.5, 33.5], [0.6, 34.25], [0, 34.5]], { x, z, seg: [28, 12, 6][L] })
  }
  const N = WIN.narthex, X = 31.6, Z = D.XZ0
  const P = plane([-X, Z], [X, Z])
  const holes = Array.from({ length: N.n }, (_, i) => ({ x: X + (i - (N.n - 1) / 2) * N.step, y: N.gallery.y, w: N.w, h: N.gallery.h, arch: 1 }))
  const lower = holes.map((h) => ({ ...h, ...N.lower }))
  face(g, L, P, 0, 2 * X, 8.2, TOP, [...holes, ...lower], { transom: true, depth: 0.7 })
  if (!L) {
    g.use(...BRICK)
    for (let i = 0; i <= N.n; i++) {
      const u = X + (i - N.n / 2) * N.step
      if (abs(u - X) > 30.5) continue
      bar(g, P, u - 0.55, u + 0.55, 8.2, 21.5, -0.1, 0.3, { back: false, ends: true })
    }
  }
  course(g, L, [[-X, Z], [X, Z]], 14.6, 0.32, 0.25)
  for (const s of [-1, 1])
    mirror(g, s, 1, () => {
      const E = plane([X, Z], [X, 38.2])
      const h = [{ x: E.len / 2, y: 16.0, w: 3.0, h: 2.0, arch: 1 }]
      const door = { x: Z - DOORS.ends.z, y: -0.3, w: DOORS.ends.w, h: DOORS.ends.h + 0.3 }
      g.use(...BRICK)
      skin(g, E, 0, E.len, -0.3, 13, L ? [] : [door])
      face(g, L, E, 0, E.len, 13, TOP, h, { transom: true })
      eave(g, L, [[X, Z], [X, 38.2]], TOP)
      course(g, L, [[X, Z], [X, 38.2]], 13.0, 0.35, 0.26)
      g.use(...BRICK)
      skin(g, plane([X, 38.2], [D.OX, 38.2]), 0, D.OX - X, -3, TOP)
      eave(g, L, [[X, 38.2], [D.OX, 38.2]], TOP)
    })
  eave(g, L, [[-X, Z], [X, Z]], TOP)
  g.use(...LEAD)
  const lid = (x, v) => lerp(TOP + 0.12, 24.35, v) + 0.22 * sin(PI * v) * (0.5 + 0.5 * cos((x / N.step) * TAU)), Zv = (v) => lerp(Z + 0.36, 38.2, v)
  g.surf([36, 10, 2][L], [4, 2, 1][L], (u, v) => {
    const x = lerp(-X - 0.36, X + 0.36, u)
    return [x, lid(x, v), Zv(v)]
  })
  for (const s of [-1, 1])
    mirror(g, s, 1, () => {
      // Brick gable at the end of the gallery roof, and the step between this roof and the lower one behind it.
      const n = [8, 3, 1][L], xe = X + 0.36
      g.use(...BRICK)
      g.surf(n, 1, (u, v) => { const t = lerp(0.034, 1, u); return [X, lerp(TOP - 0.1, lid(xe, t) - 0.01, v), Zv(t)] })
      g.use(...LEAD)
      if (L < 2) {
        g.surf(n, 1, (u, v) => [xe, lid(xe, u) - 0.14 * (1 - v), Zv(u)])
        g.surf(n, 1, (u, v) => [lerp(X, xe, v), lid(xe, u) - 0.14, Zv(u)])
      }
      const k = [24, 8, 3][L], xs = (u) => lerp(8.1, D.OX + 0.36, u), top = (x) => (x > xe ? TOP : 24.35)
      const lo = (x) => min(top(x), endRoof(x, 38.22, 1)) - 0.06, hi = (x) => max(top(x), endRoof(x, 38.22, 1))
      g.use(...BRICK)
      for (const f of [false, true]) g.surf(k, 1, (u, v) => { const x = xs(u); return [x, lerp(lo(x), hi(x), v), 38.21] }, { flip: f })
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
  for (const sx of [-1, 1]) ext(m, 'x-east-' + sx, (g, L) => east(g, L, sx))
  ext(m, 'x-west', west)
}
