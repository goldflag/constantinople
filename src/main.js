import './style.css'
import { startEngine } from './engine'
import { controller } from './controller'
import { locationInfo, shortcutIndex } from './visit'
import { Soundscape } from './sound'
import { compass, guide, controls, history } from './guide'

const byId = (id) => document.getElementById(id)
const canvas = byId('world'),
  panel = byId('panel'),
  loader = byId('loader')
const audio = new Soundscape()
const needle = compass()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let moveControl,
  engine,
  transition = false,
  timer,
  oldTime = 0
function notice(message) {
  const label = byId('notice')
  label.textContent = message
  label.classList.add('show')
  clearTimeout(timer)
  timer = setTimeout(() => label.classList.remove('show'), 2400)
}
function visit(index) {
  if (transition || !moveControl) return
  transition = true
  panel.close()
  moveControl.reset()
  byId('fade').classList.add('active')
  setTimeout(
    () => {
      moveControl.jump(index)
      transition = false
    },
    reduced.matches ? 0 : 185,
  )
  setTimeout(() => byId('fade').classList.remove('active'), 490)
}
function open(page) {
  if (!moveControl || transition) return
  document.exitPointerLock?.()
  moveControl.reset()
  panel.classList.toggle('guide', page !== 'controls')
  byId('panel-title').textContent = {
    guide: 'Location guide',
    controls: 'Walking controls',
    history: 'Hagia Sophia',
  }[page]
  const content = byId('content')
  content.innerHTML =
    page === 'guide'
      ? guide(moveControl.zone, moveControl.player)
      : page === 'history'
        ? history()
        : controls(engine.webgpu)
  content.scrollTop = 0
  if (!panel.open) panel.showModal()
  panel.querySelector('.close').focus()
}
async function sound() {
  try {
    const on = await audio.toggle()
    byId('sound').setAttribute('aria-pressed', String(on))
    byId('sound').setAttribute('aria-label', on ? 'Mute sound' : 'Enable sound')
  } catch {
    notice('Sound is unavailable in this browser.')
  }
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notice('Fullscreen is unavailable here.')
  }
}
function shortcut(code) {
  const index = shortcutIndex(code)
  if (index >= 0) {
    visit(index)
    return true
  }
  switch (code) {
    case 'KeyM':
      open('guide')
      break
    case 'Slash':
      open('controls')
      break
    case 'KeyV':
      sound()
      break
    case 'KeyF':
      fullscreen()
      break
    case 'KeyH':
      if (document.body.classList.toggle('hidden')) notice('Press H to show the interface')
      break
    default:
      return false
  }
  return true
}
byId('where').onclick = () => open('guide')
byId('sound').onclick = sound
byId('help').onclick = () => open('controls')
byId('fullscreen').onclick = fullscreen
byId('fullscreen').hidden = !document.fullscreenEnabled
document.addEventListener('fullscreenchange', () => {
  const active = !!document.fullscreenElement
  byId('fullscreen').setAttribute('aria-pressed', String(active))
  byId('fullscreen').setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen')
})
document.addEventListener('pointerlockchange', () => {
  byId('mousehint').textContent = document.pointerLockElement ? 'Esc to release' : 'Look'
})
panel.addEventListener('keydown', (e) => {
  e.stopPropagation()
  if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return
  if (['KeyM', 'Slash'].includes(e.code)) {
    e.preventDefault()
    panel.close()
  } else {
    const index = shortcutIndex(e.code)
    if (index >= 0) visit(index)
  }
})
panel.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (button?.dataset.index !== undefined) visit(+button.dataset.index)
  else if (button?.dataset.page) open(button.dataset.page)
  else if (button?.classList.contains('close') || e.target === panel) panel.close()
})
function animate(t) {
  const dt = (t - oldTime) / 1000
  oldTime = t
  moveControl.tick(Math.min(0.09, Math.max(0, dt)))
  const { player } = moveControl
  needle.style.transform = 'rotate(' + (player.yaw + Math.PI / 2) + 'rad)'
  audio.update(player)
  engine.render(dt)
  requestAnimationFrame(animate)
}
async function boot() {
  engine = await startEngine(canvas)
  moveControl = controller({
    camera: engine.camera,
    canvas,
    onLocation: (i) => {
      const { name } = locationInfo(i)
      byId('current').textContent = name
      byId('where').setAttribute('aria-label', name + ' · Open location guide')
    },
    onStep: (run) => audio.step(run),
    onShortcut: shortcut,
    paused: () => panel.open || transition,
  })
  animate(performance.now())
  requestAnimationFrame(() => {
    loader.classList.add('ready')
    loader.setAttribute('aria-hidden', 'true')
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('inspect')) {
      window.walk = { ...engine, moveControl }
      window.goto = (x, y, z, a, b) => {
        Object.assign(moveControl.player, { x, z, yaw: a, pitch: b, level: y > 10 ? 'gallery' : 'ground' })
      }
    }
  })
}
boot().catch((error) => {
  console.error(error)
  const canRetry = !location.search.includes('gl')
  loader.querySelector('.line').hidden = true
  loader.querySelector('small').innerHTML = canRetry
    ? 'The 3D view could not start. <a href="?gl">Try compatibility mode</a>.'
    : 'The 3D view needs hardware acceleration. Enable it in a recent browser and <a href="./">reload</a>.'
})
