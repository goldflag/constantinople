// Everything around the 3D view: opening and pause screen, map, place labels, notes, goals and walks, settings, sound.
import { FLIGHT } from '../player/player.js'
import { wireAbout } from './about.js'
import { Chart, quarterAt, streetAt } from './map.js'
import { Places, basisOf, withThe } from './places.js'
import { Search } from './search.js'
import { Sound } from './sound.js'

const $ = (id) => document.getElementById(id)
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const el = (tag, text = '', name = '') => {
  const e = document.createElement(tag)
  e.textContent = text
  if (name) e.className = name
  return e
}
const defaults = { fov: 58, speed: 1, light: 1, volume: 0.6, sharp: 'auto', tex: '1k' }
export const settings = { ...defaults }
const load = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}
Object.assign(settings, load('city-settings') ?? {})
const save = () => store('city-settings', settings)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const DEG = 180 / Math.PI
const WALKING = [['W A S D', 'walk'], ['Shift', 'run'], ['M', 'map'], ['F', 'fly']]
const FLYING = [['W A S D', 'fly'], ['E', 'up'], ['Q', 'down'], ['Shift', 'faster'], ['Wheel', 'speed'], ['F', 'land']]
const NOTE = 6000 // a note stays at least this long before another one may take its place

/** The letter printed on a key, so that M is M on every keyboard; the place of the key where another script is used (Greek, Russian). */
const letter = (e) => (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^\p{L}$/u.test(e.key) && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key)
const metres = (d) => (d < 20 ? Math.round(d) + ' m' : d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km')
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// A link holds a place as #at=x,y,z,heading,pitch,flying
const pack = (p) => [p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1), Math.round(p.yaw * DEG), Math.round(p.pitch * DEG), p.fly ? 1 : 0].join(',')
const unpack = (t) => {
  const v = (t ?? '').split(',').map(Number)
  return v.length >= 5 && v.every(Number.isFinite) ? { x: v[0], y: v[1], z: v[2], yaw: v[3] / DEG, pitch: v[4] / DEG, fly: v[5] === 1 } : null
}
const linked = () => unpack(/^#at=([-\d.,]+)$/.exec(decodeURIComponent(location.hash))?.[1])

export class Interface {
  constructor(canvas) {
    this.canvas = canvas
    this.mode = 'loading' // loading → start → play ⇄ pause / map
    this.sound = new Sound()
    this.sound.volume = settings.volume
    this.seen = new Set() // notes that have been shown, by their text: the note about taverns once is enough
    this.clock = this.since = 0
    this.goal = null // { name, x, y, z, stop? }
    this.walk = null // { title, stops, at }
    document.body.classList.toggle('quiet', true)
  }
  progress(what, k) {
    $('status').textContent = what
    $('load').style.setProperty('--k', k)
  }
  fail(error) {
    const none = /WebGPU|GPU adapter/.test(error.message)
    $('status').textContent = 'The city could not be shown. ' + (none ? 'This browser has no WebGPU. A current version of Chrome, Edge or Safari has it.' : error.message)
  }
  async ready(world, geo) {
    Object.assign(this, { world, geo, player: world.player })
    this.book = new Places(world)
    this.places = this.book.list
    this.search = new Search(this.book.entries())
    const { size, cell, x0, z0 } = world.heights, m = FLIGHT.margin
    this.player.bounds = { x0: x0 + m, z0: z0 + m, x1: x0 + (size - 1) * cell - m, z1: z0 + (size - 1) * cell - m }
    this.apply()
    this.wire()
    this.last = load('city-place')
    if (world.stream) {
      // The city is the picture behind this page, and where one goes in
      const at = this.book.clear(linked() ?? this.start())
      this.player.place(at.x, at.y, at.z, at.yaw, at.pitch ?? 0)
      $('tex').closest('label').hidden = true
      await world.stream.settle(world.camera.position, 60)
      world.stream.ahead = world.camera.position.clone() // while the picture drifts, what stands round the first steps keeps coming
    }
    $('load').hidden = true
    for (const id of ['enter', 'open-map', 'open-settings', 'open-about']) $(id).hidden = false
    if (linked()) $('enter').textContent = 'Enter at the linked place'
    $('resume').hidden = !(this.last && [this.last.x, this.last.y, this.last.z, this.last.yaw].every(Number.isFinite))
    $('enter').focus({ preventScroll: true })
    this.mode = 'start'
    this.player.enabled = false
  }
  apply() {
    const { world } = this
    world.camera.fov = settings.fov
    world.camera.updateProjectionMatrix()
    world.player.sensitivity = settings.speed
    world.pipeline.exposureBias.value = settings.light
    world.autoScale = settings.sharp === 'auto'
    if (!world.autoScale) world.pipeline.setScale(+settings.sharp)
    this.sound.setVolume(settings.volume)
  }
  wire() {
    const { canvas, player } = this
    $('enter').onclick = () => (this.mode === 'start' ? this.begin() : this.play())
    $('resume').onclick = async () => {
      await this.go(this.last, false)
      this.hint(player.fly ? FLYING : WALKING, 14000)
    }
    $('open-map').onclick = () => this.openMap()
    $('close-map').onclick = () => this.closeMap()
    $('copy-link').onclick = () => this.copyLink()
    for (const id of ['settings', 'about']) {
      $('open-' + id).onclick = () => $(id).showModal()
      $(id + '-done').onclick = () => $(id).close()
    }
    wireAbout($('credits'))
    const text = { fov: (v) => v + '°', speed: (v) => (+v).toFixed(1), light: (v) => Math.round(v * 100) + '%', volume: (v) => Math.round(v * 100) + '%' }
    for (const id of ['fov', 'speed', 'light', 'volume', 'sharp', 'tex']) {
      const e = $(id), show = () => text[id] && (e.nextElementSibling.value = text[id](e.value))
      e.value = settings[id]
      show()
      e.addEventListener('input', () => {
        settings[id] = e.type === 'range' ? +e.value : e.value
        show()
        save()
        if (id === 'tex') location.reload()
        else this.apply()
      })
    }
    // Walking keys go by their position; show the letters that this keyboard has there.
    navigator.keyboard?.getLayoutMap?.().then((m) => {
      this.layout = m
      for (const k of document.querySelectorAll('kbd[data-key]')) k.textContent = this.cap(k.dataset.key)
    }).catch(() => {})
    // Looking around: the pointer is captured; where that is refused, dragging works as well.
    let drag = false
    canvas.addEventListener('pointerdown', () => {
      if (this.mode !== 'play') return
      if (document.pointerLockElement !== canvas) {
        drag = true
        this.capture()
      }
    })
    addEventListener('pointerup', () => (drag = false))
    addEventListener('pointermove', (e) => {
      if (drag && this.mode === 'play' && document.pointerLockElement !== canvas) player.look(-e.movementX * 1.4, -e.movementY * 1.4)
    })
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== canvas && this.mode === 'play' && !this.jumping) this.pause()
    })
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault()
      if (this.mode === 'play' && player.fly) this.pace(Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * 0.0016))
    }, { passive: false })
    addEventListener('keydown', (e) => this.key(e))
    addEventListener('blur', () => this.mode === 'play' && this.pause())
    addEventListener('hashchange', () => this.mode !== 'loading' && linked() && this.go(linked(), false))
    addEventListener('pagehide', () => this.keep())
    player.onStep = (run) => !player.fly && this.sound.step(run, this.world.shelter > 0.5)
    this.wireMap()
  }
  key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
    const k = letter(e)
    if (this.mode === 'map') {
      if (e.code === 'Escape' || (k === 'm' && e.target !== $('find'))) {
        e.preventDefault()
        this.closeMap()
      }
      return
    }
    // The key must not reach the search field that the map brings up.
    if (k === 'm' && !e.repeat && ['play', 'pause', 'start'].includes(this.mode)) {
      e.preventDefault()
      return this.openMap()
    }
    if (this.mode !== 'play') return
    if (e.code === 'Escape') return this.pause()
    if ((k === '+' || k === '=' || k === '-') && this.player.fly) return this.pace(k === '-' ? 1 / 1.3 : 1.3)
    if (e.repeat) return
    if (k === 'f') this.toggleFlight()
    if (k === 'h') document.body.classList.toggle('quiet')
    if (k === 'n') this.readNote()
    if (e.key === 'Enter') this.forward()
    if (e.key === 'Backspace') this.back()
  }
  cap(key) {
    return this.layout?.get('Key' + key)?.toUpperCase() ?? key
  }
  toggleFlight() {
    const { player } = this
    if (player.fly) {
      const why = player.land((x, y, z) => this.book.wet(x, y, z))
      if (why) return this.hint([['', why === 'water' ? 'Water below. Fly over land to come down.' : 'There is nothing to stand on below.']], 5000)
      return this.hint([['F', 'fly']])
    }
    player.rise()
    this.hint(FLYING)
  }
  pace(f) {
    const { player } = this
    player.pace = Math.min(FLIGHT.fastest, Math.max(FLIGHT.slowest, player.pace * f))
    this.hint([['', 'Flying speed ' + Math.round(player.pace) + ' m/s'], ['F', 'land']], 4000)
  }
  capture() {
    const ask = () => Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {})
    ask()
    // Right after Esc browsers refuse for about a second.
    setTimeout(() => this.mode === 'play' && !document.pointerLockElement && ask(), 1350)
  }
  /** Keys and what they do; without a key, just the text. */
  keys(into, pairs) {
    into.replaceChildren(...pairs.map(([k, t]) => {
      const s = el('span')
      for (const key of k.split(' ').filter(Boolean)) s.append(el('kbd', /^[WASDEQ]$/.test(key) ? this.cap(key) : key), ' ')
      s.append(t)
      return s
    }))
  }
  hint(pairs, ms = 9000) {
    this.keys($('hints'), pairs)
    $('hints').classList.remove('gone')
    clearTimeout(this.hintTimer)
    this.hintTimer = setTimeout(() => $('hints').classList.add('gone'), ms)
  }
  play() {
    this.mode = 'play'
    this.player.enabled = true
    this.player.keys.clear()
    $('menu').classList.add('gone')
    document.body.classList.remove('quiet')
    this.sound.start()
    this.canvas.focus({ preventScroll: true })
    this.capture()
  }
  pause() {
    this.keep()
    this.mode = 'pause'
    document.exitPointerLock?.()
    this.player.enabled = false
    this.player.keys.clear()
    $('enter').textContent = 'Continue'
    $('resume').hidden = true
    $('copy-link').hidden = false
    $('copy-link').textContent = 'Copy a link to this place'
    $('menu').classList.remove('gone')
    document.body.classList.add('quiet')
    this.sound.ctx?.suspend()
    $('enter').focus({ preventScroll: true })
  }
  async begin() {
    this.sound.start()
    const at = linked()
    if (at) await this.go(at, false)
    else {
      await this.go(this.start(), false)
      // A first goal: the way into the great church.
      const door = this.book.find('hagia-sophia', 'South-west vestibule')
      if (door) this.setGoal({ ...door, name: 'Hagia Sophia, the doors are open', stop: door })
    }
    this.hint(this.player.fly ? FLYING : WALKING, 14000)
  }
  /** Where the walk begins: on the square in front of Hagia Sophia. */
  start() {
    return this.book.find('augustaion', 'The Augustaion') ?? this.book.find('hagia-sophia') ?? this.book.stops[0] ?? { title: '', note: '', x: 0, z: 60, yaw: 0, pitch: 0 }
  }
  async go(to, note = true) {
    const stop = this.book.clear(to)
    this.jumping = true
    this.capture()
    $('veil').classList.add('on')
    await wait(300)
    const { player, world } = this
    if (world.stream) world.stream.ahead = null
    if (player.fly) $('hints').classList.add('gone')
    player.fly = false
    player.place(stop.x, stop.y, stop.z, stop.yaw, stop.pitch ?? 0)
    if (stop.fly) {
      player.feet.y = player.eye = stop.y
      player.rise()
      player.sync()
    }
    if (world.stream) {
      const t = performance.now()
      await world.stream.settle(world.camera.position, 25, (n) => {
        if (performance.now() - t > 700) $('veil').textContent = n > 1e5 ? `On the way, ${(n / 2 ** 20).toFixed(1)} MB` : 'On the way'
      })
      $('veil').textContent = ''
    }
    world.shadows.invalidate()
    $('atlas').hidden = true
    this.hush() // the note of the place one leaves
    this.play()
    this.jumping = false
    const from = world.frames
    while (world.frames < from + 10) await wait(16)
    $('veil').classList.remove('on')
    if (note && to.note) this.tell(to)
  }

  // ---- where one was, and links ----
  now() {
    const { feet, yaw, pitch, fly } = this.player
    return { x: feet.x, y: feet.y, z: feet.z, yaw: turn(yaw), pitch, fly }
  }
  keep() {
    if (this.mode === 'play' && !this.jumping) store('city-place', this.now())
  }
  async copyLink() {
    const url = location.href.split('#')[0] + '#at=' + pack(this.now()), b = $('copy-link')
    history.replaceState(null, '', url)
    try {
      await navigator.clipboard.writeText(url)
      b.textContent = 'Link copied'
    } catch {
      b.textContent = 'The link is in the address bar'
    }
    clearTimeout(this.linkTimer)
    this.linkTimer = setTimeout(() => (b.textContent = 'Copy a link to this place'), 4000)
  }

  // ---- notes ----
  /** item: a viewpoint, or anything else with a title, a note and a basis. */
  tell(item, stay = false) {
    if (!item.note) return
    const n = $('note'), [h, basis, p] = n.children
    this.seen.add(item.note)
    this.told = item
    this.toldAt = performance.now()
    h.textContent = item.title
    basis.textContent = item.basis?.line ?? ''
    basis.hidden = !item.basis
    p.textContent = item.note
    n.classList.add('on')
    clearTimeout(this.noteTimer)
    if (!stay) this.noteTimer = setTimeout(() => this.hush(), 5000 + item.note.length * 55)
  }
  hush() {
    clearTimeout(this.noteTimer)
    $('note').classList.remove('on')
  }
  /** N: shows the note of the nearest viewpoint, or puts it away. */
  readNote() {
    if ($('note').classList.contains('on')) return this.hush()
    if (this.near) this.tell(this.near, true)
    else this.hint([['', 'There is no note about this spot.']], 4000)
  }
  /** What N would show here. */
  subject(zone) {
    const { player, book } = this, { x, y, z } = player.feet
    if (player.fly && y - this.world.heights.at(x, z) > 6) return this.landmark() ?? (this.told && Math.hypot(this.told.x - x, this.told.z - z) < 220 ? this.told : null)
    let best = null, far = 1e9
    for (const s of book.stops) {
      if (!s.note || Math.abs((s.y ?? y) - y) > 8) continue
      const d = Math.hypot(s.x - x, s.z - z), at = zone && s.model === zone.id
      if (d < (s.place.house ? 14 : at ? 130 : 45) && d - (at ? 40 : 0) < far) (far = d - (at ? 40 : 0)), (best = s)
    }
    return best
  }
  /** In flight: the monument ahead, within 150 m. */
  landmark() {
    const { player, book } = this, { x, z } = player.feet
    let best = null, low = 1e9
    for (const p of book.list) {
      if (p.house) continue
      const d = book.distance(p, x, z), a = Math.abs(turn(Math.atan2(p.x - x, -(p.z - z)) - player.yaw))
      if (d > 150 || (d > 0 && a > 0.6) || d + a * 60 >= low) continue
      low = d + a * 60
      best = p
    }
    if (!best) return null
    const s = best.face ?? best.stops[0]
    return (best.card ??= { title: best.name, note: s.note, basis: best.stops.length > 1 ? basisOf(s.site, '') : s.basis, x: best.x, z: best.z })
  }

  // ---- goals and walks ----
  setGoal(goal) {
    this.goal = goal
    this.walk = null
    this.showGoal()
  }
  clearGoal() {
    this.goal = this.walk = null
    this.showGoal()
  }
  startWalk(w) {
    this.walk = { ...w, at: 0 }
    this.goal = this.step(1)
    this.showGoal()
    this.go(w.stops[0])
  }
  step(i) {
    const s = this.walk?.stops[i]
    return s ? { x: s.x, y: s.y, z: s.z, name: s.title, stop: s } : null
  }
  reach(i) {
    this.walk.at = i
    this.goal = this.step(i + 1)
    if (!this.goal) this.ends = performance.now() + 12000
    this.showGoal()
  }
  /** Enter: on to the next stop of the walk, or straight to the goal. */
  forward() {
    const g = this.goal
    if (!g) return
    if (this.walk) this.reach(this.walk.at + 1)
    if (g.stop) return this.go(g.stop)
    this.visit(g.x, g.z)
  }
  /** Backspace: back to the stop before, or away with the goal. */
  back() {
    if (!this.walk) return this.goal && this.clearGoal()
    const i = Math.max(0, this.walk.at - 1)
    this.reach(i)
    this.go(this.walk.stops[i])
  }
  showGoal() {
    const { goal: g, walk: w } = this, box = $('goal')
    box.hidden = !g && !w
    if (this.chart) (this.chart.goal = g), (this.chart.walk = w), this.chart.draw()
    this.underWay()
    if (box.hidden) return
    box.querySelector('div').hidden = !g
    box.querySelector('b').textContent = g?.name ?? w.title
    box.querySelector('span').textContent = g ? '' : 'You are at the last stop.'
    const small = box.querySelector('small')
    this.keys(small, [...(w ? [['', `Stop ${Math.min(w.at + 2, w.stops.length)} of ${w.stops.length}`]] : []), ...(g ? [['Enter', 'go there']] : []), ['Backspace', w ? 'back' : 'remove']])
    this.point()
  }
  /** The mark at the top: which way, and how far. */
  point(words = true) {
    const g = this.goal
    if (!g) return
    const { feet, yaw } = this.player, dx = g.x - feet.x, dz = g.z - feet.z, d = Math.hypot(dx, dz), a = turn(Math.atan2(dx, -dz) - yaw) * DEG, box = $('goal')
    box.classList.toggle('left', a < -75)
    box.classList.toggle('right', a > 75)
    const bar = box.firstElementChild
    this.barWidth = words ? bar.clientWidth : (this.barWidth ?? bar.clientWidth)
    bar.firstElementChild.style.transform = `translateX(${((Math.max(-75, Math.min(75, a)) / 75) * (this.barWidth / 2 - 6)).toFixed(1)}px)`
    if (!words) return
    const up = (g.y ?? feet.y) - feet.y
    box.querySelector('span').textContent = d < 15 && Math.abs(up) > 4 ? metres(Math.abs(up)) + (up > 0 ? ' above you' : ' below you') : metres(Math.hypot(d, Math.abs(up) > 4 ? up : 0)) + (Math.abs(a) > 120 ? ', behind you' : '')
  }
  /** Have we arrived? */
  arrive() {
    const { goal: g, walk: w } = this, { x, y, z } = this.player.feet
    if (!g) return void (w && performance.now() > this.ends && this.clearGoal())
    if (Math.hypot(g.x - x, g.z - z) > (g.stop ? 5 : 8) || (g.y !== undefined && Math.abs(g.y - y) > 3.5)) return
    if (w) return this.reach(w.at + 1)
    this.clearGoal()
    this.hint([['', 'You have arrived.']], 4000)
  }

  // ---- map ----
  wireMap() {
    const find = $('find')
    find.addEventListener('input', () => this.list(find.value))
    $('atlas').querySelector('aside').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const on = this.rows.findIndex((r) => r.box.contains(document.activeElement)), typing = e.target === find
        if (!typing && on < 0) return
        e.preventDefault()
        const from = typing ? this.rows.findIndex((r) => r.item === this.chosen) : on
        const first = Math.max(0, this.rows.findIndex((r) => r.item === this.best))
        const row = this.rows[from < 0 ? first : Math.max(0, Math.min(this.rows.length - 1, from + (e.key === 'ArrowDown' ? 1 : -1)))]
        if (!row) return
        this.choose(row.item)
        if (!typing) row.button.focus({ preventScroll: true })
      } else if (e.key === 'Enter' && e.target === find) {
        e.preventDefault()
        const item = this.chosen ?? this.best
        if (item) this.take(item)
      }
    })
    $('closer').onclick = () => this.chart.zoom(1.6)
    $('farther').onclick = () => this.chart.zoom(1 / 1.6)
    $('all').onclick = () => this.whole()
    $('me').onclick = () => this.chart.centre(this.player.feet.x, this.player.feet.z, 0.5)
    $('under-way').querySelector('button').onclick = () => {
      this.clearGoal()
      $('find').focus({ preventScroll: true })
    }
  }
  whole() {
    const w = this.geo?.walls?.land?.inner, pts = this.places.map((p) => [p.x, p.z]).concat(Array.isArray(w?.[0]) ? w : [])
    if (pts.length > 1) this.chart.fit(pts)
  }
  openMap() {
    if (this.jumping) return
    this.keep()
    this.before = this.mode
    this.mode = 'map'
    this.player.enabled = false
    this.player.keys.clear()
    document.exitPointerLock?.()
    document.body.classList.add('quiet')
    $('atlas').hidden = false
    const lost = this.before === 'start', { feet, yaw } = this.player
    this.chart ??= new Chart($('chart'), { geo: this.geo ?? {}, places: this.places, lanes: this.world.fabric?.layout?.lanes, solids: this.world.physics.solids, go: (p) => this.go(p.stops[0]), visit: (x, z) => this.visit(x, z), mark: (t) => this.mark(t) })
    Object.assign(this.chart, { goal: this.goal, walk: this.walk, chosen: null, hot: null, message: null })
    $('me').hidden = lost
    if (lost) this.whole()
    else {
      this.chart.centre(feet.x, feet.z, this.placed ? 0 : 0.5)
      this.placed = true
    }
    this.chart.draw(lost ? null : { x: feet.x, z: feet.z, yaw })
    this.underWay()
    $('find').value = ''
    this.list('')
    $('places').scrollTop = 0
    $('find').focus({ preventScroll: true })
  }
  closeMap() {
    $('atlas').hidden = true
    if (this.before === 'start') {
      this.mode = 'start'
      $('open-map').focus({ preventScroll: true })
    } else this.play()
  }
  /** Straight to a spot on open ground, or say why not. */
  visit(x, z) {
    const spot = this.book.spot(x, z)
    if (spot?.x !== undefined) return this.go({ ...spot, yaw: this.player.yaw }, false)
    const why = spot === 'water' ? 'That is water.' : 'There is no room to stand here.'
    if (this.mode === 'map') this.chart.say(x, z, why)
    else this.hint([['', why]], 4000)
  }
  /** Make a place, a viewpoint or a spot on the ground the goal. */
  mark(t) {
    const s = t.stops?.[0] ?? (t.model ? t : null)
    this.setGoal(s ? { x: s.x, y: s.y, z: s.z, name: this.nameOf(s), stop: s } : { x: t.x, z: t.z, name: 'Marked spot' })
    this.chart.say(this.goal.x, this.goal.z, 'Goal: ' + this.goal.name)
  }
  nameOf(s) {
    return s.place && !s.title.includes(s.place.name) && !s.place.house && !s.place.group ? s.place.name + ', ' + s.title.replace(/^The /, 'the ') : s.title
  }
  underWay() {
    const box = $('under-way'), { goal: g, walk: w } = this
    box.hidden = !g && !w
    if (box.hidden) return
    box.firstElementChild.textContent = w ? 'Walk: ' + w.title : 'Goal: ' + g.name
    box.lastElementChild.textContent = w ? 'End walk' : 'Remove goal'
  }
  take(item) {
    if (item.stops) this.startWalk(item)
    else this.go(item)
  }
  /** Open an entry of the list: its note, and what can be done with it. */
  choose(item) {
    this.closeCard()
    const row = this.rows.find((r) => r.item === item)
    this.chosen = item
    if (!row) return
    const card = el('div', '', 'card'), walk = !!item.stops
    if (walk) {
      const ol = el('ol')
      ol.append(...item.stops.map((s) => el('li', this.nameOf(s))))
      card.append(el('p', item.text), ol)
    } else {
      if (item.basis) card.append(el('p', item.basis.line, 'basis'))
      if (item.note) card.append(el('p', item.note))
      const aka = item.site?.names?.[item.title] ?? (item.place.stops.length === 1 || $('find').value.trim() ? item.site?.aka : null)
      if (aka?.length && !item.place.house) card.append(el('p', 'Also: ' + aka.slice(0, 4).join(', '), 'aka'))
    }
    const go = el('button', walk ? 'Start the walk' : 'Go there', 'do')
    go.onclick = () => this.take(item)
    card.append(go)
    if (!walk) {
      const goal = el('button', 'Set as goal', 'do plain')
      goal.onclick = () => this.mark(item)
      card.append(goal)
    }
    row.box.append(card)
    row.box.classList.add('here')
    row.button.setAttribute('aria-expanded', true)
    $('find').setAttribute('aria-activedescendant', row.button.id)
    row.box.scrollIntoView({ block: 'nearest' })
    this.chart.chosen = walk ? null : item
    this.chart.walk = walk ? item : this.walk
    if (walk) this.chart.fit(item.stops.map((s) => [s.x, s.z]), 90)
    else this.chart.show(item.x, item.z)
  }
  closeCard() {
    const row = this.rows?.find((r) => r.box.classList.contains('here'))
    row?.box.classList.remove('here')
    row?.box.querySelector('.card')?.remove()
    row?.button.setAttribute('aria-expanded', false)
    this.chosen = null
    $('find').removeAttribute('aria-activedescendant')
  }
  list(filter) {
    const f = filter.trim(), out = [], { feet } = this.player, away = (s) => Math.hypot(s.x - feet.x, s.z - feet.z), here = this.before !== 'start'
    this.closeCard()
    this.rows = []
    this.best = null
    if (this.chart) (this.chart.chosen = null), (this.chart.walk = this.walk), this.chart.draw()
    const entry = (item, small) => {
      const box = el('div', '', 'entry'), b = el('button', item.title)
      b.id = 'place-' + this.rows.length
      b.setAttribute('aria-expanded', false)
      if (small) b.append(el('small', small))
      // The first click opens the note, the second one goes there.
      b.onclick = () => (this.chosen === item ? this.take(item) : this.choose(item))
      box.append(b)
      this.rows.push({ item, box, button: b })
      return box
    }
    const groups = new Map(), put = (s) => {
      const key = s.place.group ?? s.place.name
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(s)
    }
    if (f) {
      const hits = this.search.find(f)
      // Of several taverns that fit equally well, the closest.
      const equal = here && hits[0]?.item.stop.place.group ? hits.filter((h) => h.score === hits[0].score && h.item.stop.place.group === hits[0].item.stop.place.group) : hits.slice(0, 1)
      this.best = equal.map((h) => h.item.stop).sort((a, b) => away(a) - away(b))[0] ?? null
      const hit = new Set(hits.map((h) => h.item.stop)), found = new Set(hits.map((h) => h.item.stop.place.group ?? h.item.stop.place.name))
      for (const key of found) groups.set(key, []) // the best group comes first
      for (const p of this.places) for (const s of p.stops) if (hit.has(s)) put(s)
    } else {
      if (this.book.walks.length) out.push(el('h3', 'Suggested walks'), ...this.book.walks.map((w) => entry(w, w.stops.length + ' stops')))
      for (const p of this.places) for (const s of p.stops) put(s)
    }
    for (const [name, stops] of groups) {
      const many = !!stops[0].place.group
      // Collections: the closest first, and only a few of them until one asks for all.
      if (many && here) stops.sort((a, b) => away(a) - away(b))
      const small = (s) => [s.sub, many && here ? metres(away(s)) + ' away' : ''].filter(Boolean).join(', ')
      const rows = stops.map((s) => [s, small(s)])
      out.push(el('h3', name))
      if (f || !many || rows.length < 9) out.push(...rows.map((r) => entry(...r)))
      else {
        out.push(...rows.slice(0, 5).map((r) => entry(...r)))
        const more = el('button', `Show all ${rows.length}`, 'more')
        more.onclick = () => {
          const added = rows.slice(5).map((r) => entry(...r))
          more.replaceWith(...added)
          // The arrow keys follow the order on the screen.
          this.rows.sort((a, b) => (a.box.compareDocumentPosition(b.box) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
          added[0].firstElementChild.focus()
        }
        out.push(more)
      }
    }
    if (!out.length) out.push(el('p', `Nothing here is called “${f}”.`))
    $('places').replaceChildren(...out)
    if (this.best) {
      const row = this.rows.find((r) => r.item === this.best)
      row?.box.classList.add('best')
      $('places').scrollTop = 0
      row?.box.scrollIntoView({ block: 'nearest' })
      this.chart?.show(this.best.x, this.best.z)
    }
  }

  // ---- while walking ----
  /** Name of the place, and a second line. */
  where() {
    const { book, geo } = this, p = this.player.feet
    if (p.y - this.world.heights.at(p.x, p.z) > 300) return ['', ''] // high in the air there is no "here"
    const room = book.room(p)
    if (room) return [room.name, room.stops[0].sub]
    const zone = (this.zoneNow = book.zone(p))
    if (zone) return [zone.title, zone.site && !zone.title.toLowerCase().includes(zone.site.toLowerCase()) ? zone.site : '']
    // Streets are named like "Mese (Milion to Forum of Constantine)".
    const [, street, stretch] = /^(.*?)(?: \((.*)\))?$/.exec(streetAt(geo, p.x, p.z) ?? '')
    if (street) return [street, stretch ?? '']
    const quarter = quarterAt(geo, p.x, p.z) ?? '', by = book.nearest(p.x, p.z, 200, p.y)
    if (by?.d < 40) return [by.place.call, quarter]
    return quarter ? [quarter, by ? 'Near ' + withThe(by.place.call) : ''] : [by ? 'Near ' + withThe(by.place.call) : '', '']
  }
  /** Four times a second: where am I, is there something to say about it, what does it sound like. */
  update(dt) {
    if (this.mode === 'start' && !this.jumping) this.drift(dt)
    if (this.mode === 'play' && this.goal) this.point(false)
    this.clock += dt
    if (this.clock < 0.25 || !this.world) return
    this.clock = 0
    this.player.calm = calm.matches
    if (this.mode !== 'play' || this.jumping) return
    const { player, world } = this, { x, y, z } = player.feet
    this.zoneNow = null
    const [title, sub] = this.where()
    if (title + '|' + sub !== this.title) {
      this.title = title + '|' + sub
      $('where').querySelector('b').textContent = title
      $('where').querySelector('span').textContent = sub
    }
    this.near = this.subject(this.zoneNow)
    // A note that is being read stays for a while; the next one waits, and is dropped if one has walked on.
    const open = $('note').classList.contains('on')
    if (!open || performance.now() - this.toldAt > NOTE) {
      const s = player.fly ? (y - world.heights.at(x, z) < 300 ? this.landmark() : null) : this.book.stops.find((s) => s.note && !this.seen.has(s.note) && Math.hypot(s.x - x, s.z - z) < 5 && Math.abs((s.y ?? y) - y) < 3)
      if (s && s.note && !this.seen.has(s.note)) this.tell(s)
    }
    if (open && this.told && Math.hypot(this.told.x - x, this.told.z - z) > 260) this.hush()
    $('read').hidden = !this.near || $('note').classList.contains('on')
    this.arrive()
    this.point()
    if ((this.since += 0.25) >= 2) (this.since = 0), this.keep()
    let sea = 900
    const h = world.heights.at
    for (let r = 10; r < 900; r *= 1.6) {
      let wet = false
      for (let k = 0; k < 12; k++) if (h(x + Math.cos(k * 0.5236) * r, z + Math.sin(k * 0.5236) * r) < -0.3) wet = true
      if (wet) {
        sea = r
        break
      }
    }
    this.sound.update({ shelter: world.shelter, sea, height: Math.max(0, y - h(x, z)) })
  }
  /** Behind the opening screen the camera drifts slowly along the shore of the Propontis. */
  drift(dt) {
    const p = this.player
    this.t = (this.t ?? 0) + (calm.matches ? 0 : dt)
    const a = Math.sin(this.t * 0.02) * 0.35
    p.fly = true
    p.feet.set(330 + 260 * a, 96, 760 - 80 * a)
    p.eye = p.feet.y
    p.yaw = -0.56 - a * 0.35
    p.pitch = -0.075
  }
}
