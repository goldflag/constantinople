// Where the files of the city come from. While one works on it they are read from public/ as the tools wrote them.
// The published city, and ?stream while developing, reads the small packed files of tools/stream.mjs instead, wherever those are kept (CITY_DATA in vite.config.js).
// All paths are relative to public/: await read('data/height.bin'), await json('data/sites.json'), await picture('tex/noise.png').
import FileWorker from './files-worker.js?worker'

const BASE = import.meta.env.BASE_URL, AT_ONCE = 12, WORKERS = 3
let list = null, dir = ''
// Ranks: smaller numbers go first. 0 needed to go in, 1 in sight, PEOPLE, 2 soon in sight. From LEISURE on, files only make the picture sharper:
// they wait until nothing else is under way, and leave most of the line free for what may come up.
export const PEOPLE = 1.9, LEISURE = 4
const queue = [], kept = new Map(), boot = new Set(), under = new Set()
/** Bytes of what must be there before one can go in. */
export const progress = { got: 0, all: 0, tell: () => {} }
/** True when parts of the city arrive later. */
export const streamed = () => !!list
export const known = (path) => !list || path in list.files
export const materialOrder = () => list?.materials ?? []

const isPicture = (path) => /\.(webp|png|jpg)$/.test(path)
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const count = (path, n) => { if (boot.has(path)) { progress.got += n; progress.tell() } }

/** Call once, first of all. city: { dir, list } for packed files. What everybody needs, with the view from where walks begin, is on its way from then on. */
export async function openFiles(city) {
  if (!city) return
  dir = new URL(city.dir, document.baseURI).href
  const name = city.list ?? (await (await fetch(dir + 'city.json', { cache: 'no-cache' })).json()).list
  list = JSON.parse(new TextDecoder().decode(await again(() => work(dir + name))))
  for (const p of list.boot) { boot.add(p); progress.all += list.files[p][1] }
  for (const p of list.boot) kept.set(p, load(p, 0))
}

// ---------------------------------------------------------------- threads that fetch and unpack
let workers = null, serial = 0
const jobs = new Map()
function work(url, tell = () => {}) {
  workers ??= Array.from({ length: WORKERS }, () => {
    const w = new FileWorker()
    w.onmessage = ({ data }) => {
      const j = jobs.get(data.id)
      if (!j) return
      if (data.got) return j.tell(data.got)
      jobs.delete(data.id)
      if (data.error) j.fail(new Error(data.error))
      else j.done(data.buffer)
    }
    return w
  })
  return new Promise((done, fail) => {
    const id = serial++
    jobs.set(id, { done, fail, tell })
    workers[id % WORKERS].postMessage({ id, url })
  })
}
/** Connections break; three more tries before giving up. */
async function again(fn) {
  for (const pause of [400, 1500, 5000]) try { return await fn() } catch { await wait(pause) }
  return fn()
}

// ---------------------------------------------------------------- the queue
/** Asking again for something that still waits can only move it forward. */
function load(path, rank) {
  const old = queue.find((q) => q.path === path)
  if (old) { old.rank = Math.min(old.rank, rank); return old.promise }
  const q = { path, rank }
  q.promise = new Promise((done, fail) => Object.assign(q, { done, fail }))
  queue.push(q)
  next()
  return q.promise
}
function next() {
  while (under.size < AT_ONCE && queue.length) {
    let k = 0
    for (let i = 1; i < queue.length; i++) if (queue[i].rank < queue[k].rank) k = i
    if (queue[k].rank >= LEISURE && (under.size >= 4 || [...under].some((q) => q.rank < LEISURE))) return
    const q = queue.splice(k, 1)[0], [name, size] = list.files[q.path]
    under.add(q)
    again(async () => {
      let got = 0
      try {
        if (!isPicture(q.path)) return await work(dir + name, (n) => { got += n; count(q.path, n) })
        const r = await fetch(dir + name)
        if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(q.path + ' ' + r.status)
        const b = await r.blob()
        count(q.path, size)
        return b
      } catch (e) { count(q.path, -got); throw e }
    }).then(q.done, q.fail).finally(() => { under.delete(q); next() })
  }
}
/** Buffer or Blob of a packed file; the first files have been on their way since the start. */
function take(path, rank) {
  if (!(path in list.files)) return Promise.reject(new Error('No file ' + path))
  const p = kept.get(path)
  if (!p) return load(path, rank)
  const waiting = queue.find((q) => q.path === path)
  if (waiting) waiting.rank = Math.min(waiting.rank, rank)
  if (!isPicture(path)) p.then(() => kept.delete(path), () => {})
  return p
}
/** Fetch files that will be asked for soon, all at once: every one whose path fits. */
export function warm(pattern, rank) {
  if (list) for (const p of Object.keys(list.files)) if (pattern.test(p) && !kept.has(p)) { const l = load(p, rank); l.catch(() => {}); kept.set(p, l) }
}
/** Nobody will ask again for the pictures of the beginning. */
export const forget = () => kept.clear()
async function direct(path) {
  const r = await fetch(BASE + path, path.endsWith('.json') ? { cache: 'no-cache' } : {})
  if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(path + ' ' + r.status)
  return r
}

// ---------------------------------------------------------------- what everybody calls
/** The bytes of a file, unpacked if need be. */
export async function read(path, rank = 0) {
  if (list) return take(path, rank)
  const raw = await (await direct(path)).arrayBuffer(), b = new Uint8Array(raw)
  return b[0] === 31 && b[1] === 139 ? new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw
}
const parsed = new Map()
export function json(path, rank = 0) {
  if (!list) return direct(path).then((r) => r.json())
  if (!parsed.has(path)) parsed.set(path, take(path, rank).then((b) => JSON.parse(new TextDecoder().decode(b))))
  return parsed.get(path)
}
/** An image file as a Blob. */
export async function picture(path, rank = 0) {
  return list ? take(path, rank) : (await direct(path)).blob()
}
/** Address of a file for the loaders of three.js. */
export const address = async (path) => (list ? URL.createObjectURL(isPicture(path) ? await take(path, 0) : new Blob([await take(path, 0)])) : BASE + path)
