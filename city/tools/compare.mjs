// Frame times of two sets of layout files, measured in turns so that both see the same state of the machine.
// node tools/compare.mjs <folder with the older public/data files> name,x,y,z,yaw,pitch …   (y: number or g1.7)
// The folder may hold any of layout.json, layout.bin, plots.json, plots.bin, ground.bin, ground-city.webp, ground-wide.webp.
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const [dir, ...views] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
const stop = setTimeout(() => (console.log('Gave up after 110 s'), process.exit(2)), 110000)
const open = async (old) => {
  const p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage()
  if (old) await p.route('**/data/*', (r) => { const f = dir + '/' + new URL(r.request().url()).pathname.split('/').at(-1); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: f.endsWith('.webp') ? 'image/webp' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }) : r.continue() })
  await p.goto('http://127.0.0.1:5180/?shot')
  await p.waitForFunction(() => window.city?.ready, null, { timeout: 80000 })
  await p.evaluate(() => { const c = window.city; c.player.fly = true; c.player.enabled = false; c.renderer.setAnimationLoop(null) })
  return p
}
const pages = [await open(true), await open(false)]
const run = (p, v) => p.evaluate(async (v) => {
  const c = window.city, pl = c.player, deg = Math.PI / 180, x = +v[0], z = +v[2], queue = c.renderer.backend.device.queue, cpu = [], all = []
  pl.feet.set(x, (v[1][0] === 'g' ? c.heights.at(x, z) + +v[1].slice(1) : +v[1]) - 1.64, z)
  pl.eye = pl.feet.y
  pl.yaw = +v[3] * deg
  pl.pitch = +(v[4] ?? 0) * deg
  c.shadows.invalidate()
  for (let i = 0; i < 52; i++) {
    pl.yaw += 0.001
    const a = performance.now()
    c.frame(0.016)
    const m = performance.now()
    await queue.onSubmittedWorkDone()
    if (i > 15) cpu.push(m - a), all.push(performance.now() - a)
    await new Promise((ok) => requestAnimationFrame(ok)) // without it the renderer draws nothing new
  }
  return { cpu, all, tris: (c.stats.terrain + c.stats.models + c.stats.instances) / 1e6 }
}, v)
const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1].toFixed(1), hi = (l) => l[Math.floor(l.length * 0.95)].toFixed(1)
for (const view of views) {
  const [name, ...v] = view.split(','), sum = pages.map(() => ({ cpu: [], all: [], tris: 0 }))
  for (const k of [0, 1, 1, 0, 0, 1]) { const r = await run(pages[k], v); sum[k].cpu.push(...r.cpu); sum[k].all.push(...r.all); sum[k].tris = r.tris }
  console.log(name.padEnd(9), sum.map((s, k) => `${k ? 'new' : 'old'} cpu ${mid(s.cpu)}  all ${mid(s.all)} (95 %: ${hi(s.all)})  ${s.tris.toFixed(2)} M`).join('   |   '))
}
clearTimeout(stop)
await b.close()
