// Walks from the street through the gate into every small church that is open, in the running city with its real ground and physics.
// node tools/routes.mjs   (needs the development server on port 5180). Numbers: height of the feet above the church floor.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
const R = new URL('../', import.meta.url).pathname
const mod = await import(R + 'monuments/small-churches.js'), sites = JSON.parse(readFileSync(R + 'data/sites.json')), list = Array.isArray(sites) ? sites : sites.sites
const K = await import(R + 'kit/model.js'), C = Object.values(K).find((v) => typeof v === 'function' && v.prototype?.part)
mod.default(new C('small-churches'), { id: 'small-churches', x: 0, y: 0, z: 0, yaw: 0 }, list)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); await p.goto('http://127.0.0.1:5180/?shot'); await p.waitForFunction(() => window.city?.ready, null, { timeout: 80000 })
const out = await p.evaluate((routes) => {
  const c = window.city, pl = c.player, res = []
  c.renderer.setAnimationLoop(null); pl.fly = false; pl.enabled = true
  for (const [id, r] of Object.entries(routes)) {
    const [x0, z0] = r.points[0], line = []
    pl.keys.clear(); pl.place(x0, c.physics.floor(x0, z0, r.y + 3), z0, 0, 0)
    line.push('start ' + (pl.feet.y - r.y).toFixed(2)); pl.keys.add('KeyW')
    let ok = true
    for (const [x, z] of r.points.slice(1)) {
      const lim = Math.hypot(x - pl.feet.x, z - pl.feet.z) / 1.2 + 4; let t = 0
      while (Math.hypot(x - pl.feet.x, z - pl.feet.z) > 0.3 && t < lim) { pl.yaw = Math.atan2(x - pl.feet.x, -(z - pl.feet.z)); pl.update(1 / 60); t += 1 / 60 }
      const good = t < lim; ok &&= good; line.push((good ? '' : 'STUCK ') + (pl.feet.y - r.y).toFixed(2))
    }
    pl.keys.clear(); res.push([ok, id, line.join(' | ')])
  }
  return res
}, mod.routes).catch((e) => [[false, 'script', e.message]])
for (const [ok, id, l] of out) console.log(ok ? 'ok   ' : 'BAD  ', id.padEnd(24), l)
console.log(`${out.length} churches, ${out.filter((o) => !o[0]).length} with problems`)
await b.close()
