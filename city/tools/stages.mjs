// Does the city that arrives in stages look like the whole one?   Needs npm run dev (5180) and npm run build && npm run preview (5181).
// node tools/stages.mjs same [--n 40] [--part 0/2] [--out dir]   visits stops in both, people away, and lists where the pictures differ most
// node tools/stages.mjs slow [--mbit 50] [--out dir]             how long a visitor with such a connection waits, and what is on screen meanwhile
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d), root = new URL('..', import.meta.url).pathname
const out = opt('--out', root + '.cache/stage'), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--hide-scrollbars'] })
const stop = setTimeout(() => { console.log('Gave up'); process.exit(2) }, 170000)
const open = async (address, before = async () => {}, size = { width: 960, height: 540 }) => {
  const p = await browser.newPage({ viewport: size, deviceScaleFactor: 1 }), seen = new Set()
  p.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !seen.has(t) && seen.size < 8) seen.add(t), console.log(' ', t.slice(0, 300)) })
  p.on('pageerror', (e) => console.log('  ' + e.message.slice(0, 300)))
  await before(p)
  await p.goto(address, { waitUntil: 'commit' })
  return p
}
const ready = (p) => p.waitForFunction(() => window.city?.ready || document.getElementById('status')?.textContent.startsWith('The city could not'), null, { timeout: 160000 })

if (args[0] === 'same') {
  const n = +opt('--n', 40), [part, of] = opt('--part', '0/1').split('/').map(Number)
  const pages = await Promise.all(['http://127.0.0.1:5180/?no=life', 'http://127.0.0.1:5181/?no=life'].map((a) => open(a)))
  await Promise.all(pages.map(ready))
  const count = await pages[0].evaluate(() => city.ui.book.stops.length), other = await pages[1].evaluate(() => city.ui.book.stops.length)
  console.log(`${count} stops, ${other} in the built city`)
  const list = Array.from({ length: n }, (_, i) => Math.floor(((i + 0.5) * count) / n)).filter((_, i) => i % of === part), rows = []
  for (const p of pages) await p.evaluate(() => { document.querySelectorAll('#menu, #hud, #veil').forEach((e) => (e.style.display = 'none')); city.pipeline.setScale?.(1); city.autoScale = false; if (city.life) city.life.visible = false })
  for (const i of list) {
    const shots = await Promise.all(pages.map(async (p) => {
      const info = await p.evaluate(async (i) => {
        const s = city.ui.book.stops[i], at = city.ui.book.clear(s), q = city.player
        city.ui.mode = 'play'; q.enabled = false; q.fly = false
        q.place(at.x, at.y, at.z, at.yaw, at.pitch ?? 0)
        if (city.life) city.life.visible = false
        const t = performance.now()
        await city.stream?.settle(city.camera.position, 20)
        const frames = async (n) => { const from = city.frames; while (city.frames < from + n) await new Promise((ok) => setTimeout(ok, 15)) }
        await frames(12)
        // Rooms further off and sharp pictures too
        while (city.stream && (city.stream.arrived.length || city.stream.chunks.some((c) => c.state === 1)) && performance.now() - t < 15000) await new Promise((ok) => setTimeout(ok, 30))
        await new Promise((ok) => setTimeout(ok, 500))
        city.shadows.invalidate()
        await frames(40)
        return { name: `${s.model}: ${s.title}`, y: q.feet.y }
      }, i)
      return { ...info, picture: await p.screenshot() }
    }))
    const [a, b] = await Promise.all(shots.map((s) => sharp(s.picture).resize(240, 135).removeAlpha().raw().toBuffer()))
    let sum = 0, far = 0
    for (let k = 0; k < a.length; k += 3) { const d = (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2])) / 3; sum += d; if (d > 24) far++ }
    rows.push({ i, name: shots[0].name, mean: sum / (a.length / 3), far: (far * 300) / a.length, y: shots[1].y - shots[0].y, shots })
  }
  rows.sort((a, b) => b.far - a.far || b.mean - a.mean)
  for (const r of rows.slice(0, 12)) console.log(`${r.mean.toFixed(2).padStart(6)} levels  ${r.far.toFixed(2).padStart(6)} % clearly different  ${Math.abs(r.y) > 0.01 ? 'floor ' + r.y.toFixed(2) + '  ' : ''}${r.i} ${r.name}`)
  console.log(`mean of ${rows.length}: ${(rows.reduce((s, r) => s + r.mean, 0) / rows.length).toFixed(2)} of 255 levels; floors differ at ${rows.filter((r) => Math.abs(r.y) > 0.01).length}`)
  const worst = rows.slice(0, 5)
  await sharp({ create: { width: 1920, height: 540 * worst.length, channels: 3, background: '#000' } }).composite(worst.flatMap((r, k) => r.shots.map((s, q) => ({ input: s.picture, left: q * 960, top: k * 540 })))).jpeg({ quality: 82 }).toFile(`${out}/same-${part}.jpg`)
}

if (args[0] === 'slow') {
  const mbit = +opt('--mbit', 50), t0 = Date.now(), s = () => ((Date.now() - t0) / 1000).toFixed(1).padStart(5) + ' s '
  let bytes = 0
  const p = await open('http://127.0.0.1:5181/', async (p) => {
    const c = await p.context().newCDPSession(p)
    await c.send('Network.enable')
    await c.send('Network.setCacheDisabled', { cacheDisabled: true })
    await c.send('Network.emulateNetworkConditions', { offline: false, latency: 30, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 1e6 })
    // Threads load the packed files: the limit must hold for them too
    await c.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true })
    c.on('Network.dataReceived', (e) => (bytes += e.encodedDataLength || 0))
  }, { width: 1280, height: 720 })
  const sizes = new Map()
  p.on('response', (r) => sizes.set(r.url(), +(r.headers()['content-length'] ?? 0)))
  const mb = () => ([...sizes.values()].reduce((a, b) => a + b, 0) / 2 ** 20).toFixed(0) + ' MB asked for'
  await sleep(2500)
  console.log(s(), await p.textContent('#status'))
  await p.screenshot({ path: out + '/slow-0.jpg', type: 'jpeg' })
  await ready(p)
  console.log(s(), 'may go in,', mb())
  await p.click('#enter')
  await p.waitForFunction(() => city.ui.mode === 'play' && !document.getElementById('veil').classList.contains('on'), null, { timeout: 60000 })
  console.log(s(), 'inside, people:', await p.evaluate(() => !!city.life), JSON.stringify(await p.evaluate(() => city.stream.stats)))
  await sleep(500)
  await p.screenshot({ path: out + '/slow-1.jpg', type: 'jpeg' })
  await p.waitForFunction(() => city.life, null, { timeout: 90000 }).catch(() => {})
  console.log(s(), 'people are there,', mb())
  await sleep(1200)
  await p.screenshot({ path: out + '/slow-2.jpg', type: 'jpeg' })
  const jump = async (id, title, name) => {
    const t = Date.now()
    await p.evaluate(([id, title]) => city.ui.go(city.ui.book.find(id, title)), [id, title])
    console.log(s(), `${id}: ${((Date.now() - t) / 1000).toFixed(1)} s until the place is seen, missing in sight: ${await p.evaluate(() => city.stream.missing().length)}`)
    await sleep(400)
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg' })
  }
  await jump('hagia-sophia', 'Under the dome', 'slow-3')
  await jump('golden-gate', '', 'slow-4')
}
clearTimeout(stop)
// Two of these side by side once waited for ever for their browsers to close
await Promise.race([browser.close(), sleep(5000)])
process.exit(0)
