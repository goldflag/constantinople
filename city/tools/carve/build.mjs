// node tools/carve/build.mjs <folder of meshoptimizer> [name…]
// Carves capitals: kit/carved/<name>.bin (meshes) and the sheets public/tex/{1k,2k}/{44,45}_{a,n}.webp (their relief). Only needed when a carving
// changes: the results are committed. File: u32 length, JSON { min, max, H, sheet, open, lods: [{ n, tris, pos, nor, uv?, idx }] }, then the arrays:
// pos u16 × 4 between min and max, nor i8 × 4 (4th: open sky 0..127), uv u16 × 2 in the sheet. Levels: near, middle, and two outlines without relief.
import { fork } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { copies, crowd, heal, light, paint, reduce, unfold, wedge, whole } from './atlas.mjs'
import { materials } from '../../kit/materials.js'
import { normals, rings } from './mesh.mjs'
import { list, place } from './capitals.mjs'

const SHEET = 2048, FIRST = 44, here = (p) => fileURLToPath(new URL('../../' + p, import.meta.url)), work = here('.cache/carve/')
async function make(name, simp, marble) {
  const t = Date.now(), { mesh, melt, far = null, file = 'kit/carved/', field, H, half, sym = 'd4', counts = [5600, 900], cell, keep = null, outline = [[[0, 0.12, 0.42, 0.62, 0.86, 1], 8], [[0, 0.5, 0.88, 1], 4]], warp, wear, weight, rough } = list[name]()
  const [sheet, bx, by, bw, bh] = place[name], box = [bx, by, bw, bh], parts = copies[sym].length
  const { hi, soft } = mesh ? { hi: heal(mesh(), 0.02), soft: heal(melt(), 0.02) } : wedge(field, { half, H, sym, ...(cell ? { cell } : {}), ...(wear != null ? { wear } : {}) })
  const all = crowd(simp, hi, sym), low = [reduce(simp, hi, counts[0] / parts, weight, all, keep), reduce(simp, soft, counts[1] / parts, 0.05, null, keep)]
  const un = unfold([{ ...low[0], scale: 1 }, { ...low[1], scale: 0.42 }], box, { sym })
  const { data, info } = marble, wrap = (v, n) => ((Math.floor(v * n) % n) + n) % n
  const stone = (x, y, z) => { // veins of the city's marble, two ways through the block
    const at = (u, v) => (wrap(v, info.height) * info.width + wrap(u, info.width)) * info.channels, i = at((x + z) * 0.125 + 0.1, y * 0.125), j = at((x - z) * 0.125 + 0.6, y * 0.125 + 0.37)
    return [0, 1, 2].map((c) => (data[i + c] + data[j + c]) / 2)
  }
  const { a, n, open, used } = paint({ hi, all, unfolded: un, box, stone, rough })
  mkdirSync(work, { recursive: true })
  for (const [k, d] of [['a', a], ['n', n]]) await sharp(d, { raw: { width: bw, height: bh, channels: 4 } }).png().toFile(`${work}${name}_${k}.png`)
  // mesh file
  const chunks = [], lods = [], meshes = un.list.map((o) => whole(o, sym, H, { sheet: SHEET, warp })), full = { pos: [] }
  for (const c of copies[sym]) for (let i = 0; i < hi.pos.length; i += 3) full.pos.push(c[0] * hi.pos[i] + c[1] * hi.pos[i + 2], hi.pos[i + 1], c[2] * hi.pos[i] + c[3] * hi.pos[i + 2])
  if (far) { const o = reduce(simp, soft, far, 0.06); meshes.push({ pos: o.pos, nor: normals(o), idx: o.idx }) }
  else for (const [ys, k] of outline) { const o = rings(full, ys.map((v) => v * H), k, H); meshes.push({ pos: o.pos, nor: normals(o), idx: o.idx }) }
  const lo = [1e9, 1e9, 1e9], top = [-1e9, -1e9, -1e9]
  for (const m of meshes) for (let i = 0; i < m.pos.length; i++) lo[i % 3] = Math.min(lo[i % 3], m.pos[i]), top[i % 3] = Math.max(top[i % 3], m.pos[i])
  let bytes = 0
  const put = (v) => { const at = bytes, pad = (4 - (v.byteLength % 4)) % 4; chunks.push(Buffer.from(v.buffer, v.byteOffset, v.byteLength), Buffer.alloc(pad)); bytes += v.byteLength + pad; return at }
  for (const m of meshes) {
    const N = m.pos.length / 3, p = new Uint16Array(N * 4), q = new Int8Array(N * 4), sky = mesh && light(all, m.pos, m.nor)
    for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) p[i * 4 + c] = Math.round(((m.pos[i * 3 + c] - lo[c]) / (top[c] - lo[c])) * 65535), q[i * 4 + c] = Math.round(m.nor[i * 3 + c] * 127); q[i * 4 + 3] = mesh ? Math.round(127 * sky[i]) : m.uv ? 127 : Math.round(127 * open) }
    lods.push({ n: N, tris: m.idx.length / 3, pos: put(p), nor: put(q), ...(m.uv ? { uv: put(Uint16Array.from(m.uv, (v) => Math.round(v * 65535))) } : {}), idx: put(Uint16Array.from(m.idx)) })
  }
  let json = Buffer.from(JSON.stringify({ min: lo, max: top, H, sheet, open, ...(mesh ? { shaded: true } : {}), lods }))
  json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)])
  const head = Buffer.alloc(4)
  head.writeUInt32LE(json.length)
  mkdirSync(here(file), { recursive: true })
  const data8 = Buffer.concat([head, json, ...chunks])
  writeFileSync(here(file + name + '.bin'), data8)
  return `${name}: ${((hi.idx.length / 3) * parts / 1e6).toFixed(2)} M → ${lods.map((l) => l.tris).join(' / ')} triangles (${lods.map((l) => l.n).join(' / ')} points), ${(data8.length / 1e3).toFixed(0)} kB, ${un.charts} charts, ${un.density.toFixed(0)} texels per radius, ${(used * 100).toFixed(0)} % used, open ${open.toFixed(2)}, ${((Date.now() - t) / 1000).toFixed(0)} s`
}
const [lib, ...only] = process.argv.slice(2)
if (process.send) {
  const { MeshoptSimplifier: simp } = await import(lib + '/meshopt_simplifier.js')
  await simp.ready
  const marble = await sharp(here('public/tex/2k/08_a.webp')).raw().toBuffer({ resolveWithObject: true })
  process.on('message', async (name) => { let line; try { line = await make(name, simp, marble) } catch (e) { line = name + ' failed: ' + e.stack } process.send(line) })
  process.send('')
} else {
  const names = only.length ? only : Object.keys(list), todo = [...names]
  await Promise.all(Array.from({ length: Math.min(5, todo.length) }, () => new Promise((done) => {
    const w = fork(fileURLToPath(import.meta.url), [lib])
    w.on('message', (line) => { if (line) console.log(line); const next = todo.shift(); next ? w.send(next) : (w.disconnect(), done()) })
    w.on('exit', done)
  })))
  // Put the new pieces into the sheets.
  for (const sheet of new Set(names.map((n) => place[n][0]))) for (const [k, blank] of [['a', { r: 212, g: 208, b: 200, alpha: 0.5 }], ['n', { r: 128, g: 128, b: 230, alpha: 0.5 }]]) {
    const file = (d) => here(`public/tex/${d}/${FIRST + sheet}_${k}.webp`), old = existsSync(file('2k')) ? await sharp(file('2k')).ensureAlpha().raw().toBuffer() : null, raw = { width: SHEET, height: SHEET, channels: 4 }
    const data = old ?? (await sharp({ create: { ...raw, background: blank } }).raw().toBuffer())
    for (const n of names) if (place[n][0] === sheet && existsSync(`${work}${n}_${k}.png`)) { const [, x, y, w, h] = place[n], b = await sharp(`${work}${n}_${k}.png`).ensureAlpha().raw().toBuffer(); for (let r = 0; r < h; r++) b.copy(data, ((y + r) * SHEET + x) * 4, r * w * 4, (r + 1) * w * 4) }
    const half = Buffer.alloc(data.length / 4) // plain mean of four, alpha is a value like the others
    for (let y = 0; y < SHEET / 2; y++) for (let x = 0; x < SHEET / 2; x++) for (let c = 0; c < 4; c++) { const i = (y * 2 * SHEET + x * 2) * 4 + c; half[(y * (SHEET / 2) + x) * 4 + c] = (data[i] + data[i + 4] + data[i + SHEET * 4] + data[i + SHEET * 4 + 4] + 2) >> 2 }
    const how = { lossless: true, exact: true, effort: 5 }
    await sharp(data, { raw }).webp(how).toFile(file('2k'))
    await sharp(half, { raw: { width: SHEET / 2, height: SHEET / 2, channels: 4 } }).webp(how).toFile(file('1k'))
    if (k === 'a') { // mean colour for the light baker, over the fields only
      const sum = [0, 0, 0, 0]
      let n = 0
      for (const [, x, y, w, h] of Object.values(place).filter(([q]) => q === sheet)) for (let r = y + 20; r < y + h - 20; r += 3) for (let c = x + 20; c < x + w - 20; c += 3, n++) for (let e = 0; e < 4; e++) { const v = data[(r * SHEET + c) * 4 + e] / 255; sum[e] += e < 3 ? v ** 2.2 : v }
      const index = here('public/tex/index.json'), json = JSON.parse(readFileSync(index)), id = FIRST + sheet, m = sum.map((v) => +(v / n).toFixed(4))
      json.layers = json.layers.filter((l) => l.id !== id).concat({ id, name: materials[id].name, size: materials[id].size, sources: ['tools/carve'], albedo: m.slice(0, 3), roughness: m[3], relief: 0.01 }).sort((p, q) => p.id - q.id)
      const { layers, ...rest } = json, line = (v) => JSON.stringify(v)
      writeFileSync(index, '{\n' + Object.entries(rest).map(([k, v]) => `  ${line(k)}: ${line(v)},\n`).join('') + '  "layers": [\n' + layers.map((l) => '    ' + line(l)).join(',\n') + '\n  ]\n}\n')
    }
  }
}
