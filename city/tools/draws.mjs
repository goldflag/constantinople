// What does a view consist of, and what does each group cost? node tools/draws.mjs x,y,z,yaw,pitch   (y: number or g1.7)
import { chromium } from 'playwright-core'
const v = process.argv[2].split(',')
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] })
const stop = setTimeout(() => (console.log('Gave up after 90 s'), process.exit(2)), 90000)
const p = await b.newPage({ viewport: { width: 1600, height: 1000 } })
await p.goto('http://127.0.0.1:5180/?shot')
await p.waitForFunction(() => window.city?.ready, null, { timeout: 80000 })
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
  const scene = c.scene ?? c.instances.scene, groups = new Map(), queue = c.renderer.backend.device.queue
  const kind = (o) => (o.geometry?.isInstancedBufferGeometry ? 'inst ' : 'part ') + (o.name || o.parent?.name || o.type).split(':')[0]
  c.renderer.setAnimationLoop(null)
  c.frame(0.016)
  scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return
    const k = kind(o), g = groups.get(k) ?? groups.set(k, { n: 0, tris: 0, set: [] }).get(k)
    g.n++
    g.tris += ((o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0) / 3) * (o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1)
    g.set.push(o)
  })
  const time = async (n = 14) => {
    const l = []
    for (let i = 0; i < n; i++) {
      const a = performance.now()
      c.frame(0.016)
      await queue.onSubmittedWorkDone()
      if (i > 3) l.push(performance.now() - a)
      await new Promise((ok) => requestAnimationFrame(ok))
    }
    return l.sort((a, b) => a - b)[l.length >> 1]
  }
  const base = await time(24), rows = []
  const heavy = [...groups].sort((a, b) => b[1].n - a[1].n)
  for (const [k, g] of heavy.slice(0, 14)) {
    // Moving a mesh to an unused layer hides it without the culling code turning it back on.
    for (const o of g.set) o.layers.set(9)
    rows.push([k, g.n, Math.round(g.tris / 1000), +(base - (await time())).toFixed(1)])
    for (const o of g.set) o.layers.set(0)
  }
  return { base, total: heavy.reduce((s, [, g]) => s + g.n, 0), rows, rest: heavy.slice(14).map(([k, g]) => k + ' ' + g.n).join(', ') }
}, v)
console.log('frame', r.base.toFixed(1), 'ms,', r.total, 'meshes')
for (const [k, n, t, ms] of r.rows) console.log(k.padEnd(28), String(n).padStart(4), 'draws', String(t).padStart(6), 'k tris', String(ms).padStart(6), 'ms saved when hidden')
console.log('others:', r.rest)
clearTimeout(stop)
await b.close()
