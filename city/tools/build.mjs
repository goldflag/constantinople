// node tools/build.mjs <id…>   builds monuments/<id>.js into public/models/<id>.bin
import { writeFileSync, readFileSync, existsSync, readdirSync, renameSync } from 'node:fs'
import { Model } from '../kit/model.js'
const root = new URL('../', import.meta.url)
const path = (p) => new URL(p, root)
const sites = existsSync(path('data/sites.json')) ? JSON.parse(readFileSync(path('data/sites.json'))) : []
for (const id of process.argv.slice(2)) {
  const t = performance.now()
  const { default: build } = await import(path('monuments/' + id + '.js'))
  const m = new Model(id)
  await build(m, sites.find((s) => s.id === id) ?? { id, x: 0, z: 0, y: 0, yaw: 0, footprint: [] }, sites)
  const data = m.serialize()
  // Write then rename, so a page that is loading never sees half a file.
  writeFileSync(path('public/models/' + id + '.tmp'), data)
  renameSync(path('public/models/' + id + '.tmp'), path('public/models/' + id + '.bin'))
  const at = (d) => {
    let n = m.parts.reduce((s, p) => s + (d >= p.near && d < p.far ? p.g.idx.length / 3 : 0), 0)
    for (const p of m.protos.values()) n += (p.lods.find((l) => d < l.far)?.g.idx.length ?? 0) / 3 * p.instances.length
    return (n / 1000).toFixed(1) + 'k'
  }
  console.log(`${id}: ${(data.length / 1e6).toFixed(1)} MB, triangles at 5/100/400/2000 m: ${[5, 100, 400, 2000].map(at).join(' / ')}, ${m.parts.length} parts, ${m.colliders.reduce((s, c) => s + c.idx.length / 3, 0)} collider triangles, ${Math.round(performance.now() - t)} ms`)
}
// The app reads this list at start-up.
const ids = readdirSync(path('public/models/')).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)).sort()
writeFileSync(path('public/models/index.json'), JSON.stringify(ids))
