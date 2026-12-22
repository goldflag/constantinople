// node tools/plants/build.mjs [--only name,…] [--preview file.jpg] [--meshes] [--woods]
// Grows every plant, packs its meshes and bakes the flat stand-ins used far away.
// public/tex/plants/twig_{a,n}<mip>.webp   512² tiles, 8 per row: a = colour + alpha, n = normal xy, translucency, roughness
// public/tex/plants/far_{a,n}<mip>.webp    one 512² tile per variant, 4 × 4 views of 128²: rows 0–1 seen from 8° up, 2–3 from 31°, 8 azimuths each
//                                          n = normal in the plant's own frame, light reaching the crown
// public/tex/plants/plants.bin / .json     meshes (see `pack`)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Raster, spread } from './raster.mjs'
import { designs, render, bark, TILE } from './twigs.mjs'
import { writeSheets, preview } from './sheet.mjs'
import { species, grow, mesh, Mesh, random, norm } from './grow.mjs'
import { small } from './small.mjs'
import { stamp } from '../../src/world/stamp.js'

const { PI, sin, cos, min, max, abs, hypot, round, sqrt } = Math
const OUT = new URL('../../public/tex/plants/', import.meta.url).pathname
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : (process.argv[i + 1] ?? true) }
const only = arg('only')?.split(','), look = arg('preview'), meshesOnly = process.argv.includes('--meshes')
const barks = ['oak', 'plane', 'pine', 'olive', 'cypress', 'fig', 'poplar', 'fruit']
export const VIEWS = 8, ELEV = [8, 31.3]

// Distances (m from the crown's edge) at which each level gives way to the next; the last one hands over to the flat stand-in.
const TREE = [
  { far: 20, share: 1, wood: 0.012, seg: 11, fold: true },
  { far: 46, share: 0.6, wood: 0.03, seg: 6 },
  { far: 86, share: 0.27, wood: 0.085, seg: 4 },
]
const BUSH = [{ far: 22, share: 1, seg: 6, fold: true }, { far: 50, share: 0.5, wood: 0.05, seg: 4 }, { far: 85, share: 0.22, wood: 1 }]
const HERB = [{ far: 18, share: 1, seg: 5, fold: true }, { far: 70, share: 0.4, wood: 1 }]
const plan = {
  ...Object.fromEntries(Object.keys(species).map((n) => [n, { make: (s) => grow(n, s), n: 3, lods: TREE, flat: true }])),
  bush: { n: 3, lods: BUSH, flat: true }, bramble: { n: 3, lods: BUSH, flat: true }, hedge: { n: 3, lods: BUSH, flat: true }, vine: { n: 3, lods: BUSH, flat: true },
  arbour: { n: 2, lods: BUSH }, ivy: { n: 3, lods: BUSH }, reeds: { n: 3, lods: BUSH, flat: true }, broom: { n: 3, lods: BUSH, flat: true },
  cabbages: { n: 3, lods: HERB }, leeks: { n: 3, lods: HERB }, greens: { n: 3, lods: HERB }, beans: { n: 3, lods: HERB }, flowers: { n: 8, lods: HERB },
}
for (const k in plan) plan[k].make ??= (s) => small[k](s)

const woods = {
  wood: [['oak', 'oak', 'oak', 'plane', 'oak', 'oak', 'bay', 'oak', 'oak'], ['oak', 'pine', 'oak', 'oak', 'pine', 'oak', 'oak', 'bay', 'oak'], ['oak', 'oak', 'bay', 'oak', 'poplar', 'oak', 'oak', 'oak', 'oak']],
  pinewood: [['pine', 'pine', 'pine', 'oak', 'pine', 'pine', 'pine', 'bay'], ['pine', 'pine', 'stonepine', 'pine', 'pine', 'pine', 'oak'], ['pine', 'pine', 'pine', 'pine', 'cypress', 'pine', 'pine', 'pine']],
}
const groves = () => Object.fromEntries(Object.entries(woods).map(([name, sets]) => [name, sets.map((set, i) => trees(i + 5, set, 9.5))]))
if (process.argv.includes('--woods')) {
  // Only the lists of trees in the clumps, without the scans: adds them to the plants.json that is there.
  const old = JSON.parse(readFileSync(OUT + 'plants.json'))
  for (const [name, sets] of Object.entries(groves())) sets.forEach((t, i) => (old.species[name][i].trees = t))
  writeFileSync(OUT + 'plants.json', JSON.stringify(old))
  console.log('woods', Object.values(woods).flat().length, 'clumps')
  process.exit()
}

console.time('twigs')
const D = await designs(), names = Object.keys(D), tiles = names.map((n, i) => render(D[n], i * 7 + 3))
for (const b of barks) (names.push('bark-' + b), tiles.push(await bark('bark' + b[0].toUpperCase() + b.slice(1), { cypress: [0.2, 0.15, 0.11], fruit: [0.19, 0.15, 0.12], olive: [0.24, 0.21, 0.17], fig: [0.3, 0.28, 0.24], pine: [0.23, 0.165, 0.12], plane: [0.37, 0.35, 0.28], poplar: [0.32, 0.31, 0.26], oak: [0.19, 0.16, 0.125] }[b])))
const layers = Object.fromEntries(names.map((n, i) => [n, i])), firstBark = layers['bark-oak']
console.timeEnd('twigs')

/** Where the trees of a clump stand: [species, variant, x, z, yaw, scale]. The page plants the same trees one by one near the eye. */
function trees(seed, list, R) {
  const r = random(seed)
  return list.map((name, i) => { const a = i * 2.39996 + r.pm(0.3), d = R * sqrt((i + 0.3) / list.length), t = r() * 2 * PI, s = r.range(0.62, 0.85); return [name, i % 3, sin(a) * d, cos(a) * d, t, s].map((v) => (typeof v === 'number' ? round(v * 1e4) / 1e4 : v)) })
}
/** Several plants merged into one, for woods seen from afar. */
function clump(list) {
  const out = new Mesh()
  for (const [name, variant, dx, dz, t, s] of list) {
    const m = mesh(grow(name, 1 + variant), layers, { share: 0.3, wood: 0.06, seg: 4 }), base = out.count
    for (let k = 0; k < m.count; k++) {
      const x = m.pos[k * 3] * s, z = m.pos[k * 3 + 2] * s, n = m.nor.slice(k * 4, k * 4 + 4)
      // Neighbours take the light from the lower parts (the same factor is in src/world/plants.js: `sheltered`).
      const y = m.pos[k * 3 + 1] * s
      out.vertex([x * cos(t) + z * sin(t) + dx, y, z * cos(t) - x * sin(t) + dz], [n[0] * cos(t) + n[2] * sin(t), n[1], n[2] * cos(t) - n[0] * sin(t)], n[3] * min(1, 0.25 + y / 7), m.uv[k * 2], m.uv[k * 2 + 1], m.ext[k * 4], 0, 0, 0)
    }
    for (const q of m.idx) out.idx.push(q + base)
  }
  return out
}
const half = tiles.map((t) => {
  // Smaller copies of the twig tiles are enough for the stand-ins.
  const w = TILE / 2, o = { w, h: w, wrap: false, keep: true, rgb: new Float32Array(w * w * 3), a: new Float32Array(w * w), rough: null, nx: null }
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    let n = 0
    for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const i = (y * 2 + q) * TILE + x * 2 + p, k = t.a[i] + 0.001
      n += k
      o.a[y * w + x] += t.a[i] / 4
      for (let c = 0; c < 3; c++) o.rgb[(y * w + x) * 3 + c] += t.rgb[i * 3 + c] * k
    }
    for (let c = 0; c < 3; c++) o.rgb[(y * w + x) * 3 + c] /= n
  }
  return o
})
for (const b of barks) half[layers['bark-' + b]].wrap = true

/** Orthographic picture of a mesh. box: { x: half width, y0, y1 }. */
function picture(m, az, el, box, size, ss = 4) {
  const W = size * ss, R = new Raster(W, W), ce = cos(el), se = sin(el), f = [sin(az) * ce, se, cos(az) * ce], r = [cos(az), 0, -sin(az)], u = [-se * sin(az), ce, -se * cos(az)]
  const cy = (box.y0 + box.y1) / 2, sx = W / 2 / box.x, sy = W / (box.y1 - box.y0)
  const vert = (i) => {
    const x = m.pos[i * 3], y = m.pos[i * 3 + 1] - cy, z = m.pos[i * 3 + 2]
    return { p: [W / 2 + (x * r[0] + z * r[2]) * sx, W / 2 - (x * u[0] + y * u[1] + z * u[2]) * sy, x * f[0] + y * f[1] + z * f[2]], uv: [m.uv[i * 2], m.uv[i * 2 + 1]], n: m.nor.slice(i * 4, i * 4 + 3), ao: m.nor[i * 4 + 3] }
  }
  const v = Array.from({ length: m.count }, (_, i) => vert(i))
  for (let t = 0; t < m.idx.length; t += 3) R.tri(v[m.idx[t]], v[m.idx[t + 1]], v[m.idx[t + 2]], half[m.ext[m.idx[t] * 4]], null, m.ext[m.idx[t] * 4] >= firstBark ? 2 : 1)
  return R.down(ss)
}
function stand(m) {
  let x = 0, y0 = 1e9, y1 = -1e9
  for (let i = 0; i < m.count; i++) (x = max(x, hypot(m.pos[i * 3], m.pos[i * 3 + 2]))), (y0 = min(y0, m.pos[i * 3 + 1])), (y1 = max(y1, m.pos[i * 3 + 1]))
  y0 = max(y0, -0.05)
  const box = { x: x * 1.02, y0, y1 }, h = (y1 - y0) / 2, e = (ELEV[1] * PI) / 180
  // Room for the tilted views: the top and the foot move towards each other but the crown's width comes in.
  const need = max(h, h * cos(e) + x * sin(e)) * 1.02, mid = (y0 + y1) / 2
  box.y0 = mid - need
  box.y1 = mid + need
  const S = 128, o = { rgb: new Float32Array(512 * 512 * 3), a: new Float32Array(512 * 512), n: new Float32Array(512 * 512 * 3), b: new Float32Array(512 * 512), r: new Float32Array(512 * 512) }
  for (let k = 0; k < 16; k++) {
    const t = picture(m, ((k % 8) / 8) * 2 * PI, (ELEV[k >> 3] * PI) / 180, box, S)
    const known = Float32Array.from(t.a, (a) => (a > 0 ? 1 : 0))
    for (const [buf, n] of [[t.rgb, 3], [t.n, 3], [t.ao, 1]]) spread(buf, known, S, S, 10, n)
    const X = (k % 4) * S, Y = (k >> 2) * S
    for (let y = 0; y < S; y++) for (let x2 = 0; x2 < S; x2++) {
      const i = y * S + x2, j = (Y + y) * 512 + X + x2, edge = x2 === 0 || y === 0 || x2 === S - 1 || (y === S - 1)
      o.a[j] = edge ? 0 : t.a[i]
      o.r[j] = t.ao[i]
      for (let c = 0; c < 3; c++) (o.rgb[j * 3 + c] = t.rgb[i * 3 + c]), (o.n[j * 3 + c] = t.n[i * 3 + c])
    }
  }
  return { tile: o, box: [box.x, box.y0, box.y1].map((v) => round(v * 1000) / 1000) }
}

const chunks = [], head = { layers, firstBark, species: {}, flats: [] }, flats = []
let offset = 0
const put = (typed) => { const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), at = offset; chunks.push(b); offset += b.length; const pad = (4 - (offset % 4)) % 4; if (pad) (chunks.push(Buffer.alloc(pad)), (offset += pad)); return at }
/** position: snorm16 × 4 (xyz / 32 m), normal: snorm8 × 4 (crown normal, light), uv: unorm16 × 2 (/ 32), ext: uint8 × 4 (layer, sway, flutter, phase). */
function pack(m) {
  const n = m.count, scale = 32
  const pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), ext = Uint8Array.from(m.ext)
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pos[i * 4 + k] = max(-32767, min(32767, round((m.pos[i * 3 + k] / scale) * 32767)))
    for (let k = 0; k < 4; k++) nor[i * 4 + k] = round(max(-1, min(1, m.nor[i * 4 + k])) * 127)
    for (let k = 0; k < 2; k++) uv[i * 2 + k] = round(max(0, min(1, m.uv[i * 2 + k] / 32)) * 65535)
  }
  const wide = n > 65535
  return { n, tris: m.idx.length / 3, pos: put(pos), nor: put(nor), uv: put(uv), ext: put(ext), idx: put(wide ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx)), wide }
}
console.time('plants')
for (const [name, p] of Object.entries(plan)) {
  if (only && !only.includes(name)) continue
  const list = []
  for (let s = 1; s <= p.n; s++) {
    const plant = p.make(s), lods = p.lods.map((l) => ({ m: mesh(plant, layers, { ...l, wood: l.wood && l.wood * max(1, plant.H / 11) }), far: l.far }))
    let r = 0, y1 = 0
    const m0 = lods[0].m
    for (let i = 0; i < m0.count; i++) (r = max(r, hypot(m0.pos[i * 3], m0.pos[i * 3 + 2]))), (y1 = max(y1, m0.pos[i * 3 + 1]))
    const v = { h: y1, r, trunk: plant.R0 ?? 0, lods: lods.map((l) => ({ far: l.far, ...pack(l.m) })) }
    if (p.flat && !meshesOnly) {
      const f = stand(lods[0].m)
      v.flat = flats.length
      head.flats.push({ box: f.box })
      flats.push(f.tile)
    }
    list.push(v)
  }
  head.species[name] = list
  console.log(name.padEnd(12), list.map((v) => `h${v.h.toFixed(1)} r${v.r.toFixed(1)} ${v.lods.map((l) => l.tris).join('/')}`).join('   '))
}
if (!meshesOnly) for (const [name, sets] of Object.entries(woods)) {
  if (only && !only.includes(name)) continue
  head.species[name] = sets.map((set, i) => { const list = trees(i + 5, set, 9.5), f = stand(clump(list)); head.flats.push({ box: f.box }); flats.push(f.tile); return { h: f.box[2], r: f.box[0], trunk: 0, lods: [], flat: flats.length - 1, trees: list } })
}
console.timeEnd('plants')
if (look) {
  // Contact sheet: the first four views of each stand-in, lit roughly like the scene.
  const l = norm([-0.62, 0.52, 0.59]), shown = flats.map((t) => {
    const o = { rgb: new Float32Array(512 * 512 * 3), a: t.a }
    for (let i = 0; i < 512 * 512; i++) { const d = max(0, t.n[i * 3] * l[0] + t.n[i * 3 + 1] * l[1] + t.n[i * 3 + 2] * l[2]), k = d * 1.35 * min(1, t.r[i] * 1.4) + 0.5 * t.r[i]; for (let c = 0; c < 3; c++) o.rgb[i * 3 + c] = t.rgb[i * 3 + c] * k * 0.8 }
    return o
  })
  await preview(look, shown, 512, 0.45)
}
if (!only) {
  mkdirSync(OUT, { recursive: true })
  const raw = Buffer.concat(chunks)
  // Everything is written in one go at the end, and plants.json carries the stamp of its plants.bin: the page refuses a pair
  // from two different builds, which would draw triangles between the wrong points.
  const files = [[OUT + 'plants.bin', gzipSync(raw, { level: 6 })]]
  head.stamp = stamp(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  if (meshesOnly) {
    const old = JSON.parse(readFileSync(OUT + 'plants.json'))
    for (const [name, list] of Object.entries(old.species)) if (!head.species[name]) head.species[name] = list
    else head.species[name].forEach((v, i) => { if (list[i]?.flat !== undefined) v.flat = list[i].flat })
    Object.assign(head, { flats: old.flats, twig: old.twig, far: old.far, species: Object.fromEntries([...Object.keys(old.species), ...Object.keys(head.species)].map((k) => [k, head.species[k]])) })
  } else {
    head.twig = await writeSheets(OUT, 'twig', tiles.map((t) => ({ ...t, b: t.thin, r: t.rough })), { size: TILE, files })
    head.far = await writeSheets(OUT, 'far', flats, { size: 512, object: true, files })
  }
  files.push([OUT + 'plants.json', JSON.stringify(head)])
  for (const [path, data] of files) writeFileSync(path, data)
  console.log('meshes', (raw.length / 1e6).toFixed(1), 'MB raw, layers', names.length, 'stand-ins', flats.length)
}
