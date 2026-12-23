// Portico of the Augustaion as one repeated bay, and the corner rooms.
// Bay frame: X along the bay 0…L, outer face of the back wall at z = 0 looking to +Z, columns at z = −depth.
import { M } from '../../kit/materials.js'
import { PI, lerp, random } from '../../kit/geom.js'
import * as P from '../../kit/parts.js'
import { OLD, WHITE, hipped, vary } from './stone.js'

export const Q = { depth: 5.2, floor: 0.16, col: 4.9, ent: 0.94, wall: 0.8, top: 8.3, edge: 0.52, low: -0.42 }
const beamY = Q.floor + Q.col, roofY = beamY + Q.ent, iz = -Q.wall

function openings(kind, L) {
  const c = L / 2
  if (kind === 'open') return [{ x: c, y: -1.6, w: 2.2, h: 3.4 + 1.6, arch: 1 }]
  return []
}
export function bay(kind, L, seed, level) {
  return (g) => {
    const r = random(seed), c = L / 2, fine = level === 0
    if (level === 2) {
      g.use(M.bands, 0xf3e8d8).quad([0, -1.4, 0], [L, -1.4, 0], [L, Q.top, 0], [0, Q.top, 0]).use(M.fresco, 0xd6c5ab).quad([L, Q.floor, iz], [0, Q.floor, iz], [0, Q.top - 0.3, iz], [L, Q.top - 0.3, iz])
      if (kind === 'open') g.use(M.dirt, 0x9a8c78).quad([c - 1.1, 0, 0.03], [c + 1.1, 0, 0.03], [c + 0.8, 4.3, 0.03], [c - 0.8, 4.3, 0.03]).quad([c + 1.1, 0.1, iz - 0.03], [c - 1.1, 0.1, iz - 0.03], [c - 0.8, 4.3, iz - 0.03], [c + 0.8, 4.3, iz - 0.03])
      g.use(M.marblefloor, 0xd6ccba).quad([0, Q.floor, iz], [L, Q.floor, iz], [L, Q.floor, -Q.depth - Q.edge], [0, Q.floor, -Q.depth - Q.edge])
      g.use(M.marble, 0xe0d6c3).box(c, beamY, -Q.depth, L, Q.ent, 0.9, { skip: 'left right' })
      g.use(M.rooftile, 0xffffff).quad([L, roofY, -Q.depth - 0.6], [0, roofY, -Q.depth - 0.6], [0, Q.top, 0], [L, Q.top, 0])
      return
    }
    const seg = fine ? 14 : 6
    g.use(M.bands, vary(r, 0xf6ecdc, 0.04)).wall(L, -1.5, Q.top + 1.44, Q.wall, openings(kind, L), { seg, caps: false, mats: { reveal: [M.brick, 0xefdccb], back: [M.plaster, vary(r, 0xeadfca, 0.03)] } })
    // outside: shallow piers and arches
    g.use(M.brick, vary(r, 0xf2e2d2, 0.05)).box(0, -1.5, 0.08, 0.7, Q.top + 0.6, 0.2, { bevel: fine ? 0.02 : 0, skip: 'back bottom' })
    g.use(M.marble, 0xdcd1be).sweep(P.prof('cornice', 0.4, 0.3), [[0, 0], [L, 0]], { y: Q.top - 0.38, caps: false })
    if (fine && kind !== 'open') g.use(M.brick, vary(r, 0xf4dac8)).arch(c, 3.6, 0.02, 1.0, 0.34, 0.08, { seg: 18 })
    if (fine && kind === 'open') {
      g.use(M.marble, WHITE)
      for (const z of [0.03, iz - 0.03]) { g.arch(c, 3.4, z, 1.1, 0.3, 0.14, { seg: 20 }); for (const s of [-1, 1]) g.box(c + s * 1.25, z < 0 ? Q.floor : -0.4, z, 0.3, z < 0 ? 3.4 - Q.floor : 3.8, 0.14, { bevel: 0.015 }).box(c + s * 1.25, 3.26, z, 0.4, 0.2, 0.22, { bevel: 0.03 }) }
    }
    if (kind === 'open') {
      for (const [i, z] of [[0, -0.42], [1, -0.12], [2, 0.18], [3, 0.46]]) g.use(M.proconnesian, vary(r, OLD)).box(c, -0.9, z - 0.3, 2.2 + (z > 0 ? 0.8 : 0), 0.9 + Q.floor - 0.145 * (i + 1) + 0.145, z > 0.4 ? 0.34 : 0.62, { bevel: fine ? 0.015 : 0, skip: 'bottom' })
    }
    // inside: marble dado, painted plaster, a niche or a door
    g.at(L, 0, iz, PI, () => {
      const panels = kind === 'open' ? [[0, c - 1.42], [c + 1.42, L]] : kind === 'door' ? [[0, c - 1.0], [c + 1.0, L]] : [[0, L]]
      for (const [a, b] of panels) {
        const n = Math.max(1, Math.round((b - a) / 1.1)), w = (b - a) / n
        for (let i = 0; i < n; i++) {
          const x = a + (i + 0.5) * w
          if (r() < 0.07) { g.use(M.plaster, 0xc6b9a3).quad([x - w / 2, Q.floor, 0.01], [x + w / 2, Q.floor, 0.01], [x + w / 2, 2.35, 0.01], [x - w / 2, 2.35, 0.01]); continue }
          g.use(r() < 0.6 ? M.proconnesian : M.marble, vary(r, 0xe2d8c6, 0.07)).box(x, Q.floor, 0.02, w - 0.012, 2.2, 0.04, { bevel: fine ? 0.006 : 0, skip: 'back' })
          if (fine && w > 0.9 && i % 2) g.use(r() < 0.5 ? M.verde : M.rosso, 0xe4e0d8).box(x, 0.62, 0.044, w - 0.44, 1.3, 0.012, { skip: 'back' })
        }
        if (fine) g.use(M.marble, OLD).sweep(P.prof('string', 0.18, 0.12), [[a, 0], [b, 0]], { y: 2.36, caps: false }).sweep(P.prof('base', 0.22, 0.09), [[a, 0], [b, 0]], { y: Q.floor, caps: false })
      }
      if (kind === 'door') {
        g.use(M.planks, 0x9f876d).box(c, Q.floor, 0.02, 1.5, 2.5, 0.06, { bevel: 0.01, skip: 'back' })
        g.use(M.marble, WHITE).box(c, 2.66, 0.05, 2.1, 0.3, 0.2, { bevel: fine ? 0.02 : 0 })
        for (const s of [-1, 1]) g.box(c + s * 0.88, Q.floor, 0.04, 0.26, 2.5, 0.14, { bevel: fine ? 0.015 : 0 })
        if (fine) { g.use(M.iron, 0x7a6e62); for (const y of [0.7, 2.0]) g.box(c, y, 0.055, 1.4, 0.07, 0.02) }
      }
    })
    // floor and the step to the square
    if (fine) {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.use(r() < 0.8 ? M.marblefloor : M.marble, vary(r, 0xd6ccba, 0.08)).quad([(i * L) / 2 + 0.004, Q.floor, lerp(iz, -Q.depth - 0.2, j / 3) - 0.004], [((i + 1) * L) / 2 - 0.004, Q.floor, lerp(iz, -Q.depth - 0.2, j / 3) - 0.004], [((i + 1) * L) / 2 - 0.004, Q.floor, lerp(iz, -Q.depth - 0.2, (j + 1) / 3)], [(i * L) / 2 + 0.004, Q.floor, lerp(iz, -Q.depth - 0.2, (j + 1) / 3)])
      g.use(M.dirt, 0x7a6d5d).quad([0, Q.floor - 0.015, iz], [L, Q.floor - 0.015, iz], [L, Q.floor - 0.015, -Q.depth], [0, Q.floor - 0.015, -Q.depth])
    } else g.use(M.marblefloor, 0xd6ccba).quad([0, Q.floor, iz], [L, Q.floor, iz], [L, Q.floor, -Q.depth - 0.2], [0, Q.floor, -Q.depth - 0.2])
    for (let i = 0; i < 2; i++) g.use(M.proconnesian, vary(r, OLD, 0.08)).box(((i + 0.5) * L) / 2, -0.1, -Q.depth - Q.edge + 0.2, L / 2 - 0.006, Q.floor + 0.102, 0.4, { bevel: fine ? 0.016 : 0, skip: 'bottom' })
    // entablature
    if (fine) {
      for (const [f, flip] of [[1, false], [-1, true]]) {
        g.use(M.marble, vary(r, WHITE, 0.04)).sweep([...P.prof('architrave', 0.42, 0.2).slice(0, -1), [0.02, 0.43], [0.02, 0.62]], [[0, -Q.depth + f * 0.25], [L, -Q.depth + f * 0.25]], { y: beamY, flip, caps: false })
        g.use(M.marble, vary(r, OLD, 0.04)).sweep(P.prof('cornice', 0.32, 0.34), [[0, -Q.depth + f * 0.25], [L, -Q.depth + f * 0.25]], { y: beamY + 0.62, flip, caps: false })
      }
      g.use(M.marble, 0xcfc4b0).quad([0, beamY, -Q.depth - 0.25], [L, beamY, -Q.depth - 0.25], [L, beamY, -Q.depth + 0.25], [0, beamY, -Q.depth + 0.25])
      for (let i = 0; i < 9; i++) g.box(((i + 0.5) * L) / 9, beamY + 0.66, -Q.depth - 0.33, 0.17, 0.09, 0.12, { skip: 'top' })
    } else g.use(M.marble, 0xe0d6c3).box(c, beamY, -Q.depth, L, 0.62, 0.6, { skip: 'left right' }).box(c, beamY + 0.62, -Q.depth, L, 0.32, 1.05, { skip: 'left right' })
    // roof
    const y0 = roofY + 0.03, z0 = -Q.depth - 0.72, y1 = Q.top + 0.02, z1 = 0.36
    g.use(M.rooftile, vary(r, 0xffffff, 0.06)).tiles([L, y0, z0], [0, y0, z0], [0, y1, z1], [L, y1, z1], { relief: fine ? 1 : 0, thick: 0.06 })
    g.use(M.planks, 0xa58e72).quad([0, y0 - 0.05, z0], [L, y0 - 0.05, z0], [L, y1 - 0.1, iz], [0, y1 - 0.1, iz])
    if (!fine) return
    g.use(M.timber, 0xb9a083)
    const len = Math.hypot(Q.depth - Q.wall + 0.4, y1 - y0 - 0.3), pitch = Math.atan2(y1 - y0 - 0.32, Q.depth - Q.wall + 0.4)
    for (let i = 0; i < 4; i++) { const x = ((i + 0.5) * L) / 4; g.at(x, (y0 + y1) / 2 - 0.26, (-Q.depth + iz) / 2, 0, () => g.box(0, -0.08, 0, 0.13, 0.17, len, { skip: 'front back' }), { pitch: -pitch }) }
    for (const x of [0]) g.box(x, beamY + 0.68, (-Q.depth + iz) / 2, 0.2, 0.24, Q.depth - Q.wall - 0.3, { bevel: 0.012, skip: 'front back' })
  }
}
/** Corner room d × d. Outer corner at the origin, walls towards +X and +Z, room on the negative side. */
export function corner(level) {
  const d = Q.depth, top = 9.3
  return (g) => {
    const fine = level === 0, seg = fine ? 16 : 6
    g.use(M.bands, 0xf6ecdc)
    const face = (fn) => { g.at(-d, 0, 0, 0, () => fn(false)); g.at(0, 0, 0, PI / 2, () => fn(true)) }
    face(() => {
      g.use(M.bands, 0xf6ecdc).wall(d, -1.5, top + 1.5, Q.wall, [], { caps: false, mats: { back: [M.plaster, 0xeadfca] } })
      if (fine) { g.use(M.brick, 0xf4dac8).arch(d / 2, 3.6, 0.02, 1.5, 0.36, 0.08, { seg: 20 }); g.use(M.marble, 0xdcd1be).box(d / 2, 0, -Q.wall - 0.02, d, 2.35, 0.04) }
      g.use(M.marble, 0xdcd1be).sweep(P.prof('cornice', 0.42, 0.32), [[0, 0], [d, 0]], { y: top - 0.4 })
    })
    // arches to the two porticoes; their piers stand on the column lines
    const o = { x: d / 2 + 0.05, y: Q.floor - 0.3, w: 3.2, h: 3.3 + 0.3, arch: 1 }
    g.at(-d + 0.45, 0, -d, -PI / 2, () => g.use(M.marble, 0xe6dcca).wall(d, -0.1, top + 0.1, 0.9, [o], { seg, caps: false, mats: { reveal: [M.proconnesian, OLD] } }))
    g.at(0, 0, -d - 0.45, PI, () => g.use(M.marble, 0xe6dcca).wall(d, -0.1, top + 0.1, 0.9, [{ ...o, x: d / 2 - 0.05 }], { seg, caps: false, mats: { reveal: [M.proconnesian, OLD] } }))
    if (fine) for (const [x, z, yaw] of [[-d - 0.0, -d / 2, -PI / 2], [-d / 2, -d, PI]]) g.at(x + (yaw === PI ? 0 : -0.45), 0, z + (yaw === PI ? -0.45 : 0), yaw, () => { g.use(M.marble, WHITE).arch(yaw === PI ? 0.05 : -0.05 + 0.1, 3.3, 0.02, 1.6, 0.34, 0.12, { seg: 22 }).sweep(P.prof('cornice', 0.42, 0.34), [[-d / 2 - 0.45, 0], [d / 2, 0]], { y: top - 0.4 }) })
    g.use(M.marblefloor, 0xd6ccba).quad([-d - 0.5, Q.floor, 0], [0, Q.floor, 0], [0, Q.floor, -d - 0.5], [-d - 0.5, Q.floor, -d - 0.5])
    g.use(M.planks, 0x9f876d).quad([-d, top - 1.2, -d], [0, top - 1.2, -d], [0, top - 1.2, 0], [-d, top - 1.2, 0])
    hipped(g, -d / 2 - 0.2, top + 0.02, -d / 2 - 0.2, d + 0.5, d + 0.55, 1.9, { relief: fine ? 1 : 0, o: 0.32 })
  }
}
/** Colliders of one bay in its frame. */
export function bayCollider(g, kind, L) {
  const c = L / 2, zi = iz - 0.05
  g.quad([0, Q.floor, zi], [L, Q.floor, zi], [L, Q.floor, -Q.depth - Q.edge], [0, Q.floor, -Q.depth - Q.edge])
  g.quad([L, -0.1, -Q.depth - Q.edge], [0, -0.1, -Q.depth - Q.edge], [0, Q.floor, -Q.depth - Q.edge], [L, Q.floor, -Q.depth - Q.edge])
  const wall = (a, b) => g.box((a + b) / 2, -1.5, -Q.wall / 2, b - a, 6, Q.wall)
  if (kind !== 'open') return wall(0, L)
  wall(0, c - 1.1), wall(c + 1.1, L)
  g.quad([c - 1.1, Q.low, 0.62], [c + 1.1, Q.low, 0.62], [c + 1.1, Q.floor, -0.75], [c - 1.1, Q.floor, -0.75]).quad([c - 1.1, Q.floor, -0.75], [c + 1.1, Q.floor, -0.75], [c + 1.1, Q.floor, zi], [c - 1.1, Q.floor, zi])
}
