// Scans of newer things made to look as old as the city: softened brick, sand in the joints of the paving, faded and dirty roof tiles.
//   node tools/textures/age.mjs --from <dir with 2k/ and index.json as built> [layer name …] [--to dir]
// The scans themselves need not be on the disk: this works on the finished pictures. Never run it on its own results; `aged` in index.json
// marks them and it refuses. build.mjs applies the same recipes to what it makes anew.
// Mean colours of everything that also stands in rooms stay where they were (within 5 %), because the baked light was made with them.
import { copyFile, readFile, writeFile, mkdir, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { materials } from '../../kit/materials.js'
import { tex, toLin, blur, fbm, clamp, mix, smooth, lum, meanRgb, mean, map, quantiles, addHeight, half, pack } from './lib.mjs'

const nn = (id) => String(id).padStart(2, '0')
/** Bring the mean colour back to what it was. */
const keep = (t, want) => { const m = meanRgb(t); for (let i = 0; i < t.a.length; i++) t.a[i] = clamp((t.a[i] * want[i % 3]) / m[i % 3], 0.004, 0.88); return t }
const soften = (t, k, most) => { for (let i = 0; i < t.sx.length; i++) { const q = k / (1 + Math.hypot(t.sx[i], t.sy[i]) * most); t.sx[i] *= q; t.sy[i] *= q } }

/** Brick, at least as old as the wall: less orange, burnt ones less black, a haze of lime over all, joints not washed out so deep. */
function brick(t, where = null) {
  const N = t.w * t.h, want = meanRgb(t), k = new Float32Array(N), B = [0, 0, 0]
  for (let i = 0; i < N; i++) k[i] = smooth(1.9, 2.9, t.a[i * 3] / (t.a[i * 3 + 2] + 0.012)) * (where ? where[i] : 1)
  const mask = blur(k, t.w, t.h, 0.9), haze = fbm(t.w, t.h, Math.round((t.w / t.ppm) * 2.5), { oct: 7, seed: 301, gain: 0.62 }), near = blur(t.a, t.w, t.h, 0.012 * t.ppm, 3)
  let n = 0
  for (let i = 0; i < N; i++) if (mask[i] > 0.8) { n++; for (let c = 0; c < 3; c++) B[c] += t.a[i * 3 + c] }
  const lb = lum(...B.map((v) => v / n)), clay = [1.62, 0.87, 0.54], lime = [0.47, 0.4, 0.315]
  for (let i = 0; i < N; i++) {
    const [r, g, b] = [t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]], l = lum(r, g, b), m = mask[i], out = where ? where[i] : 1
    if (out <= 0) continue
    // Dark lines between brick and mortar are shadow twice over: the relief makes its own
    const ln = lum(near[i * 3], near[i * 3 + 1], near[i * 3 + 2]), lift = Math.max(1, (0.62 * ln) / Math.max(l, 1e-3)), film = smooth(-0.6, 2.2, haze[i]) * 0.42 * m
    for (let c = 0; c < 3; c++) {
      const v = [r, g, b][c] * lift, soft = lb * (Math.max(l * lift, 0.004) / lb) ** 0.68, old = mix(v * (soft / Math.max(l * lift, 1e-3)), clay[c] * soft, 0.45)
      t.a[i * 3 + c] = mix([r, g, b][c], mix(mix(v, old, m), lime[c], film), out)
    }
    t.o[i] = mix(t.o[i], 1 - (1 - t.o[i]) * 0.68, out)
    const q = mix(1, 0.8 / (1 + Math.hypot(t.sx[i], t.sy[i]) * 0.45), out)
    t.sx[i] *= q; t.sy[i] *= q
  }
  const m = meanRgb(t)
  return keep(t, want.map((v, c) => v * clamp(m[c] / v, 0.955, 1.045)))
}
/** Hewn stone: the scan is speckled like granite. */
function stone(t, k = 0.72) {
  const want = meanRgb(t), b = blur(t.a, t.w, t.h, 0.02 * t.ppm, 3)
  for (let i = 0; i < t.a.length; i++) t.a[i] = b[i] * (Math.max(t.a[i], 0.004) / Math.max(b[i], 0.004)) ** k
  for (let i = 0; i < t.o.length; i++) t.o[i] = 1 - (1 - t.o[i]) * 0.75
  soften(t, 0.88, 0.25)
  return keep(t, want)
}

export const age = {
  brick: (t) => brick(t),
  bands: (t) => {
    const N = t.w * t.h, red = new Float32Array(N)
    for (let i = 0; i < N; i++) red[i] = t.a[i * 3] / (t.a[i * 3 + 2] + 0.012) > 2.3 ? 1 : 0
    // Rows of the picture that belong to a brick band
    const row = Float32Array.from({ length: t.h }, (_, y) => mean(red.subarray(y * t.w, (y + 1) * t.w))), wide = blur(row, 1, t.h, 0.035 * t.ppm), where = new Float32Array(N)
    for (let y = 0; y < t.h; y++) where.fill(smooth(0.12, 0.26, wide[y]), y * t.w, (y + 1) * t.w)
    const old = brick({ ...t, a: t.a.slice(), o: t.o.slice(), sx: t.sx.slice(), sy: t.sy.slice() }, where)
    const s = stone(t)
    for (let i = 0; i < N; i++) { const k = where[i]; for (let c = 0; c < 3; c++) s.a[i * 3 + c] = mix(s.a[i * 3 + c], old.a[i * 3 + c], k); s.o[i] = mix(s.o[i], old.o[i], k); s.sx[i] = mix(s.sx[i], old.sx[i], k); s.sy[i] = mix(s.sy[i], old.sy[i], k) }
    return s
  },
  ashlar: (t) => stone(t, 0.8),
  /** Tiles: the scan is a new roof in the sun of Spain. Paler, browner; leaf mould and soot in the channels; crusts of lichen. */
  rooftile: (t) => {
    const N = t.w * t.h, [lo, hi] = quantiles(t.z, [0.12, 0.42]), n = fbm(t.w, t.h, 7, { oct: 7, seed: 311, gain: 0.6 }), f = fbm(t.w, t.h, 46, { oct: 5, seed: 312, gain: 0.68 }), m = meanRgb(t), lm = lum(...m)
    for (let i = 0; i < N; i++) {
      const q = [0, 1, 2].map((c) => t.a[i * 3 + c] / m[c]), l = lum(...[0, 1, 2].map((c) => t.a[i * 3 + c])) / lm, tone = 0.6 + 0.4 * l
      const clay = [0.312, 0.194, 0.136].map((v, c) => v * mix(l, q[c], 0.85) ** 0.92), dirt = smooth(hi, lo, t.z[i] + n[i] * 0.004)
      const crust = smooth(0.75, 1.5, f[i] * 0.75 + n[i] * 0.6) * (1 - dirt) * 0.5, moss = smooth(0.2, 1.6, n[i]) * dirt
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = clamp(mix(mix(clay[c], mix([0.105, 0.092, 0.074][c], [0.075, 0.085, 0.045][c], moss) * tone, dirt * 0.75), [0.3, 0.3, 0.25][c], crust), 0.01, 0.7)
      t.r[i] = Math.max(t.r[i], 0.88)
    }
    return keep(t, [0.306, 0.194, 0.136])
  },
  /** Great slabs: sand and dirt swept into the joints up to a finger below the top, edges rounded by wheels, faces slightly domed and dry. */
  paving: (t) => slabs(t, { deep: 0.0075, dome: 0.0045 }),
  marblefloor: (t) => {
    const want = meanRgb(t), near = blur(t.a, t.w, t.h, 0.05 * t.ppm, 3)
    for (let i = 0; i < t.r.length; i++) {
      const l = lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]), ln = lum(near[i * 3], near[i * 3 + 1], near[i * 3 + 2]), k = smooth(0.62, 0.36, l / ln)
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], [0.31, 0.262, 0.195][c], k * 0.85)
      t.o[i] = mix(t.o[i], 1, 0.4); t.sx[i] *= 1 - 0.5 * k; t.sy[i] *= 1 - 0.5 * k
    }
    return keep(t, want)
  },
  cobble: (t) => {
    const want = meanRgb(t), [lo, hi] = quantiles(t.z, [0.1, 0.34]), g = fbm(t.w, t.h, 90, { oct: 4, seed: 331, gain: 0.7 })
    for (let i = 0; i < t.r.length; i++) {
      const k = smooth(hi, lo, t.z[i])
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(t.a[i * 3 + c], [0.215, 0.176, 0.124][c] * (1 + 0.12 * g[i]), k * 0.7)
      t.o[i] = 1 - (1 - t.o[i]) * mix(1, 0.75, k); t.sx[i] *= 1 - 0.45 * k; t.sy[i] *= 1 - 0.45 * k
      t.r[i] = Math.max(t.r[i], 0.62)
    }
    return keep(t, want)
  },
  /** Pots: clouds from the kiln, lime from the water that seeps through, soot, thumb marks. */
  terracotta: (t) => {
    const want = meanRgb(t), cloud = fbm(t.w, t.h, 3, { oct: 6, seed: 321, gain: 0.55 }), bloom = fbm(t.w, t.h, 5, { oct: 7, seed: 322, gain: 0.66 }), pit = fbm(t.w, t.h, 80, { oct: 4, seed: 323, gain: 0.75 })
    for (let i = 0; i < t.r.length; i++) {
      const l = lum(t.a[i * 3], t.a[i * 3 + 1], t.a[i * 3 + 2]), dark = smooth(0.5, 2.4, cloud[i]), pale = smooth(-0.2, 2.2, bloom[i]), p = smooth(1.6, 2.5, pit[i])
      for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(mix(t.a[i * 3 + c] * (1 - 0.1 * cloud[i]), l * [1.35, 0.95, 0.74][c] * 0.72, dark * 0.45), [0.43, 0.32, 0.22][c], pale * 0.26) * (1 - 0.35 * p)
      t.r[i] = clamp(0.9 + 0.04 * pale - 0.05 * dark, 0.5, 1)
    }
    addHeight(t, map(fbm(t.w, t.h, 14, { oct: 4, seed: 324 }), (v) => v), 0.00035)
    return keep(t, want)
  },
  /** Bars and nails rust; only what hands touch keeps a shine. */
  iron: (t) => { const m = mean(t.r); map(t.r, (v) => clamp(0.74 + (v - m) * 0.5, 0.5, 0.95)); return t },
}

function slabs(t, { deep, dome }) {
  const { w, h, ppm } = t, N = w * h, want = meanRgb(t), low = blur(t.z, w, h, 0.09 * ppm), joint = new Float32Array(N), sand = fbm(w, h, 40, { oct: 6, seed: 341, gain: 0.7 }), heap = fbm(w, h, 9, { oct: 4, seed: 342 })
  for (let i = 0; i < N; i++) joint[i] = smooth(-0.0042, -0.0085, t.z[i] - low[i])
  const wide = blur(joint, w, h, 0.004 * ppm), rim = blur(joint, w, h, 0.02 * ppm), far = blur(joint, w, h, 0.09 * ppm), z = new Float32Array(N), high = quantiles(far, [0.97])[0]
  for (let i = 0; i < N; i++) {
    const j = clamp(wide[i] * 1.25), near = clamp(rim[i] * 2.2), fill = clamp(j * (0.93 + 0.1 * heap[i])), grain = 1 + 0.13 * sand[i] + 0.1 * heap[i]
    const dust = clamp(near * 0.55 + smooth(0.6, 2, heap[i]) * 0.18) * (1 - j)
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = mix(mix(t.a[i * 3 + c], [0.3, 0.255, 0.19][c] * grain, dust * 0.6), [0.262, 0.216, 0.153][c] * grain, fill)
    // The joint is nearly full: hardly any of the drop is left, and what lies in it is sand
    const s = 1 - 0.78 * Math.max(j, near * 0.75)
    t.sx[i] *= s; t.sy[i] *= s
    t.o[i] = mix(1 - (1 - t.o[i]) * 0.55, 0.9, j)
    t.r[i] = mix(0.5 + 0.42 * t.r[i], 0.94, Math.max(j, dust * 0.7))
    t.z[i] = mix(t.z[i], low[i] - deep + sand[i] * 0.0008, j)
    z[i] = -dome * clamp(far[i] / high)
  }
  addHeight(t, blur(z, w, h, 0.012 * ppm))
  const grit = map(sand.slice(), (v, i) => v * clamp(wide[i] * 1.25))
  addHeight(t, grit, 0.0007)
  return keep(t, want)
}

/** Puts what is known about some layers into index.json: one line each, by number. */
export async function writeIndex(file, done) {
  const old = await readFile(file, 'utf8').then(JSON.parse, () => ({ layers: [] })), all = new Map(old.layers.map((l) => [l.id, l]))
  for (const l of done) all.set(l.id, l)
  const note = 'Row 0 of every file is v = 0 (upload without flipY). *_a: sRGB base colour, alpha = roughness. *_n: rg = normal (x = +u, y = +v), b = AO, a = height. Decode with premultiplyAlpha none. albedo = mean linear RGB, relief = metres between height 0 and 1, size = metres per tile. aged: went through age.mjs.'
  const lines = [...all.values()].sort((a, b) => a.id - b.id).map((l) => '    ' + JSON.stringify(l)).join(',\n')
  await writeFile(file, '{\n  "note": ' + JSON.stringify(note) + ',\n  "resolutions": ' + JSON.stringify({ '2k': 2048, '1k': 1024 }) + ',\n  "layers": [\n' + lines + '\n  ]\n}\n')
}

// ---- finished pictures -------------------------------------------------------------------------------------------------
const flip = (b, w, h) => { const o = Buffer.alloc(b.length), r = w * 4; for (let y = 0; y < h; y++) b.copy(o, (h - 1 - y) * r, y * r, (y + 1) * r); return o }
export async function open(dir, m, info) {
  const get = async (k) => { const { data, info: i } = await sharp(path.join(dir, '2k', nn(m.id) + `_${k}.webp`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return [flip(data, i.width, i.height), i.width, i.height] }
  const [[A, w, h], [N]] = await Promise.all([get('a'), get('n')]), t = tex(w, h, w / m.size)
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) t.a[i * 3 + c] = toLin(A[i * 4 + c] / 255)
    t.r[i] = A[i * 4 + 3] / 255
    const x = N[i * 4] / 127.5 - 1, y = N[i * 4 + 1] / 127.5 - 1, z = Math.sqrt(Math.max(0.02, 1 - x * x - y * y))
    t.sx[i] = x / z; t.sy[i] = y / z; t.o[i] = N[i * 4 + 2] / 255; t.z[i] = (N[i * 4 + 3] / 255 - 0.5) * info.relief
  }
  return t
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d)
  const OUT = path.resolve(opt('--to', fileURLToPath(new URL('../../public/tex', import.meta.url)))), from = path.resolve(opt('--from', OUT)), was = JSON.parse(await readFile(path.join(from, 'index.json')))
  const save = async (file, buf, w, h, o) => { await sharp(flip(buf, w, h), { raw: { width: w, height: h, channels: 4 } }).webp({ exact: true, ...o }).toFile(file + '.tmp'); await rename(file + '.tmp', file) }
  for (const r of ['1k', '2k']) await mkdir(path.join(OUT, r), { recursive: true })
  const done = []
  for (const m of materials.filter((m) => age[m.name] && (!args.length || args.includes(m.name)))) {
    const info = was.layers.find((l) => l.id === m.id)
    if (info.aged) { console.log(m.name + ' is aged already; give the pictures as built with --from'); continue }
    let t = age[m.name](await open(from, m, info))
    const next = { ...info, albedo: meanRgb(t).map((v) => +v.toFixed(4)), roughness: +mean(t.r).toFixed(3), aged: 1 }
    for (const res of ['2k', '1k']) {
      if (res === '1k') t = half(t)
      const p = pack(t)
      if (res === '2k') next.relief = +p.span.toFixed(4)
      await save(path.join(OUT, res, nn(m.id) + '_a.webp'), p.A, p.w, p.h, { quality: res === '2k' ? 88 : 90, alphaQuality: 80, smartSubsample: true, effort: 4 })
      await save(path.join(OUT, res, nn(m.id) + '_n.webp'), p.N, p.w, p.h, { nearLossless: true, quality: 40, effort: 3 })
    }
    done.push(next)
    console.log(m.name, 'albedo', info.albedo.join(' '), '→', next.albedo.join(' '), 'rough', next.roughness, 'relief', next.relief)
  }
  const list = path.join(OUT, 'index.json')
  if (!existsSync(list)) await copyFile(path.join(from, 'index.json'), list)
  await writeIndex(list, done)
}
