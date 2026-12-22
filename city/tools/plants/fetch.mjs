// Download the CC0 leaf, blade and bark scans from ambientCG that the plant atlas is made of.
// Only the 1K colour, opacity and bark normal maps are read, straight out of the remote archives, in small pieces side by side.
//   node tools/plants/fetch.mjs        (skips what is already there; PLANT_SRC=folder says where they are kept)
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { tmpdir } from 'node:os'
export const SRC = process.env.PLANT_SRC || tmpdir() + '/plant-scans'
export const scans = {
  oak: 'LeafSet016', plane: 'LeafSet010', fig: 'LeafSet025', glossy: 'LeafSet022', apple: 'LeafSet024', poplar: 'LeafSet023', ivy: 'LeafSet017', cypress: 'LeafSet019',
  dogwood: 'LeafSet018', rosette: 'LeafSet020', dandelion: 'Leaf002', umbel: 'Leaf003', small: 'LeafSet001',
  stalks: 'Foliage002', rye: 'Foliage004', wisps: 'Foliage003', daisies: 'FlowerSet001',
  barkOak: 'Bark012', barkPlane: 'Bark009', barkPine: 'Bark004', barkOlive: 'Bark007', barkCypress: 'Bark003', barkFig: 'Bark005', barkPoplar: 'Bark011', barkFruit: 'Bark014',
}
if (process.argv[1]?.endsWith('plants/fetch.mjs')) {
  const LANES = 40, PIECE = 90000
  let busy = 0
  const queue = []
  const lane = (fn) => new Promise((ok, no) => { queue.push([fn, ok, no]); pump() })
  const pump = () => {
    while (busy < LANES && queue.length) {
      const [fn, ok, no] = queue.shift()
      busy++
      fn().then(ok, no).finally(() => (busy--, pump()))
    }
  }
  const range = (url, from, to) => lane(async () => {
    for (let n = 0; ; n++)
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'city-build', range: `bytes=${from}-${to}` }, signal: AbortSignal.timeout(90000) })
        if (r.status !== 206) throw new Error('HTTP ' + r.status)
        return [Buffer.from(await r.arrayBuffer()), +r.headers.get('content-range').split('/')[1]]
      } catch (e) {
        if (n > 8) throw e
        await new Promise((ok) => setTimeout(ok, 800))
      }
  })
  await Promise.all(Object.entries(scans).map(async ([name, id]) => {
    const dir = `${SRC}/${id}`, want = name.startsWith('bark') ? ['Color', 'NormalGL'] : ['Color', 'Opacity']
    if (want.every((k) => existsSync(`${dir}/${id}_${k}.jpg`))) return
    mkdirSync(dir, { recursive: true })
    const { headers } = await fetch(`https://ambientcg.com/get?file=${id}_1K-JPG.zip`, { headers: { 'user-agent': 'city-build' }, redirect: 'manual', signal: AbortSignal.timeout(60000) })
    const url = headers.get('location')
    const [tail, total] = await range(url, '', 20000), base = total - tail.length
    let p = tail.readUInt32LE(tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])) + 16) - base
    while (tail.readUInt32LE(p) === 0x02014b50) {
      const method = tail.readUInt16LE(p + 10), size = tail.readUInt32LE(p + 20), n = tail.readUInt16LE(p + 28), at = tail.readUInt32LE(p + 42)
      const kind = tail.toString('latin1', p + 46, p + 46 + n).match(/_(\w+)\.jpg$/)?.[1]?.split('_').at(-1)
      p += 46 + n + tail.readUInt16LE(p + 30) + tail.readUInt16LE(p + 32)
      if (!want.includes(kind)) continue
      const end = Math.min(total - 1, at + 30 + n + 300 + size), parts = []
      for (let q = at; q <= end; q += PIECE) parts.push(range(url, q, Math.min(end, q + PIECE - 1)))
      const data = Buffer.concat((await Promise.all(parts)).map((b) => b[0]))
      const s = 30 + data.readUInt16LE(26) + data.readUInt16LE(28), raw = data.subarray(s, s + size)
      writeFileSync(`${dir}/${id}_${kind}.jpg`, method === 8 ? inflateRawSync(raw) : raw)
      console.log(name, id, kind, size)
    }
  }).map((p) => p.catch((e) => console.log('failed', e.message))))
}
