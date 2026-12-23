// The lanes as a network, how busy every place is, the ways into the churches, and the line of the wharf.
import { json, path } from './world.mjs'
import { inside } from './places.mjs'
const { hypot, floor, min, max } = Math

export async function network(city) {
  const lanes = city.layout.lanes.map(([w, ...f], id) => ({ id, w, pts: Array.from({ length: f.length / 2 }, (_, i) => [f[i * 2], f[i * 2 + 1]]) }))
  const kinds = { dense: 1, urban: 0.6, suburban: 0.32, monastic: 0.35, palace: 0.15, garden: 0.15, field: 0.05 }
  const D = city.geo.districts.map((d) => ({ ...d, box: [0, 1].flatMap((k) => [min(...d.poly.map((p) => p[k])), max(...d.poly.map((p) => p[k]))]) })), memo = new Map()
  /** 0…1: how many people are about, by district and by nearness to the centre. */
  const dense = (x, z) => {
    const k = floor(x / 20) * 65536 + floor(z / 20)
    if (memo.has(k)) return memo.get(k)
    const d = D.find((d) => x > d.box[0] && x < d.box[1] && z > d.box[2] && z < d.box[3] && inside(x, z, d.poly)), far = hypot(x + 900, z + 150), v = d ? kinds[d.kind] * (far < 1300 ? 1 : max(0.4, 1.25 - far / 5000)) : 0.05
    memo.set(k, v)
    return v
  }
  // Ways into the small churches, written while they are built
  const mod = await import(path('monuments/small-churches.js')), K = await import(path('kit/model.js')), Model = Object.values(K).find((v) => typeof v === 'function' && v.prototype?.part)
  mod.default(new Model('small-churches'), { id: 'small-churches', x: 0, y: 0, z: 0, yaw: 0 }, city.sites)
  const { layout } = await import(path('monuments/wharf.js'))
  // Crossings: points of different lanes within a few metres
  const grid = new Map(), G = 6
  lanes.forEach((l, i) => l.pts.forEach(([x, z], j) => { const k = floor(x / G) * 65536 + floor(z / G); grid.has(k) ? grid.get(k).push([i, j]) : grid.set(k, [[i, j]]) }))
  const crossings = lanes.map((l, i) => {
    const out = new Map()
    l.pts.forEach(([x, z], j) => {
      const best = new Map()
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [m, n] of grid.get((floor(x / G) + a) * 65536 + floor(z / G) + b) ?? []) {
        if (m === i) continue
        const d = hypot(lanes[m].pts[n][0] - x, lanes[m].pts[n][1] - z)
        if (d < 2.5 + lanes[m].w * 0.35 && !(best.get(m)?.[1] <= d)) best.set(m, [n, d])
      }
      for (const [m, [n, d]] of best) { const old = out.get(m); if (!old || old[2] > d) out.set(m, [j, n, d]) }
    })
    const at = new Map()
    for (const [m, [j, n]] of out) at.has(j) ? at.get(j).push([m, n]) : at.set(j, [[m, n]])
    return at
  })
  return { lanes, crossings, dense, churches: mod.routes ?? {}, wharf: layout() }
}
