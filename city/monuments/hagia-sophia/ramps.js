// Corner towers with the ramps to the galleries, and the vestibules at both ends of the narthex.
import { M } from '../../kit/materials.js'
import { PI, TAU, abs, atan2, cos, lerp, max, min, sin } from './math.js'
import { D, RAMP } from './dims.js'
import { DOORS } from './openings.js'
import { archivolt, crossOn, domical, mirror, patch, plane, reveal, revet, skin, stone, tile, topOf } from './lib.js'
import { archCorners } from './nave.js'
import { LEVELS, doorway, wall } from './aisles.js'
import { course, ext, face } from './shell.js'
import { leaves, portal } from './narthex.js'
import { border } from './mosaic.js'
import { basis, flags } from './marbles.js'

const IN = { interior: true }
const { x: cx, z: cz, half: H, w: CW, out: O, flights: N, rise: R } = RAMP
const C = [[cx - H, cz + H], [cx + H, cz + H], [cx + H, cz - H], [cx - H, cz - H]], q = CW / 2, RUN = 2 * H - CW
const SPRING = 1.95, yawOf = (i) => { const a = C[i % 4], b = C[(i + 1) % 4]; return atan2(-(b[0] - a[0]), -(b[1] - a[1])) }
const slitAt = (i) => i % 4 === 1 || i % 4 === 2

/** Wall from u = 0 to len whose tone changes with the height: rows [[height, tone]…]. */
function graded(g, P, len, rows, id, tint) {
  const n = 4, c = [16, 8, 0].map((b) => (tint >> b) & 255), f = basis(P, len / 2, 1).n, ids = []
  g.use(id)
  for (const [v, k] of rows) for (let i = 0; i <= n; i++) {
    const p = P((len * i) / n, v), t = k * (0.95 + 0.1 * g.rand())
    g.rgb = c.map((x) => min(255, x * t) | 0)
    ids.push(g.vertex(p, f, ...g.planar(p, f)))
  }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; g.face(ids[a], ids[a + 1], ids[b + 1]), g.face(ids[a], ids[b + 1], ids[b]) }
}
/** What is left of the plaster: a ragged field, thin and grey at its broken edge. */
function remains(g, P, u, v, a, b) {
  const n = 30, f = basis(P, u, v).n, w = [2, 3, 5, 9].map((q) => [q, g.rand() * TAU, 0.32 / q ** 0.75]), k = Array.from({ length: n }, (_, i) => 0.8 + w.reduce((s, [q, p, m]) => s + m * sin((i / n) * TAU * q + p), 0) + (g.rand() - 0.5) * 0.09), c = [0xfff2dc, 0xf6e6cc, 0xfff6e8][(g.rand() * 3) | 0], tone = 0.93 + g.rand() * 0.07
  const line = (s, d, t) => k.map((r, i) => { const h = (i / n) * TAU, x = u + a * r * s * cos(h), y = v + b * r * s * sin(h); g.use(M.plaster, c, t); return g.vertex(P(x, y, d), f, x, y) })
  const o = line(1, 0.003, 0.5), i1 = line(0.965, 0.011, tone * 0.93), i2 = line(0.55, 0.013, tone)
  g.use(M.plaster, c, tone)
  const m = g.vertex(P(u, v, 0.013), f, u, v)
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const [p, q] of [[o, i1], [i1, i2]]) g.face(p[i], p[j], q[j]), g.face(p[i], q[j], q[i]); g.face(m, i2[i], i2[j]) }
}
function tower(m, sx) {
  const id = sx < 0 ? 'n' : 's'
  for (let turn = 0; turn < 4; turn++)
    m.part('r-ramp-' + id + turn, IN, (g) =>
      mirror(g, sx, 1, () => {
        for (let i = turn * 4; i < min(N + 1, turn * 4 + 4); i++)
          g.at(C[i % 4][0], i * R, C[i % 4][1], yawOf(i), () => {
            const last = i === N
            // Floor of broad slabs, hollowed along the middle; on the flights the same slabs, tilted.
            const o = { L: 1.15, W: 0.68, mat: 'lime', wear: 2.2, field: 0.9, gap: 1.5, top: 0.002, ways: [[[[0, q], [0, -q - RUN]], 0.55, 1]] }
            flags(g, -q, q, -q, q, { ...o, along: i % 2 ? 'x' : 'z' })
            g.use(M.limestone, 0x4a443c).quad([-q - 0.05, -0.02, q + 0.05], [q + 0.05, -0.02, q + 0.05], [q + 0.05, -0.02, -q], [-q - 0.05, -0.02, -q])
            if (!last) g.frame([1, 0, 0, 0, 0, 1, -R / RUN, (-q * R) / RUN, 0, 0, 1, 0], () => { flags(g, -q, q, -q - RUN, -q, { ...o, along: 'x' }), g.use(M.limestone, 0x4a443c).quad([-q - 0.05, -0.02, -q], [q + 0.05, -0.02, -q], [q + 0.05, -0.02, -q - RUN], [-q - 0.05, -0.02, -q - RUN]) })
            // Landing: two outer walls, a flat domical vault. Bare brick and stone, with what is left of the plaster.
            const back = plane([q, q], [-q, q]), right = plane([q, -q], [q, q])
            const slit = { x: q, y: 1.0, w: 0.5, h: 1.0, arch: 1 }, W = [M.bands, 0xdde8e6], V = [M.brick, 0xd2dcd8]
            const wallOn = (P, h, deep) => {
              g.use(...W)
              skin(g, P, 0, CW, -0.12, 3.1, h ? [h.y ? h : { ...h, y: -0.12, h: h.h + 0.12 }] : [])
              if (h) { g.use(M.plaster, 0xd9c9ae); reveal(g, P, h, -deep, { sill: h.y > 0.1, splay: 0 }) }
              else for (let k = 0; k < 2; k++) remains(g, P, 0.35 + g.rand() * (CW - 0.7), 0.7 + g.rand() * 1.1, 0.3 + g.rand() * 0.25, 0.25 + g.rand() * 0.3)
            }
            const entry = { x: q, y: 0, w: 1.4, h: 2.05, arch: 1 }
            wallOn(back, i === 0 ? entry : i % 4 === 2 ? slit : null, i === 0 ? 1.2 : 0.8)
            wallOn(right, last ? { ...entry, w: 1.5, h: 2.1 } : slitAt(i) ? slit : null, last ? 1.25 : 0.8)
            if (i === 0) wallOn(plane([-q, q], [-q, -q]), null)
            if (last) wallOn(plane([-q, -q], [q, -q]), null)
            g.use(...V)
            domical(g, -q, q, SPRING, -q, q, q, { p: 7, seg: 12 })
            if (last) return
            // Sloping corridor: darker at the foot, where shoulders and dust have been, and under the smoke of the lamps.
            for (const s of [-1, 1]) {
              const P = (u, v, d = 0) => { const z = s > 0 ? -q - RUN + u : -q - u; return [s * (q - d), (-(z + q) / RUN) * R + v, z] }
              graded(g, P, RUN, [[-0.14, 0.7], [0.02, 0.76], [0.3, 0.92], [1.15, 1], [SPRING, 0.92]], ...W)
              for (let k = 0; k < 3; k++) remains(g, P, 0.4 + g.rand() * (RUN - 0.8), 0.55 + g.rand() * 1.0, 0.25 + g.rand() * 0.45, 0.2 + g.rand() * 0.3)
            }
            g.use(...V)
            g.surf(12, 2, (u, v) => { const t = PI * u; return [q * cos(t), SPRING + v * R + q * sin(t), -q - RUN * v] })
          })
      }))
  // Colliders: floors, core and outer walls.
  m.collide((g) =>
    mirror(g, sx, 1, () => {
      for (let i = 0; i <= N; i++)
        g.at(C[i % 4][0], i * R, C[i % 4][1], yawOf(i), () => {
          const last = i === N, e = q + 0.05
          g.quad([-e, 0, e], [e, 0, e], [e, 0, -q], [-e, 0, -q])
          if (!last) g.quad([-e, 0, -q], [e, 0, -q], [e, R, -q - RUN], [-e, R, -q - RUN])
          const wallQ = (a, b, h0, h1) => g.quad([a[0], h0, a[1]], [b[0], h0, b[1]], [b[0], h1, b[1]], [a[0], h1, a[1]])
          if (i === 0) for (const s of [-1, 1]) wallQ([s * 0.7, q], [s * q, q], 0, 3.1)
          else wallQ([-q, q], [q, q], 0, 3.1)
          if (last) for (const s of [-1, 1]) wallQ([q, s * 0.75], [q, s * q], 0, 3.1)
          else {
            wallQ([q, q], [q, -q], 0, 3.1)
            wallQ([q, -q], [q, -q - RUN], 0, 3.6)
            wallQ([-q, -q], [-q, -q - RUN], 0, 3.6)
          }
          if (i === 0) wallQ([-q, q], [-q, -q], 0, 3.1)
          if (last) wallQ([-q, -q], [q, -q], 0, 3.1)
        })
      // Jambs of the two doors.
      const j = (x0, x1, z, y) => g.quad([x0, y, z], [x1, y, z], [x1, y + 2.2, z], [x0, y + 2.2, z])
      for (const s of [-1, 1]) j(35.0, 36.5, C[0][1] + s * 0.7, 0), j(34.1, 36.5, C[3][1] + s * 0.75, D.F2)
      g.quad([34.1, D.F2, 33.7], [36.6, D.F2, 33.7], [36.6, D.F2, 35.3], [34.1, D.F2, 35.3])
    }))
  m.part('r-door-floor-' + id, IN, (g) => mirror(g, sx, 1, () => g.use(M.marblefloor).quad([34.1, D.F2 + 0.002, 35.3], [36.6, D.F2 + 0.002, 35.3], [36.6, D.F2 + 0.002, 33.7], [34.1, D.F2 + 0.002, 33.7])))
  for (let i = 1; i < 15; i++) {
    // A clay lamp on a bracket at every corner: each lights the flight up to it and the next one.
    const [x, z] = C[i % 4], dx = x > cx ? 0.95 : -0.95, dz = z > cz ? 0.95 : -0.95
    m.instance('wall-lamp', sx * (x + dx), i * R + 1.75, z + dz, atan2(-sx * dx, -dz))
    m.lamp(sx * (x + dx * 0.8), i * R + 1.9, z + dz * 0.8, 6)
  }
}
export function wallLamp(m) {
  m.proto('wall-lamp', [{ build: (g) => {
    g.use(M.iron, 0x9a8a76).box(0, -0.04, 0.06, 0.03, 0.03, 0.16)
    g.use(M.terracotta).lathe([[0, 0], [0.05, 0.005], [0.075, 0.03], [0.05, 0.055], [0.02, 0.058]], { z: 0.17, seg: 12 })
    g.use(M.flame, 0xffb45a).lathe([[0, 0.05], [0.012, 0.075], [0.009, 0.105], [0, 0.14]], { z: 0.23, seg: 6 })
  } }], { interior: true, shadow: false })
}
/** Outside of a ramp tower; the slits of the west towers light the stair behind them. */
function towerShell(m, sx, west) {
  ext(m, 'x-ramp-' + (west ? 'w' : 'e') + (sx < 0 ? 'n' : 's'), (g, L) =>
    mirror(g, sx, west ? 1 : -1, () => {
      const x0 = D.OX, x1 = west ? cx + O : 45.2, z0 = west ? cz - O : 30.2, z1 = west ? cz + O : 38.4, top = west ? 18.4 : 17.6
      const sides = [[[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]], [[x0, z1], [x1, z1]]]
      sides.forEach(([a, b], k) => {
        const P = plane(a, b), holes = []
        if (west && k < 2)
          for (let i = 1; i < N; i++) {
            const c = C[i % 4]
            // Back wall of landings 1 (z+) … the slits sit on the two outward sides.
            if (!slitAt(i)) continue
            if (k === 0) holes.push({ x: a[1] - c[1], y: i * R + 1.0, w: 0.5, h: 1.0, arch: 1 })
            else if (i % 4 === 2) holes.push({ x: a[0] - c[0], y: i * R + 1.0, w: 0.5, h: 1.0, arch: 1 })
          }
        else if (!west && k < 2) for (const y of [3, 7, 11, 14.6]) holes.push({ x: P.len / 2, y, w: 0.7, h: 1.2, arch: 1 })
        face(g, L, P, 0, P.len, -3, top, holes, { depth: 0.4, arch: 0.3, step: 0, frame: false })
        if (west && k === 2 && !L) {
          const b2 = C[1]
          for (let i = 1; i < N; i += 4) void b2
        }
      })
      // The east towers stand a little in front of the end wall.
      if (!west) g.use(M.brick, 0xfff4e6), skin(g, plane([x0, z1 - 1], [x0, z1]), 0, 1, -3, top)
      const path = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]
      course(g, L, path, 13.0 - 5.5, 0.35, 0.22)
      course(g, L, path, -3, 3.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
      if (L < 2) g.use(M.brick, 0xeed9c8).sweep([[0, -0.5], [0.12, -0.45], [0.12, -0.25], [0.26, -0.22], [0.26, 0], [0, 0.02]], path, { y: top, crease: 0.2 })
      g.use(M.lead)
      const e = 0.42, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, r = [[x0, z1 + e], [x1 + e, z1 + e], [x1 + e, z0 - e], [x0, z0 - e]]
      for (let i = 0; i < 3; i++) {
        const a = r[i], b = r[i + 1], A = [i === 0 || i === 2 ? x0 : mx, mz]
        const c = i === 0 ? [mx, mz] : i === 1 ? [mx, mz] : [x0, mz], d = i === 0 ? [x0, mz] : i === 1 ? [mx, mz] : [mx, mz]
        g.surf(L ? 1 : 6, 1, (s, t) => [lerp(lerp(a[0], b[0], s), lerp(d[0], c[0], s), t), lerp(top + 0.03, top + 2.1, t), lerp(lerp(a[1], b[1], s), lerp(d[1], c[1], s), t)])
        void A
      }
    }))
}

// ---------------------------------------------------------------- vestibules

const V = { x0: 31.65, x1: 45.1, xo: 46.25, z0: 43.9, z1: 47.6, zl: 38.4, xl: 35.2 }
const TV = { ...LEVELS.low, S: 4.95, f: 1.8, p: 5, zones: LEVELS.low.zones.slice(0, 4).map((z) => (z.kind === 'sheets' ? { ...z, y1: 4.65, fillet: false } : z)) }
function vestibule(m, sx, art) {
  const id = sx < 0 ? 'n' : 's', gold = (g) => g.use(M.goldmosaic)
  m.part('r-vestibule-' + id, IN, (g) =>
    mirror(g, sx, 1, () => {
      const top = 6.95, L = V.x1 - V.x0, r = (V.z1 - V.z0) / 2, mz = (V.z0 + V.z1) / 2
      const door = { x: mz - V.z0, y: 0, w: 2.7, h: 4.3 }
      const E = plane([V.x1, V.z0], [V.x1, V.z1])
      wall(g, TV, E, top, { cut: [door] })
      portal(g, E, door, { w: 0.34, hood: 0 })
      wall(g, TV, plane([V.x1, V.z1], [V.x0, V.z1]), TV.S + 0.05)
      const arch = { x: 0.3 + 1.5, y: 0, w: 3.0, h: 3.05, arch: 1 }
      const Nn = plane([V.x0, V.z0], [V.x1, V.z0])
      wall(g, TV, Nn, TV.S + 0.05, { cut: [arch] })
      archCorners(g, Nn, arch)
      stone(g, 'pro')
      const Lb = plane([V.xl, V.z0 - 0.5], [V.x0, V.z0 - 0.5])
      reveal(g, Nn, arch, -0.5, { sill: false })
      // Barrel over the long arm.
      const S = (u, v, d = 0) => { const t = v / r; return [V.x1 - u, TV.S + (r - d) * sin(t), mz + (r - d) * cos(t)] }
      gold(g)
      patch(g, S, 0, L, 0, PI * r, 4, 20)
      for (const u of [0.1, L / 3 - 0.35, (2 * L) / 3 - 0.35, L - 0.8]) border(g, (a, b, d) => S(u + b, PI * r - a, d), 0, PI * r, 0, 0.7, { kind: 'scroll', ground: 'deep', du: 0.6 })
      for (let i = 0; i < 3; i++) for (const k of [0.28, 0.72]) crossOn(g, S, (L * (i + 0.5)) / 3, PI * r * k, 0.62, 0.012, 'red')
      // West wall over the narthex end, with the lunette.
      const Wt = plane([V.x0, V.z1], [V.x0, V.z0])
      wall(g, TV, Wt, top)
      // Lobby in front of the ramp and the narthex door.
      const zN = DOORS.ends.z, a = V.zl, b = V.z0 - 0.5
      const nd = { x: b - zN, y: 0, w: DOORS.ends.w, h: DOORS.ends.h - 0.02 }
      // The narthex door is taller than the lobby walls' springing, so its wall is faced separately.
      const Q = plane([V.x0, b], [V.x0, a])
      wall(g, TV, Q, top, { cut: [{ ...nd, x: Q.len - (zN - a), h: 4.6 }] })
      const od = { x: Q.len - (zN - a), y: 0, w: DOORS.ends.w, h: 4.6 }
      portal(g, Q, od, { w: 0.4, d: 0.18, hood: 0, mat: [M.gilt, 0xa08259] })
      stone(g, 'pro').box(V.x0 - 0.16, 4.59, zN, 0.3, 0.36, DOORS.ends.w + 0.3)
      const F = plane([V.xl, a], [V.xl, b]), rd = { x: C[0][1] - a, y: 0, w: 1.4, h: 2.05, arch: 1 }
      wall(g, TV, F, top, { cut: [rd] })
      doorway(g, F, rd, 0.1)
      wall(g, TV, plane([V.x0, a], [V.xl, a]), top)
      const back = { x: V.xl - V.x0 - arch.x, y: 0, w: 3.0, h: 3.05, arch: 1 }
      wall(g, TV, Lb, top, { cut: [back] })
      archCorners(g, Lb, back)
      gold(g)
      domical(g, V.x0, V.xl, TV.S, a, b, TV.f, { p: 5, seg: 16 })
      art?.vestibule?.(g, sx)
    }))
  if (sx > 0 && art?.donors) m.part('r-lunette', IN, (g) => art.donors(g))
  ext(m, 'x-vestibule-' + id, (g, L) =>
    mirror(g, sx, 1, () => {
      const top = 7.7, E = plane([V.xo, 48.3], [V.xo, cz + O]), door = { x: 48.3 - (V.z0 + V.z1) / 2, y: 0, w: 2.7, h: 4.3 }
      g.use(M.brick, 0xfff4e6)
      if (L) {
        skin(g, E, 0, E.len, -3, top)
        g.use(M.window, 0x3a3430)
        patch(g, E, door.x - 1.35, door.x + 1.35, 0, 4.3, 1, 1, { d: 0.05 })
      } else {
        skin(g, E, 0, E.len, 0, top, [door])
        skin(g, E, 0, E.len, -3, 0)
        stone(g, 'pro')
        reveal(g, E, door, -(V.xo - V.x1), { sill: false })
        portal(g, E, door, { w: 0.45, d: 0.22, hood: 0.35, mat: [M.marble, 0xefe8da] })
        archivolt(g, E, door.x, 5.25, 1.55, [[0, 0], [0.02, 0.07], [0.2, 0.09], [0.25, 0.04], [0.4, 0]], { seg: 16 })
        g.at(V.xo - 0.35, 0, (V.z0 + V.z1) / 2, sx * 0 - PI / 2, () => leaves(g, 0, 0, 0, 2.7, 4.3, 1, { tint: 0xd8ae72, panels: 4 }))
      }
      g.use(M.brick, 0xfff4e6)
      skin(g, plane([31.6, 48.3], [V.xo, 48.3]), 0, V.xo - 31.6, -3, top)
      const p = [[31.6, 48.3], [V.xo, 48.3], [V.xo, cz + O]]
      const dz = 48.3 - door.x
      for (const q of [[p[0], p[1], [V.xo, dz + 1.8]], [[V.xo, dz - 1.8], p[2]]]) course(g, L, q, -3, 3.6, 0.2, [M.ashlar, 0xf1e8d8], 'coping')
      if (L < 2) g.use(M.brick, 0xeed9c8).sweep([[0, -0.5], [0.12, -0.45], [0.12, -0.25], [0.26, -0.22], [0.26, 0], [0, 0.02]], p, { y: top, crease: 0.2 })
      g.use(M.lead)
      g.surf(L ? 1 : 8, 1, (s, t) => [lerp(31.6, V.xo + 0.4, s), lerp(top + 0.03, 8.9, t), lerp(48.7, cz + O, t)])
      g.quad([31.6, 8.9, cz + O], [35.3, 8.9, cz + O], [35.3, 9.2, 38.2], [31.6, 9.2, 38.2])
      g.use(M.brick, 0xfff4e6)
      if (L < 2) g.poly([[V.xo, top, 48.3], [V.xo, top, cz + O], [V.xo, 8.85, cz + O]])
    }))
  m.collide((g) =>
    mirror(g, sx, 1, () => {
      const w = (a, b, y0 = -0.5, y1 = 7) => g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
      const mz = (V.z0 + V.z1) / 2
      for (const x of [V.x1, V.xo]) w([x, V.z0 - 0.6], [x, mz - 1.35]), w([x, mz + 1.35], [x, 48.3])
      for (const z of [mz - 1.35, mz + 1.35]) w([V.x1, z], [V.xo, z])
      w([V.x0, V.z1], [V.xo, V.z1]), w([V.x0, 48.3], [V.xo, 48.3])
      for (const z of [V.z0, V.z0 - 0.5]) w([V.x0, z], [V.x0 + 0.3, z]), w([V.x0 + 3.3, z], [V.xo, z])
      w([V.x0 + 0.3, V.z0], [V.x0 + 0.3, V.z0 - 0.5]), w([V.x0 + 3.3, V.z0], [V.x0 + 3.3, V.z0 - 0.5])
      w([V.x0, V.zl], [V.xl, V.zl])
      w([V.xl, V.zl], [V.xl, C[0][1] - 0.7]), w([V.xl, C[0][1] + 0.7], [V.xl, V.z0])
      g.quad([V.x0, 6.9, V.zl], [V.xo, 6.9, V.zl], [V.xo, 6.9, 48.3], [V.x0, 6.9, 48.3])
      g.quad([30, 0, 38], [47, 0, 38], [47, 0, 48.4], [30, 0, 48.4])
    }))
  m.part('r-vestibule-floor-' + id, IN, (g) => mirror(g, sx, 1, () => g.use(M.marblefloor).quad([30.3, 0.003, 47.7], [V.xo, 0.003, 47.7], [V.xo, 0.003, 38.3], [30.3, 0.003, 38.3])))
}

export function ramps(m, art) {
  wallLamp(m)
  for (const sx of [-1, 1]) {
    tower(m, sx)
    towerShell(m, sx, true)
    towerShell(m, sx, false)
    vestibule(m, sx, art)
  }
}
