// Calibration scene: one of everything in the kit, for checking lighting and materials.
import { M, materials } from '../kit/materials.js'
import { PI, TAU, cos, sin } from '../kit/geom.js'
export default function build(m) {
  m.part('floor', { solid: true }, (g) => {
    g.use(M.paving).box(0, -0.5, 0, 60, 0.6, 60)
    g.use(M.marblefloor).box(-12, 0.1, -10, 14, 0.1, 14, { bevel: 0.02 })
  })
  m.part('blocks', { solid: true }, (g) => {
    materials.forEach(({ id }, i) => {
      const x = -21 + (i % 22) * 2, z = 16 + Math.floor(i / 22) * 4
      g.use(id, id === M.flame ? 0xffa040 : 0xffffff).box(x, 0.1, z, 1.5, 1.5, 1.5, { bevel: 0.03 })
    })
    g.use(M.brick).at(8, 0.1, 0, 0, () => {
      g.wall(12, 0, 6, 0.8, [{ x: 3, y: 0, w: 1.8, h: 2.4, arch: 1 }, { x: 8, y: 1.5, w: 1.4, h: 2, arch: 1 }], { mats: { reveal: M.limestone, back: M.plaster } })
      g.use(M.marble).sweep([[0, 0], [0.12, 0.03], [0.12, 0.1], [0.28, 0.25], [0.28, 0.32], [0, 0.34]], [[0, 0], [12, 0]], { y: 5.6 })
    })
    g.use(M.bands).at(-12, 0.2, -10, 0, () => g.curvedWall(6, PI * 0.6, PI * 1.4, 0, 5, 0.7, [{ x: 6, y: 1.5, w: 1.2, h: 1.6, arch: 1 }, { x: 9.5, y: 1.5, w: 1.2, h: 1.6, arch: 1 }]))
    g.use(M.goldmosaic).dome(-12, 5.2, -10, 5.4, { a0: PI * 0.6, sweep: PI * 0.8, seg: 32 })
    g.use(M.lead).dome(-12, 5.2, -10, 6.1, { a0: PI * 0.6, sweep: PI * 0.8, seg: 32, outside: true })
    g.use(M.rooftile).tiles([4, 3, 12], [12, 3, 12], [12, 5, 8], [4, 5, 8], { relief: 2 })
    g.use(M.bronze).ball(0, 1.2, 4, 1.1, { seg: 40 })
    g.use(M.gilt).ball(3, 1.2, 4, 1.1, { seg: 40 })
    g.use(M.porphyry).ball(-3, 1.2, 4, 1.1, { seg: 40 })
    g.use(M.marble).stairs(-6, 0.1, -2, 3, 10, 0.17, 0.3)
  })
  m.proto('column', [
    { far: 25, build: (g) => g.use(M.verde).lathe([[0.42, 0], [0.42, 0.1], [0.36, 0.2], [0.33, 0.3], [0.3, 4], [0.36, 4.1]], { seg: 40 }).use(M.marble).box(0, 4.1, 0, 0.9, 0.5, 0.9, { bevel: 0.05 }) },
    { build: (g) => g.use(M.verde).cyl(0, 0, 0, 0.33, 4.1, { seg: 10 }).use(M.marble).box(0, 4.1, 0, 0.9, 0.5, 0.9) },
  ], { solid: 'cylinder' })
  for (let i = 0; i < 14; i++) m.instance('column', -20 + i * 3, 0.1, -18)
  m.stop('start', { title: 'Test', x: 0, y: 0.1, z: 12 })
}
