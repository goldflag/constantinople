// Turn the scans fetched by fetch.mjs into the two texture arrays.
//   node tools/textures/build.mjs [layer name or id …] [--jobs 7] [--sheet]     all layers when none is named
//   node tools/textures/build.mjs extras                                        noise.png, bluenoise.png, water_n.webp
// Output, per material id NN:
//   public/tex/{2k,1k}/NN_a.webp   rgb = sRGB base colour, a = roughness
//   public/tex/{2k,1k}/NN_n.webp   r,g = tangent-space normal (x = +u, y = +v), b = AO, a = height
// Orientation: the FIRST ROW OF THE FILE IS v = 0, so files look upside-down in a viewer. WebGPU uploads row 0 to v = 0
// without a flip, so with v pointing up the picture stands upright on the wall and green is +v as OpenGL expects.
import { fork } from 'node:child_process'
import { mkdir, readFile, writeFile, stat, rename } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { materials } from '../../kit/materials.js'
import { mean, meanRgb, pack, half, used } from './lib.mjs'
import { layers } from './layers.mjs'

const here = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.TEX_OUT || path.join(here, '../../public/tex')
const SHEETS = process.env.TEX_SHEETS || new URL('../../.cache/tex/check', import.meta.url).pathname
const nn = (id) => String(id).padStart(2, '0')

const flipRows = (b, w, h) => { const o = Buffer.alloc(b.length), r = w * 4; for (let y = 0; y < h; y++) b.copy(o, (h - 1 - y) * r, y * r, (y + 1) * r); return o }
async function save(file, buf, w, h, o) {
  const tmp = file + '.tmp'
  await sharp(flipRows(buf, w, h), { raw: { width: w, height: h, channels: 4 } }).webp({ exact: true, ...o }).toFile(tmp)
  await rename(tmp, file)
}

async function buildOne(m, sheet) {
  const t0 = Date.now(), make = layers[m.name]
  if (!make) throw new Error('no recipe for ' + m.name)
  used.clear()
  let t = await make(m)
  const info = { id: m.id, name: m.name, size: m.size, sources: [...used] }
  let zRange = t.zRange
  for (const res of ['2k', '1k']) {
    if (res === '1k') t = half(t)
    if (!zRange && res === '2k') zRange = null
    const p = pack(t, { zRange })
    // Colour survives lossy coding. Normal, AO and height are four unrelated signals: chroma subsampling would mix them,
    // so they go near-lossless.
    await save(path.join(OUT, res, nn(m.id) + '_a.webp'), p.A, p.w, p.h, { quality: res === '2k' ? 88 : 90, alphaQuality: 80, smartSubsample: true, effort: 4 })
    await save(path.join(OUT, res, nn(m.id) + '_n.webp'), p.N, p.w, p.h, { nearLossless: true, quality: 40, effort: 3 })
    if (res === '2k') { info.albedo = meanRgb(t).map((v) => +v.toFixed(4)); info.roughness = +mean(t.r).toFixed(3); info.relief = +p.span.toFixed(4) }
    if (sheet) await contact(p, path.join(SHEETS, nn(m.id) + '_' + m.name + (res === '2k' ? '_zoom' : '') + '.jpg'), m, res === '2k' ? 1000 : 2 * p.w)
  }
  console.log(`${nn(m.id)} ${m.name} ${((Date.now() - t0) / 1000).toFixed(1)}s albedo ${info.albedo.join(' ')} rough ${info.roughness} relief ${info.relief} m`)
  return info
}

/** W × W pixels under a low sun from the upper left: 2 × 2 tiles of the 1k set, or a corner of the 2k set. */
async function contact({ A, N, w, h }, file, m, W) {
  await mkdir(SHEETS, { recursive: true })
  const L = [-0.62, 0.52, 0.45], l = Math.hypot(...L), S = L.map((v) => v / l), out = Buffer.alloc(W * W * 3)
  const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = ((y % h) * w + (x % w)) * 4, nx = N[i] / 127.5 - 1, ny = N[i + 1] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    const d = Math.max(0, nx * S[0] + ny * S[1] + nz * S[2]), ao = N[i + 2] / 255, r = A[i + 3] / 255
    const H = [S[0], S[1], S[2] + 1], hl = Math.hypot(...H), nh = Math.max(0, (nx * H[0] + ny * H[1] + nz * H[2]) / hl), al = Math.max(0.02, r * r), dd = nh * nh * (al * al - 1) + 1, sp = Math.min(6, (al * al) / (dd * dd) / 4)
    for (let k = 0; k < 3; k++) {
      const a = lin[A[i + k]], c = m.metal > 0.5 ? a * (0.35 * ao + d * 0.4 + sp * 1.2) : a * (d * 1.25 * [1, 0.93, 0.8][k] + 0.38 * ao * [0.8, 0.95, 1.2][k]) + 0.04 * sp * d
      out[(y * W + x) * 3 + k] = 255 * Math.min(1, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
    }
  }
  await sharp(out, { raw: { width: W, height: W, channels: 3 } }).jpeg({ quality: 88 }).toFile(file)
}

// ---- main -----------------------------------------------------------------------------------------------------------
if (process.send) {
  process.on('message', async ({ id, sheet }) => {
    try { process.send({ ok: await buildOne(materials[id], sheet) }) } catch (e) { process.send({ fail: `${materials[id].name}: ${e.stack}` }) }
  })
} else {
  const argv = process.argv.slice(2), ji = argv.indexOf('--jobs'), jobs = Math.min(8, ji < 0 ? 7 : +argv.splice(ji, 2)[1])
  const sheet = argv.includes('--sheet'), names = argv.filter((a) => !a.startsWith('--'))
  for (const d of ['2k', '1k']) await mkdir(path.join(OUT, d), { recursive: true })
  if (names.includes('extras')) { const { extras } = await import('./extras.mjs'); await extras(OUT); names.splice(names.indexOf('extras'), 1); if (!names.length) process.exit(0) }
  const todo = materials.filter((m) => !names.length || names.includes(m.name) || names.includes(String(m.id)))
  const done = [], fails = []
  await Promise.all(Array.from({ length: Math.min(jobs, todo.length) }, () => new Promise((end) => {
    const next = (w) => { const m = todo.shift(); if (!m) { w?.kill(); return end() } // one process per layer: memory goes back between layers
      const c = fork(fileURLToPath(import.meta.url), { execArgv: ['--max-old-space-size=8192'] })
      c.on('message', (r) => { r.ok ? done.push(r.ok) : (fails.push(r.fail), console.error('FAILED', r.fail)); c.kill(); next() })
      c.send({ id: m.id, sheet }) }
    next()
  })))
  const file = path.join(OUT, 'index.json')
  const old = await readFile(file, 'utf8').then(JSON.parse, () => ({ layers: [] }))
  const all = new Map(old.layers.map((l) => [l.id, l]))
  for (const l of done) all.set(l.id, l)
  const doc = {
    note: 'Row 0 of every file is v = 0 (upload without flipY). *_a: sRGB base colour, alpha = roughness. *_n: rg = normal (x = +u, y = +v), b = AO, a = height. Decode with premultiplyAlpha none. albedo = mean linear RGB, relief = metres between height 0 and 1, size = metres per tile.',
    resolutions: { '2k': 2048, '1k': 1024 },
    layers: [...all.values()].sort((a, b) => a.id - b.id),
  }
  await writeFile(file, '{\n  "note": ' + JSON.stringify(doc.note) + ',\n  "resolutions": ' + JSON.stringify(doc.resolutions) + ',\n  "layers": [\n' + doc.layers.map((l) => '    ' + JSON.stringify(l)).join(',\n') + '\n  ]\n}\n')
  process.exit(fails.length ? 1 : 0)
}
