// Things left standing about: racing chariots, fodder, timber, jars, benches. All drawn with the foot at the origin.
import { M } from '../../kit/materials.js'
import { PI, TAU, cos, random, sin } from '../../kit/geom.js'
import { vary } from './stone.js'

const GILT = [M.gilt, 0xeccb94]
const wheel = (g, x, y, r, level, gilt) => g.at(x, y, 0, 0, () => {
  g.use(...(gilt ? GILT : [M.timber, 0xc4a988]))
  g.at(0, 0, 0, 0, () => {
    g.lathe([[r - 0.05, -0.03], [r, -0.03], [r, 0.03], [r - 0.05, 0.03], [r - 0.05, -0.03]], { seg: level ? 12 : 28 })
    g.lathe([[0.001, -0.09], [0.06, -0.09], [0.07, 0], [0.06, 0.09], [0.001, 0.09]], { seg: level ? 6 : 12 })
    for (let i = 0; i < 8; i++) g.at(0, 0, 0, (i * TAU) / 8, () => g.box(0, -0.015, r / 2, 0.035, 0.03, r - 0.06))
    if (!gilt) g.use(M.iron, 0x8a7d70).lathe([[r + 0.001, -0.03], [r + 0.008, -0.03], [r + 0.008, 0.03], [r + 0.001, 0.03]], { seg: level ? 12 : 28 })
  }, { roll: PI / 2 })
})
/** Racing chariot, pole towards +Z, axle at the origin. */
export const chariot = (level, gilt = false) => (g) => {
  const r = 0.4
  for (const s of [-1, 1]) wheel(g, s * 0.62, r, r, level, gilt)
  g.use(...(gilt ? GILT : [M.timber, 0xb89c7c])).box(0, r - 0.03, 0, 1.3, 0.06, 0.06)
  g.box(0, r + 0.05, 0.04, 0.72, 0.05, 0.62, { bevel: 0.01 })
  g.tube([[0, r + 0.06, 0.2], [0, r + 0.1, 0.9], [0, 0.72, 1.9], [0, 0.95, 2.7]], 0.038, { seg: level ? 5 : 8, end: 0.028 })
  g.box(0, 0.92, 2.62, 1.5, 0.07, 0.09, { bevel: 0.02 })
  // breastwork of wicker and leather
  g.use(...(gilt ? GILT : [M.reed, 0xd8c4a2])).surf(level ? 6 : 14, 2, (u, v) => { const a = -PI * 0.62 + u * PI * 1.24; return [sin(a) * 0.36, r + 0.1 + v * (0.62 - 0.2 * Math.abs(sin(a / 1.3))), 0.02 + cos(a) * 0.34] })
  g.surf(level ? 6 : 14, 2, (u, v) => { const a = -PI * 0.62 + u * PI * 1.24; return [sin(a) * 0.345, r + 0.1 + v * (0.62 - 0.2 * Math.abs(sin(a / 1.3))), 0.02 + cos(a) * 0.325] }, { flip: true })
  g.use(...(gilt ? GILT : [M.timber, 0xa88a6a])).tube(Array.from({ length: 11 }, (_, i) => { const a = -PI * 0.62 + (i / 10) * PI * 1.24; return [sin(a) * 0.36, r + 0.72 - 0.2 * Math.abs(sin(a / 1.3)), 0.02 + cos(a) * 0.34] }), 0.02, { seg: 5 })
}
export function props(m) {
  m.proto('chariot', [{ far: 25, build: chariot(0) }, { far: 120, build: chariot(1) }], { shadow: 1, solid: 'box', solidScale: 0.7 })
  const heap = (n, h, w, seed, mat, tint) => (g) => {
    const r = random(seed), p = [r() * 6, r() * 6]
    g.use(mat, tint).surf(n, Math.max(3, n >> 1), (u, v) => {
      const a = u * TAU, q = (1 - v) * w * (1 + 0.16 * sin(a * 2 + p[0]) + 0.08 * sin(a * 5 + p[1])), y = h * Math.pow(v, 0.7) * (1 + 0.1 * sin(a * 3 + p[1]) * (1 - v)) + 0.02 * sin(a * 11 + v * 23) * (1 - v)
      return [q * sin(a), y, q * cos(a)]
    })
  }
  m.proto('hay', [{ far: 30, build: heap(26, 0.95, 1.15, 4, M.reed, 0xfff0c8) }, { far: 130, build: heap(10, 0.95, 1.15, 4, M.reed, 0xfff0c8) }], { shadow: 1, solid: 'cylinder', solidScale: 0.7 })
  m.proto('rubbish', [{ far: 30, build: heap(22, 0.4, 0.9, 9, M.rubble, 0xcdbfa8) }, { far: 130, build: heap(8, 0.4, 0.9, 9, M.rubble, 0xcdbfa8) }], { shadow: false })
  const planks = (g) => { const r = random(3); for (let i = 0; i < 9; i++) g.use(M.planks, vary(r, 0xe0cdb2, 0.15)).at((i % 3) * 0.3 - 0.3 + r() * 0.04, 0.07 * Math.floor(i / 3), r() * 0.3, r() * 0.05 - 0.02, () => g.box(0, 0, 0, 0.27, 0.06, 3.6 - r() * 0.5, { bevel: 0.006 })) }
  m.proto('planks', [{ far: 90, build: planks }], { shadow: 0, solid: 'box' })
  const jar = (level) => (g) => g.use(M.terracotta, 0xf0dcc8).lathe([[0.03, 0], [0.07, 0.05], [0.16, 0.22], [0.2, 0.42], [0.18, 0.56], [0.08, 0.66], [0.065, 0.76], [0.09, 0.8], [0.09, 0.84], [0.05, 0.83], [0.045, 0.7]], { seg: level ? 9 : 22 })
  m.proto('jar', [{ far: 16, build: (g) => { jar(0)(g); for (const s of [-1, 1]) g.tube([[s * 0.07, 0.78, 0], [s * 0.16, 0.78, 0], [s * 0.18, 0.68, 0], [s * 0.15, 0.56, 0]], 0.017, { seg: 5 }) } }, { far: 90, build: jar(1) }], { shadow: 1 })
  const bench = (g) => { g.use(M.planks, 0xcdb596).box(0, 0.42, 0, 1.8, 0.05, 0.34, { bevel: 0.01 }); for (const s of [-1, 1]) g.use(M.timber, 0xc4a98a).box(s * 0.75, 0, 0, 0.07, 0.42, 0.3, { bevel: 0.008 }) }
  m.proto('bench', [{ far: 80, build: bench }], { shadow: 0, solid: 'box' })
}
