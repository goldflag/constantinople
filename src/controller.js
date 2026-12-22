import { move, floorLevel, places, locationAt } from './visit'

export function controller({ camera, canvas, onLocation, onStep, onShortcut, paused }) {
  const keys = new Set(),
    stick = document.querySelector('#stick')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const player = { x: 0, z: 0, yaw: 0, pitch: 0 }
  let drag = null,
    thumb = null,
    forward = 0,
    side = 0,
    level = 0,
    bob = 0,
    distance = 0,
    zone = -1
  const down = (key) => Number(keys.has(key))
  function look(dx, dy, gain) {
    player.yaw += dx * gain
    player.pitch = Math.min(1.553, Math.max(-1.52, player.pitch - dy * gain))
  }
  function updateView() {
    const { x, z, yaw, pitch } = player
    camera.position.set(x, level + 1.72 + bob, z)
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    const now = locationAt(x, z, player.level)
    if (now !== zone) {
      zone = now
      onLocation(zone)
    }
  }
  function jump(index) {
    reset()
    ;[player.x, player.z, player.yaw, player.pitch] = places[index].at
    player.level = places[index].level ?? 'ground'
    player.lane = 0
    level = floorLevel(player.x, player.z, player.level, player.lane)
    distance = bob = 0
    updateView()
  }
  function resetStick() {
    forward = side = 0
    thumb = null
    stick.style.removeProperty('transform')
    stick.parentElement.classList.remove('held')
  }
  function reset() {
    keys.clear()
    drag = null
    resetStick()
    canvas.classList.remove('dragging')
  }
  function tick(dt) {
    if (paused()) return
    look(down('ArrowRight') - down('ArrowLeft'), down('ArrowDown') - down('ArrowUp'), dt * 1.29)
    const prevX = player.x,
      prevZ = player.z
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(side, forward) > 0.92
    const f = down('KeyW') - down('KeyS') + forward,
      r = down('KeyD') - down('KeyA') + side
    move(player, f, r, dt, run ? 6.15 : 3.29)
    const amount = Math.hypot(player.x - prevX, player.z - prevZ)
    if (Math.floor(distance / 1.32) !== Math.floor((distance + amount) / 1.32)) onStep(run)
    distance += amount
    const easing = 1 - Math.exp(-dt * 14)
    level += (floorLevel(player.x, player.z, player.level, player.lane) - level) * easing
    bob += ((!reduce.matches && amount > 0.001 ? 0.028 * Math.sin(distance * 4.76) : 0) - bob) * easing
    updateView()
  }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || paused()) return
    if (!e.repeat && onShortcut(e.code)) {
      e.preventDefault()
      return
    }
    if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) {
      e.preventDefault()
      keys.add(e.code)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', reset)
  document.addEventListener('pointerlockchange', () => {
    document.body.classList.toggle('locked', document.pointerLockElement === canvas)
    reset()
  })
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas && !paused()) look(e.movementX, e.movementY, 0.0021)
  })
  function beginStick(e, bounds) {
    thumb = { id: e.pointerId, x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
    stick.parentElement.classList.add('held')
  }
  function moveStick(e) {
    const x = e.clientX - thumb.x,
      y = e.clientY - thumb.y
    const length = Math.max(33, Math.hypot(x, y))
    side = x / length
    forward = -y / length
    stick.style.transform = 'translate(' + side * 29 + 'px,' + -forward * 29 + 'px)'
  }
  const pad = stick.parentElement
  pad.addEventListener('pointerdown', (e) => {
    if (thumb || paused()) return
    pad.setPointerCapture(e.pointerId)
    beginStick(e, pad.getBoundingClientRect())
    moveStick(e)
  })
  pad.addEventListener('pointermove', (e) => {
    if (thumb?.id === e.pointerId) moveStick(e)
  })
  pad.addEventListener('lostpointercapture', resetStick)
  canvas.addEventListener('pointerdown', (e) => {
    if (paused() || document.pointerLockElement || drag || e.button !== 0) return
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, delta: 0 }
    canvas.classList.add('dragging')
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || paused()) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    drag.delta += Math.abs(dx) + Math.abs(dy)
    drag.x = e.clientX
    drag.y = e.clientY
    look(dx, dy, e.pointerType === 'touch' ? 0.0047 : 0.0036)
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    if (drag.delta < 5 && e.pointerType === 'mouse' && canvas.requestPointerLock && !paused()) {
      try {
        canvas.requestPointerLock()?.catch(() => {})
      } catch {
        /* Dragging remains available in embedded browsers. */
      }
    }
  })
  canvas.addEventListener('lostpointercapture', () => {
    drag = null
    canvas.classList.remove('dragging')
  })
  jump(0)
  return {
    jump,
    reset,
    tick,
    player,
    get zone() {
      return zone
    },
  }
}
