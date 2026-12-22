// Visits every stop of every model: can one stand and walk there, and what does it look like?
// node tools/stops.mjs [--part 0/3] [--only id,id] [--out dir]   writes contact sheets and prints the problems.
// node tools/stops.mjs --check [--only id,id]                    only the problems, no pictures: a few seconds.
// Ends with an error when somebody would start inside something, off the floor, without room to walk, or with a wall before the eyes.
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const [part, parts] = opt('--part', '0/1').split('/').map(Number), only = opt('--only', '').split(',').filter(Boolean), out = opt('--out', new URL('../.cache/stops', import.meta.url).pathname)
const check = args.includes('--check')
if (!check) mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 960, height: 540 } })
p.on('pageerror', (e) => console.log('error: ' + e.message))
await p.goto('http://127.0.0.1:5180/?shot')
await p.waitForFunction(() => window.city?.ready, null, { timeout: 80000 })
const missing = await p.evaluate(async () => (await (await fetch('models/index.json')).json()).filter((id) => !/^(test-|houses$|ships$)/.test(id) && !window.city.models.loaded.has(id)))
const all = await p.evaluate(() => [...window.city.models.loaded.values()].flatMap((m) => m.stops.map((s, i) => ({ id: m.id, i, title: s.title ?? s.name ?? '', at: [s.at.x, s.at.y, s.at.z], heading: s.heading, pitch: s.pitch ?? 0 }))))
all.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.i - b.i)) // models load in any order, the parts must agree
const mine = all.filter((s) => !s.id.startsWith('test-') && (!only.length || only.includes(s.id))).filter((_, i) => i % parts === part)
const W = 480, H = 270, COLS = 4, ROWS = 6
let tiles = [], sheet = 0, bad = missing.length
if (missing.length) console.log('PROBLEM not loaded: ' + missing.join(', '))
const flush = async () => {
  if (!tiles.length) return
  const file = `${out}/sheet-${part}-${sheet++}.jpg`
  await sharp({ create: { width: W * COLS, height: (H + 22) * Math.ceil(tiles.length / COLS), channels: 3, background: '#222' } })
    .composite(tiles.flatMap(({ img, label }, i) => {
      const left = (i % COLS) * W, top = Math.floor(i / COLS) * (H + 22)
      return [{ input: img, left, top }, { input: Buffer.from(`<svg width="${W}" height="22"><text x="4" y="16" font-family="Helvetica" font-size="14" fill="#fff">${label.replace(/[&<>]/g, '')}</text></svg>`), left, top: top + H }]
    })).jpeg({ quality: 82 }).toFile(file)
  console.log(file)
  tiles = []
}
for (const s of mine) {
  const r = await p.evaluate(async ([s, check]) => {
    const c = window.city, pl = c.player
    c.frameHold = false
    pl.fly = false
    pl.enabled = false
    pl.place(s.at[0], s.at[1], s.at[2], s.heading, 0)
    const floor = pl.feet.y - s.at[1], home = pl.feet.clone()
    // Does the first step throw one out of a wall?
    c.physics.resolve(pl.feet)
    const inside = Math.hypot(pl.feet.x - home.x, pl.feet.z - home.z)
    // Free sight straight ahead, from the eyes.
    pl.feet.copy(home)
    pl.feet.y += 0.64
    const V = home.constructor, ahead = pl.ahead(pl.feet, new V(Math.sin(s.heading), 0, -Math.cos(s.heading)), 6)
    // Walk two metres in eight directions with the real physics.
    let free = 0
    for (let k = 0; k < 8; k++) {
      pl.feet.copy(home)
      const a = (k * Math.PI) / 4, step = 0.1
      for (let i = 0; i < 20; i++) {
        const old = pl.feet.clone()
        pl.feet.x += Math.sin(a) * step
        pl.feet.z -= Math.cos(a) * step
        c.physics.resolve(pl.feet)
        const y = c.physics.floor(pl.feet.x, pl.feet.z, pl.feet.y + 0.55)
        if (!Number.isFinite(y) || y > pl.feet.y + 0.56) { pl.feet.copy(old); break }
        if (pl.feet.y - y < 0.5) pl.feet.y = y
      }
      free = Math.max(free, Math.hypot(pl.feet.x - home.x, pl.feet.z - home.z))
    }
    pl.place(s.at[0], s.at[1], s.at[2], s.heading, s.pitch)
    if (check) return { floor, free, inside, ahead }
    c.shadows.invalidate()
    await new Promise((ok) => setTimeout(ok, 750))
    return { floor, free, inside, ahead }
  }, [s, check])
  const trouble = [r.inside > 0.1 && `starts inside something, pushed ${r.inside.toFixed(2)} m`, r.ahead < 1 && `only ${r.ahead.toFixed(2)} m free before the eyes`, Math.abs(r.floor) > 0.6 && `floor is ${r.floor.toFixed(1)} m off`, r.free < 1.2 && `can walk only ${r.free.toFixed(1)} m`].filter(Boolean)
  if (trouble.length) bad++, console.log(`PROBLEM ${s.id} #${s.i} "${s.title}": ${trouble.join(', ')}`)
  if (check) continue
  tiles.push({ img: await sharp(await p.screenshot({ type: 'jpeg', quality: 85 })).resize(W, H).toBuffer(), label: `${s.id} ${s.i}: ${s.title}${trouble.length ? '  !!' : ''}` })
  if (tiles.length === COLS * ROWS) await flush()
}
await flush()
console.log(`part ${part}: ${mine.length} of ${all.length} stops, ${bad} with problems`)
await b.close()
if (bad) process.exitCode = 1
