// Frame times without the 60 Hz limit. node tools/perf.mjs [--q "…"] name,x,y,z,yaw,pitch …   (y: number or g1.7)
import { chromium } from 'playwright-core'
const args = process.argv.slice(2), opt = (n, d) => (args.includes(n) ? args.splice(args.indexOf(n), 2)[1] : d)
const q = opt('--q', ''), size = opt('--size', '1600x1000').split('x').map(Number)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] })
const stop = setTimeout(() => (console.log('Gave up after 90 s'), process.exit(2)), 90000)
const p = await b.newPage({ viewport: { width: size[0], height: size[1] } })
await p.goto('http://127.0.0.1:5180/?shot&' + q)
await p.waitForFunction(() => window.city?.ready, null, { timeout: 80000 })
for (const view of args) {
  const [name, ...v] = view.split(',')
  const r = await p.evaluate(async (v) => {
    const c = window.city, pl = c.player, deg = Math.PI / 180, x = +v[0], z = +v[2]
    pl.fly = true
    pl.enabled = false
    pl.feet.set(x, (v[1][0] === 'g' ? c.heights.at(x, z) + +v[1].slice(1) : +v[1]) - 1.64, z)
    pl.eye = pl.feet.y
    pl.yaw = +v[3] * deg
    pl.pitch = +(v[4] ?? 0) * deg
    c.shadows.invalidate()
    await new Promise((ok) => setTimeout(ok, 1500))
    // Wait for the GPU after every frame, so that the numbers include its work.
    const queue = c.renderer.backend.device.queue, cpu = [], all = []
    const loop = c.renderer.getAnimationLoop?.()
    c.renderer.setAnimationLoop(null)
    for (let i = 0; i < 70; i++) {
      pl.yaw += 0.002
      const a = performance.now()
      c.frame(0.016)
      const m = performance.now()
      await queue.onSubmittedWorkDone()
      if (i > 9) cpu.push(m - a), all.push(performance.now() - a)
      await new Promise((ok) => requestAnimationFrame(ok))
    }
    if (loop) c.renderer.setAnimationLoop(loop)
    const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1], hi = (l) => l[Math.floor(l.length * 0.95)]
    return { cpu: mid(cpu), cpu95: hi(cpu), total: mid(all), total95: hi(all), ...c.stats }
  }, v)
  console.log(name.padEnd(10), `cpu ${r.cpu.toFixed(1)} (95 %: ${r.cpu95.toFixed(1)})  cpu + gpu ${r.total.toFixed(1)} ms (95 %: ${r.total95.toFixed(1)})  triangles ${((r.terrain + r.models + r.instances) / 1e6).toFixed(2)} M  draws ${r.calls}`)
}
clearTimeout(stop)
await b.close()
