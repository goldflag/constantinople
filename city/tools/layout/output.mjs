// Files for the browser.
//
// public/data/layout.bin   gzip; Float32 × 9 per instance, grouped by prototype:
//     x, y, z, yaw, scale x, scale y, scale z, tilt (rise per metre along local +x, a shear), tint (0xRRGGBB as a number)
// public/data/layout.json  { stride: 9, count, protos: [{ name, first, count, kind, solids: [[x, z, half width, half depth, height]…], h }], doors … }
//     Prototypes live in public/models/houses.bin. Yaw a: local (x, z) → (x·cos a + z·sin a, −x·sin a + z·cos a).
// public/data/plots.bin    gzip; Float32 × 4 per plant: x, z, scale (1 = usual size), yaw. Grouped by kind, nearest to the city first,
//     so any prefix of a group is a sensible smaller selection.
// public/data/plots.json   { stride: 4, points: [{ kind, first, count }],
//     areas: [{ kind, row, poly: [[x, z]…] }]   row = direction of the rows: they run along (cos row, sin row) in (x, z)
//     hedges: [[x0, z0, x1, z1]…] }
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { hypot, path } from './lib.mjs'

const r3 = (v) => Math.round(v * 1000) / 1000
export function writeLayout(items, protos) {
  const groups = new Map(protos.map((p) => [p.name, []]))
  for (const i of items) {
    if (!groups.has(i.name)) throw new Error('Unknown prototype ' + i.name)
    groups.get(i.name).push(i)
  }
  const data = new Float32Array(items.length * 9), head = []
  let n = 0
  for (const p of protos) {
    const l = groups.get(p.name)
    if (!l.length) continue
    head.push({ name: p.name, first: n, count: l.length, kind: p.kind, h: p.h, solids: p.solids, ...(p.open ? { open: true } : {}) })
    for (const i of l) data.set([i.x, i.y, i.z, i.yaw, i.sx, i.sy, i.sz, i.tilt, i.tint], n++ * 9)
  }
  const packed = gzipSync(Buffer.from(data.buffer), { level: 6 })
  writeFileSync(path('public/data/layout.bin'), packed)
  return { head: { stride: 9, count: n, protos: head }, bytes: packed.length }
}
export function writePlots({ trees, areas, hedges }, center = [-1800, -300]) {
  const kinds = [...new Set(trees.map((t) => t.kind))].sort(), data = new Float32Array(trees.length * 4), points = []
  let n = 0
  for (const kind of kinds) {
    const l = trees.filter((t) => t.kind === kind).map((t) => [hypot(t.x - center[0], t.z - center[1]), t]).sort((a, b) => a[0] - b[0])
    points.push({ kind, first: n, count: l.length })
    for (const [, t] of l) data.set([t.x, t.z, t.s, t.yaw], n++ * 4)
  }
  const packed = gzipSync(Buffer.from(data.buffer), { level: 6 })
  writeFileSync(path('public/data/plots.bin'), packed)
  const r = (v) => Math.round(v * 10) / 10
  writeFileSync(path('public/data/plots.json'), JSON.stringify({
    stride: 4, points,
    areas: areas.map((a) => ({ kind: a.kind, row: r3(a.row), poly: a.poly.map((p) => p.map(r)) })),
    hedges: hedges.map((h) => [h.x0, h.z0, h.x1, h.z1].map(r)),
  }))
  return packed.length
}
