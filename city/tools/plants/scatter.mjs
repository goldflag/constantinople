// node tools/plants/scatter.mjs → public/tex/plants/wild.bin (gzip; Float32 × 5: x, z, scale, yaw, kind index into WILD)
// Woods and single trees of the country around the city. Trees of gardens, orchards and fields are planted by tools/layout.
// Woods and hedges follow the painted patches of public/data/ground-wide.webp, so run this again after tools/layout has written a new one.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { noise } from '../layout/lib.mjs'
import { KINDS, MAP } from '../../src/world/ground-kinds.js'
import { random } from './grow.mjs'

export const WILD = ['wood', 'pinewood', 'oak', 'pine', 'stonepine', 'cypress', 'plane', 'poplar', 'olive', 'bush', 'bramble', 'reeds', 'broom', 'bay']
const at = (f) => new URL('../../' + f, import.meta.url)
const { hypot, floor, min, max, abs } = Math
const info = JSON.parse(readFileSync(at('public/data/height.json'))), raw = readFileSync(at('public/data/height.bin')), h = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4)
const height = (x, z) => {
  const a = min(max((x - info.x0) / info.cell, 0), info.size - 1.001), b = min(max((z - info.z0) / info.cell, 0), info.size - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * info.size + i
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + info.size] * (1 - u) + h[k + info.size + 1] * u) * v
}
const ground = gunzipSync(readFileSync(at('public/data/ground.bin')))
const cell = (x, z) => {
  const i = floor(x - MAP.x0), j = floor(z - MAP.z0)
  if (i < 0 || j < 0 || i >= MAP.size || j >= MAP.size) return null
  const k = (j * MAP.size + i) * 2
  return { kind: KINDS[ground[k] & 31].name, street: (ground[k + 1] - 128) / MAP.sd }
}
const { data: wide, info: { width: W, height: H } } = await sharp(at('public/data/ground-wide.webp').pathname).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const linear = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), metre = W / (info.size * info.cell)
/** Brightness of the picture at x, z, averaged over about 2r metres. */
const light = (x, z, r = 0) => {
  const a = (x - info.x0) * metre, b = (z - info.z0) * metre, n = Math.round(r * metre)
  let sum = 0
  for (let q = -n; q <= n; q++) for (let p = -n; p <= n; p++) {
    const o = (min(H - 1, max(0, floor(b) + q)) * W + min(W - 1, max(0, floor(a) + p))) * 3
    sum += linear[wide[o]] * 0.3 + linear[wide[o + 1]] * 0.6 + linear[wide[o + 2]] * 0.1
  }
  return sum / (2 * n + 1) ** 2
}
/** 0 field … 1 wood: woods are the only dark patches in the picture that are wider than a hedge (country() in tools/layout/ground.mjs). */
const woodedOutside = (x, z) => min(1, max(0, (0.135 - light(x, z, 10)) / 0.07))
const geo = JSON.parse(readFileSync(at('data/geo.json')))
const edges = (line) => line.slice(1).map((p, i) => [line[i], p])
const flat = (l) => (Array.isArray(l?.[0]) ? l : [])
const wall = [...edges(flat(geo.walls.land.outer)), ...edges(flat(geo.walls.land.moat)), ...edges(flat(geo.walls.galata))]
const roads = geo.streets.flatMap((s) => edges(s.points).map((e) => [...e, s.width / 2])).filter(([[a, b], [c, d]]) => ![[a, b], [c, d]].every(([x, z]) => x > MAP.x0 && z > MAP.z0 && x < MAP.x0 + MAP.size && z < MAP.z0 + MAP.size))
/** Country roads beyond the ground map. */
const onRoad = (x, z) => roads.some(([[a, b], [c, e], w]) => { const l = (c - a) ** 2 + (e - b) ** 2 || 1, t = min(1, max(0, ((x - a) * (c - a) + (z - b) * (e - b)) / l)); return hypot(x - a - t * (c - a), z - b - t * (e - b)) < w + 5 })
const toWall = (x, z) => wall.reduce((d, [[a, b], [c, e]]) => { const l = (c - a) ** 2 + (e - b) ** 2 || 1, t = min(1, max(0, ((x - a) * (c - a) + (z - b) * (e - b)) / l)); return min(d, hypot(x - a - t * (c - a), z - b - t * (e - b))) }, 1e9)
const europe = geo.coast.find((c) => c.name === 'europe')
const r = random(41), out = [], slope = (x, z) => hypot(height(x + 6, z) - height(x - 6, z), height(x, z + 6) - height(x, z - 6)) / 12
const put = (kind, x, z, s) => out.push(x, z, s, r() * Math.PI * 2, WILD.indexOf(kind))
// The landward side, seen from the city: inside the land walls nothing grows wild from here.
const line = flat(geo.walls.land.outer)
const outside = (x, z) => { let best = 1e9, west = true; for (const [a, b] of edges(line)) { const lo = min(a[1], b[1]), hi = max(a[1], b[1]); if (z >= lo && z <= hi) { const X = a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1] || 1); if (abs(X - x) < best) (best = abs(X - x)), (west = x < X) } } return best < 1e9 ? west : null }
const horn = (x, z) => { // Is the point north of the Golden Horn? Walk south and look for water before the city.
  for (let q = z; q < z + 4200; q += 40) if (height(x, q) < -0.5) return true
  return false
}

// Clumps near the eye are planted tree by tree (src/world/plants.js), so the ground has to suit every one of them.
const groves = JSON.parse(readFileSync(at('public/tex/plants/plants.json'))).species
const spoiled = /ploughed|garden|house|slabs|square|quay|opus|lane|cobble|gravel|earth/, fits = (x, z) => { const c = cell(x, z); return height(x, z) > 1.2 && (!c || !(spoiled.test(c.kind) || c.street > -2.5)) }
/** A clump where there is room for all of it, otherwise those of its trees that find a place. */
function wood(kind, x, z, s) {
  const ring = Array.from({ length: 8 }, (_, i) => fits(x + Math.sin(i * 0.785) * 9 * s, z + Math.cos(i * 0.785) * 9 * s))
  if (ring.every(Boolean)) return put(kind, x, z, s), woods++
  for (const [name, , dx, dz, , k] of groves[kind][0].trees) if (fits(x + dx * s, z + dz * s) && (WILD.includes(name))) put(name, x + dx * s, z + dz * s, k * s), trees++
}
let woods = 0, trees = 0, rows = 0
const X0 = info.x0 + 30, X1 = -info.x0 - 30
for (let z = X0; z < X1; ) {
  const far = 15.5
  for (let x = X0; x < X1; ) {
    const d = hypot(x + 1500, z + 200), step = d < 4600 ? 15.5 : d < 6600 ? 21 : 27, px = x + (r() - 0.5) * step * 0.9, pz = z + (r() - 0.5) * step * 0.9
    x += step
    if (r() > (far / step) ** 1) continue
    const y = height(px, pz)
    if (y < 1.6) continue
    if (roads.length && onRoad(px, pz)) continue
    const c = cell(px, pz), n = noise(px / 420, pz / 420, 52) * 0.7 + slope(px, pz) * 1.6
    let k
    if (!c) k = woodedOutside(px, pz)
    else {
      // The mapped fields thin out towards the painted woods beyond, so that their edge does not show as a square.
      const e = min(px - MAP.x0, pz - MAP.z0, MAP.x0 + MAP.size - px), w = outside(px, pz)
      if (spoiled.test(c.kind) || c.street > -3) continue
      if (!(w === true || horn(px, pz)) || toWall(px, pz) < 60) continue
      k = min(1, max(0, (n - 0.42) * 4)) * min(1, 0.25 + max(0, 1500 - e) / 1200)
    }
    const s = (step / 15.5) ** 0.8, t = noise(px / 700, pz / 700, 77)
    if (k > 0.55 && r() < (k - 0.35) * 1.6) {
      wood(t > 0.58 || (y < 25 && t > 0.5) ? 'pinewood' : 'wood', px, pz, s * (0.85 + r() * 0.35))
    } else if (k > 0.2 && r() < 0.32) {
      // Loose edge of the wood
      const q = r()
      for (let i = 0; i < 2; i++) { const a = px + (r() - 0.5) * 9, b = pz + (r() - 0.5) * 9; if (fits(a, b)) put(q < 0.45 ? 'oak' : q < 0.65 ? 'pine' : q < 0.75 ? 'bay' : 'bush', a, b, 0.6 + r() * 0.5), trees++ }
    } else if (!c && d < 6000 && light(px, pz) < 0.075) {
      // A hedge between two fields: bushes, now and then a tree
      const q = r()
      put(q < 0.55 ? 'bush' : q < 0.75 ? 'bramble' : q < 0.88 ? 'oak' : q < 0.95 ? 'bay' : 'poplar', px, pz, q < 0.75 ? 1.1 + r() * 0.9 : 0.5 + r() * 0.45)
      rows++
    } else if (!c && r() < 0.05) {
      const q = r()
      put(q < 0.3 ? 'olive' : q < 0.5 ? 'cypress' : q < 0.68 ? 'pine' : q < 0.76 ? 'stonepine' : q < 0.88 ? 'oak' : q < 0.95 ? 'poplar' : 'plane', px, pz, 0.8 + r() * 0.4)
      trees++
    }
  }
  z += far
}
// Reeds where flat water meets land: head of the Golden Horn and the stream.
let reeds = 0
for (let k = 0; k < 400000 && reeds < 9000; k++) {
  const x = -4700 + r() * 2200, z = -6900 + r() * 4300, y = height(x, z)
  if (y < -0.35 || y > 0.7 || noise(x / 45, z / 45, 61) < 0.45) continue
  put('reeds', x, z, 0.75 + r() * 0.5)
  reeds++
}
for (const river of geo.rivers)
  for (const [a, b] of edges(river.points)) {
    const l = hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l
    for (let q = 0; q < l; q += 1.1) {
      const side = r() < 0.5 ? -1 : 1, off = side * (river.width / 2 + 0.6 + r() * 2.4), x = a[0] + ((b[0] - a[0]) * q) / l + nx * off, z = a[1] + ((b[1] - a[1]) * q) / l + nz * off, c = cell(x, z)
      if (noise(x / 30, z / 30, 62) < 0.42 || !c || !/bank|grass|scrub/.test(c.kind) || c.street > -1 || height(x, z) < 0.6) continue
      put(r() < 0.82 ? 'reeds' : 'bramble', x, z, 0.65 + r() * 0.45)
      reeds++
    }
  }
// Porticoed streets and palace buildings, for builds that do not ship monuments/ (see src/world/built.js)
const occupied = ['forums', 'palace'].flatMap((id) => JSON.parse(readFileSync(at(`monuments/${id}/footprint.json`))).occupied)
writeFileSync(at('public/tex/plants/built.json'), JSON.stringify({ occupied }))
const packed = gzipSync(Buffer.from(Float32Array.from(out).buffer), { level: 6 })
writeFileSync(at('public/tex/plants/wild.bin'), packed)
console.log('woods', woods, 'single trees', trees, 'in hedges', rows, 'reeds', reeds, 'file', (packed.length / 1e6).toFixed(2), 'MB')
