// Makes sculpture/base-*.bin from reliefs.js, in the format of sculpture.mjs. node reliefs.mjs <meshoptimizer dir> [name…]
// Unlike free-standing figures a relief is a height field, and most of its triangles should go into the heads.
import { writeFileSync } from 'node:fs'
import { reliefs } from './reliefs.js'
const [lib, ...only] = process.argv.slice(2), { MeshoptSimplifier: simp } = await import(lib + '/meshopt_simplifier.js')
await simp.ready
const { hypot, max, min, round, sqrt } = Math

for (const [name, make] of Object.entries(reliefs)) {
  if (only.length && !only.includes(name)) continue
  const { w, h, cell, z, heads, counts } = make(), nx = round(w / cell), ny = round(h / cell), W = nx + 1, n = W * (ny + 1), pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), att = new Float32Array(n * 3), idx = new Uint32Array(nx * ny * 6), at = (i, j) => pos[(max(0, min(ny, j)) * W + max(0, min(nx, i))) * 3 + 2]
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * w, y = (j / ny) * h; pos[k++] = x; pos[k++] = y; pos[k++] = z(x, y) }
  for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * W + i; for (const v of [a, a + 1, a + W + 1, a, a + W + 1, a + W]) idx[k++] = v }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const v = (j * W + i) * 3, a = (at(i - 1, j) - at(i + 1, j)) / (2 * cell), b = (at(i, j - 1) - at(i, j + 1)) / (2 * cell), l = hypot(a, b, 1), x = pos[v], y = pos[v + 1]
    let fine = pos[v + 2] > 0.02 ? 0.95 : 0.4
    for (const [cx, cy, r] of heads) if (Math.abs(x - cx) < r * 1.2 && Math.abs(y - cy) < r * 1.3 && pos[v + 2] > 0.02) fine = 2.1
    nrm.set([a / l, b / l, 1 / l], v), att.set([(a / l) * fine, (b / l) * fine, (1 / l) * fine], v)
  }
  // light that reaches a point between the figures
  const open = (v) => { const i = (v % W), j = (v - i) / W, z0 = pos[v * 3 + 2]; let s = 0; for (let k = 0; k < 16; k++) { const c = Math.cos(k * 0.3927), d = Math.sin(k * 0.3927); let t = 0; for (const q of [2, 4, 7, 11, 17, 26]) t = max(t, (at(round(i + c * q), round(j + d * q)) - z0) / (q * cell)); s += 1 - t / sqrt(1 + t * t) } return s / 16 }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < pos.length; i++) lo[i % 3] = min(lo[i % 3], pos[i]), hi[i % 3] = max(hi[i % 3], pos[i])
  const chunks = [], lods = []
  let size = 0
  const put = (a) => { const p = size, pad = (4 - (a.byteLength % 4)) % 4; chunks.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.alloc(pad)); size += a.byteLength + pad; return p }
  counts.forEach((count, level) => {
    let [t] = simp.simplifyWithAttributes(idx, pos, 3, level ? nrm : att, 3, level ? [0.25, 0.25, 0.25] : [0.5, 0.5, 0.5], null, count * 3, 1)
    if (t.length > count * 4) [t] = simp.simplifySloppy(idx, pos, 3, null, count * 3, 1)
    const map = new Map(), list = [], id = Array.from(t, (i) => { if (!map.has(i)) map.set(i, list.length), list.push(i); return map.get(i) }), P = new Uint16Array(list.length * 4), N = new Int8Array(list.length * 4), flat = new Float32Array(list.length * 3)
    for (let i = 0; i < id.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => list[id[i + k]] * 3), u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) flat[id[i + k] * 3 + q] += m[q]
    }
    const mix = [0.5, 0.75, 1][level] // the surface as it is meshed, so that broad triangles do not take on the slope of a single point
    list.forEach((i, k) => {
      const l = hypot(flat[k * 3], flat[k * 3 + 1], flat[k * 3 + 2]) || 1, v = [0, 1, 2].map((c) => nrm[i * 3 + c] * (1 - mix) + (flat[k * 3 + c] / l) * mix), q = hypot(...v) || 1
      for (let c = 0; c < 3; c++) P[k * 4 + c] = round(((pos[i * 3 + c] - lo[c]) / (hi[c] - lo[c])) * 65535), N[k * 4 + c] = round((v[c] / q) * 127)
      N[k * 4 + 3] = round(127 * min(1, 0.12 + 0.95 * open(i)))
    })
    lods.push({ n: list.length, tris: id.length / 3, pos: put(P), nor: put(N), idx: put(list.length < 65536 ? Uint16Array.from(id) : Uint32Array.from(id)) })
  })
  let json = Buffer.from(JSON.stringify({ min: lo, max: hi, lods }))
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])
  const head = Buffer.alloc(4)
  head.writeUInt32LE(json.length)
  writeFileSync(new URL('sculpture/' + name + '.bin', import.meta.url), Buffer.concat([head, json, ...chunks]))
  console.log(name, lods.map((l) => l.tris).join(' / '), 'triangles,', lods.map((l) => l.n).join(' / '), 'points')
}
