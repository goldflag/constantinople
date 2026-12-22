// The city plan, drawn from the same geodata as the world. Pan by dragging, zoom with the wheel, click to go there, click with
// Shift to set a goal. With the keyboard: arrows, plus and minus, Enter, G.
import { inside } from '../engine/physics.js'

const colour = { sea: '#41635f', shallows: '#527772', land: '#dedacd', garden: '#cfd0b3', dense: '#d3c4ae', wall: '#64222f', street: '#fbf9f3', mese: '#fffefa', water: '#527772', building: '#8d5b50', mole: '#bdb7a8', ink: '#23211f', house: '#b59c82', door: '#a8762c', goal: '#d9ae5f' }
const NEAREST = 0.03, CLOSEST = 8, STEP = 24 // pixels per metre at both ends of the zoom; cell size of the physics grid
export class Chart {
  /** go(place), visit(x, z), mark(place or { x, z }): what a click, a click on open ground and a click with Shift do. */
  constructor(box, { geo, places, lanes = [], solids = null, go, visit, mark }) {
    Object.assign(this, { box, geo, places, solids, go, visit, mark })
    // Lanes come as [width, x, z, x, z, …].
    this.lanes = lanes.filter((l) => Array.isArray(l) && l.length > 4).map(([w, ...f]) => {
      const pts = Array.from({ length: f.length >> 1 }, (_, i) => [f[i * 2], f[i * 2 + 1]]), xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
      return { w, pts, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
    })
    this.canvas = box.querySelector('canvas')
    this.tip = box.querySelector('#tip')
    this.view = { x: -2100, z: -500, k: 0.14 }
    this.hot = null // place under the pointer
    this.chosen = null // viewpoint chosen in the list
    this.goal = null
    this.walk = null
    let drag = null
    const { canvas } = this
    canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, far: 0 }
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return this.hover(e)
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      drag.far += Math.abs(dx) + Math.abs(dy)
      drag.x = e.clientX
      drag.y = e.clientY
      if (drag.far < 6) return
      this.view.x -= dx / this.view.k
      this.view.z -= dy / this.view.k
      this.draw()
    })
    canvas.addEventListener('pointerup', (e) => {
      const still = drag && drag.far < 6
      drag = null
      if (!still || e.button > 0) return
      this.hover(e)
      const r = canvas.getBoundingClientRect(), [x, z] = this.ground(e.clientX - r.left, e.clientY - r.top)
      this.act(x, z, e.shiftKey)
    })
    canvas.addEventListener('pointercancel', () => (drag = null))
    canvas.addEventListener('pointerleave', () => this.hot && ((this.hot = null), this.draw()))
    box.addEventListener('wheel', (e) => {
      e.preventDefault()
      const r = box.getBoundingClientRect()
      // Pinching on a trackpad arrives as a wheel with Ctrl and very small steps. Some browsers count lines, not pixels.
      this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 0.0112 : 0.0014)), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2)
    }, { passive: false })
    canvas.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (step) {
        this.view.x += (step[0] * 70) / this.view.k
        this.view.z += (step[1] * 70) / this.view.k
        this.aim()
      } else if (e.key === '+' || e.key === '=') this.zoom(1.35)
      else if (e.key === '-' || e.key === '_') this.zoom(1 / 1.35)
      else if (e.key === 'Enter' || e.key.toLowerCase() === 'g') this.act(this.view.x, this.view.z, e.key !== 'Enter')
      else return
      e.preventDefault()
      e.stopPropagation()
    })
    canvas.addEventListener('focus', () => this.aim())
    canvas.addEventListener('blur', () => ((this.hot = null), this.draw()))
    new ResizeObserver(() => this.draw()).observe(box)
  }
  act(x, z, goal) {
    if (this.hot) goal ? this.mark(this.hot) : this.go(this.hot)
    else goal ? this.mark({ x, z }) : this.visit(x, z)
  }
  zoom(f, mx = 0, my = 0) {
    const v = this.view, k = Math.min(CLOSEST, Math.max(NEAREST, v.k * f))
    v.x += mx / v.k - mx / k
    v.z += my / v.k - my / k
    v.k = k
    this.aim()
  }
  /** With the keyboard the place under the cross in the middle counts as pointed at. */
  aim() {
    if (this.canvas.matches(':focus-visible')) this.hot = this.under(this.box.clientWidth / 2, this.box.clientHeight / 2)
    this.draw()
  }
  shown(p) {
    return !p.house || this.view.k > 0.22
  }
  under(x, y) {
    let best = 15, hot = null
    for (const p of this.places) {
      if (!this.shown(p)) continue
      const [a, b] = this.at(p.x, p.z), d = Math.hypot(a - x, b - y)
      if (d < best) (best = d), (hot = p)
    }
    return hot
  }
  hover(e) {
    const r = this.box.getBoundingClientRect(), hot = this.under(e.clientX - r.left, e.clientY - r.top)
    if (hot !== this.hot) {
      this.hot = hot
      this.draw()
    }
  }
  at(x, z) {
    const { view: v, w, h } = this
    return [(x - v.x) * v.k + w / 2, (z - v.z) * v.k + h / 2]
  }
  ground(a, b) {
    const { view: v, box } = this
    return [(a - box.clientWidth / 2) / v.k + v.x, (b - box.clientHeight / 2) / v.k + v.z]
  }
  /** Move the view to x, z, at least as close as k. */
  centre(x, z, k = 0) {
    this.view = { x, z, k: Math.max(this.view.k, k) }
    this.draw()
  }
  /** Bring a spot into sight without moving more than needed. */
  show(x, z) {
    if (!this.w) return
    const [a, b] = this.at(x, z), m = Math.min(70, this.w / 4, this.h / 4)
    if (a < m || b < m || a > this.w - m || b > this.h - m) (this.view.x = x), (this.view.z = z)
    this.draw()
  }
  /** A short message at a spot of the map. */
  say(x, z, text) {
    this.message = { x, z, text }
    clearTimeout(this.timer)
    this.timer = setTimeout(() => ((this.message = null), this.draw()), 2800)
    this.draw()
  }
  fit(points, pad = 60) {
    const r = this.box.getBoundingClientRect()
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
    this.view = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, k: Math.max(NEAREST, Math.min((r.width - pad * 2) / (x1 - x0 || 1), (r.height - pad * 2) / (z1 - z0 || 1), 2)) }
    this.draw()
  }
  /** Drawn at most once per frame. */
  draw(player = this.player) {
    this.player = player
    this.frame ??= requestAnimationFrame(() => ((this.frame = null), this.paint()))
  }
  paint() {
    const { player } = this
    const { canvas, geo } = this, r = this.box.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2)
    if (!r.width) return
    this.w = r.width
    this.h = r.height
    if (canvas.width !== Math.round(r.width * dpr)) canvas.width = Math.round(r.width * dpr)
    if (canvas.height !== Math.round(r.height * dpr)) canvas.height = Math.round(r.height * dpr)
    const g = canvas.getContext('2d'), k = this.view.k
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = colour.sea
    g.fillRect(0, 0, r.width, r.height)
    g.lineJoin = g.lineCap = 'round'
    const path = (points, close) => {
      g.beginPath()
      points.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...this.at(x, z)))
      if (close) g.closePath()
    }
    const area = (points, fill) => { path(points, true); g.fillStyle = fill; g.fill() }
    const line = (points, stroke, width) => { path(points); g.strokeStyle = stroke; g.lineWidth = width; g.stroke() }
    const coast = geo.coast ?? []
    for (const c of coast) { path(c.ring, true); g.strokeStyle = colour.shallows; g.lineWidth = Math.max(5, 40 * k); g.stroke() }
    for (const c of coast) area(c.ring, c.kind === 'mole' ? colour.mole : colour.land)
    for (const d of geo.districts ?? []) {
      g.globalAlpha = ['garden', 'field'].includes(d.kind) ? 0.8 : d.density
      area(d.poly, ['garden', 'field'].includes(d.kind) ? colour.garden : colour.dense)
    }
    g.globalAlpha = 1
    for (const r of geo.rivers ?? []) line(r.points, colour.shallows, Math.max(1.4, r.width * k))
    for (const c of geo.cisterns ?? []) if (c.open) area(c.poly, colour.shallows)
    this.town(g, line)
    for (const s of geo.streets ?? []) if (s.kind !== 'minor' || k > 0.11) line(s.points, s.kind === 'mese' ? colour.mese : colour.street, Math.max(s.kind === 'mese' ? 3.2 : s.kind === 'major' ? 1.7 : 0.9, s.width * k))
    const drawn = new Set()
    for (const s of this.places) if (s.footprint?.length > 2 && !drawn.has(s.footprint) && drawn.add(s.footprint)) area(s.footprint, colour.building)
    if (geo.aqueduct) line(geo.aqueduct.points ?? geo.aqueduct, colour.wall, Math.max(2, 6 * k))
    const w = geo.walls ?? {}
    for (const v of Object.values(w.sea ?? {})) line(v.line, colour.wall, Math.max(1.6, 5 * k))
    if (w.land) {
      line(w.land.moat, colour.shallows, Math.max(1.2, 18 * k))
      line(w.land.outer, colour.wall, Math.max(1.2, 3 * k))
      line(w.land.inner, colour.wall, Math.max(3, 6 * k))
    }
    if (w.constantinian) {
      g.setLineDash([7, 6])
      line(w.constantinian, colour.wall, Math.max(1.4, 4 * k))
      g.setLineDash([])
    }
    this.ways(g, path)
    const seen = this.places.filter((p) => this.shown(p)).map((p) => [p, ...this.at(p.x, p.z), p === this.hot])
      .filter(([, x, y]) => x > -50 && y > -20 && x < r.width + 50 && y < r.height + 20).sort((a, b) => a[0].rank - b[0].rank)
    for (const [p, x, y, hot] of seen) {
      g.beginPath()
      if (p.house) g.rect(x - (hot ? 6 : 3.6), y - (hot ? 6 : 3.6), hot ? 12 : 7.2, hot ? 12 : 7.2)
      else g.arc(x, y, hot ? 6.5 : p.rank < 2 ? 4.6 : 3.2, 0, 7)
      g.fillStyle = hot ? '#fff' : p.house ? colour.door : colour.wall
      g.fill()
      g.lineWidth = 1.6
      g.strokeStyle = hot ? colour.wall : '#fbf9f3'
      g.stroke()
    }
    // Labels: important places first, later ones only where there is room.
    const used = []
    g.textBaseline = 'middle'
    for (const [p, x, y, hot] of seen) {
      if (hot || (p.house && k < 0.8)) continue
      g.font = `500 ${p.rank < 2 ? 19 : 16}px Alegreya`
      const tw = g.measureText(p.name).width, b = [x + 9, y - 11, x + 13 + tw, y + 11]
      if (used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue
      used.push(b)
      g.strokeStyle = 'rgb(238 236 230 / .9)'
      g.lineWidth = 4
      g.strokeText(p.name, x + 10, y)
      g.fillStyle = colour.ink
      g.fillText(p.name, x + 10, y)
    }
    g.font = 'italic 500 24px Alegreya'
    g.fillStyle = '#e6eeea'
    g.textAlign = 'center'
    for (const [n, x, z, a] of k > 1.2 ? [] : [['Propontis', -1700, 2700, 0], ['Golden Horn', -1420, -2270, 0.62], ['Bosporus', 1500, -1500, -1.1]]) {
      g.save()
      g.translate(...this.at(x, z))
      g.rotate(a)
      if (k > 0.07) g.fillText(n, 0, 0)
      g.restore()
    }
    g.textAlign = 'left'
    this.marks(g)
    if (player) {
      const [x, y] = this.at(player.x, player.z)
      g.save()
      g.translate(x, y)
      g.rotate(player.yaw)
      g.beginPath()
      g.moveTo(0, -15)
      g.lineTo(10, 11)
      g.lineTo(0, 5)
      g.lineTo(-10, 11)
      g.closePath()
      g.fillStyle = '#d9ae5f'
      g.fill()
      g.lineWidth = 2
      g.strokeStyle = colour.ink
      g.stroke()
      g.restore()
    }
    if (this.canvas.matches(':focus-visible')) {
      const x = r.width / 2, y = r.height / 2
      for (const [stroke, w] of [['rgb(251 249 243 / .9)', 5], [colour.ink, 1.8]]) {
        g.beginPath()
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.moveTo(x + a * 7, y + b * 7), g.lineTo(x + a * 19, y + b * 19)
        g.strokeStyle = stroke
        g.lineWidth = w
        g.stroke()
      }
    }
    const t = this.message ?? (this.hot && { x: this.hot.x, z: this.hot.z, text: this.hot.name })
    this.tip.hidden = !t
    if (t) {
      const [x, y] = this.at(t.x, t.z)
      if (this.tip.textContent !== t.text) this.tip.textContent = t.text
      const half = this.tip.offsetWidth / 2 + 6
      this.tip.style.left = Math.min(r.width - half, Math.max(half, x)) + 'px'
      this.tip.style.top = Math.max(50, y) + 'px'
    }
    this.canvas.style.cursor = this.hot ? 'pointer' : ''
  }
  /** Lanes, and close up the houses, of the part that is in sight. */
  town(g, line) {
    const { view: v, w, h } = this, k = v.k, x0 = v.x - w / 2 / k, x1 = v.x + w / 2 / k, z0 = v.z - h / 2 / k, z1 = v.z + h / 2 / k
    if (k > 0.3) {
      g.globalAlpha = Math.min(0.9, (k - 0.3) * 5)
      for (const l of this.lanes) if (l.x1 > x0 && l.x0 < x1 && l.z1 > z0 && l.z0 < z1) line(l.pts, colour.street, Math.max(0.8, l.w * k))
    }
    if (k > 1.1 && this.solids) {
      g.globalAlpha = Math.min(1, (k - 1.1) * 3)
      g.fillStyle = colour.house
      g.beginPath()
      for (let i = Math.floor(x0 / STEP) - 1; i <= Math.floor(x1 / STEP) + 1; i++)
        for (let j = Math.floor(z0 / STEP) - 1; j <= Math.floor(z1 / STEP) + 1; j++)
          for (const o of this.solids.get(i * 65536 + j) ?? []) {
            // Each house is listed in every cell it touches: draw it in the one that holds its middle.
            if (o.r !== undefined || o.y1 - o.y0 < 5 || o.a * o.b < 4 || Math.floor(o.x / STEP) !== i || Math.floor(o.z / STEP) !== j) continue
            ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q], n) => {
              const u = p * o.a, t = q * o.b
              g[n ? 'lineTo' : 'moveTo'](...this.at(o.x + u * o.c + t * o.s, o.z - u * o.s + t * o.c))
            })
            g.closePath()
          }
      g.fill()
    }
    g.globalAlpha = 1
  }
  /** Dashed lines: a walk from stop to stop, and the way to the goal. */
  ways(g, path) {
    const dash = (pts, on, off) => {
      path(pts)
      for (const [stroke, w, d] of [['rgb(251 249 243 / .85)', 6, []], [colour.wall, 2.6, [on, off]]]) {
        g.strokeStyle = stroke
        g.lineWidth = w
        g.setLineDash(d)
        g.stroke()
      }
      g.setLineDash([])
    }
    if (this.walk) dash(this.walk.stops.map((s) => [s.x, s.z]), 10, 7)
    if (this.goal && this.player) dash([[this.player.x, this.player.z], [this.goal.x, this.goal.z]], 2, 7)
  }
  /** The numbers of the walk and the ring round the goal. */
  marks(g) {
    if (this.chosen) {
      const [x, y] = this.at(this.chosen.x, this.chosen.z)
      g.beginPath()
      g.arc(x, y, 7, 0, 7)
      g.fillStyle = '#fff'
      g.fill()
      g.lineWidth = 3.4
      g.strokeStyle = colour.wall
      g.stroke()
    }
    if (this.walk) {
      g.textAlign = 'center'
      g.font = '700 14px "Alegreya Sans"'
      // Backwards, so that the first numbers stay readable where stops lie close together
      for (let i = this.walk.stops.length - 1; i >= 0; i--) {
        const [x, y] = this.at(this.walk.stops[i].x, this.walk.stops[i].z)
        g.beginPath()
        g.arc(x, y, 11, 0, 7)
        g.fillStyle = colour.wall
        g.fill()
        g.lineWidth = 1.6
        g.strokeStyle = '#fbf9f3'
        g.stroke()
        g.fillStyle = '#fff'
        g.fillText(i + 1, x, y + 0.5)
      }
      g.textAlign = 'left'
    }
    if (this.goal) {
      const [x, y] = this.at(this.goal.x, this.goal.z)
      g.beginPath()
      g.arc(x, y, 14, 0, 7)
      for (const [stroke, w] of [[colour.ink, 6], [colour.goal, 3]]) {
        g.strokeStyle = stroke
        g.lineWidth = w
        g.stroke()
      }
    }
  }
}
/** Name of the street at a point, or null. */
export function streetAt(geo, x, z) {
  let best = null, far = 1e9
  for (const s of geo?.streets ?? []) {
    if (!s.name) continue
    const half = s.width / 2 + 2, p = s.points
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z)
      if (d < half && d < far) (far = d), (best = s.name)
    }
  }
  return best
}
/** Name of the quarter at a point, or null. */
export const quarterAt = (geo, x, z) => (geo?.districts ?? []).find((d) => inside(x, z, d.poly))?.name ?? null
