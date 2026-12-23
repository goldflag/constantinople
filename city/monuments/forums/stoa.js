// Public stoas: one or two orders of columns before a painted and marble-lined back wall, under a tiled lean-to or a terrace.
// Straight, or bent to a circle for the round forum.
//
// Bay frame: x from −L/2 to L/2, +Z points to the open side, column line z = 0, floor y = 0, back wall at z = −D.
// Bent bays: the centre of the circle lies at z = +R, the back wall outside.
import { M } from '../../kit/materials.js'
import { PI, cos, hypot, max, sin } from '../../kit/geom.js'
import * as A from './arch.js'
import { entablature, joists } from './portico.js'

const near = [28, 95, 330]
export const ENT = 1.12 // height of the lower entablature
/**
 * Registers `<name>-<kind>` bays and the columns `<name>-low`, `<name>-up`.
 * kinds: 'wall' (panelled), 'bare' (the same without a floor, over a stair), 'door' (closed door in the back wall), 'gate' (passage through it), 'open' (no wall: porch on both sides).
 * two: { h, r } for an upper order. steps: steps down to the court. drop: how far the outer wall goes down. out: finish of the outer wall.
 * Returns { L, D, top, place(kind, x, y, z, yaw), column(x, y, z, yaw) }.
 */
export function stoa(m, name, { L = 4, D = 7, h = 6.2, r = 0.36, two = null, R = 0, steps = 2, drop = 4, last = 1e9, kinds = ['wall'], roof = two ? 'terrace' : 'tile',
  shaft = M.proconnesian, tint = 0xf4f0ea, kind = 'corinthian', upShaft = M.marble, upTint = 0xf0e8dc, dado = [M.verde, M.rosso], paint = 0xd8b48c, out = M.bands, floor = M.marblefloor, outTint = 0xeadfcd } = {}) {
  const y1 = h + ENT, y2 = two ? y1 + two.h : 0, top = two ? y2 + 0.85 : y1, half = r + 0.04, front = r * 1.4 + 0.05 // edge of the top step: just before the plinths
  const ridge = roof === 'tile' ? top + (D + 0.9) * 0.36 : top + 0.5, wallTop = ridge + 0.35, T = 0.8
  const bent = (g, dx, f) => (R ? g.warp(([x, y, z]) => { const a = x / R, q = R - z; return [q * sin(a), y, R - q * cos(a)] }, dx, f) : f(g))
  const storey = (g, level, y0, hh, what) => {
    // back wall of one floor, seen from the portico; its frame starts at the left end of the bay
    const open = what === 'gate' && y0 === 0, door = what === 'door' && y0 === 0, w = open ? 2.6 : 1.7, dh = open ? 3.9 : 3.3
    const x0 = L / 2 - w / 2, x1 = L / 2 + w / 2, d0 = 0.42, d1 = 2.7
    const rect = (a, b, c, d, z) => g.quad([a, c, z], [b, c, z], [b, d, z], [a, d, z])
    g.use(M.fresco, paint, 1, 0.75)
    if (level > 1) rect(0, L, y0, y0 + hh, 0)
    else if (open || door) g.wall(L, y0, hh, open ? T : 0.45, [{ x: L / 2, y: y0, w, h: dh - w / 2 * 0, arch: open ? 1 : 0 }], { caps: false, seg: 12, mats: { reveal: [M.marble, 0xe6dccb, 0.95, 0.7], back: [out, outTint] } })
    else rect(0, L, y0, y0 + hh, 0)
    if (door || (open && level > 1)) {
      const z = level > 1 ? 0.02 : -0.4
      g.use(open ? M.plaster : M.planks, open ? 0x5a4c40 : 0x8a6a4c, 1, 0.6).quad([x0, y0, z], [x1, y0, z], [x1, y0 + dh, z], [x0, y0 + dh, z])
      if (door && level < 1) for (const s of [-1, 1]) for (const [a, b] of [[0.2, 1.2], [1.4, 2.3], [2.5, 3.1]]) g.box(L / 2 + s * w * 0.25, y0 + a, z + 0.03, w * 0.36, b - a, 0.05, { bevel: 0.02, skip: 'back' })
    }
    if ((open || door) && level < 2) {
      const f = [[0, 0], [0.09, 0.02], [0.09, 0.16], [0.13, 0.19], [0.13, 0.3], [0, 0.3]]
      g.use(M.marble, 0xf0e8d9)
      if (door) { for (const s of [-1, 1]) g.box(L / 2 + s * (w / 2 + 0.14), y0, 0.04, 0.28, dh, 0.14, { bevel: level ? 0 : 0.015, skip: 'back' }); g.box(L / 2, y0 + dh, 0.04, w + 0.56, 0.3, 0.16, { bevel: level ? 0 : 0.015, skip: 'back' }).sweep(f, [[x0 - 0.4, 0.05], [x1 + 0.4, 0.05]], { y: y0 + dh + 0.3 }) }
      else g.arch(L / 2, y0 + dh, 0.02, w / 2, 0.34, 0.14, { seg: level ? 8 : 16, soffit: false })
    }
    // marble lining: plinth, two framed slabs, cornice; painted panels above it
    const spans = open || door ? [[0.26, x0 - 0.3], [x1 + 0.3, L - 0.26]] : [[0.26, L / 2 - 0.09], [L / 2 + 0.09, L - 0.26]]
    if (level < 2) {
      for (const [k, [a, b]] of spans.entries()) {
        if (b - a < 0.3) continue
        g.use(dado[k % dado.length], 0xffffff, 1, 0.85); rect(a + 0.1, b - 0.1, y0 + d0 + 0.1, y0 + d1 - 0.3, 0.02)
        g.use(M.marble, 0xeee5d6, 1, 0.8).box((a + b) / 2, y0, 0.03, b - a + 0.18, d0, 0.09, { bevel: level ? 0 : 0.015, skip: 'back bottom' })
        for (const [p, q, u, v] of [[a, b, d0, d0 + 0.1], [a, b, d1 - 0.3, d1 - 0.2], [a, a + 0.1, d0 + 0.1, d1 - 0.3], [b - 0.1, b, d0 + 0.1, d1 - 0.3]]) rect(p, q, y0 + u, y0 + v, 0.032)
        g.box((a + b) / 2, y0 + d1 - 0.2, 0.05, b - a + 0.18, 0.2, 0.12, { bevel: level ? 0 : 0.03, skip: 'back' })
      }
      if (!open && !door) {
        const c = [0x8e3b2c, 0x9c6a34][(y0 > 0) | 0]
        g.use(M.fresco, c, 1, 0.75); rect(0.62, L - 0.62, y0 + d1 + 0.45, y0 + hh - 0.7, 0.012)
        g.use(M.fresco, 0xe8d8b4, 1, 0.75)
        for (const [a, b, u, v] of [[0.55, L - 0.55, d1 + 0.38, d1 + 0.45], [0.55, L - 0.55, hh - 0.7, hh - 0.63], [0.55, 0.62, d1 + 0.45, hh - 0.7], [L - 0.62, L - 0.55, d1 + 0.45, hh - 0.7]]) rect(a, b, y0 + u, y0 + v, 0.014)
      }
      // half pilasters at both ends of the bay
      g.use(M.marble, 0xefe6d7, 1, 0.8)
      for (const s of [0, 1]) { const x = s ? L - 0.12 : 0.12; g.box(x, y0, 0.06, 0.24, hh - 0.5, 0.13, { skip: 'back bottom top ' + (s ? 'right' : 'left') }); g.with(M.carved, 0xefe6d7, () => g.box(x, y0 + hh - 0.5, 0.08, 0.24, 0.42, 0.19, { skip: 'back top ' + (s ? 'right' : 'left') })) }
    } else { g.use(dado[0], 0xffffff, 1, 0.8); if (!open && !door) rect(0.3, L - 0.3, y0 + d0, y0 + d1 - 0.2, 0.02) }
  }
  const bay = (what, level) => (g) => bent(g, [0.55, 1.1, 1.6][level], (g) => g.at(-L / 2, 0, 0, 0, () => {
    const open = what === 'open'
    if (what !== 'bare') g.use(floor, 0xfaf2e6).quad([0, 0, -0.4], [L, 0, -0.4], [L, 0, -D - (what === 'gate' ? T : 0)], [0, 0, -D - (what === 'gate' ? T : 0)])
    // stylobate and steps
    g.use(M.marble, 0xeae0cf)
    for (let i = 0; i <= steps; i++) {
      const z0 = i ? front + 0.34 * (i - 1) : -0.4, z1 = front + 0.34 * i
      if (level) g.box(L / 2, -0.17 * (i + 1) - (i === steps ? 0.3 : 0), (z0 + z1) / 2, L, 0.17 + (i === steps ? 0.3 : 0), z1 - z0, { skip: 'back left right bottom' })
      else for (const [a, b] of i % 2 ? [[0, 0.3], [0.3, 1]] : [[0, 0.58], [0.58, 1]]) g.box((L * (a + b)) / 2, -0.17 * (i + 1) - (i === steps ? 0.3 : 0), (z0 + z1) / 2, L * (b - a) - 0.005, 0.17 + (i === steps ? 0.3 : 0), z1 - z0, { bevel: 0.014, skip: 'back bottom' })
    }
    entablature(g, L, h, ENT, half, level)
    if (level < 2) joists(g, L, -D, -half, y1 - 0.12, level, 0.5)
    else g.use(M.planks, 0xb0977c, 0.7, 0.5).quad([0, y1 - 0.12, -D], [L, y1 - 0.12, -D], [L, y1 - 0.12, -half], [0, y1 - 0.12, -half])
    if (!open) g.at(0, 0, -D, 0, () => storey(g, level, 0, two ? y1 : y1 - 0.1, what))
    if (two) {
      g.use(M.marblefloor, 0xe8dccb, 1, 0.9).quad([0, y1 + 0.02, half + 0.3], [L, y1 + 0.02, half + 0.3], [L, y1 + 0.02, -D], [0, y1 + 0.02, -D])
      g.use(M.marble, 0xf2eadc)
      if (level > 1) g.box(L / 2, y1, 0, L, 1, 0.14, { skip: 'left right bottom' })
      else {
        g.box(L / 2, y1, 0, L - 0.3, 0.92, 0.1, { skip: 'left right bottom' }).box(L / 2, y1 + 0.92, 0, L - 0.28, 0.11, 0.2, { bevel: level ? 0 : 0.02, skip: 'left right' })
        if (!level) for (const s of [-1, 1]) for (const x of [0.28, 0.72]) g.at(L * x, y1 + 0.13, s * 0.05, s > 0 ? 0 : PI, () => g.with(M.carved, 0xf2eadc, () => g.box(0, 0, 0, L * 0.38, 0.64, 0.05, { bevel: 0.012, skip: 'back' })))
      }
      entablature(g, L, y2, 0.85, two.r + 0.04, level, { carved: false })
      if (level < 2) joists(g, L, -D, -two.r - 0.04, top - 0.1, level, 0.6)
      if (!open) g.at(0, 0, -D, 0, () => storey(g, level, y1 + 0.02, top - y1 - 0.1, 'wall'))
    }
    // roof
    const zi = -D - (open ? 0 : T / 2)
    if (roof === 'tile') {
      // boards under the tiles: without them only the fronts of the courses show from below the slope
      g.use(M.planks, 0xb0977c, 0.75, 0.6).quad([0, top + 0.02, half + 0.62], [0, ridge - 0.03, zi], [L, ridge - 0.03, zi], [L, top + 0.02, half + 0.62])
      g.use(M.timber, 0xa08c76, 0.85, 0.8).box(L / 2, top - 0.05, half + 0.45, L, 0.095, 0.32, { skip: 'top left right' }) // eaves board
      A.tiled(g.use(M.rooftile, 0xf2dccb), [0, top + 0.05, half + 0.62], [L, top + 0.05, half + 0.62], [L, ridge, zi], [0, ridge, zi], { relief: max(0, 2 - level) })
      if (level < 2) g.use(M.lead, 0xd8d4cc).box(L / 2, ridge - 0.02, zi + 0.12, L, 0.1, 0.4, { skip: 'bottom left right' })
    } else {
      g.use(M.marblefloor, 0xdccdb6).quad([0, top, half + 0.3], [L, top, half + 0.3], [L, top, -D - T], [0, top, -D - T])
      g.use(M.marble, 0xf2eadc).box(L / 2, top, half + 0.12, L, 1.0, 0.16, { skip: 'left right bottom' })
      if (level < 2) g.box(L / 2, top + 1.0, half + 0.12, L, 0.12, 0.32, { bevel: level ? 0 : 0.02, skip: 'left right' }).box(0.2, top, half + 0.12, 0.4, 1.02, 0.36, { skip: 'bottom' })
    }
    // outer face of the wall
    if (open) return
    const wt = roof === 'tile' ? wallTop : top + 1.0
    g.use(out, outTint)
    if (what === 'gate' && level < 2) {
      g.quad([L, -drop, -D - T], [0, -drop, -D - T], [0, 0, -D - T], [L, 0, -D - T])
      { const u = two ? y1 : y1 - 0.1; g.quad([L, u, -D - T], [0, u, -D - T], [0, wt, -D - T], [L, wt, -D - T]) }
      g.use(M.marble, 0xf0e8d9).at(L, 0, -D - T, PI, () => g.arch(L / 2, 3.9, 0.02, 1.3, 0.36, 0.14, { seg: 14, soffit: false }))
    } else g.quad([L, -drop, -D - T], [0, -drop, -D - T], [0, wt, -D - T], [L, wt, -D - T])
    g.use(M.marble, 0xe8decd).box(L / 2, wt, -D - T + 0.25, L, 0.16, T * 0.62 + 0.24, { bevel: level ? 0 : 0.02, skip: 'left right' })
    g.use(out, outTint, 0.95).quad([0, ridge - 0.1, -D - T + 0.5], [L, ridge - 0.1, -D - T + 0.5], [L, wt, -D - T + 0.5], [0, wt, -D - T + 0.5])
    if (level < 2) {
      g.use(M.limestone, 0xd6cab4).box(0, -drop, -D - T - 0.14, 0.9, drop + wt - 1.2, 0.3, { bevel: 0, skip: 'front bottom' })
      g.use(M.marble, 0xe8decd).box(L / 2, h - 0.1, -D - T - 0.07, L, 0.2, 0.16, { skip: 'left right front' })
    }
  }))
  for (const k of kinds) m.proto(`${name}-${k}`, [{ far: near[0], build: bay(k, 0) }, { far: near[1], build: bay(k, 1) }, { far: last, build: bay(k, 2) }], { shadow: 2 })
  const o = { last: Math.min(last, 1200), reach: [13, 40, 140] }
  A.column(m, name + '-low', { h, r, shaft, tint, kind, ...o })
  if (two) A.column(m, name + '-up', { h: two.h, r: two.r, shaft: upShaft, tint: upTint, kind, solid: null, ...o })
  return {
    L, D, T, top, R, y1, wallTop,
    place(what, x, y, z, yaw, tintBay = 0xffffff) { m.instance(`${name}-${what}`, x, y, z, yaw, { tint: tintBay }); return this },
    column(x, y, z, yaw = 0) { m.instance(name + '-low', x, y, z, yaw); if (two) m.instance(name + '-up', x, y + y1, z, yaw); return this },
    /** Square corner where two sides meet: the walls lie towards local −X and −Z. */
    corner(id, x, z, yaw, { ground = true } = {}) {
      m.part(id, { far: Math.min(last, 1500) }, (g) => g.at(x, 0, z, yaw, () => {
        const E = D + T, wt = roof === 'tile' ? wallTop : top + 1.0
        g.use(floor, 0xfaf2e6)
        if (ground) g.collidable(() => g.quad([-D, 0, 0], [0, 0, 0], [0, 0, -D], [-D, 0, -D]))
        // the ceiling ends where those of the two sides begin
        g.use(M.planks, 0xb0977c, 0.75, 0.55).quad([-D, y1 - 0.12, -D], [0, y1 - 0.12, -D], [0, y1 - 0.12, 0], [-D, y1 - 0.12, 0])
        g.use(M.marble, 0xf0e8d9).box(0, h, 0, half * 2, y1 - h, half * 2)
        for (const [ax, az] of [[0, -D / 2], [-D / 2, 0]]) g.use(M.timber, 0xb0947a, 0.85, 0.6).box(ax, y1 - 0.62, az, ax ? D : 0.4, 0.5, az ? D : 0.4)
        if (two) g.use(M.marblefloor, 0xe8dccb, 1, 0.9).quad([-D, y1 + 0.02, half], [half, y1 + 0.02, half], [half, y1 + 0.02, -D], [-D, y1 + 0.02, -D]).use(M.planks, 0xb0977c, 0.75, 0.6).quad([-D, top - 0.1, -D], [half, top - 0.1, -D], [half, top - 0.1, half], [-D, top - 0.1, half]).use(M.marble, 0xf0e8d9).box(0, y2, 0, two.r * 2 + 0.08, top - y2, two.r * 2 + 0.08)
        // inner faces
        g.collidable(() => {
          g.use(M.fresco, paint, 1, 0.7).quad([-D, 0, -D], [0, 0, -D], [0, top, -D], [-D, top, -D]).quad([-D, 0, 0], [-D, 0, -D], [-D, top, -D], [-D, top, 0])
        })
        g.use(dado[0], 0xffffff, 1, 0.8).quad([-D + 0.4, 0.5, -D + 0.02], [-0.4, 0.5, -D + 0.02], [-0.4, 2.4, -D + 0.02], [-D + 0.4, 2.4, -D + 0.02]).quad([-D + 0.02, 0.5, -0.4], [-D + 0.02, 0.5, -D + 0.4], [-D + 0.02, 2.4, -D + 0.4], [-D + 0.02, 2.4, -0.4])
        g.use(M.marble, 0xeee5d6, 1, 0.8)
        for (const [y, u] of [[0, 0.42], [2.5, 0.2]]) g.box(-D / 2, y, -D + 0.04, D, u, 0.1, { skip: 'back' }).box(-D + 0.04, y, -D / 2, 0.1, u, D, { skip: 'left' })
        // outer faces
        g.use(out, outTint)
        g.collidable(() => g.quad([0, -drop, -E], [-E, -drop, -E], [-E, wt, -E], [0, wt, -E]).quad([-E, -drop, -E], [-E, -drop, 0], [-E, wt, 0], [-E, wt, -E]))
        g.use(M.marble, 0xe8decd).box(-E / 2, wt, -E + 0.25, E + 0.06, 0.16, T * 0.62 + 0.24).box(-E + 0.25, wt, -E / 2, T * 0.62 + 0.24, 0.16, E)
        g.use(M.limestone, 0xd6cab4).box(-E + 0.3, -drop, -E + 0.3, 0.9, drop + wt - 1.2, 0.9)
        g.use(out, outTint, 0.95).quad([-E + 0.5, ridge - 0.3, -E + 0.5], [0, ridge - 0.3, -E + 0.5], [0, wt, -E + 0.5], [-E + 0.5, wt, -E + 0.5]).quad([-E + 0.5, ridge - 0.3, 0], [-E + 0.5, ridge - 0.3, -E + 0.5], [-E + 0.5, wt, -E + 0.5], [-E + 0.5, wt, 0])
        // roof: the two slopes meet in a valley over the corner column
        if (roof === 'tile') {
          const q = D + T / 2, y0 = top + 0.05 + (half + 0.62) * ((ridge - top - 0.05) / (half + 0.62 + q)), v = hypot(q, ridge - y0)
          g.use(M.planks, 0xb0977c, 0.75, 0.6).tri([0, y0 - 0.04, 0], [-q, ridge - 0.04, -q], [0, ridge - 0.04, -q]).tri([0, y0 - 0.04, 0], [-q, ridge - 0.04, 0], [-q, ridge - 0.04, -q])
          g.use(M.rooftile, 0xf2dccb).tri([0, y0, 0], [0, ridge, -q], [-q, ridge, -q], [[0, 0], [0, v], [-q, v]]).tri([0, y0, 0], [-q, ridge, -q], [-q, ridge, 0], [[0, 0], [q, v], [0, v]])
        } else g.use(M.marblefloor, 0xdccdb6).quad([-E, top, half], [half, top, half], [half, top, -E], [-E, top, -E])
      }))
      return this
    },
    /** Wall closing a row at a gap; side: +1 when the gap lies towards +x of the row. */
    end(id, x, z, yaw, side) {
      const wt = roof === 'tile' ? wallTop : top + 1.0
      m.part(id, { far: Math.min(last, 1500) }, (g) => g.at(x, 0, z, yaw, () => {
        const E = D + T, a = side * 0.28, w = 0.6
        // a wall with a round-headed way through, its top following the roof
        g.collidable(() => g.at(a + w / 2, 0, 0.55, PI / 2, () => {
          const l = E + 0.55, line = roof === 'tile' ? [[0, top + 0.35], [l - 1.1, wt - 0.1], [l - 1.1, wt], [l, wt]] : [[0, wt], [l, wt]]
          g.use(out, outTint).wall(l, -drop, 0, w, [], { caps: false })
          // the painted face looks into the portico, the other one into the gap
          const [front, back] = side > 0 ? [[out, outTint, 1, 1], [M.fresco, paint, 1, 0.8]] : [[M.fresco, paint, 1, 0.8], [out, outTint, 1, 1]]
          g.use(...front).wall(l, 0, 0, w, [{ x: 0.55 + D / 2, y: 0, w: 2.6, h: 3.2, arch: 1 }], { topline: line, mats: { reveal: [M.marble, 0xe6dccb, 0.95, 0.8], back, top: [M.marble, 0xe8decd] } })
        }))
        g.use(out, outTint).box(a, -drop, 0.55 - (E + 0.55) / 2, w, drop, E + 0.55, { skip: 'top bottom' })
        g.use(M.marble, 0xf0e8d9).box(a, 0, 0.3, 0.86, y1 + (two ? two.h : -ENT) + 0.02, 0.86, { bevel: 0.03 }).box(a, h - 0.1, 0.3, 1.1, 0.5, 1.1, { bevel: 0.05 })
      }))
      return this
    },
    /** Floor, steps and back wall of one bay. */
    collider(what, x, y, z, yaw) {
      m.collide((g) => g.at(x, y, z, yaw, () => {
        const w = R ? L * (1 + (D + T) / R) : L, e = front + 0.34 * steps, a = w / 2, zb = -D
        if (what === 'bare') g.quad([-a, 0, front], [a, 0, front], [a, 0, -0.4], [-a, 0, -0.4])
        else g.quad([-a, 0, front], [a, 0, front], [a, 0, zb - (what === 'gate' ? T + 0.05 : 0)], [-a, 0, zb - (what === 'gate' ? T + 0.05 : 0)])
        if (steps) g.quad([-a, -0.17 * steps - 0.17, e + 0.34], [a, -0.17 * steps - 0.17, e + 0.34], [a, 0, front], [-a, 0, front])
        if (what === 'open') return
        if (what === 'gate') for (const s of [-1, 1]) g.box(s * (a / 2 + 0.65), 0, zb - T / 2, a - 1.3, 4, T)
        else g.quad([-a, -1, zb], [a, -1, zb], [a, 4, zb], [-a, 4, zb])
        if (what !== 'gate') g.quad([a, -drop, zb - T], [-a, -drop, zb - T], [-a, 4, zb - T], [a, 4, zb - T])
      }))
      return this
    },
  }
}

/**
 * A stoa on the sides of a rectangle x0…x1 × z0…z1 (its column lines; lengths should be multiples of L).
 * sides: { n, s, w, e } → true or { index: kind } for bays that are not plain walls. Bay 0 is the first along each side's own +x
 * (n: from the west, s: from the east, w: from the south, e: from the north).
 */
export function stoaCourt(m, kit, [x0, z0, x1, z1], { n = true, s = true, w = true, e = true, bare = [] } = {}, tag = 'stoa') {
  const { L } = kit
  const run = (spec, cx, cz, yaw, len) => {
    if (!spec) return
    const k = Math.round(len / L), c = cos(yaw), q = sin(yaw)
    const kindAt = (i) => (i < 0 || i >= k ? 'wall' : spec[i] === undefined ? 'wall' : spec[i])
    for (let i = 0; i < k; i++) {
      const u = (i + 0.5) * L - len / 2, x = cx + u * c, z = cz - u * q, what = kindAt(i), before = kindAt(i - 1), v = u - L / 2
      if (what) kit.place(what, x, 0, z, yaw).collider(what, x, 0, z, yaw)
      if (i && (what || before)) kit.column(cx + v * c, 0, cz - v * q, yaw)
      if (i && !what !== !before) kit.end(`${tag}-end-${yaw.toFixed(1)}-${i}`, cx + v * c, cz - v * q, yaw, what ? -1 : 1)
    }
  }
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
  run(n, mx, z0, 0, x1 - x0); run(s, mx, z1, PI, x1 - x0); run(w, x0, mz, PI / 2, z1 - z0); run(e, x1, mz, -PI / 2, z1 - z0)
  // each corner lies between the first bay of one side and the last bay of the next
  const nx = Math.round((x1 - x0) / L), nz = Math.round((z1 - z0) / L), off = (spec, i) => !spec || spec[i] === null
  for (const [name, x, z, yaw, a, b, la, lb] of [['nw', x0, z0, 0, n, w, 0, nz - 1], ['sw', x0, z1, PI / 2, w, s, 0, nx - 1], ['se', x1, z1, PI, s, e, 0, nz - 1], ['ne', x1, z0, -PI / 2, e, n, 0, nx - 1]]) {
    if (off(a, la) && off(b, lb)) continue
    kit.column(x, 0, z, yaw)
    if (a && b) kit.corner(tag + '-' + name, x, z, yaw, { ground: !bare.includes(name) })
  }
}

/** Straight flight from a floor at (x, 0, z) down to −h; +Z of the frame leads outwards and down. */
export function flight(m, id, x, z, yaw, w, h, { y = 0, mat = M.marble, tint = 0xe8decd, run = 0.34, cheeks = true } = {}) {
  const n = Math.max(1, Math.round(h / 0.17)), rise = h / n
  m.part(id, { far: 500 }, (g) => g.at(x, y, z, yaw, () => {
    g.use(mat, tint).stairs(0, -h, n * run, w, n, rise, run)
    if (cheeks) for (const s of [-1, 1]) g.collidable(() => g.box(s * (w / 2 + 0.25), -h - 0.6, (n * run) / 2 + 0.1, 0.5, h + 0.75, n * run + 0.2, { bevel: 0.03 }))
  }))
}
