// Screenshots. node tools/shot.mjs [--q "only=hagia-sophia"] [--out dir] [--size 1440x810] name,x,y,z,yaw°,pitch° …
// y: a number (eye height above sea level), g1.7 (above the ground) or f1.7 (above the floor found below y=…: f1.7@40).
// yaw 0 = north, 90 = east. A view "name@siteId,dx,dy,dz,yaw,pitch" is relative to a site's own frame (dy above its floor).
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d)
const q = opt('--q', ''), out = opt('--out', new URL('../.cache/shots', import.meta.url).pathname), size = opt('--size', '1440x810').split('x').map(Number)
const settle = +opt('--frames', 45), port = opt('--port', 5180)
mkdirSync(out, { recursive: true })
const t0 = Date.now(), browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--hide-scrollbars'] })
const stop = setTimeout(() => (console.log('Gave up after 100 s'), process.exit(2)), 100000)
let errors = 0
try {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 })
  const seen = new Set()
  const log = (t) => { if (!t.includes('Missing texture') && !seen.has(t) && seen.size < 12) { seen.add(t); console.log('  ' + t.slice(0, 900)) } }
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) { errors += m.type() === 'error'; log(m.type() + ': ' + m.text()) } })
  page.on('pageerror', (e) => { errors++; log('pageerror: ' + e.message) })
  await page.goto(`http://127.0.0.1:${port}/?shot&${q}`)
  await page.waitForFunction(() => window.city?.ready || document.getElementById('status')?.textContent.startsWith('The city could not'), null, { timeout: 80000 })
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  for (const view of args) {
    const [head, ...v] = view.split(','), [name, site] = head.split('@')
    const info = await page.evaluate(async ([site, v, settle]) => {
      const c = window.city, p = c.player, deg = Math.PI / 180
      let [x, y, z, yaw, pitch] = [Number(v[0]), v[1], Number(v[2]), Number(v[3] ?? 0) * deg, Number(v[4] ?? 0) * deg]
      if (site) {
        const s = c.sites.find((s) => s.id === site) ?? { x: 0, y: site.startsWith('test-') ? c.heights.at(0, 0) : 0, z: 0, yaw: 0 }
        const C = Math.cos(s.yaw), S = Math.sin(s.yaw)
        ;[x, z] = [s.x + x * C + z * S, s.z - x * S + z * C]
        yaw -= s.yaw
        if (!/^[gf]/.test(y)) y = s.y + Number(y)
      }
      if (/^g/.test(y)) y = c.heights.at(x, z) + Number(y.slice(1))
      else if (/^f/.test(y)) { const [h, from] = y.slice(1).split('@').map(Number); y = c.physics.floor(x, z, from ?? 1e3) + h }
      p.fly = true
      p.enabled = false
      p.keys.clear()
      p.feet.set(x, Number(y) - 1.64, z)
      p.eye = p.feet.y
      p.yaw = yaw
      p.pitch = pitch
      c.shadows.invalidate()
      const start = c.frames
      settle = Math.max(settle, 1)
      const wait = (n) => new Promise((ok) => { const f = () => (c.frames - start >= n ? ok() : requestAnimationFrame(f)); f() })
      await wait(12)
      const a = performance.now(), n0 = c.frames
      await wait(12 + settle)
      return { ...c.stats, ms: ((performance.now() - a) / (c.frames - n0)).toFixed(1), at: [x, Number(y), z].map((n) => +n.toFixed(1)) }
    }, [site, v, settle])
    const path = `${out}/${name}.jpg`
    await page.screenshot({ path, quality: 90, type: 'jpeg' })
    console.log(`${path}  ${JSON.stringify(info)}`)
  }
} finally {
  clearTimeout(stop)
  await browser.close()
}
process.exit(errors ? 1 : 0)
