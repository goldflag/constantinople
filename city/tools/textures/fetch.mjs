// Download the CC0 scans listed in sources.mjs.
//   node tools/textures/fetch.mjs [--out dir] [--jobs 20] [name…]
// Everything arrives at 1k first, so that the build can start; colour and normal maps follow at 2k (roughness, AO and
// displacement stay at 1k, they are smooth). Resumable: finished files are skipped, partial ones continue with a Range request. Every request gives up after
// 60 s without data or 15 min in total, and is retried. ambientCG ships zips with previews and Blender files, so only
// the map entries are read, straight out of the remote archive with Range requests.
import { mkdir, stat, open, rename, writeFile, readFile } from 'node:fs/promises'
import { inflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { polyhaven, ambientcg, hdri } from './sources.mjs'

const argv = process.argv.slice(2)
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv.splice(i, 2)[1] }
export const SCRATCH = opt('out', process.env.TEX_SRC || new URL('../../.cache/tex/src', import.meta.url).pathname)
const JOBS = +opt('jobs', 20)
const only = new Set(argv)
const want = (n) => !only.size || only.has(n)
const UA = { 'user-agent': 'city-build' }
const exists = (f) => stat(f).then((s) => s.size, () => 0)

async function request(url, headers = {}, onChunk) {
  const ac = new AbortController()
  const total = setTimeout(() => ac.abort(new Error('total timeout')), 15 * 60e3)
  let idle = setTimeout(() => ac.abort(new Error('stalled')), 60e3)
  try {
    const r = await fetch(url, { headers: { ...UA, ...headers }, signal: ac.signal, redirect: 'follow' })
    if (!r.ok) throw new Error(`${r.status} ${url}`)
    const out = []
    for await (const c of r.body) {
      clearTimeout(idle)
      idle = setTimeout(() => ac.abort(new Error('stalled')), 60e3)
      if (onChunk) await onChunk(c, r); else out.push(c)
    }
    return { r, data: onChunk ? null : Buffer.concat(out) }
  } finally { clearTimeout(total); clearTimeout(idle) }
}

async function retry(fn, n = 8) {
  for (let i = 0; ; i++) {
    try { return await fn() } catch (e) {
      if (i >= n || /^40[34]/.test(e.message)) throw e
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
    }
  }
}

async function download(url, file, size, md5) {
  if (await exists(file)) return
  const part = file + '.part'
  await retry(async () => {
    let at = await exists(part)
    if (size && at > size) at = 0
    if (size && at === size) return finish()
    const fh = await open(part, at ? 'r+' : 'w')
    try {
      let first = true
      await request(url, at ? { range: `bytes=${at}-` } : {}, async (c, r) => {
        if (first && r.status === 200) at = 0 // the server ignored the range
        first = false
        await fh.write(c, 0, c.length, at)
        at += c.length
      })
    } finally { await fh.close() }
    if (size && at !== size) throw new Error(`short file ${file}`)
    await finish()
  })
  async function finish() {
    if (md5 && createHash('md5').update(await readFile(part)).digest('hex') !== md5) { await writeFile(part, ''); throw new Error(`damaged file ${file}`) }
    await rename(part, file)
  }
}

const range = (url, a, b) => retry(async () => {
  const { r, data } = await request(url, { range: `bytes=${a}-${b}` })
  if (r.status !== 206) throw new Error('no range support')
  return { r, data }
})

// ---- job lists ------------------------------------------------------------------------------------------------------
const MAPS = { Diffuse: 'diff', nor_gl: 'nor', arm: 'arm', Displacement: 'disp' }
const HIGH = /^(diff|nor|Color|NormalGL)$/ // worth having at 2k

async function polyhavenJobs(id, res) {
  const dir = path.join(SCRATCH, 'ph', id), file = (m) => path.join(dir, `${m}_${res}.jpg`)
  await mkdir(dir, { recursive: true })
  const maps = Object.entries(MAPS).filter(([, m]) => res === '1k' || HIGH.test(m))
  if ((await Promise.all(maps.map(([, m]) => exists(file(m))))).every(Boolean)) return []
  const meta = path.join(dir, 'files.json')
  if (!(await exists(meta))) {
    const { data } = await retry(() => request(`https://api.polyhaven.com/files/${id}`))
    JSON.parse(data)
    await writeFile(meta, data)
  }
  const j = JSON.parse(await readFile(meta))
  return maps.filter(([k]) => j[k]?.[res]?.jpg)
    .map(([k, m]) => ({ name: `${id}/${m}_${res}`, run: () => download(j[k][res].jpg.url, file(m), j[k][res].jpg.size, j[k][res].jpg.md5) }))
}

async function ambientcgJobs(id, res) {
  const dir = path.join(SCRATCH, 'acg', id), done = path.join(dir, 'done_' + res)
  await mkdir(dir, { recursive: true })
  if (await stat(done).then(() => true, () => false)) return []
  const url = `https://ambientcg.com/get?file=${id}_${res.toUpperCase()}-JPG.zip`
  const { r, data: tail } = await range(url, '', 65535) // suffix range: the last 64 kB hold the central directory
  const total = +r.headers.get('content-range').split('/')[1], base = total - tail.length
  const e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
  let p = tail.readUInt32LE(e + 16) - base
  if (e < 0 || p < 0) throw new Error(`${id}: central directory not found`)
  const jobs = [], polished = ambientcg[id].polished
  for (let n = tail.readUInt16LE(e + 10); n--;) {
    const method = tail.readUInt16LE(p + 10), csize = tail.readUInt32LE(p + 20), size = tail.readUInt32LE(p + 24)
    const nl = tail.readUInt16LE(p + 28), off = tail.readUInt32LE(p + 42)
    const m = tail.toString('latin1', p + 46, p + 46 + nl).match(/_(Color|Roughness|NormalGL|Displacement|AmbientOcclusion|Metalness)\.jpg$/)
    p += 46 + nl + tail.readUInt16LE(p + 30) + tail.readUInt16LE(p + 32)
    if (!m || (res !== '1k' && !HIGH.test(m[1])) || (polished && !/Color|Roughness/.test(m[1]))) continue
    const file = path.join(dir, `${m[1]}_${res}.jpg`)
    jobs.push({ name: `${id}/${m[1]}_${res}`, run: () => retry(async () => {
      if (await exists(file)) return
      const { data } = await range(url, off, Math.min(total - 1, off + 30 + nl + 512 + csize))
      const at = 30 + data.readUInt16LE(26) + data.readUInt16LE(28)
      const raw = data.subarray(at, at + csize), out = method === 8 ? inflateRawSync(raw) : raw
      if (out.length !== size) throw new Error(`${file}: bad size`)
      await writeFile(file + '.part', out)
      await rename(file + '.part', file)
    }) })
  }
  let left = jobs.length
  for (const j of jobs) { const run = j.run; j.run = async () => { await run(); if (!--left) await writeFile(done, '') } }
  return jobs
}

async function hdriJobs(id) {
  const dir = path.join(SCRATCH, 'sky')
  await mkdir(dir, { recursive: true })
  return [{ name: id, run: () => download(`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/${id}_4k.hdr`, path.join(dir, `${id}_4k.hdr`)) }]
}

// ---- pool -----------------------------------------------------------------------------------------------------------
const ph = Object.keys(polyhaven).filter(want), ac = Object.keys(ambientcg).filter(want), sky = hdri.filter(want)
const queue = sky.map((i) => () => hdriJobs(i))
for (const res of ['1k', '2k']) for (let i = 0; i < Math.max(ph.length, ac.length); i++) {
  if (ph[i]) queue.push(() => polyhavenJobs(ph[i], res === '2k' ? polyhaven[ph[i]].high ?? res : res))
  if (ac[i]) queue.push(() => ambientcgJobs(ac[i], res))
}
const ready = []
let failed = 0
const t0 = Date.now()
async function worker() {
  for (;;) {
    const job = ready.shift()
    if (job) {
      try { await job.run(); console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', job.name) } catch (e) { failed++; console.error('FAILED', job.name, e.message) }
    } else if (queue.length) {
      try { ready.push(...(await retry(queue.shift()))) } catch (e) { failed++; console.error('FAILED listing', e.message) }
    } else return
  }
}
await Promise.all(Array.from({ length: JOBS }, worker))
console.log(failed ? `${failed} failed: run again to resume` : 'all sources present')
process.exit(failed ? 1 : 0)
