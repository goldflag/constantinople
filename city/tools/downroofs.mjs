// node tools/downroofs.mjs [id,…] [--all]
// Finds slopes of clay tiles that face down in the built models: the corners were given in the wrong order, so that the roof is
// invisible (or shows its boards) from above. Every slope also has one thin sheet on its underside (geom.js, tiles()), so a correct slope is
// many small triangles facing up over two big ones facing down, a reversed one the other way round: a tile triangle facing down is reported
// when no tile faces up within 0.35 m above it, or only the sheet does. Lips of courses and eaves (a small share of a roof) count only with --all.
import { readFileSync, readdirSync } from 'node:fs'
const root = new URL('../', import.meta.url).pathname, { M } = await import(root + 'kit/materials.js')
const args = process.argv.slice(2), every = args.includes('--all'), only = args.find((a) => !a.startsWith('--'))?.split(','), CELL = 0.5
let found = 0, models = 0
for (const file of readdirSync(root + 'public/models').filter((f) => f.endsWith('.bin') && (!only || only.includes(f.slice(0, -4)))).sort()) {
  const f = readFileSync(root + 'public/models/' + file), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length)
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n, out = []
  if (!h.parts) continue
  models++
  // Down-facing tile area without tiles above it, in the frame of the mesh. X: transform of the first instance (roofs are upright, so any will do).
  const check = (name, m, X) => {
    const pos = new Float32Array(b, base + m.pos, m.n * 3), idx = m.wide ? new Uint32Array(b, base + m.idx, m.tris * 3) : new Uint16Array(b, base + m.idx, m.tris * 3), mat = new Int8Array(b, base + m.nor, m.n * 4)
    const up = new Map(), down = []
    let tiles = 0
    const P = (i) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; return X ? [X[0] * x + X[1] * y + X[2] * z + X[3], X[4] * x + X[5] * y + X[6] * z + X[7], X[8] * x + X[9] * y + X[10] * z + X[11]] : [x, y, z] }
    for (let i = 0; i < idx.length; i += 3) {
      if ((mat[idx[i] * 4 + 3] & 63) !== M.rooftile) continue
      const [p, q, r] = [P(idx[i]), P(idx[i + 1]), P(idx[i + 2])]
      const nx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), nz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]), a = Math.hypot(nx, ny, nz)
      if (a < 1e-6 || Math.abs(ny) / a < 0.3) continue
      tiles += a / 2
      if (ny < 0) { down.push([p, q, r, a / 2]); continue }
      // enter the triangle into a grid of columns
      const lo = (k) => Math.floor(Math.min(p[k], q[k], r[k]) / CELL), hi = (k) => Math.floor(Math.max(p[k], q[k], r[k]) / CELL)
      const T = [p, q, r, nx / a, ny / a, nz / a, a / 2]
      for (let u = lo(0); u <= hi(0); u++) for (let w = lo(2); w <= hi(2); w++) { const k = u * 73856093 + w * 19349663; (up.get(k) ?? up.set(k, []).get(k)).push(T) }
    }
    let area = 0, at = null, big = 0
    for (const [p, q, r, a] of down) {
      const c = [0, 1, 2].map((k) => (p[k] + q[k] + r[k]) / 3), list = up.get(Math.floor(c[0] / CELL) * 73856093 + Math.floor(c[2] / CELL) * 19349663) ?? []
      const hit = list.some(([p, q, r, nx, ny, nz, size]) => {
        if (size > a * 8) return false
        const e = (s, t) => (t[0] - s[0]) * (c[2] - s[2]) - (t[2] - s[2]) * (c[0] - s[0]), u = e(p, q), v = e(q, r), w = e(r, p), tol = 0.04
        if (!((u >= -tol && v >= -tol && w >= -tol) || (u <= tol && v <= tol && w <= tol))) return false
        const y = p[1] - (nx * (c[0] - p[0]) + nz * (c[2] - p[2])) / ny
        return y > c[1] - 0.06 && y < c[1] + 0.35
      })
      if (!hit) { area += a; if (a > big) { big = a; at = c } }
    }
    if (every ? area > 0.3 : area > 0.5 && (area > 12 || area / tiles > 0.12)) out.push({ name, area, share: area / tiles, at })
  }
  for (const p of h.parts) check('part ' + p.name, p.mesh, null)
  for (const p of h.protos) if (p.count) p.lods.forEach((l, k) => check(`proto ${p.name} (level ${k}, ${p.count} times)`, l.mesh, new Float32Array(b, base + p.instances, 13)))
  if (!out.length) continue
  found += out.length
  console.log(file.slice(0, -4))
  for (const o of out.sort((a, b) => b.area - a.area)) console.log(`   ${o.name}: ${o.area.toFixed(1)} m2 of tiles face down (${(o.share * 100).toFixed(0)} % of its tiles), e.g. at ${o.at.map((c) => c.toFixed(1)).join(' ')}`)
}
console.log(`${models} models, ${found} parts with tiles that face down`)
