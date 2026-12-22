// Fittings of the silk workshop: looms, dye vats, drying lines. Shapes after later drawlooms and the dyers' vats of papyri: conjecture.
import { M } from '../../kit/materials.js'
import { PI, random, sin } from '../../kit/geom.js'
import { vary } from './stone.js'

const PURPLE = 0x5c2148, SILKS = [PURPLE, 0x8c2433, 0xa87a34, 0x365468, 0x4d6238]
function loom(level, silk) {
  return (g) => {
    const r = random(silk), post = (x, z, h) => g.box(x, 0, z, 0.13, h, 0.13, { bevel: level ? 0 : 0.012, skip: 'bottom' })
    g.use(M.timber, vary(r, 0xc8ab88))
    for (const x of [-0.95, 0.95]) { post(x, -1.1, 2.3), post(x, 1.1, 1.15), post(x, 0.15, 3.1); g.box(x, 0.98, 0, 0.12, 0.12, 2.3).box(x, 2.18, -0.48, 0.1, 0.1, 1.3).box(x, 0.18, 0, 0.1, 0.1, 2.2) }
    for (const [y, z] of [[3.0, 0.15], [2.2, -1.1], [0.18, -1.1], [0.22, 1.1]]) g.box(0, y, z, 2.0, 0.11, 0.11)
    // warp beam, cloth beam
    const roll = (y, z, q, mat, tint, w = 1.6) => g.at(0, y, z, 0, () => g.use(mat, tint).lathe([[0.001, -w / 2], [q, -w / 2], [q, w / 2], [0.001, w / 2]], { seg: level ? 8 : 18 }), { roll: PI / 2 })
    roll(1.18, -1.1, 0.13, M.cloth, 0xeadfc6), roll(1.0, 1.02, 0.11, M.cloth, SILKS[silk])
    const span = (z0, y0, z1, y1, tint, w = 1.55) => { g.use(M.cloth, tint).quad([-w / 2, y0, z0], [w / 2, y0, z0], [w / 2, y1, z1], [-w / 2, y1, z1]).quad([w / 2, y0, z0], [-w / 2, y0, z0], [-w / 2, y1, z1], [w / 2, y1, z1]) }
    span(1.0, 1.11, 0.5, 1.12, SILKS[silk]), span(0.5, 1.12, -1.1, 1.3, 0xeee4cc)
    if (level) return
    // heddles and the cords of the drawloom
    g.use(M.timber, 0xb89a78)
    for (const [z, y] of [[0.05, 0], [0.17, 0.05], [0.29, -0.03]]) { g.box(0, 1.42 + y, z, 1.7, 0.04, 0.03).box(0, 0.92 + y, z, 1.7, 0.04, 0.03); g.use(M.reed, 0xe4d6b8); for (let i = 0; i < 26; i++) g.box(-0.76 + i * 0.061, 0.95 + y, z, 0.006, 0.48, 0.006); g.use(M.timber, 0xb89a78) }
    g.use(M.reed, 0xdccfae)
    for (let i = 0; i < 16; i++) g.box(-0.72 + i * 0.096, 1.46, 0.17, 0.008, 1.55, 0.008)
    g.use(M.timber, 0xc0a280).box(0, 1.14, 0.46, 1.75, 0.1, 0.05, { bevel: 0.01 })
    g.box(0, 0.48, 1.55, 1.5, 0.06, 0.3, { bevel: 0.01 })
    for (const x of [-0.6, 0.6]) g.box(x, 0, 1.55, 0.07, 0.48, 0.26)
    // bobbins in a basket
    g.use(M.reed, 0xd8c39a).lathe([[0.001, 0.02], [0.17, 0.02], [0.2, 0.2], [0.18, 0.2], [0.16, 0.05]], { x: 0.75, z: 1.75, seg: 14 })
    for (let i = 0; i < 5; i++) g.use(M.cloth, SILKS[(silk + i) % 5]).ball(0.75 + 0.07 * sin(i * 2.3), 0.17, 1.75 + 0.07 * sin(i * 1.3 + 1), 0.05, { seg: 8 })
  }
}
const vat = (level, dye) => (g) => {
  const s = level ? 14 : 32
  g.use(M.brick, 0xe0ccba).lathe([[0.98, 0], [0.98, 0.72], [0.93, 0.78], [0.72, 0.78]], { seg: s })
  g.use(M.bronze, 0xc79f6c).lathe([[0.72, 0.78], [0.78, 0.86], [0.76, 0.9], [0.7, 0.86], [0.66, 0.62]], { seg: s })
  g.use(M.porphyry, dye).lathe([[0.7, 0.72], [0, 0.72]], { seg: s })
  g.use(M.dirt, 0x1c1613).box(0, 0.02, 0.94, 0.42, 0.34, 0.1)
}
function line(level) {
  return (g) => {
    g.use(M.timber, 0xb89c7c)
    for (const x of [-2, 2]) g.box(x, 0, 0, 0.1, 2.5, 0.1, { bevel: 0.01 }).box(x, 0, 0, 0.1, 0.08, 0.9)
    g.box(0, 2.42, 0, 4.3, 0.08, 0.08)
    const w = [0.95, 0.6, 1.1, 0.8]
    let x = -1.85
    w.forEach((a, i) => {
      const c = [PURPLE, 0x8c2433, 0x6a2a52, 0xb48a3e][i], L = [1.7, 1.35, 1.9, 1.5][i], x0 = x
      for (const s of [-1, 1]) for (const flip of [false, true]) g.use(M.cloth, c).surf(level ? 6 : 18, level ? 2 : 6, (u, v) => [x0 + u * a + 0.012 * sin(v * 5 + u * 9), 2.51 - v * L, s * (0.05 + 0.03 * v + 0.03 * sin(u * 16 + s) * v)], { flip })
      x += a + 0.13
    })
  }
}
export function workshop(m) {
  for (let i = 0; i < 3; i++) m.proto('loom' + i, [{ far: 18, build: loom(0, i) }, { far: 90, build: loom(1, i) }], { shadow: 1, interior: true, solid: 'box', solidScale: 0.95 })
  m.proto('vat', [{ far: 25, build: vat(0, 0x7a2a5c) }, { far: 90, build: vat(1, 0x7a2a5c) }], { shadow: 1, interior: true, solid: 'cylinder' })
  m.proto('vat-red', [{ far: 25, build: vat(0, 0xa02c34) }, { far: 90, build: vat(1, 0xa02c34) }], { shadow: 1, interior: true, solid: 'cylinder' })
  m.proto('drying', [{ far: 25, build: line(0) }, { far: 90, build: line(1) }], { shadow: 1, interior: true, solid: 'box' })
  const r = random(9)
  let k = 0
  for (const z of [-17.6, -14.2, -10.8]) for (const s of [-1, 1]) m.instance('loom' + (k++ % 3), s * 3.6, 0, z, s > 0 ? -PI / 2 + 0.03 * r() : PI / 2 - 0.03 * r())
  for (const [x, z] of [[-4.9, 9.4], [-4.9, 14.6], [-4.9, 17.2]]) m.instance('vat', x, 0, z, PI / 2)
  m.instance('vat-red', 5.2, 0, 9.6, -PI / 2).instance('vat-red', 5.2, 0, 12.2, -PI / 2)
  m.instance('drying', 3.9, 0, 15.2, 0.05).instance('drying', 4.0, 0, 17.6, -0.04).instance('drying', -4.6, 0, 19.2, 0)
}
