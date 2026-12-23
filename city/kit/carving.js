// Carved pieces (capitals) made by tools/carve: light meshes whose drill work lies in the sheets `capitals` and `capitals2`. Node only.
// Canonical size: radius at the neck 1, standing on y = 0, one face towards +z, H high.
import { readFileSync } from 'node:fs'
import { M, materials } from './materials.js'

/** Reads a file of the carver into plain arrays. */
export function read(file) {
  const f = readFileSync(file), b = f.buffer.slice(f.byteOffset, f.byteOffset + f.length), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n
  return {
    ...h,
    lods: h.lods.map((l) => {
      const q = new Uint16Array(b, base + l.pos, l.n * 4), pos = new Float32Array(l.n * 3)
      for (let i = 0; i < pos.length; i++) { const c = i % 3; pos[i] = h.min[c] + (q[((i / 3) | 0) * 4 + c] / 65535) * (h.max[c] - h.min[c]) }
      return { n: l.n, tris: l.tris, pos, nor: new Int8Array(b, base + l.nor, l.n * 4), uv: l.uv === undefined ? null : Float32Array.from(new Uint16Array(b, base + l.uv, l.n * 2), (v) => v / 65535), idx: new (l.n < 65536 ? Uint16Array : Uint32Array)(b, base + l.idx, l.tris * 3) }
    }),
  }
}
const store = new Map()
export const carving = (name) => store.get(name) ?? (store.set(name, read(new URL('./carved/' + name + '.bin', import.meta.url))), store.get(name))
/** Materials whose carving is painted in the sheets. Others (gilt, bronze …) keep their own texture and only get the shape. */
const STONE = [M.marble, M.proconnesian, M.limestone, M.marblefloor]

/**
 * Draws a carving in the current material and tint, scaled to sx, sy, sz. level: 0 near, 1 middle, 2 and 3 outlines.
 * Texture coordinates are placed so that the sheet covers its field exactly, whatever the size.
 */
export const drawCarving = (g, name, level, scale) => drawMesh(g, carving(name), level, scale)
/** The same for a file already read. shaded: its points know how much sky they see (used where the sheet is not). */
export function drawMesh(g, c, level, [sx, sy, sz]) {
  const l = c.lods[Math.min(level, c.lods.length - 1)], own = g.id, sheet = [M.capitals, M.capitals2][c.sheet], painted = l.uv && sheet !== undefined && STONE.includes(own), size = painted ? materials[sheet].size : 0, id = []
  if (painted) g.id = sheet
  const wear = g.wear
  for (let i = 0; i < l.n; i++) {
    const x = l.pos[i * 3] * sx, y = l.pos[i * 3 + 1] * sy, z = l.pos[i * 3 + 2] * sz, nx = l.nor[i * 4] / sx, ny = l.nor[i * 4 + 1] / sy, nz = l.nor[i * 4 + 2] / sz, q = Math.hypot(nx, ny, nz) || 1
    if (!painted) g.wear = l.uv && !c.shaded ? Math.round(wear * (0.35 + 0.65 * c.open)) : Math.round((wear * l.nor[i * 4 + 3]) / 127)
    const u = painted ? l.uv[i * 2] * size : Math.abs(nx) > Math.abs(nz) ? z : x, v = painted ? l.uv[i * 2 + 1] * size : Math.abs(ny) > 0.8 * q ? z : y
    id.push(g.vertex([x, y, z], [nx / q, ny / q, nz / q], u, v))
  }
  g.wear = wear
  for (let i = 0; i < l.idx.length; i += 3) g.face(id[l.idx[i]], id[l.idx[i + 1]], id[l.idx[i + 2]])
  g.id = own
  return g
}
