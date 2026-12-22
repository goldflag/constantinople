// Far relief around the walkable map: the Princes' Islands, the Asian hills, both shores of the upper Bosphorus, Thrace,
// the mountains south of the Marmara and the Bithynian Olympus (Uludağ, 104 km away).
//   node tools/geo/far.mjs [--map out.png] [--ring]     (GEO_CACHE=/path to override the cache folder)
// Writes public/data/far.bin, far.json and far.webp; with --ring only far.webp, which has to be drawn again whenever country() in
// tools/layout/ground.mjs changes. Source: Terrain Tiles on AWS (terrarium PNG), the same as fetch.mjs, at lower zooms.
//
// far.bin   gzip. For each level the heights of size² points as two planes of bytes, low bytes first. The value is the step from
//   what the points to the left and above suggest (left + above − above left), zigzag coded, in units of `unit` metres.
//   Sea floor is negative and follows the same slope away from the shore as the inner map (bed() in terrain.mjs).
// far.json  { levels: [{ size, cell, x0, z0, unit }] }, fine to coarse.
// far.webp  The first kilometre beyond the inner map as ground-wide.webp would show it, 4 m to the pixel: the same blocks of strips, hedges
//   and woods run on across the border. Four strips one above the other, each RING.long × RING.deep pixels: north and south (along x),
//   west and east (along z), all from the inside outwards. Alpha: 0.5 open ground … 1 wood.
//
// What is modern is taken out as far as this scale allows: houses and tree tops by opening, filled-up shores by giving low, flat
// ground next to the sea back to it, dammed lagoons by lowering them to the level of the sea.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { gunzipSync, gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { CACHE, mercX, mercY, toLL } from './config.mjs'
import { KINDS } from '../../src/world/ground-kinds.js'
import { clamp, hypot, json, lerp, smooth } from '../layout/lib.mjs'
import { loadWorld } from '../layout/world.mjs'
import { country } from '../layout/ground.mjs'

const run = promisify(execFile), { min, max, floor, round } = Math
const LEVELS = [
  { zoom: 12, size: 1280, cell: 32, unit: 0.25, open: 1 },
  { zoom: 10, size: 1024, cell: 128, unit: 1, open: 1 },
  { zoom: 8, size: 512, cell: 512, unit: 4, open: 0 },
]
const out = new URL('../../public/data/', import.meta.url).pathname

async function tile(z, x, y) {
  const f = `${CACHE}/tiles/${z}_${x}_${y}.png`
  if (existsSync(f) && statSync(f).size > 200) return f
  await run('curl', ['-sSf', '--max-time', '30', '--retry', '2', '-A', 'city-build', '-o', f + '.part', `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`])
  renameSync(f + '.part', f)
  return f
}
/** Heights at the points of a level, bilinear. */
async function sampled({ zoom, size: n, cell, x0, z0 }) {
  const a = toLL(x0 - cell, z0 - cell), b = toLL(x0 + n * cell, z0 + n * cell)
  const tx0 = floor(mercX(a[0], zoom)), tx1 = floor(mercX(b[0], zoom)), ty0 = floor(mercY(a[1], zoom)), ty1 = floor(mercY(b[1], zoom))
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256, h = new Float32Array(W * H), jobs = []
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) jobs.push([x, y])
  const count = jobs.length
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (jobs.length) {
      const [x, y] = jobs.pop(), { data, info } = await sharp(await tile(zoom, x, y)).raw().toBuffer({ resolveWithObject: true }), c = info.channels
      for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * c; h[((y - ty0) * 256 + j) * W + (x - tx0) * 256 + i] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768 }
    }
  }))
  const g = new Float32Array(n * n), px = (i) => (mercX(toLL(x0 + i * cell, 0)[0], zoom) - tx0) * 256 - 0.5, py = (j) => (mercY(toLL(0, z0 + j * cell)[1], zoom) - ty0) * 256 - 0.5
  const X = Array.from({ length: n }, (_, i) => px(i)), Y = Array.from({ length: n }, (_, j) => py(j))
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = max(0, min(W - 2, floor(X[i]))), b = max(0, min(H - 2, floor(Y[j]))), u = X[i] - a, v = Y[j] - b, k = b * W + a
    g[j * n + i] = (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + W] * (1 - u) + h[k + W + 1] * u) * v
  }
  console.log('zoom', zoom, count, 'tiles')
  return g
}
const box = (a, n, r, pick) => { // running extreme over (2r+1)² points
  if (!r) return a
  for (const [s, t] of [[1, n], [n, 1]]) {
    const b = a.slice()
    for (let q = 0; q < n; q++) for (let p = 0; p < n; p++) { let v = b[q * t + p * s]; for (let k = max(0, p - r), e = min(n - 1, p + r); k <= e; k++) v = pick(v, b[q * t + k * s]); a[q * t + p * s] = v }
  }
  return a
}
/** Distance in metres to the nearest marked point (chamfer). */
function reach(mark, n, cell) {
  const d = new Float32Array(n * n).fill(1e6), D = cell, E = cell * Math.SQRT2
  for (let k = 0; k < n * n; k++) if (mark[k]) d[k] = 0
  const low = (k, i, j, s) => {
    let v = d[k]
    const l = s > 0 ? i > 0 : i < n - 1, r = s > 0 ? i < n - 1 : i > 0, u = s > 0 ? j > 0 : j < n - 1
    if (l) v = min(v, d[k - s] + D)
    if (u) { v = min(v, d[k - s * n] + D); if (l) v = min(v, d[k - s * n - s] + E); if (r) v = min(v, d[k - s * n + s] + E) }
    d[k] = v
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) low(j * n + i, i, j, 1)
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) low(j * n + i, i, j, -1)
  return d
}
const ramp = (pts) => (d) => { for (let i = 1; i < pts.length; i++) if (d <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + ((b[1] - a[1]) * (d - a[0])) / (b[0] - a[0]) } return pts.at(-1)[1] }
const bed = ramp([[0, 0], [5, -1.1], [10, -1.7], [40, -3.2], [110, -6.5], [300, -13], [800, -24], [2000, -45], [9000, -70]]) // as in terrain.mjs

/** Water level with the sea: what is at or below 0.6 m and joined to the open sea, with the lagoons. */
function seaOf(g, n, cell) {
  const low = new Uint8Array(n * n), sea = new Uint8Array(n * n), stack = []
  for (let k = 0; k < n * n; k++) low[k] = g[k] < 0.6 ? 1 : 0
  // Large connected low areas count as sea wherever they lie; puddles do not.
  const group = new Int32Array(n * n).fill(-1)
  let id = 0
  for (let k0 = 0; k0 < n * n; k0++) {
    if (!low[k0] || group[k0] >= 0) continue
    const list = [k0]
    group[k0] = id
    for (let q = 0; q < list.length; q++) {
      const k = list[q], i = k % n
      for (const [o, ok] of [[1, i < n - 1], [-1, i > 0], [n, k < n * n - n], [-n, k >= n]]) if (ok && low[k + o] && group[k + o] < 0) (group[k + o] = id, list.push(k + o))
    }
    if (list.length * cell * cell > 1.2e6) for (const k of list) sea[k] = 1
    id++
  }
  return sea
}

async function level(o) {
  const n = o.size
  o.x0 = o.z0 = -(n * o.cell) / 2
  const g = await sampled(o)
  box(g, n, o.open, min)
  box(g, n, o.open, max)
  const sea = seaOf(g, n, o.cell)
  // Filled-up shores: level ground less than 2.4 m high within 160 m of the water.
  const near = reach(sea, n, o.cell)
  let filled = 0
  for (let k = 0; k < n * n; k++) if (!sea[k] && near[k] < 170 && g[k] < 2.4) (sea[k] = 1, filled++)
  const land = sea.map((v) => 1 - v), toLand = reach(land, n, o.cell), toSea = reach(sea, n, o.cell)
  const q = new Int32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i
    // The border runs half-way between the last wet point and the first dry one.
    let v = sea[k] ? bed(toLand[k] - o.cell / 2) : max(g[k], min(1.2 + toSea[k] * 0.006, 4))
    q[k] = round(v / o.unit)
  }
  console.log(`  ${n}² at ${o.cell} m, land ${((100 * land.reduce((a, b) => a + b, 0)) / n / n).toFixed(0)} %, given back to the sea ${((filled * o.cell * o.cell) / 1e6).toFixed(1)} km², highest ${max(...Array.from({ length: n }, (_, j) => q.subarray(j * n, j * n + n).reduce((a, b) => max(a, b), -1e9))) * o.unit} m`)
  return q
}
function pack(q, n) {
  const lo = new Uint8Array(n * n), hi = new Uint8Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, l = i ? q[k - 1] : 0, u = j ? q[k - n] : 0, c = i && j ? q[k - n - 1] : 0
    const guess = i && j ? l + u - c : i ? l : u, d = q[k] - guess, v = d < 0 ? -2 * d - 1 : 2 * d
    if (v > 65535) throw new Error('step too large')
    lo[k] = v & 255
    hi[k] = v >> 8
  }
  return Buffer.concat([lo, hi])
}
/** `cell` metres to the pixel, from `lap` pixels inside the border to deep − lap pixels outside it, overlapping at the corners. */
const RING = { cell: 4, lap: 16, deep: 288, long: 4640 }
async function ring(fine) {
  const { height, info } = loadWorld(), S = info.size * info.cell, E = S / 2, { cell, lap, deep, long } = RING
  if (info.x0 !== -E || info.z0 !== -E) throw new Error('the inner map is not centred')
  // Outside the inner map: the far relief with the same correction along the border as in src/world/horizon.js.
  const { n, h } = fine, last = info.x0 + (info.size - 1) * info.cell
  const far = (x, z) => { const a = clamp((x + (n * 32) / 2) / 32, 0, n - 1.001), b = clamp((z + (n * 32) / 2) / 32, 0, n - 1.001), i = floor(a), j = floor(b), u = a - i, v = b - j, k = j * n + i; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v }
  const outer = (x, z) => {
    const e = hypot(max(Math.abs(x) - E, 0), max(Math.abs(z) - E, 0))
    if (!e) return height(clamp(x, -E, last), clamp(z, -E, last))
    return far(x, z) + (height(clamp(x, -E, last), clamp(z, -E, last)) - far(clamp(x, -E, E), clamp(z, -E, E))) * smooth(700, 0, e)
  }
  // A block that the inner map can see is laid out by the inner heights alone, as over there; the others by the far relief.
  const lay = (x, z) => (hypot(max(Math.abs(x) - E, 0), max(Math.abs(z) - E, 0)) < 330 ? height(x, z) : outer(x, z))
  const tex = json('public/tex/index.json').layers, albedo = Object.fromEntries(tex.map((l) => [l.name, l.albedo]))
  const color = KINDS.map((k) => k.far ?? [0, 1, 2].map((c) => lerp(albedo[k.layers[0]][c], albedo[k.layers[1]][c], k.mix * 0.8) * k.tint[c]))
  const srgb = (v) => round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1))
  const H = (long * cell) / 2, land = country({ x0: -H - 300, z0: -H - 300, S: 2 * H + 600 }, lay, color), px = Buffer.alloc(long * deep * 4 * 4)
  const { data: near, info: ni } = await sharp(out + 'ground-wide.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let sum = 0, count = 0, bad = 0
  for (let s = 0; s < 4; s++) for (let j = 0; j < deep; j++) for (let i = 0; i < long; i++) {
    const a = (i + 0.5) * cell - H, e = E + (j + 0.5 - lap) * cell, x = s < 2 ? a : s === 2 ? -e : e, z = s < 2 ? (s ? e : -e) : a
    const c = land(x, z, outer(x, z)), k = ((s * deep + j) * long + i) * 4
    for (let q = 0; q < 3; q++) px[k + q] = srgb(c[q])
    px[k + 3] = round(127.5 + 127.5 * c[3])
    if (j < lap && Math.abs(a) < E - 100) {
      const o = (floor((z + E) / S * ni.height) * ni.width + floor((x + E) / S * ni.width)) * 3, d = Math.abs(near[o] - px[k]) + Math.abs(near[o + 1] - px[k + 1]) + Math.abs(near[o + 2] - px[k + 2])
      sum += d / 3, count++
      if (d > 60) bad++
    }
  }
  await sharp(px, { raw: { width: long, height: deep * 4, channels: 4 } }).webp({ quality: 66, alphaQuality: 40, effort: 6 }).toFile(out + 'far.webp')
  console.log('far.webp', (statSync(out + 'far.webp').size / 1e6).toFixed(2), 'MB; along the border it differs from ground-wide.webp by', (sum / count).toFixed(1), 'of 255 on average,', ((100 * bad) / count).toFixed(1), '% of the pixels clearly')
}
/** The finest level of far.bin, read back. */
function finest() {
  const b = gunzipSync(readFileSync(out + 'far.bin')), { size: n, unit } = json('public/data/far.json').levels[0], h = new Float32Array(n * n)
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const v = b[k] | (b[n * n + k] << 8)
    h[k] = (v & 1 ? -((v + 1) >> 1) : v >> 1) + (i && j ? h[k - 1] + h[k - n] - h[k - n - 1] : i ? h[k - 1] : j ? h[k - n] : 0)
  }
  return { n, h: h.map((v) => v * unit) }
}
if (process.argv[1] === new URL(import.meta.url).pathname && !process.argv.includes('--ring')) {
  mkdirSync(`${CACHE}/tiles`, { recursive: true })
  const parts = [], head = []
  for (const o of LEVELS) {
    const q = await level(o)
    parts.push(pack(q, o.size))
    head.push({ size: o.size, cell: o.cell, x0: o.x0, z0: o.z0, unit: o.unit })
    const m = process.argv.indexOf('--map')
    if (m > 0) {
      const n = o.size, px = Buffer.alloc(n * n * 3)
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * n + i, h = q[k] * o.unit, s = (q[k + (i < n - 1 ? 1 : 0)] - q[k - (i ? 1 : 0)] + q[k + (j < n - 1 ? n : 0)] - q[k - (j ? n : 0)]) * o.unit / o.cell / 4
        const c = h < 0 ? [40, 70, max(90, 170 + h)] : [120 + h / 8, 130 + h / 10, 80 + h / 8].map((v) => v * (1 - 2.2 * s))
        c.forEach((v, e) => (px[k * 3 + e] = max(0, min(255, v))))
      }
      await sharp(px, { raw: { width: n, height: n, channels: 3 } }).png().toFile(process.argv[m + 1].replace('.png', `-${o.cell}.png`))
    }
  }
  const packed = gzipSync(Buffer.concat(parts), { level: 9 })
  writeFileSync(out + 'far.bin', packed)
  writeFileSync(out + 'far.json', JSON.stringify({ levels: head }))
  console.log('far.bin', (packed.length / 1e6).toFixed(2), 'MB', parts.map((p) => (gzipSync(p).length / 1e3).toFixed(0) + ' kB').join(' + '))
}
if (process.argv[1] === new URL(import.meta.url).pathname) await ring(finest())
