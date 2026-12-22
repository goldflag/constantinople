import { createWorld } from './world.js'
import { Interface, settings } from './ui/ui.js'

const canvas = document.getElementById('view'), query = new URLSearchParams(location.search)
const shot = query.has('shot') // screenshots: no interface, camera set from outside
const ui = new Interface(canvas)
if (shot) for (const id of ['menu', 'hud']) document.getElementById(id).style.display = 'none'
if (!query.has('tex') && !shot) query.set('tex', settings.tex)

async function boot() {
  const geo = fetch(import.meta.env.BASE_URL + 'data/geo.json').then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).catch(() => null)
  const stages = { Materials: [0, 0.35], Buildings: [0.35, 0.9] }
  const world = await createWorld(canvas, {
    query,
    report: (what, k) => {
      const [a, b] = stages[what] ?? [0.9, 1]
      ui.progress(what === 'Materials' ? 'Quarrying stone…' : what === 'Buildings' ? 'Raising buildings…' : what + '…', a + (b - a) * k)
    },
  })
  window.city = world
  world.ui = ui
  if (shot) world.player.place(0, null, 60, 0)
  else ui.ready(world, await geo)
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
}
boot().catch((e) => {
  console.error(e)
  ui.fail(e)
})
