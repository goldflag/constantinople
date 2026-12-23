// Finished sculpture meshes (sculpture/*.bin, made by sculpture.mjs) and a function that draws them into a Geom.
import { readFileSync } from 'node:fs'
import { abs } from '../../kit/geom.js'
import { drawMesh } from '../../kit/carving.js'

const cache = new Map()
/** { min, max, lods: [{ pos, nor, ao, idx }] }, feet on y = 0, facing +Z, in metres at life size. */
export function sculpture(name) {
  if (cache.has(name)) return cache.get(name)
  const f = readFileSync(new URL('sculpture/' + name + '.bin', import.meta.url)), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length)
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n
  const s = { ...h, lods: h.lods.map((l) => {
    const q = new Uint16Array(b, base + l.pos, l.n * 4), pos = new Float32Array(l.n * 3)
    for (let i = 0; i < l.n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = h.min[c] + (q[i * 4 + c] / 65535) * (h.max[c] - h.min[c])
    return { n: l.n, pos, uv: l.uv === undefined ? null : Float32Array.from(new Uint16Array(b, base + l.uv, l.n * 2), (v) => v / 65535), nor: new Int8Array(b, base + l.nor, l.n * 4), idx: l.n < 65536 ? new Uint16Array(b, base + l.idx, l.tris * 3) : new Uint32Array(b, base + l.idx, l.tris * 3) }
  }) }
  cache.set(name, s)
  return s
}
/** Draw one level in the current frame and material. Texture coordinates by box projection, open sky from the file. */
export function drawSculpture(g, name, level = 0) {
  const s = sculpture(name)
  if (s.sheet !== undefined) return drawMesh(g, s, level, [1, 1, 1]) // carved by tools/carve, fine relief in a sheet
  const l = s.lods[Math.min(level, s.lods.length - 1)], made = new Map(), wear = g.wear
  const { pos, nor, idx } = l
  for (let t = 0; t < idx.length; t += 3) {
    const k = [idx[t], idx[t + 1], idx[t + 2]], n = [0, 1, 2].map((c) => nor[k[0] * 4 + c] + nor[k[1] * 4 + c] + nor[k[2] * 4 + c]).map(abs)
    const axis = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2
    const id = k.map((i) => {
      const key = i * 3 + axis
      if (!made.has(key)) {
        const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
        g.wear = nor[i * 4 + 3] * 2
        made.set(key, g.vertex(p, [nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127], axis === 0 ? p[2] : p[0], axis === 1 ? p[2] : p[1]))
      }
      return made.get(key)
    })
    g.face(...id)
  }
  g.wear = wear
  return g
}
