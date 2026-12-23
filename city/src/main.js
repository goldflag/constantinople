import { createWorld } from './world.js'
import { Interface, settings } from './ui/ui.js'
import { json, openFiles, progress } from './engine/files.js'

const canvas = document.getElementById('view'), query = new URLSearchParams(location.search)
const shot = query.has('shot') // screenshots: no interface, camera set from outside
const ui = new Interface(canvas)
if (shot) for (const id of ['menu', 'hud']) document.getElementById(id).style.display = 'none'
if (!query.has('tex') && !shot) query.set('tex', settings.tex)

// The published city comes in small packed files, first those that everybody needs (engine/files.js). While developing: ?stream
const packed = __CITY__ ?? (query.has('stream') ? { dir: '/stream/' } : null)

async function boot() {
  if (packed && !navigator.gpu) throw new Error('This browser has no WebGPU') // before anything large is fetched
  const mb = (n) => Math.round(n / 2 ** 20)
  let shown = 0
  progress.tell = () => {
    const k = Math.min(1, progress.got / progress.all)
    if (k < 1 && performance.now() - shown < 80) return
    shown = performance.now()
    ui.progress(k < 1 ? `Loading the city, ${mb(progress.got)} of ${mb(progress.all)} MB` : 'Raising buildings…', k * 0.95)
  }
  await openFiles(packed)
  const geo = json('data/geo.json').catch(() => null)
  const stages = { Materials: [0, 0.35], Buildings: [0.35, 0.9] }
  const world = await createWorld(canvas, {
    query,
    report: (what, k) => {
      if (packed) return // the bytes tell better how long it takes
      const [a, b] = stages[what] ?? [0.9, 1]
      ui.progress(what === 'Materials' ? 'Quarrying stone…' : what === 'Buildings' ? 'Raising buildings…' : what + '…', a + (b - a) * k)
    },
  })
  window.city = world
  world.ui = ui
  if (shot) world.player.place(0, null, 60, 0)
  else await ui.ready(world, await geo)
  let last = performance.now(), slow = 0, fast = 0
  world.frames = 0
  world.renderer.setAnimationLoop((t) => {
    const raw = (t - last) / 1000, dt = Math.min(0.1, Math.max(0.001, raw))
    last = t
    if (!shot) ui.update(dt)
    if (ui.mode !== 'map') world.frame(dt) // the map covers the whole view
    world.frames++
    // Automatic sharpness: fewer pixels when frames take too long, more when there is time to spare.
    if (world.autoScale && !shot && raw < 0.25) {
      slow = raw > 0.0195 ? slow + raw : Math.max(0, slow - raw * 0.5)
      fast = raw < 0.0175 ? fast + raw : 0
      const s = world.pipeline.scale
      if (slow > 1.2 && s > 0.5) (slow = fast = 0), world.pipeline.setScale(Math.max(0.5, s - 0.08))
      else if (fast > 20 && s < 0.75) (slow = fast = 0), world.pipeline.setScale(Math.min(0.75, s + 0.08))
    }
  })
  world.ready = true
  for (const f of world.later) await f()
  world.complete = true
}
boot().catch((e) => {
  console.error(e)
  ui.fail(e)
})
