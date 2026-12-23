// What nearly five hundred years have done to St Polyeuktos, and the ground round it. That the church was old and in use about 1000 is known; every single
// repair, prop, heap and grave here is conjecture. The masons' tools follow Byzantine pictures of building sites.
import { PI, cos, lerp, random, sin } from '../../kit/geom.js'
import * as L from '../churches/lib.js'
import * as Fit from '../churches/fittings.js'
import * as Yard from '../churches/yard.js'
import { basket } from '../fabric/props.js'
import { IN } from './dims.js'
const { M, put } = L

/** Scaffold of poles lashed together, two decks, against a wall at z = 0; w wide. */
const scaffold = (m) => L.piece(m, 'poly-scaffold', { interior: true, far: 45, plain: 90 }, (g) => {
  const seg = g.level ? 4 : 7, tone = () => g.use(M.timber, L.shadeOf(0xd2b48c, 0.85 + 0.25 * g.rand()))
  for (const x of [-1.8, 0.05, 1.8]) for (const z of [0.22, 1.35]) { tone().tube([[x, 0, z], [x + 0.05, 2.2, z + 0.02], [x - 0.02, 4.5 + 0.3 * g.rand(), z]], 0.055, { seg }) }
  for (const y of [1.72, 3.42]) { for (const z of [0.29, 1.42]) tone().tube([[-2.15, y, z], [2.2, y + 0.03, z]], 0.045, { seg }); for (const x of [-1.74, 0.11, 1.86]) tone().tube([[x, y + 0.08, 0.08], [x, y + 0.08, 1.62]], 0.04, { seg }); for (let i = 0; i < 4; i++) g.use(M.planks, L.shadeOf(0xb79a78, 0.85 + 0.2 * g.rand())).box(0.04 * (i % 2), y + 0.13, 0.32 + i * 0.29, 4.1 - 0.2 * g.rand(), 0.045, 0.27, { bevel: 0 }) }
  tone().tube([[-1.8, 0.1, 1.42], [0.05, 3.4, 1.42]], 0.04, { seg })
  if (g.level) return
  for (const x of [-1.8, 0.05, 1.8]) for (const z of [0.22, 1.35]) for (const y of [1.72, 3.42]) g.use(M.cloth, 0xa8895c).lathe([[0.075, -0.07], [0.085, 0], [0.075, 0.07]], { x: x + 0.03, y, z, seg: 8 })
  // Ladder.
  for (const s of [-0.2, 0.2]) g.use(M.timber, 0xc9a77c).tube([[2.45 + s, 0, 1.7], [2.45 + s, 3.9, 0.75]], 0.032, { seg: 6 })
  for (let i = 1; i < 13; i++) g.use(M.timber, 0xb8946a).tube([[2.25, i * 0.3, 1.7 - i * 0.0731], [2.65, i * 0.3, 1.7 - i * 0.0731]], 0.018, { seg: 5 })
})
/** Tub of lime, trowels, board, baskets of gold tesserae saved from the vault, sand. */
const lime = (m) => L.piece(m, 'poly-lime', { interior: true, far: 30, plain: 60 }, (g) => {
  g.use(M.planks, 0xb39271).lathe([[0.36, 0], [0.42, 0.34], [0.39, 0.34], [0.36, 0.24]], { seg: g.level ? 8 : 16, crease: 0.3 }); g.use(M.plaster, 0xf4f0e6).lathe([[0.37, 0.25], [0.15, 0.28], [0, 0.27]], { seg: g.level ? 8 : 16 })
  g.use(M.dirt, 0xe8d6b2).lathe([[0.62, 0], [0.34, 0.2], [0.08, 0.31], [0, 0.32]], { x: 1.15, z: 0.15, seg: g.level ? 7 : 14 })
  if (g.level) return
  g.use(M.planks, 0xa58662).box(0.45, 0, 0.75, 0.75, 0.03, 0.5, { bevel: 0.005 }); g.use(M.plaster, 0xefeade).lathe([[0.17, 0.03], [0.1, 0.08], [0, 0.09]], { x: 0.42, z: 0.72, seg: 10 })
  g.use(M.iron, 0xb0aca4).box(0.7, 0.045, 0.8, 0.13, 0.008, 0.09, { bevel: 0 }); g.use(M.timber, 0xb08860).tube([[0.77, 0.06, 0.8], [0.9, 0.08, 0.83]], 0.014, { seg: 5 })
  for (const [x, z] of [[-0.55, 0.65], [-0.2, 0.95]]) g.at(x, 0, z, x * 7, () => basket(g, 0, 0.19, 0.2, 0xb9924a))
  const r = random(9)
  for (const [x, z] of [[-0.55, 0.65], [-0.2, 0.95]]) for (let i = 0; i < 40; i++) { const a = r() * 6.28, q = 0.15 * Math.sqrt(r()); g.use(i % 3 ? M.gilt : M.window, i % 3 ? 0xf0d9a0 : [0x3f6b8c, 0x7a2f3a][i % 2]).box(x + q * cos(a), 0.17 + 0.02 * r(), z + q * sin(a), 0.017, 0.012, 0.017, { bevel: 0 }) }
})
/** Slabs of facing that came off the wall, stacked on edge and leaning at z = 0. */
const slabs = (m) => L.piece(m, 'poly-slabs', { interior: true, far: 45, plain: 90 }, (g) => {
  const mats = [M.proconnesian, M.verde, M.proconnesian, M.rosso, M.proconnesian]
  mats.forEach((mat, i) => g.use(mat, 0xf0ebe0).at(0.1 * (i % 2) - 0.05 * i, 0, 0.36 + i * 0.075, 0.02 * (i % 3), () => g.box(0, 0, 0, 0.95 - 0.09 * (i % 3), 1.5 - 0.13 * ((i * 2) % 5), 0.032, { bevel: g.level ? 0 : 0.004 }), { pitch: -0.2 }))
  g.use(M.proconnesian, 0xe6dfd2).at(0.85, 0.02, 0.7, 0.5, () => g.box(0, 0, 0, 0.6, 0.03, 0.42, { bevel: 0.004 })).at(1.0, 0.052, 0.62, 1.2, () => g.box(0, 0, 0, 0.45, 0.03, 0.36, { bevel: 0.004 }))
})

/** Inside: patches in floor and facing, one bay of the north aisle under repair, a propped arch. Frame of the church floor. */
export function repairs(f) {
  f.part('age', { interior: true, far: 90 }, (g) => {
    const solid = g.solid, r = random(41)
    g.solid = false
    // Lost slabs of the aisle floors made good with brick, set by eye.
    for (const [x, z, nx, nz] of [[21.4, 8.6, 5, 4], [22.6, -11.2, 4, 6], [-21.2, 3.4, 6, 4], [-22.5, -17.6, 4, 5], [16.8, 12.4, 4, 3], [-16.6, -6.8, 3, 5], [-12.6, 20.6, 7, 3], [14.2, 21.2, 4, 4]]) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (r() > 0.05) g.use(M.terracotta, L.shadeOf(0xd8b49a, 0.62 + 0.4 * r())).at(x + (i - nx / 2) * 0.31, 0.006 + 0.004 * r(), z + (j - nz / 2) * 0.31 + (i % 2) * 0.03, 0.03 * (r() - 0.5), () => g.box(0, 0, 0, 0.295, 0.012, 0.295, { bevel: 0 }))
    // Fields of the wall facing where the marble is gone: rough mortar with the marks of the clamps.
    for (const [s, z, y, w, h] of [[-1, -4.7, 0.34, 1.7, 1.1], [-1, 9.2, 0.34, 0.95, 1.2], [1, 13.1, 0.34, 1.0, 1.05], [1, -16.0, 0.34, 1.9, 1.2]]) g.at(s * (IN - 0.045), 0, z, (-s * PI) / 2, () => {
      g.use(M.plasterWorn, 0xcfc0a6).quad([-w / 2, y, 0], [w / 2, y, 0], [w / 2, y + h, 0], [-w / 2, y + h, 0])
      for (let i = 0; i < 5; i++) g.use(M.iron, 0x8c6f58).box(-w / 2 + 0.15 + (i * (w - 0.3)) / 4, y + 0.15 + (i % 2) * (h - 0.35), 0.01, 0.05, 0.02, 0.05, { bevel: 0 })
    })
    g.solid = solid
    g.at(-IN + 0.05, 0, -4.7, PI / 2, () => { put(f, g, scaffold(f), 0, 0, 0.02); put(f, g, lime(f), -0.6, 0, 2.05); put(f, g, slabs(f), 3.6, 0, 0.02) })
    put(f, g, slabs(f), IN - 0.05, 0, -19.2, -PI / 2)
  })
}

/** The ground at the foot of the platform. */
export function ground(m) {
  const E = -0.12, X = 26
  const lvl = (x) => (x < 0 ? -0.08 : -0.11)
  m.part('foot', { far: 200 }, (g) => {
    const q = (n, x, z, a = 0) => put(m, g, n, x, E, z, a), s0 = { mat: M.gravel, tint: 0xcfc2a8 }
    for (const s of [-1, 1]) Yard.path(g, [[s * 28.4, 60], [s * 28.4, -24]], 1.6, lvl, { ...s0, seed: 6 + s })
    // Old blocks kept for mending: cornices, drums of columns, a broken pier.
    const r = random(23)
    for (let i = 0; i < 12; i++) { const row = i < 7 ? 0 : i < 11 ? 1 : 2, k = row ? (row === 1 ? i - 7 : 1.5) : i; g.collidable(() => g.use([M.marble, M.limestone, M.proconnesian][i % 3], L.shadeOf(0xe0d6c4, 0.88 + 0.16 * r())).at(27.1 + 0.2 * (r() - 0.5) + row * 0.08, E + row * 0.46, -8.6 + k * 1.06 + row * 0.5, 0.12 * (r() - 0.5), () => g.box(0, 0, 0, 0.72 + 0.18 * r(), 0.45, 0.94, { bevel: g.level ? 0 : 0.02 }))) }
    for (const [x, z, a, l] of [[27.3, 0.4, 1.5, 1.7], [27.5, 2.6, 1.62, 1.2]]) g.collidable(() => g.use(M.proconnesian, 0xdcd4c4).at(x, E + 0.27, z, a, () => g.lathe([[0, 0], [0.27, 0], [0.28, l], [0, l]], { seg: g.level ? 8 : 16, crease: 0.4 }), { pitch: PI / 2 }))
    Yard.shed(m, g, X + 0.04, E, -15.6, PI / 2, { w: 6.2 }); q(Yard.firewood(m), X + 0.6, -14.2, PI / 2); q(Yard.firewood(m), X + 0.6, -16.4, PI / 2); q(Yard.tools(m), X + 0.12, -18, PI / 2)
    q(Fit.jars(m), -X - 0.55, 14.2, -PI / 2); q(Yard.trough(m), -27.0, 6.4, PI / 2); q(Yard.line(m), -28.0, -23.5, 0.3)
    for (const z of [24.8, 36, 47]) for (const s of [-1, 1]) q(Fit.wallBench(m, z > 30 ? 2.4 : 1.8), s * (X + 0.16), z, (s * PI) / 2)
    const rows = []
    for (let i = 0; i < 8; i++) if (i % 5 !== 3) rows.push([lerp(-20, -10.5, (i % 4) / 3) + (i > 3 ? 31 : 0), -31.4 - 0.4 * sin(i * 3), [0, 1, 2, 1, 0, 1, 1, 0][i], [1, 0, -1, 1, 0, 1, 0, 1][i], 0.07 * sin(i * 5)])
    Yard.graves(m, g, rows, E)
  })
}
