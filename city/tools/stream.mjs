// node tools/stream.mjs   packs public/ into stream/, the form in which the city goes over the net (see "Loading in stages" in ARCHITECTURE.md).
// Everything in stream/ is named after its content and never changes, so browsers and servers may keep it for ever. Only city.json, which names the list, is new each time.
// Unchanged sources are taken from the last run. --check unpacks every file again and compares it with its source.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { deflateSync, gunzipSync, inflateSync } from 'node:zlib'
import sharp from 'sharp'
import { shuffle, unshuffle } from '../src/engine/unpack.js'
import { headOf, lightHead } from '../src/engine/light-head.js'
import { materials } from '../kit/materials.js'
import { KINDS } from '../src/world/ground-kinds.js'

const root = new URL('..', import.meta.url).pathname, OUT = root + 'stream/', MB = 2 ** 20
const VERSION = '1' // change it when the same source has to give another result
const NEAR = 320 // meshes that are only drawn nearer than this many metres come later, in packs
const CLASSES = [50, 130, NEAR], PACK = 1.3e6 // packs hold meshes of like range, about this many bytes unpacked
const SMALL = 3000 // meshes below this many bytes are not worth the wait

const hash = (b) => createHash('sha256').update(b).digest('base64url').replace(/[-_]/g, '').slice(0, 14)
const plain = (b) => (b[0] === 31 && b[1] === 139 ? gunzipSync(b) : b)
const own = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
const four = (n) => (n + 3) & ~3

/** One packed file: deflate(length of the description, description, byte planes). */
function pack(buffer, segments, check) {
  const head = Buffer.from(JSON.stringify({ size: buffer.byteLength, segments })), n = Buffer.alloc(4), body = shuffle(buffer, segments)
  n.writeUInt32LE(head.length)
  const out = deflateSync(Buffer.concat([n, head, body]), { level: 9 })
  if (check) check(new Uint8Array(unshuffle(body, segments, buffer.byteLength)), new Uint8Array(buffer))
  return out
}
const same = (what) => (a, b) => { for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) throw new Error(what + ' differs at ' + i) }
/** Collects arrays of a new file with their segments. */
class Arrays {
  constructor() { Object.assign(this, { list: [], segments: [], size: 0 }) }
  put(source, at, kind, n, c, k) {
    const wide = { fix: 4, f32: 4, u32: 4, u16: 2, u8: 1 }[kind], length = n * c * wide, here = this.size
    this.list.push([here, new Uint8Array(source, at, length)])
    this.segments.push([kind, here, n, c, ...(k === undefined ? [] : [k])])
    this.size = four(here + length)
    return here
  }
  mesh(source, base, m) {
    const near = (a) => a.map((v) => +v.toFixed(4))
    return {
      n: m.n, tris: m.tris, wide: m.wide, min: near(m.min), max: near(m.max),
      pos: this.put(source, base + m.pos, 'fix', m.n, 3, 11), nor: this.put(source, base + m.nor, 'u8', m.n, 4), uv: this.put(source, base + m.uv, 'fix', m.n, 2, 11),
      col: this.put(source, base + m.col, 'u8', m.n, 4), idx: this.put(source, base + m.idx, m.wide ? 'u32' : 'u16', m.tris, 3),
    }
  }
  /** With a JSON head in front, the arrays move back by its length: model files keep the form of kit/model.js. */
  file(json) {
    let text = json ? JSON.stringify(json) : null, front = 0
    if (text) { text = Buffer.from(text + ' '.repeat(four(Buffer.byteLength(text)) - Buffer.byteLength(text))); front = 4 + text.length }
    const out = new Uint8Array(front + this.size)
    if (text) { new DataView(out.buffer).setUint32(0, text.length, true); out.set(text, 4) }
    for (const [at, a] of this.list) out.set(a, front + at)
    return { buffer: out.buffer, segments: [...(text ? [['raw', 0, front]] : []), ...this.segments.map(([kind, at, ...r]) => [kind, front + at, ...r])] }
  }
}

// ---------------------------------------------------------------- monuments, houses, ships
const weight = (m) => m.n * 28 + m.tris * 3 * (m.wide ? 4 : 2)
const materialsOf = (source, base, m, set) => { const a = new Uint8Array(source, base + m.nor, m.n * 4); for (let i = 3; i < a.length; i += 4) set.add(a[i]) }

function model(id) {
  const source = own(readFileSync(root + `public/models/${id}.bin`)), { head: h, base } = headOf(source), out = [], near = [], first = new Arrays()
  const later = (m, far, inside, places) => id !== 'ships' && far <= NEAR && weight(m) > SMALL && near.push({ m, far, inside, places })
  for (const p of h.parts) later(p.mesh, p.far, p.interior || p.far <= CLASSES[1], [[...p.mesh.min, ...p.mesh.max]])
  for (const p of h.protos) {
    if (p.name.endsWith('#walls')) continue // collision
    const a = new Float32Array(source, base + p.instances, p.count * 13), places = []
    for (let k = 0; k < p.count; k++) {
      const m = a.subarray(k * 13), s = Math.max(Math.hypot(m[0], m[4], m[8]), Math.hypot(m[1], m[5], m[9]), Math.hypot(m[2], m[6], m[10])), { min, max } = p.lods[0].mesh
      const c = min.map((v, i) => (v + max[i]) / 2), r = Math.hypot(...min.map((v, i) => max[i] - v)) / 2 * s, at = [0, 4, 8].map((o) => m[o] * c[0] + m[o + 1] * c[1] + m[o + 2] * c[2] + m[o + 3])
      places.push([...at.map((v) => v - r), ...at.map((v) => v + r)])
    }
    for (const l of p.lods) later(l.mesh, l.far, p.interior, places)
  }
  for (const q of near) {
    const n = q.places.length || 1
    q.x = q.places.reduce((s, b) => s + b[0] + b[3], 0) / n
    q.z = q.places.reduce((s, b) => s + b[2] + b[5], 0) / n
    q.size = weight(q.m)
  }
  // Packs: like range, inside or outside, then halved across the longer side until they are small enough
  const packs = [], cut = (list) => {
    const size = list.reduce((s, q) => s + q.size, 0)
    if (size <= PACK || list.length === 1) return packs.push(list)
    const wide = (k) => Math.max(...list.map((q) => q[k])) - Math.min(...list.map((q) => q[k])), k = wide('x') > wide('z') ? 'x' : 'z'
    if (wide(k) > 0) list.sort((a, b) => a[k] - b[k])
    let s = 0, i = 0
    while (i < list.length - 1 && s + list[i].size / 2 < size / 2) s += list[i++].size
    i = Math.max(1, i)
    cut(list.slice(0, i))
    cut(list.slice(i))
  }
  for (const [i, far] of CLASSES.entries()) for (const inside of [false, true]) {
    const list = near.filter((q) => q.far <= far && q.far > (CLASSES[i - 1] ?? 0) && !!q.inside === inside)
    if (list.length) cut(list)
  }
  const moved = new Map(), chunks = packs.map((list, c) => {
    const a = new Arrays(), used = new Set()
    for (const { m } of list) { moved.set(m, { ...a.mesh(source, base, m), c }); materialsOf(source, base, m, used) }
    const { buffer, segments } = a.file(), file = `models/${id}/${c}`
    out.push([file, pack(buffer, segments, workerData?.check && close(file))])
    return { file, bytes: out.at(-1)[1].length, inside: list[0].inside ? 1 : 0, materials: [...used].sort((a, b) => a - b), places: list.flatMap((q) => q.places.map((b) => [q.far, ...b])) }
  })
  const early = new Set(), mesh = (m) => moved.get(m) ?? (materialsOf(source, base, m, early), first.mesh(source, base, m))
  const parts = h.parts.map((p) => ({ ...p, mesh: mesh(p.mesh) }))
  const protos = h.protos.map((p) => {
    // Sixteen thousandths of a metre and of a turn: no difference to see, and far fewer digits to send
    const a = new Float32Array(source, base + p.instances, p.count * 13).map((v, i) => (i % 13 === 12 ? v : Math.round(v * 16384) / 16384))
    return { ...p, lods: p.lods.map((l) => ({ far: l.far, mesh: mesh(l.mesh) })), instances: first.put(a.buffer, 0, 'f32', p.count, 13) }
  })
  const c = h.collider, collider = c && { ...c, pos: first.put(source, base + c.pos, 'fix', c.n, 3, 11), idx: first.put(source, base + c.idx, 'u32', c.tris, 3) }
  const whole = { ...h, parts, protos, collider, chunks: chunks.map(({ places, ...q }) => q) }
  if (existsSync(root + `public/models/${id}.light`)) {
    const b = own(readFileSync(root + `public/models/${id}.light`))
    whole.light = lightHead(b)
    out.push([`models/${id}.light`, light(b)])
  }
  const { buffer, segments } = first.file(whole)
  out.push([`models/${id}.bin`, pack(buffer, segments, workerData?.check && close(id))])
  return { out, early: [...early], chunks }
}
/** Fixed-point numbers may differ by a rounding step, nothing else may. */
const close = (what) => (a, b) => {
  let i = 0
  const x = new Float32Array(a.buffer), y = new Float32Array(b.buffer)
  for (; i < x.length; i++) if (!(x[i] === y[i] || Math.abs(x[i] - y[i]) < 2.6e-4) && new Uint32Array(a.buffer, i * 4, 1)[0] !== new Uint32Array(b.buffer, i * 4, 1)[0]) throw new Error(`${what} differs at ${i * 4}: ${x[i]} ${y[i]}`)
}

// ---------------------------------------------------------------- baked light
function light(b) {
  const { head: h, base } = headOf(b), s = [['raw', 0, base]]
  // Half floats with 6 of their 10 binary places: steps of less than one per cent, between which the graphics chip interpolates
  const rough = (at, n) => { const v = new Uint16Array(b, at, n); for (let i = 0; i < n; i++) v[i] = Math.min(0x7bf0, ((v[i] & 0x7fff) + 8) & 0x7ff0) | (v[i] & 0x8000) }
  const put = (at, n) => { rough(at, n * 4); s.push(['u16', at, n, 4]) }
  for (const v of h.volumes) {
    const n = v.n[0] * v.n[1] * v.n[2]
    for (let q = 0; q < 3; q++) put(base + v.offset + q * n * 8, n)
    if (v.outside !== undefined) s.push(['u8', base + v.outside, n, 1])
  }
  if (h.mirrors) {
    const o = base + h.mirrors.offset, count = new DataView(b).getUint32(o, true)
    s.push(['raw', o, 4 + count * 16])
    if (count) put(o + 4 + count * 16, count * h.mirrors.width * h.mirrors.height)
  }
  return pack(b, s, workerData?.check && same('light'))
}

// ---------------------------------------------------------------- everything else
function figure(path) {
  const b = own(readFileSync(root + 'public/' + path)), { head: h, base } = headOf(b), s = [['raw', 0, base]]
  if (h.bones) for (const c of h.clips) s.push( // a skeleton; figures only name the clips they use
    ['fix', base + c.at, c.frames, h.bones.length * 12, 14])
  else for (const { mesh: m } of h.lods) s.push(['fix', base + m.pos, m.n, 3, 14], ['u8', base + m.nor, m.n, 4], ['fix', base + m.uv, m.n, 2, 13], ['u8', base + m.col, m.n, 4], ['u8', base + m.bone, m.n, 4], ['u8', base + m.weight, m.n, 4], [m.n >= 65536 || m.wide ? 'u32' : 'u16', base + m.idx, m.tris, 3])
  return { out: [[path, pack(b, s, workerData?.check && close(path))]] }
}
function data(path, from = 'public/') {
  const b = own(plain(readFileSync(root + from + path))), n = b.byteLength
  let s = [['raw', 0, n]], check = same(path)
  if (path.endsWith('.json')) { const t = Buffer.from(JSON.stringify(JSON.parse(Buffer.from(b)))); return { out: [[path, pack(own(t), [['raw', 0, t.length]])]] } }
  if (path === 'data/height.bin') { const N = Math.sqrt(n / 4); s = [['grid', 0, N, N, 7]]; check = (a, q) => { const x = new Float32Array(a.buffer), y = new Float32Array(q.buffer); x.forEach((v, i) => { if (Math.abs(v - y[i]) > 0.0041) throw new Error('height ' + i) }) } }
  if (path === 'data/ground.bin') { const N = Math.sqrt(n / 2); s = [['plane', 0, N * N, 2, 0], ['plane', 1, N * N, 2, N]] }
  if (path === 'data/layout.bin') { const c = JSON.parse(readFileSync(root + 'public/data/layout.json')).stride; s = [['f32', 0, n / 4 / c, c]] }
  if (path === 'data/plots.bin' || path === 'tex/plants/wild.bin') s = [['f32', 0, n >> 4, 4], ['raw', (n >> 4) << 4, n & 15]]
  if (path === 'tex/plants/plants.bin') {
    s = []
    for (const v of Object.values(JSON.parse(readFileSync(root + 'public/tex/plants/plants.json')).species).flat()) for (const l of v.lods) s.push(['u16', l.pos, l.n, 4], ['u8', l.nor, l.n, 4], ['u16', l.uv, l.n, 2], ['u8', l.ext, l.n, 4], [l.wide ? 'u32' : 'u16', l.idx, l.tris, 3])
  }
  return { out: [[path, pack(b, s, check)]] }
}
/** Pictures. Reliefs hold four unrelated numbers per pixel; as four grey pictures one below the other they lose far less, and are a third of the size. */
async function picture(path) {
  const source = readFileSync(root + 'public/' + path), m = /^tex\/(1k|figures)\/(\d+_([an])\.webp)$/.exec(path)
  if (!m) return { out: [[path, source]] }
  const [, dir, name, kind] = m, out = [], full = dir === '1k' ? 'tex/full/' : 'tex/figures/', small = dir === '1k' ? 'tex/half/' : 'tex/figures-half/'
  if (kind === 'a') {
    out.push([small + name, await sharp(source).resize(512, 512).webp({ quality: 86, alphaQuality: 86, effort: 4, exact: true }).toBuffer()])
    const again = await sharp(source).webp({ quality: 90, alphaQuality: 90, effort: 4, exact: true }).toBuffer()
    out.push([full + name, again.length < source.length * 0.95 ? again : source])
  } else
    for (const [to, size, quality] of [[small, 512, 86], [full, 1024, 88]]) {
      const x = await sharp(source).ensureAlpha().resize(size, size).raw().toBuffer(), grey = Buffer.alloc(size * size * 4)
      for (let c = 0; c < 4; c++) for (let i = 0; i < size * size; i++) grey[c * size * size + i] = x[i * 4 + c]
      out.push([to + name, await sharp(grey, { raw: { width: size, height: size * 4, channels: 1 } }).webp({ quality, effort: 4 }).toBuffer()])
    }
  return { out }
}

// ---------------------------------------------------------------- many at a time
const jobs = { model, figure, data, picture }
if (!isMainThread) {
  sharp.concurrency(1)
  parentPort.on('message', async ([i, job, args]) => {
    try { parentPort.postMessage([i, await jobs[job](...args)]) } catch (e) { parentPort.postMessage([i, null, job + ' ' + args[0] + ': ' + (e.stack ?? e)]) }
  })
} else {
  const check = process.argv.includes('--check'), t0 = performance.now(), dir = (d) => readdirSync(root + 'public/' + d).map((f) => d + '/' + f)
  mkdirSync(OUT, { recursive: true })
  const old = existsSync(OUT + '.last.json') ? JSON.parse(readFileSync(OUT + '.last.json')) : {}
  const list = []
  for (const f of dir('models')) if (f.endsWith('.bin') && !/\/test-/.test(f)) { const id = f.slice(7, -4); list.push(['model', [id], [f, `models/${id}.light`]]) }
  for (const f of dir('models/figures')) if (f.endsWith('.bin')) list.push(['figure', [f], [f]]); else if (f.endsWith('.json')) list.push(['data', [f], [f]])
  for (const f of [...dir('data'), 'models/index.json', 'tex/index.json', ...dir('tex/plants')]) if (/\.(bin|json|hdr)$/.test(f)) list.push(['data', [f], [f, 'data/layout.json', 'tex/plants/plants.json']])
  for (const f of ['geo.json', 'sites.json']) list.push(['data', ['data/' + f, ''], ['../data/' + f]])
  for (const f of [...dir('data'), ...dir('tex/1k'), ...dir('tex/figures'), ...dir('tex/plants'), 'tex/noise.png']) if (/\.(webp|png)$/.test(f)) list.push(['picture', [f], [f]])
  const code = hash(readFileSync(new URL(import.meta.url))) + hash(readFileSync(root + 'src/engine/unpack.js')) + VERSION
  const now = {}, results = [], open = []
  for (const [i, [job, args, sources]] of list.entries()) {
    const key = hash(code + job + JSON.stringify(args) + sources.map((f) => (existsSync(root + 'public/' + f) ? hash(readFileSync(root + 'public/' + f)) : '-')).join())
    const last = old[key]
    if (!check && last?.files.every(([, name]) => existsSync(OUT + name))) (now[key] = last), (results[i] = last)
    else open.push([i, job, args, key])
  }
  // Long ones first, so that no thread is left alone with a big one at the end
  const bytes = ([i]) => list[i][2].slice(0, 2).reduce((s, f) => s + (existsSync(root + 'public/' + f) ? statSync(root + 'public/' + f).size : 0), 0)
  open.sort((a, b) => bytes(b) - bytes(a))
  let left = open.length, failed = 0
  if (left) console.log(`Packing ${left} of ${list.length} sources`)
  await Promise.all(Array.from({ length: Math.min(left, Math.max(2, Math.min(10, availableParallelism() - 4))) }, () => new Promise((done) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { check } }), next = () => { const o = open.shift(); if (o) w.postMessage((w.job = o).slice(0, 3)); else { w.terminate(); done() } }
    w.on('message', ([i, r, error]) => {
      if (error) { failed++; console.error(error.split('\n').slice(0, 2).join(' ')) } else {
        const ext = ([p, b]) => (/\.(webp|png)$/.exec(p)?.[0] ?? '.bin'), files = r.out.map(([p, b]) => { const name = hash(b) + ext([p, b]); if (!existsSync(OUT + name)) { writeFileSync(OUT + name + '.tmp', b); renameSync(OUT + name + '.tmp', OUT + name) } return [p, name, b.length] })
        now[w.job[3]] = results[i] = { files, ...(r.chunks && { early: r.early, chunks: r.chunks }) }
      }
      next()
    })
    w.on('error', (e) => { failed++; console.error(e); done() })
    next()
  })))
  if (failed) { console.error(failed + ' failed, nothing changed'); process.exit(1) }

  // The list of files, and what is wanted before anybody can go in: all that is seen from the square in front of Hagia Sophia, where walks begin.
  const files = {}
  for (const r of results) for (const [p, name, n] of r.files) files[p] = [name, n]
  const sites = JSON.parse(readFileSync(root + 'data/sites.json')), start = begin(sites), first = []
  const used = new Map(), use = (m, w) => used.set(m, (used.get(m) ?? 0) + w)
  for (const [i, r] of results.entries()) {
    if (!r.chunks) continue
    const s = sites.find((q) => q.id === list[i][1][0]) ?? { x: 0, y: 0, z: 0, yaw: 0 }, dx = start.x - s.x, dz = start.z - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw)
    const e = [dx * c - dz * n, start.y - s.y, dx * n + dz * c] // the start as this model sees it
    for (const m of r.early) use(m, 1)
    for (const q of r.chunks) {
      const d = Math.min(...q.places.map(([far, ...b]) => Math.hypot(...e.map((v, k) => Math.max(0, b[k] - v, v - b[k + 3]))) - far))
      if (d < 0 && !q.inside) { first.push(q.file); for (const m of q.materials) use(m, 100) }
    }
  }
  const early = (p) => (/^(data|tex\/half)\//.test(p) && !/^data\/life/.test(p)) || /^models\/[^/]+\.bin$|^models\/index|^tex\/[^/]+$/.test(p) || /^tex\/plants\/(?!twig_.0|far_.[01])/.test(p)
  const order = (p) => (/^data\/(height|sites|geo)/.test(p) ? 0 : /^tex\/half|^tex\/[^/]+$|^data/.test(p) ? 1 : 2)
  const boot = Object.keys(files).filter(early).sort((a, b) => order(a) - order(b)).concat(first)
  const ground = new Set(KINDS.flatMap((k) => k.layers))
  for (const m of materials) if (ground.has(m.name)) use(m.id, 1000)
  const sharpest = [...used].sort((a, b) => b[1] - a[1]).map(([m]) => m).filter((m) => files[`tex/full/${String(m).padStart(2, '0')}_a.webp`]) // the most seen first
  const text = Buffer.from(JSON.stringify({ files, boot, materials: sharpest })), city = pack(own(text), [['raw', 0, text.length]])
  const name = hash(city) + '.bin'
  writeFileSync(OUT + name, city)
  writeFileSync(OUT + 'city.json', JSON.stringify({ list: name }))
  writeFileSync(OUT + '.last.json', JSON.stringify(now))
  // What no list names any more
  const keep = new Set([name, 'city.json', '.last.json', ...Object.values(files).map(([f]) => f)])
  for (const f of readdirSync(OUT)) if (!keep.has(f) && /^[A-Za-z0-9]{14}\.(bin|webp|png)(\.tmp)?$/.test(f)) unlinkSync(OUT + f)
  const sum = (l) => (l.reduce((s, p) => s + files[p][1], 0) / MB).toFixed(1), all = Object.keys(files), rest = all.filter((p) => !boot.includes(p)), kind = {}
  for (const p of boot) { const k = first.includes(p) ? 'detail at the start' : p.replace(/^(models|tex\/half|tex\/plants|tex|data).*/, '$1'); (kind[k] ??= []).push(p) }
  console.log(`${all.length} files, ${sum(all)} MB in ${((performance.now() - t0) / 1000).toFixed(0)} s`)
  console.log(`before going in: ${boot.length} files, ${sum(boot)} MB (${Object.entries(kind).map(([k, l]) => `${k} ${sum(l)}`).join(', ')})`)
  for (const [k, re] of [['detail', /^models\/[^/]+\/\d+$/], ['room light', /\.light$/], ['people and animals', /figures|^data\/life/], ['sharp surfaces', /^tex\/full/], ['sharp plants', /^tex\/plants/]]) { const l = rest.filter((p) => re.test(p)); console.log(`later, ${k}: ${l.length} files, ${sum(l)} MB`) }
}

/** The first stop of the Augustaion in world coordinates. */
function begin(sites) {
  const s = sites.find((q) => q.id === 'augustaion'), { head: h } = headOf(own(readFileSync(root + 'public/models/augustaion.bin'))), p = h.stops.find((q) => q.title === 'The Augustaion') ?? h.stops[0], c = Math.cos(s.yaw), n = Math.sin(s.yaw)
  return { x: s.x + p.x * c + p.z * n, y: s.y + p.y, z: s.z - p.x * n + p.z * c }
}
