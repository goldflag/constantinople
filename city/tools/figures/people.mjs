// Turns the detailed figures of people_build.py into public/models/figures/<id>.bin with four levels of detail, and writes index-people.json.
//   node people.mjs <work folder> [id …] [--out dir]
import fs from 'node:fs'
import { packMesh, unpack } from '../../kit/figure.js'
import { MeshoptSimplifier as MS } from 'three/addons/libs/meshopt_simplifier.module.js'
await MS.ready
export const LEVELS = [{ far: 7, tris: 8800 }, { far: 22, tris: 2450 }, { far: 70, tris: 590 }, { far: 1e9, tris: 118 }]

export function readRaw(path) {
  const b = fs.readFileSync(path), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n)), ab = b.buffer.slice(b.byteOffset + 4 + n, b.byteOffset + b.length)
  for (const k in h) if (Array.isArray(h[k]) && h[k].length === 3 && ['f4', 'i4', 'u1'].includes(h[k][0])) { const [t, c, at] = h[k]; h[k] = new { f4: Float32Array, i4: Int32Array, u1: Uint8Array }[t](ab, at, c) }
  return h
}
/** Fewer triangles for the part `idx`, keeping folds: normals and bone weights count besides the shape. */
function fewer(r, idx, want, loose, held) {
  if (want * 3 >= idx.length) return idx
  const used = [...new Set(idx)], map = new Map(used.map((v, i) => [v, i])), n = used.length, pos = new Float32Array(n * 3), att = new Float32Array(n * 5)
  used.forEach((v, i) => { for (let c = 0; c < 3; c++) { pos[i * 3 + c] = r.pos[v * 3 + c]; att[i * 5 + c] = r.nor[v * 3 + c] } const b = r.bone, w = r.weight; let m = 0; for (let c = 0; c < 4; c++) m += w[v * 4 + c] * b[v * 4 + c]; att[i * 5 + 3] = m / 48; att[i * 5 + 4] = (r.col[v * 3] + r.col[v * 3 + 1] + r.col[v * 3 + 2]) / 765 })
  const local = Uint32Array.from(idx, (v) => map.get(v)), k = loose ? 0.15 : 0.45, lock = held && Uint8Array.from(used, (v) => (held.has(place(r, v)) ? 1 : 0))
  let [o] = MS.simplifyWithAttributes(local, pos, 3, att, 5, [k, k, k, loose ? 0 : 0.6, loose ? 0.05 : 0.3], lock ?? null, want * 3, 1, loose ? ['Permissive', 'Prune'] : [])
  if (o.length > want * 3 * 1.12) [o] = MS.simplifyWithAttributes(o, pos, 3, att, 5, [0.05, 0.05, 0.05, 0, 0], null, want * 3, 1, ['Permissive', 'Prune'])
  if (o.length > want * 3 * 1.3) [o] = MS.simplifySloppy(o, pos, 3, null, want * 3, 1)
  return Uint32Array.from(o, (i) => used[i])
}
const place = (r, v) => `${Math.round(r.pos[v * 3] * 2e4)},${Math.round(r.pos[v * 3 + 1] * 2e4)},${Math.round(r.pos[v * 3 + 2] * 2e4)}`
/** Some points (every second, every fifth) of necklines and of the seams of neck bands stays, so that they do not become square and the band does not gape. */
function necklines(r) {
  const at = [], y0 = 1.355 * (r.rig === 'child' ? 1.2 / 1.7 : 1)
  for (const p of r.parts) if (/^(tunic|cloak|phelonion)/.test(p.name)) {
    const e = new Map(), t = r.idx.subarray(p.i[0], p.i[1]); for (let i = 0; i < t.length; i += 3) for (let c = 0; c < 3; c++) { const a = t[i + c], b = t[i + ((c + 1) % 3)], pa = place(r, a), pb = place(r, b), q = pa < pb ? pa + '|' + pb : pb + '|' + pa; e.set(q, e.has(q) ? null : [a, b]) }
    for (const v of e.values()) if (v && r.pos[v[0] * 3 + 1] > y0 && r.pos[v[1] * 3 + 1] > y0) at.push(...v)
  }
  const all = [...new Set(at.sort((a, b) => a - b).map((v) => place(r, v)))]; return [2, 5].map((n) => new Set(all.filter((_, i) => i % n === 0))) // for the first two levels
}
export function levels(r) {
  const held = necklines(r)
  const L = LEVELS.map((l) => ({ ...l, idx: [] }))
  L.forEach((l, k) => {
    const all = r.parts.filter((p) => (p.keep?.[k] ?? 1) > 0), fixed = all.filter((p) => p.fix), parts = all.filter((p) => !p.fix), share = (p) => p.share * (p.keep?.[k] ?? 1), left = new Map(parts.map((p) => [p, (p.i[1] - p.i[0]) / 3]))
    // Every part gets its share; what small parts do not need goes to the others.
    let sum = parts.reduce((s, p) => s + share(p), 0), free = l.tris - fixed.reduce((s, p) => s + (p.i[1] - p.i[0]) / 3, 0); const give = new Map() // hair in locks keeps every triangle
    for (const p of fixed) for (let i = p.i[0]; i < p.i[1]; i++) l.idx.push(r.idx[i])
    for (const p of [...parts].sort((a, b) => left.get(a) / share(a) - left.get(b) / share(b))) { const w = Math.min(left.get(p), (free * share(p)) / sum); give.set(p, w); free -= w; sum -= share(p) }
    for (const p of parts) { const idx = r.idx.subarray(p.i[0], p.i[1]), o = fewer(r, idx, Math.max(2, Math.round(give.get(p))), k >= 2, held[k]); for (const i of o) l.idx.push(i) }
  })
  return L.map((l) => {
    const used = [...new Set(l.idx)].sort((a, b) => a - b), map = new Map(used.map((v, i) => [v, i])), take = (a, c) => { const o = new a.constructor(used.length * c); used.forEach((v, i) => { for (let j = 0; j < c; j++) o[i * c + j] = a[v * c + j] }); return o }
    return { far: l.far, pos: take(r.pos, 3), nor: take(r.nor, 3), uv: take(r.uv, 2), mat: take(r.mat, 1), dye: take(r.dye, 1), col: take(r.col, 3), bone: take(r.bone, 4), weight: take(r.weight, 4), idx: l.idx.map((v) => map.get(v)) }
  })
}
export function writeIndex(dir) {
  const meshes = [], rigs = []
  for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.bin')) {
    const b = fs.readFileSync(`${dir}/${f}`), { head } = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
    if (head.owner !== 'people') continue
    if (head.type === 'rig') rigs.push(head.name)
    else { const { lods, format, type, ...h } = head; meshes.push({ ...h, tris: lods.map((l) => l.mesh.tris) }) }
  }
  fs.writeFileSync(`${dir}/index-people.json`, JSON.stringify({ rigs, meshes }, null, 1))
  return { rigs, meshes }
}
if (process.argv[1].endsWith('people.mjs')) {
  const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d), out = opt('--out', new URL('../../public/models/figures', import.meta.url).pathname), [work, ...ids] = args
  for (const id of ids.length ? ids : fs.readdirSync(work).filter((f) => f.endsWith('.raw')).map((f) => f.slice(0, -4))) {
    const { pos, nor, uv, mat, dye, col, bone, weight, idx, parts, ...head } = readRaw(`${work}/${id}.raw`), l = levels({ pos, nor, uv, mat, dye, col, bone, weight, idx, parts, rig: head.rig })
    const bin = packMesh({ ...head, owner: 'people', lods: l })
    fs.writeFileSync(`${out}/${id}.bin`, bin)
    console.log(`${id}.bin ${(bin.length / 1e6).toFixed(2)} MB, triangles ${l.map((x) => x.idx.length / 3).join(' / ')}`)
  }
  const i = writeIndex(out)
  console.log(`index-people.json: ${i.meshes.length} meshes, rigs ${i.rigs.join(', ')}`)
}
