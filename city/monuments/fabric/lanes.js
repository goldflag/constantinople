// What stands and hangs along the walls of lanes and yards since people live and work there: handcart, stool and broom, bricks and mortar of a
// house under repair, a scaffold, fish on a rack, lean-to, buttress, vine, boxes for pigeons. Wall at z = 0, everything sticks out towards +Z.
//
// Known: pole scaffolds tied with rope and let into putlog holes; fish and squid dried on lines; dovecotes and vines on houses in the Book of
// the Eparch's century and in the laws on neighbours. Their forms here follow later village practice, and where they stand is made up.
import { M } from '../../kit/materials.js'
import { PI, abs, clamp, cos, floor, lerp, max, min, sin } from '../../kit/geom.js'
import * as F from './parts.js'
import { tuck } from './age.js'
const { BEAM, WOOD, beam, board, pot, pantiles } = F

export function lanes(add, { basket, amphora, barrel }) {
  const near = { shadow: [1, 1, false, false, false] } // small things need no shadow far away
  const wheel = (g, l, x, y, z, r) => g.at(x, y, z, 0, () => {
    const n = l ? 9 : 18
    g.use(M.timber, 0xb79f82)
    g.surf(n, 1, (u, v) => [r * cos(u * PI * 2), r * sin(u * PI * 2), 0.03 - 0.06 * v], { flip: true })
    if (!l) g.surf(n, 1, (u, v) => [r * 0.84 * cos(u * PI * 2), r * 0.84 * sin(u * PI * 2), 0.03 - 0.06 * v])
    for (const f of [0, 1]) g.surf(n, 1, (u, v) => [lerp(r * 0.84, r, v) * cos(u * PI * 2), lerp(r * 0.84, r, v) * sin(u * PI * 2), f ? 0.03 : -0.03], { flip: !!f })
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 4 + 0.2; beam(g, [-r * 0.88 * cos(a), -r * 0.88 * sin(a), 0], [r * 0.88 * cos(a), r * 0.88 * sin(a), 0], 0.035, 0.04, { ends: false }) }
    g.at(0, 0, -0.07, 0, () => g.cyl(0, 0, 0, 0.06, 0.14, { seg: l ? 5 : 9 }), { pitch: PI / 2 })
  })
  add('handcart', 24, 120, (g, l) => {
    // Two wheels, two shafts and a leg; stands along the wall
    wheel(g, l, 0.12, 0.33, 0.1, 0.33), wheel(g, l, 0.12, 0.33, 0.78, 0.33)
    g.use(M.timber, BEAM[1]), beam(g, [0.12, 0.33, 0.06], [0.12, 0.33, 0.82], 0.05, 0.05)
    F.decking(g, -0.6, 0.72, 0.17, 0.71, 0.47, 0.03, { level: l, along: 'x', w: 0.13, tint: WOOD[1] })
    g.use(M.timber, BEAM[0])
    for (const z of [0.15, 0.73]) {
      beam(g, [-1.15, 0.4, z], [0.76, 0.44, z], 0.05, 0.055), beam(g, [-0.5, 0.42, z], [-0.55, 0, z], 0.045, 0.045)
      for (const x of [-0.5, 0.05, 0.66]) l || beam(g, [x, 0.46, z], [x, 0.72, z + (z < 0.4 ? -0.03 : 0.03)], 0.03, 0.03)
      beam(g, [-0.55, 0.72, z + (z < 0.4 ? -0.03 : 0.03)], [0.7, 0.72, z + (z < 0.4 ? -0.03 : 0.03)], 0.03, 0.045)
    }
    g.at(0.42, 0.47, 0.44, () => F.sack(g, l, 0.42)), g.at(0.02, 0.47, 0.43, () => basket(g, l, 0.2, 0.2, 'onion'))
    if (!l) g.at(-0.36, 0.47, 0.44, 1, () => amphora(g, l, 0.46))
  }, [0.95, 0.4, 0.75, 0.44], near)
  add('stoop', 20, 90, (g, l) => {
    // Where somebody sat a moment ago: stool, broom, jug and a bowl, a basket of peas to shell
    const x = -0.32, z = 0.34
    g.use(M.planks, WOOD[0]).box(x, 0.4, z, 0.36, 0.04, 0.3, { bevel: l ? 0 : 0.012 })
    g.use(M.timber, BEAM[1])
    for (const a of [-1, 1]) for (const b of [-1, 1]) beam(g, [x + a * 0.17, -0.12, z + b * 0.14], [x + a * 0.12, 0.4, z + b * 0.1], 0.035, 0.035, { ends: false })
    // Broom of heather, upside up against the wall
    g.use(M.timber, 0xc9b28f), beam(g, [0.42, 0.3, 0.16], [0.5, 1.42, 0.035], 0.024, 0.024)
    if (l) g.use(M.reed, 0x9a825a).box(0.41, 0, 0.19, 0.22, 0.36, 0.08, { skip: 'bottom' })
    else {
      for (let i = 0; i < 26; i++) { const a = g.rand() - 0.5, b = g.rand() - 0.5; g.use(M.reed, 0xa98f63, 0.7 + g.rand() * 0.4), beam(g, [0.428 + a * 0.05, 0.4, 0.15 + b * 0.04], [0.405 + a * 0.3, 0.005, 0.2 + b * 0.14], 0.012, 0.012, { ends: false }) }
      g.use(M.reed, 0x7d6a48).cyl(0.425, 0.33, 0.152, 0.036, 0.03, { seg: 8 })
      g.at(-0.02, 0, 0.3, () => basket(g, l, 0.15, 0.15, 'lentils'))
      g.use(M.terracotta, 0xc98f6a).lathe([[0.05, 0], [0.12, 0.05], [0.125, 0.06], [0.11, 0.055], [0.04, 0.015], [0, 0.012]], { x: -0.62, z: 0.4, seg: 12, crease: 1 })
    }
    g.at(0.72, 0, 0.24, 0.6, () => amphora(g, l, 0.44, 0xc98f6a))
  }, [0.55, 0.2, 0.45, 0.32], near)
  add('bricks', 22, 100, (g, l) => {
    // Square Byzantine bricks, a foot and more wide and thin, stacked on edge and flat; reused ones thrown beside them
    if (l) return void g.use(M.terracotta, 0xb98468, 0.85).box(-0.15, 0, 0.27, 1.0, 0.5, 0.36, { skip: 'bottom back' })
    const tint = () => [0xc9906f, 0xb97f60, 0xd6a384, 0xc7a285][floor(g.rand() * 4)]
    for (let k = 0; k < 3; k++) for (let j = 0, n = [12, 10, 7][k]; j < n; j++) g.use(M.terracotta, tint(), 0.75 + g.rand() * 0.3).at(-0.48 + k * 0.36 + (g.rand() - 0.5) * 0.02, 0.002 + j * 0.043, 0.25 + (g.rand() - 0.5) * 0.03, (g.rand() - 0.5) * 0.12, () => g.box(0, 0, 0, 0.33, 0.038, 0.34, { skip: j < n - 1 ? 'top bottom' : 'bottom' }))
    for (let i = 0; i < 7; i++) g.use(M.terracotta, tint(), 0.75 + g.rand() * 0.3).at(0.62 + g.rand() * 0.3, 0.02 + (i > 4 ? 0.05 : 0), 0.16 + g.rand() * 0.45, g.rand() * 6, () => g.box(0, 0, 0, 0.2 + g.rand() * 0.13, 0.04, 0.2, { skip: 'bottom' }), { pitch: (g.rand() - 0.5) * 0.35, roll: (g.rand() - 0.5) * 0.35 })
  }, [0.62, 0.2, 0.5, 0.26], near)
  add('works', 24, 120, (g, l) => {
    // Repairs: sand, slaked lime in a trough, a hod, planks and a sieve
    const heap = (x, z, r, h, tint, id) => g.use(id, tint, 0.95).surf(l ? 8 : 16, l ? 2 : 4, (u, v) => { const a = u * PI * 2, q = r * (1 - v) * (1 + 0.1 * sin(a * 3 + r * 9) + 0.05 * sin(a * 7)); return [x + q * sin(a), h * (1 - (1 - v) ** 1.6) - 0.02 + (l ? 0 : 0.015 * sin(a * 5 + v * 9)), z + q * 0.75 * cos(a)] }, { uv: (u, v) => [u * r * 5, v * r] })
    heap(-0.75, 0.52, 0.62, 0.4, 0xe6d6b4, M.dirt), heap(0.22, 0.42, 0.32, 0.2, 0xf4efe6, M.plaster)
    g.use(M.planks, WOOD[0], 0.9)
    for (const s of [-1, 1]) g.box(0.95, 0, 0.4 + s * 0.2, 0.74, 0.2, 0.03), g.box(0.95 + s * 0.36, 0, 0.4, 0.03, 0.2, 0.38)
    g.use(M.plaster, 0xeae4d8, 0.95, 0.8).quad([0.6, 0.12, 0.59], [1.3, 0.12, 0.59], [1.3, 0.13, 0.21], [0.6, 0.13, 0.21])
    for (let i = 0; i < 4; i++) g.use(M.planks, WOOD[i], 0.8 + g.rand() * 0.25), beam(g, [-1.25 + i * 0.13, -0.02, 0.34 + i * 0.03], [-1.2 + i * 0.12, 2.3 + g.rand() * 0.5, 0.03], 0.17, 0.028)
    if (l) return
    g.use(M.timber, BEAM[0]), beam(g, [1.12, 0.1, 0.42], [0.8, 0.95, 0.07], 0.03, 0.03) // stirring pole
    // Splashes on the ground and a bucket
    for (let i = 0; i < 6; i++) { const x = 0.3 + g.rand() * 0.9, z = 0.75 + g.rand() * 0.25, r = 0.03 + g.rand() * 0.06; g.use(M.plaster, 0xe9e3d6, 0.9).shape(Array.from({ length: 7 }, (_, k) => [x + r * (0.7 + g.rand() * 0.5) * cos((k / 7) * 2 * PI), z + r * (0.7 + g.rand() * 0.5) * sin((k / 7) * 2 * PI)]).reverse(), [], (a, b) => [a, 0.006, b]) }
    g.use(M.planks, 0xa58f77, 0.9).lathe([[0.1, 0], [0.13, 0.24], [0.118, 0.24], [0.1, 0.1]], { x: -0.02, z: 0.86, seg: 10, crease: 0.9 }), g.use(M.plaster, 0xddd6c8).lathe([[0.115, 0.17], [0, 0.17]], { x: -0.02, z: 0.86, seg: 10 })
  }, [1.3, 0.4, 0.5, 0.45], near)
  add('scaffold', 26, 200, (g, l) => {
    // Poles tied with rope, putlogs let into the wall, two planks to stand on and a ladder
    const X = [-1.55, 0, 1.55], Z = 0.92
    g.use(M.timber, BEAM[2])
    for (const [i, x] of X.entries()) beam(g, [x, -0.8, Z + 0.03], [x + (i - 1) * 0.05, 4.3 + i * 0.22, Z - 0.07], 0.085, 0.085), beam(g, [x + 0.07, 1.98, -0.12], [x + 0.07, 2.0, Z + 0.22], 0.075, 0.075, { skip: '' }), l || beam(g, [x + 0.07, 3.82, -0.12], [x + 0.07, 3.85, Z + 0.2], 0.07, 0.07)
    beam(g, [-1.85, 1.9, Z + 0.07], [1.9, 1.93, Z + 0.06], 0.07, 0.07), beam(g, [-1.8, 2.92, Z + 0.05], [1.85, 2.88, Z + 0.04], 0.055, 0.055)
    if (!l) beam(g, [-1.6, 0.1, Z + 0.1], [0.05, 1.9, Z + 0.11], 0.05, 0.05)
    for (let i = 0; i < 3; i++) g.use(M.planks, WOOD[i], 0.85 + g.rand() * 0.2), beam(g, [-1.95 + g.rand() * 0.3, 2.055, 0.2 + i * 0.25], [1.75 + g.rand() * 0.3, 2.06, 0.2 + i * 0.25 + (g.rand() - 0.5) * 0.05], 0.22, 0.035)
    if (l) return
    g.use(M.reed, 0xc2ad82, 0.85)
    for (const x of X) for (const y of [1.93, 2.9]) for (let k = 0; k < 2; k++) g.surf(6, 1, (u, v) => [x + 0.066 * cos(u * PI * 2), y - 0.045 + k * 0.05 + v * 0.022 + 0.012 * sin(u * PI * 2), Z + 0.02 + 0.085 * sin(u * PI * 2)], { flip: true })
    g.at(0.6, 2.08, 0.42, () => (g.use(M.planks, 0xa58f77, 0.9).lathe([[0.1, 0], [0.13, 0.22], [0.118, 0.22], [0.1, 0.1]], { seg: 9, crease: 0.9 }), g.use(M.plaster, 0xddd6c8).lathe([[0.115, 0.17], [0, 0.17]], { seg: 9 })))
    for (let i = 0; i < 5; i++) g.use(M.terracotta, 0xc9906f, 0.8 + g.rand() * 0.2).box(-0.7, 2.08 + i * 0.043, 0.42, 0.3, 0.038, 0.3, { skip: 'bottom' })
  }, [1.75, 0.5, 2.1, 0.55], { shadow: [1, 1, 1, false, false] })
  add('drying', 22, 100, (g, l) => {
    // Split fish on cords between two trestles, salted and turned to the wind
    g.use(M.timber, BEAM[0])
    for (const s of [-1, 1]) beam(g, [s * 0.92, -0.5, 0.16], [s * 0.9, 1.66, 0.3], 0.05, 0.05, { ends: false }), beam(g, [s * 0.92, -0.5, 0.52], [s * 0.9, 1.66, 0.32], 0.05, 0.05, { ends: false })
    beam(g, [-1.02, 1.64, 0.31], [1.02, 1.62, 0.31], 0.045, 0.045), beam(g, [-0.98, 1.08, 0.4], [0.98, 1.08, 0.4], 0.035, 0.035)
    for (let j = 0; j < 2; j++) for (let i = 0; i < (l ? 6 : 13); i++) {
      if (g.rand() < 0.12) continue
      const n = l ? 6 : 13, x = -0.84 + ((i + 0.5) * 1.68) / n + (g.rand() - 0.5) * 0.03, y = [1.6, 1.06][j], z = [0.33, 0.42][j], h = 0.24 + g.rand() * 0.1, w = (l ? 0.06 : 0.027) + g.rand() * 0.012, a = (g.rand() - 0.5) * 1.6
      // Hung by the tail, the belly slit
      const p = [[-w * 0.9, 0.01], [-w * 0.14, -h * 0.14], [-w, -h * 0.48], [-w * 0.85, -h * 0.76], [0, -h], [w * 0.7, -h * 0.8], [w * 0.95, -h * 0.5], [w * 0.14, -h * 0.14], [w * 0.9, 0.01]]
      g.at(x, y, z, a, () => { for (const s of [0, 1]) { const q = p.map(([u, v]) => [u, v, 0.02 * sin(v * 9) * (s ? 1 : 1) + abs(u) * 0.35]); g.use(M.limestone, s ? 0xa39a8c : 0x7c7d7c, 0.7 + (i % 4) * 0.09).poly(s ? q : q.reverse()) } })
    }
    if (!l) g.at(0.2, 0, 0.36, () => basket(g, l, 0.2, 0.2, 0xa9a294))
  }, [1.0, 0.2, 1.6, 0.34], near)
  add('leanto', 26, 220, (g, l) => {
    // Roof on two posts against a wall, wood and jars kept dry under it
    const w = 2.5, d = 1.3, y0 = 1.82, y1 = 2.32
    g.use(M.timber, BEAM[1])
    for (const s of [-1, 1]) beam(g, [s * 1.12, -1, d - 0.1], [s * 1.1, y0 - 0.04, d - 0.12], 0.1, 0.1, { ends: false }), beam(g, [s * 1.12, y0 - 0.1, d - 0.12], [s * 1.12, y0 - 0.06, 0], 0.08, 0.09)
    beam(g, [-w / 2 - 0.1, y0 - 0.02, d - 0.12], [w / 2 + 0.1, y0 - 0.05, d - 0.12], 0.09, 0.1)
    beam(g, [-w / 2 - 0.05, y1 - 0.08, 0.04], [w / 2 + 0.05, y1 - 0.08, 0.04], 0.07, 0.12)
    if (!l) for (let i = 0; i < 5; i++) beam(g, [-1.05 + i * 0.52, y0 + 0.01, d + 0.1], [-1.05 + i * 0.52, y1 - 0.02, 0], 0.06, 0.07)
    pantiles(g, [-w / 2 - 0.12, y0 + 0.02, d + 0.16], [w / 2 + 0.12, y0 + 0.02, d + 0.16], [w / 2 + 0.12, y1 + 0.06, 0], [-w / 2 - 0.12, y1 + 0.06, 0], { level: l, top: true })
    // Boarded on one side, wood stacked at the back
    g.use(M.planks, WOOD[4], 0.8)
    if (l) g.box(-1.16, 0, 0.6, 0.04, 1.75, 1.1)
    else for (let i = 0; i < 6; i++) g.use(M.planks, WOOD[4], 0.7 + g.rand() * 0.3).box(-1.16, -0.05, 0.12 + i * 0.19, 0.025, 1.76 - i * 0.03 + g.rand() * 0.04, 0.178)
    if (l) return g.use(M.timber, 0xa9927b, 0.8).box(-0.45, 0, 0.28, 1.25, 0.95, 0.5, { skip: 'bottom back' }), tuck(g)
    for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) { const r = 0.05 + g.rand() * 0.02, x = -1.0 + i * 0.138 + (j % 2) * 0.05, y = r + j * 0.112, z = 0.52 + g.rand() * 0.06; g.use(M.timber, BEAM[floor(g.rand() * 4)], 0.7 + g.rand() * 0.45); g.at(x, y, z - 0.45, 0, () => (g.surf(5, 1, (u, v) => [r * cos(u * PI * 2), r * sin(u * PI * 2), v * 0.45], { flip: false }), g.poly([0, 1, 2, 3, 4].map((k) => [r * cos((k / 5) * PI * 2), r * sin((k / 5) * PI * 2), 0.45])))) }
    g.at(0.62, 0, 0.42, 0.7, () => amphora(g, l, 0.64)), g.at(0.92, 0, 0.36, 2, () => amphora(g, l, 0.58)), g.at(0.76, 0, 0.86, () => basket(g, l, 0.24, 0.3))
    tuck(g)
  }, [1.25, 0.6, 1.8, 0.62], { shadow: [1, 1, 1, false, false] })
  add('buttress', 28, 320, (g, l) => {
    // Shored up after an earthquake: rough masonry, wide at the foot, with a sloping top
    const w = 0.52, n = l ? 1 : 5, m = l ? 1 : 3, prof = [[0.95, -1.6], [0.82, 0], [0.62, 1.5], [0.46, 2.7]], top = 3.25
    const z = (y) => { for (let i = 0; i + 1 < prof.length; i++) if (y <= prof[i + 1][1]) return lerp(prof[i][0], prof[i + 1][0], (y - prof[i][1]) / (prof[i + 1][1] - prof[i][1])); return prof.at(-1)[0] }
    const e = (a, y) => (l ? 0 : 0.022 * sin(a * 7 + y * 4.1) + 0.014 * sin(a * 13 - y * 7.3)), half = (y) => w * (1 + 0.12 * clamp(1 - y / 2.7, 0, 1.4))
    const y = (v) => lerp(-1.6, 2.7, v)
    g.use(M.rubble, 0xeee2d0)
    g.surf(m, n * 2, (u, v) => [lerp(-1, 1, u) * half(y(v)) + (l ? 0 : e(2, y(v)) * (abs(u - 0.5) * 2)), y(v), z(y(v)) + e(u, y(v))], { uv: (u, v) => [u * w * 2, y(v)] })
    for (const s of [-1, 1]) g.surf(m, n * 2, (u, v) => { const q = s > 0 ? 1 - u : u; return [s * half(y(v)) + (l ? 0 : s * e(2, y(v)) * s), y(v), z(y(v)) * q + (q > 0.99 ? e(s > 0 ? 1 : 0, y(v)) : 0)] }, { uv: (u, v) => [u * 0.7, y(v)] })
    g.use(M.rubble, 0xdccfbc, 0.95).quad([-w, 2.7, 0.5], [w, 2.7, 0.5], [w, top, 0], [-w, top, 0])
    g.use(M.rubble, 0xe2d6c4).tri([w, 2.7, 0.46], [w, 2.7, 0], [w, top - 0.02, 0]).tri([-w, 2.7, 0], [-w, 2.7, 0.46], [-w, top - 0.02, 0])
    tuck(g, 0.14)
  }, [0.56, 0.42, 3, 0.42], { shadow: [1, 1, 2, false, false] })
  add('vine', 24, 150, (g, l) => {
    // An old vine tied to pegs: one trunk, arms along the wall, leaves in tiers
    const arm = [[0.05, -0.1], [-0.04, 0.5], [0.06, 1.1], [-0.03, 1.55], [0.02, 1.95]], R = g.rand
    g.use(M.timber, 0x9a8468, 0.8)
    g.tube(arm.map(([x, y], i) => [x, y, 0.09 + 0.03 * sin(i * 2)]), 0.035, { seg: l ? 3 : 6, end: 0.022 })
    const arms = [[-1.5, 1.95, 1.35], [1.55, 2.1, 1.3], [-1.35, 2.62, 1.9], [1.45, 2.74, 1.9]]
    for (const [x, y, from] of arms) g.tube([[0.01, from, 0.08], [x * 0.2, lerp(from, y, 0.75), 0.1], [x * 0.55, y + 0.03, 0.07], [x, y - 0.03, 0.08]], 0.017, { seg: l ? 3 : 4, end: 0.007 })
    const leaf = (x, y, z, s, a, k) => {
      // Five points round a stalk, bent like a shallow roof; hangs with its tip down
      const c = cos(a), q = sin(a), tilt = 0.25 + R() * 0.5, N = [q * 0.3, 0.45, 0.85], tint = [0x71904a, 0x86a052, 0x5f7f42, 0xa3a458][floor(R() * 3.3)]
      g.use(M.limestone, tint, k * (0.75 + R() * 0.35), 0.5 + 0.5 * k)
      const P = (l ? [[0, 0], [-0.3, 0.5], [-0.75, 0.05], [0, -0.85], [0.75, 0.05], [0.3, 0.5]] : [[0, 0], [-0.1, 0.22], [-0.42, 0.5], [-0.78, 0.12], [-0.52, -0.08], [-0.55, -0.5], [-0.2, -0.42], [0, -0.9], [0.2, -0.42], [0.55, -0.5], [0.52, -0.08], [0.78, 0.12], [0.42, 0.5], [0.1, 0.22]]).map(([u, v]) => g.vertex([x + (u * c - v * q * 0.3) * s, y + (v * c + u * q * 0.3) * s, z + (0.12 - v * tilt - abs(u) * 0.3) * s], N, u * 0.1, v * 0.1))
      for (let i = 1; i + 1 < P.length; i++) g.face(P[0], P[i], P[i + 1])
    }
    const n = l ? 60 : 210
    for (let i = 0; i < n; i++) {
      const [X, Y, from] = arms[i % 4], t = 0.12 + 0.95 * R() ** 0.8, x = X * min(1.05, t) + (R() - 0.5) * 0.2, y = lerp(from, Y, min(1, t * 1.9)) + 0.12 - R() ** 1.3 * 0.6, d = R()
      leaf(x, y, 0.05 + d * 0.22, (l ? 0.2 : 0.098) * (0.7 + R() * 0.6), (R() - 0.5) * 1.9, 0.5 + 0.5 * d)
    }
    if (!l) for (let i = 0; i < 6; i++) { const [X, Y] = arms[i % 4], x = X * (0.3 + R() * 0.6), y = Y - 0.28 - R() * 0.2; for (let k = 0; k < 9; k++) F.fruit(g, M.limestone, x + (R() - 0.5) * 0.05 * (1 - k / 11), y - k * 0.014, 0.13 + (R() - 0.5) * 0.045 * (1 - k / 11), 0.0115, i % 2 ? 0x4d3a52 : 0x93a05a) }
  }, null, near)
  add('pigeons', 24, 130, (g, l) => {
    // Boxes for pigeons on two brackets, white with droppings. y = 0 is the board they land on.
    const w = 1.5, h = 0.62
    g.use(M.planks, WOOD[2]).box(0, -0.04, 0.22, w + 0.1, 0.035, 0.42)
    g.use(M.timber, BEAM[1])
    for (const s of [-1, 1]) beam(g, [s * 0.55, -0.06, 0.36], [s * 0.55, -0.42, 0.01], 0.05, 0.05)
    if (l) g.use(M.planks, WOOD[4]).box(0, 0, 0.13, w, h, 0.26, { skip: 'back bottom' }), F.inside(g).quad([-w / 2 + 0.1, 0.1, 0.265], [w / 2 - 0.1, 0.1, 0.265], [w / 2 - 0.1, 0.24, 0.265], [-w / 2 + 0.1, 0.24, 0.265])
    else {
      const o = []
      for (const y of [0.035, 0.335]) for (let i = 0; i < 4; i++) o.push({ x: 0.2 + i * 0.367, y, w: 0.15, h: 0.13, arch: 1, deep: 0.12 })
      g.at(-w / 2, 0, 0.27, () => F.facade(g, 0, w, 0, h, o, { mat: M.planks, tint: WOOD[4] }))
      for (const s of [-1, 1]) g.use(M.planks, WOOD[4], 0.85).box(s * (w / 2 - 0.012), 0, 0.13, 0.024, h, 0.26, { skip: 'back bottom front' })
      g.use(M.planks, WOOD[2], 0.9), beam(g, [-w / 2, 0.32, 0.31], [w / 2, 0.32, 0.31], 0.07, 0.022)
      for (let i = 0; i < 9; i++) { const x = (g.rand() - 0.5) * w * 0.9, y = g.rand() < 0.5 ? 0 : 0.3, L = 0.08 + g.rand() * 0.14, k = 0.006 + g.rand() * 0.009; g.use(M.plaster, 0xe2ddd0, 0.9).quad([x - k * 0.3, y - L * 0.35, 0.2745 + (y ? 0 : 0.1575)], [x + k * 0.3, y - L * 0.35, 0.2745 + (y ? 0 : 0.1575)], [x + k, y + 0.03, 0.2745 + (y ? 0 : 0.1575)], [x - k, y + 0.03, 0.2745 + (y ? 0 : 0.1575)]) }
    }
    pantiles(g, [-w / 2 - 0.08, h, 0.42], [w / 2 + 0.08, h, 0.42], [w / 2 + 0.08, h + 0.16, 0], [-w / 2 - 0.08, h + 0.16, 0], { level: l ? 2 : 0, pitch: 0.2, course: 0.24 })
    tuck(g, 0.08, 0.03)
  }, null, near)
}
