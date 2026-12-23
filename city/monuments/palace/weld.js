// Smaller files without a visible change: corners that agree in place, direction, picture position and colour are stored once.
// Many primitives write four new corners for every face, even where the neighbour has the same ones. Parts with more than 65535 corners
// need indices of twice the size: they are cut into pieces below that. Call last in a model.
const f = new Float32Array(5), bits = new Uint32Array(f.buffer)
/** Joins equal corners in all parts and prototypes of a model. */
export function weld(m) {
  m.parts = m.parts.flatMap((p) => pieces(joined(p.g)).map((g, i) => ({ ...p, name: i ? `${p.name}-${i + 1}` : p.name, g })))
  for (const p of m.protos.values()) for (const l of p.lods) l.g = joined(l.g)
}
function joined(b) {
  const n = b.pos.length / 3, seen = new Map(), to = new Uint32Array(n), out = { pos: [], nor: [], uv: [], col: [], mat: [], idx: [] }
  const used = new Uint8Array(n)
  for (const i of b.idx) used[i] = 1
  for (let i = 0; i < n; i++) {
    if (!used[i]) continue
    for (let c = 0; c < 3; c++) f[c] = Math.round(b.pos[i * 3 + c] * 1e4) / 1e4
    f[3] = Math.round(b.uv[i * 2] * 2e3) / 2e3
    f[4] = Math.round(b.uv[i * 2 + 1] * 2e3) / 2e3
    const key = `${bits[0]} ${bits[1]} ${bits[2]} ${bits[3]} ${bits[4]} ${Math.round(b.nor[i * 3] * 127)} ${Math.round(b.nor[i * 3 + 1] * 127)} ${Math.round(b.nor[i * 3 + 2] * 127)} ${b.mat[i]} ${b.col[i * 4] >> 1} ${b.col[i * 4 + 1] >> 1} ${b.col[i * 4 + 2] >> 1} ${b.col[i * 4 + 3] >> 1}`
    let k = seen.get(key)
    if (k === undefined) {
      seen.set(key, (k = out.mat.length))
      for (let c = 0; c < 3; c++) out.pos.push(b.pos[i * 3 + c]), out.nor.push(b.nor[i * 3 + c])
      out.uv.push(b.uv[i * 2], b.uv[i * 2 + 1])
      for (let c = 0; c < 4; c++) out.col.push(b.col[i * 4 + c])
      out.mat.push(b.mat[i])
    }
    to[i] = k
  }
  for (let i = 0; i < b.idx.length; i += 3) {
    const [p, q, r] = [to[b.idx[i]], to[b.idx[i + 1]], to[b.idx[i + 2]]]
    if (p !== q && q !== r && r !== p) out.idx.push(p, q, r)
  }
  return out
}
function pieces(b, limit = 65535) {
  if (b.mat.length <= limit) return [b]
  const list = []
  let out, map
  const start = () => { out = { pos: [], nor: [], uv: [], col: [], mat: [], idx: [] }; map = new Map(); list.push(out) }
  start()
  for (let i = 0; i < b.idx.length; i += 3) {
    if (map.size > limit - 3) start()
    for (let k = 0; k < 3; k++) {
      const v = b.idx[i + k]
      let n = map.get(v)
      if (n === undefined) {
        map.set(v, (n = map.size))
        for (let c = 0; c < 3; c++) out.pos.push(b.pos[v * 3 + c]), out.nor.push(b.nor[v * 3 + c])
        out.uv.push(b.uv[v * 2], b.uv[v * 2 + 1])
        for (let c = 0; c < 4; c++) out.col.push(b.col[v * 4 + c])
        out.mat.push(b.mat[v])
      }
      out.idx.push(n)
    }
  }
  return list
}
