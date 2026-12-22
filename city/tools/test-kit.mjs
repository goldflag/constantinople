// Winding, normals and collider checks for every primitive. Closed shapes must have the expected positive volume.
import { Geom, PI } from '../kit/geom.js'
import { M } from '../kit/materials.js'
let bad = 0
const check = (name, ok, info = '') => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name, info) }
const volume = (b) => {
  let v = 0
  for (let i = 0; i < b.idx.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => b.idx[i + k] * 3).map((j) => [b.pos[j], b.pos[j + 1], b.pos[j + 2]])
    v += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6
  }
  return v
}
// Share of triangles whose winding agrees with their vertex normals.
const agree = (b) => {
  let good = 0, all = 0
  for (let i = 0; i < b.idx.length; i += 3) {
    const t = [0, 1, 2].map((k) => b.idx[i + k] * 3), [p, q, r] = t.map((j) => [b.pos[j], b.pos[j + 1], b.pos[j + 2]])
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    if (Math.hypot(...n) < 1e-9) continue
    all++
    if (t.reduce((s, j) => s + n[0] * b.nor[j] + n[1] * b.nor[j + 1] + n[2] * b.nor[j + 2], 0) > 0) good++
  }
  return good / all
}
const make = (fn) => { const g = new Geom(3); g.use(M.marble); fn(g); return g }
const closed = (name, want, fn, tol = 0.03) => {
  const g = make(fn), v = volume(g.b)
  check(name, Math.abs(v - want) <= Math.abs(want) * tol && agree(g.b) > 0.99, `volume ${v.toFixed(3)} want ${want.toFixed(3)}, normals ${(agree(g.b) * 100).toFixed(0)}%`)
}
closed('box', 24, (g) => g.box(1, 2, 3, 2, 3, 4))
closed('box bevel', 24, (g) => g.box(1, 2, 3, 2, 3, 4, { bevel: 0.05 }))
closed('box turned', 24, (g) => g.at(3, 1, 2, 0.7, () => g.box(1, 2, 3, 2, 3, 4), { pitch: 0.3, roll: 0.2 }))
closed('box mirrored', 24, (g) => g.at(3, 1, 2, 0.7, () => g.box(1, 2, 3, 2, 3, 4), { scale: [-1, 1, 1] }))
const L = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]]
closed('prism L', 12, (g) => g.prism(L, 0, 2, { bottom: true }))
closed('prism reversed', 12, (g) => g.prism([...L].reverse(), 0, 2, { bottom: true }))
closed('prism hole', 2 * (16 - 4), (g) => g.prism([[0, 0], [4, 0], [4, 4], [0, 4]], 0, 2, { bottom: true, holes: [[[1, 1], [3, 1], [3, 3], [1, 3]]] }))
closed('lathe cylinder', PI * 4 * 3, (g) => g.cyl(0, 0, 0, 2, 3, { seg: 48 }))
closed('ball', (4 / 3) * PI * 8, (g) => g.ball(1, 1, 1, 2, { seg: 48 }))
closed('tube', PI * 0.25 * 5, (g) => g.tube([[0, 0, 0], [3, 4, 0]], 0.5, { seg: 32 }), 0.05)
closed('sweep bar', 0.5 * 4, (g) => g.sweep([[0, 0], [1, 0], [1, 0.5], [0, 0.5], [0, 0]], [[0, 0], [4, 0]]))
closed('sweep bar flip', 0.5 * 4, (g) => g.sweep([[0, 0], [1, 0], [1, 0.5], [0, 0.5], [0, 0]], [[0, 0], [4, 0]], { flip: true }))
closed('wall plain', 6 * 3 * 0.5, (g) => g.wall(6, 0, 3, 0.5) && g.quad([0, 0, -0.5], [6, 0, -0.5], [6, 0, 0], [0, 0, 0]))
closed('wall window', (18 - 1.2 - PI * 0.125) * 0.5, (g) => g.wall(6, 0, 3, 0.5, [{ x: 3, y: 1, w: 1, h: 1.2, arch: 1 }], { seg: 32 }) && g.quad([0, 0, -0.5], [6, 0, -0.5], [6, 0, 0], [0, 0, 0]))
closed('prismY', 3 * 0.4, (g) => g.prismY([[0, 0], [3, 0], [3, 1], [0, 1]], 0.4))
closed('prismY reversed', 3 * 0.4, (g) => g.prismY([[0, 1], [3, 1], [3, 0], [0, 0]], 0.4))
const dir = (name, fn, want) => {
  const g = make(fn), b = g.b
  let s = 0
  for (let i = 0; i < b.nor.length; i += 3) s += b.nor[i] * want(b.pos.slice(i, i + 3))[0] + b.nor[i + 1] * want(b.pos.slice(i, i + 3))[1] + b.nor[i + 2] * want(b.pos.slice(i, i + 3))[2]
  check(name, s > 0 && agree(b) > 0.98, `facing ${(s / (b.nor.length / 3)).toFixed(2)}, normals ${(agree(b) * 100).toFixed(0)}%`)
}
const toAxis = ([x, y, z]) => [-x, -y, -z]
dir('dome inside', (g) => g.dome(0, 0, 0, 5), toAxis)
dir('dome outside', (g) => g.dome(0, 0, 0, 5, { outside: true }), (p) => p)
dir('barrel', (g) => g.barrel(0, 0, 0, 3, 8), ([x, y]) => [-x, -y, 0])
dir('groin', (g) => g.groin(0, 0, 0, 4, 4), () => [0, -1, 0])
dir('sail', (g) => g.sail(0, 0, 0, 4, 4), () => [0, -1, 0])
dir('pendentives', (g) => g.pendentives(0, 0, 0, 5), toAxis)
dir('tiles', (g) => g.tiles([0, 0, 0], [4, 0, 0], [4, 2, -3], [0, 2, -3], { relief: 2 }), () => [0, 1, 0.6])
dir('curved wall', (g) => g.curvedWall(6, -1, 1, 0, 4, 0.0001, [], { caps: false, mats: {} }), () => [0, 0, 0.0001])
const arch = make((g) => g.arch(0, 0, 0, 1, 0.4, 0.5, { seg: 40 }))
check('arch', agree(arch.b) > 0.99 && volume(arch.b) > 0, `normals ${(agree(arch.b) * 100).toFixed(0)}%`)
const s = make((g) => g.collidable(() => g.stairs(0, 0, 0, 3, 10, 0.17, 0.3)))
check('stairs collider', s.col.idx.length === 12, `${s.col.idx.length / 3} triangles`)
const w = make((g) => g.collider(() => g.curvedWall(5, 0, 1, 0, 3, 0.4, [{ x: 2, y: 0, w: 1, h: 2, arch: 1 }])))
check('collider only', w.b.idx.length === 0 && w.col.idx.length > 0 && w.col.pos.every(Number.isFinite), `${w.col.idx.length / 3} triangles`)
process.exit(bad ? 1 : 0)
