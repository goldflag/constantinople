// First-person walking (and a free camera for looking over the city).
import * as THREE from 'three'

const EYE = 1.64
export const FLIGHT = { slowest: 3, fastest: 250, ceiling: 1200, margin: 350 } // m/s, m/s, m above the sea, m from the edge of the map
const clamp = THREE.MathUtils.clamp
export class Player {
  constructor(camera, canvas, physics) {
    Object.assign(this, { camera, canvas, physics })
    this.feet = new THREE.Vector3(0, 60, 0)
    this.velocity = new THREE.Vector3()
    this.yaw = 0
    this.pitch = 0
    this.eye = 0 // smoothed floor height
    this.fall = 0
    this.fly = false
    this.pace = 45 // flying speed chosen with the wheel; Shift is five times as fast
    this.landing = null // { from, to, t, time } while coming down
    this.bounds = null // { x0, x1, z0, z1 }: the ground that is mapped
    this.calm = false // no swaying and no long descents, for people who asked for less motion
    this.walked = 0
    this.bob = 0
    this.keys = new Set()
    this.enabled = true
    this.sensitivity = 1
    this.onStep = () => {}
    camera.rotation.order = 'YXZ'
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^(Key[WASDQE]|Arrow|Shift|Space)/.test(e.code)) e.preventDefault()
      this.keys.add(e.code)
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.keys.clear())
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return
      // Chrome occasionally reports one huge jump after the pointer is locked.
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 600) return
      if (this.enabled) this.look(e.movementX * this.sensitivity, e.movementY * this.sensitivity)
    })
  }
  look(dx, dy, k = 0.0019) {
    this.yaw += dx * k
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.54, 1.54)
  }
  /** Put the feet at x,y,z facing `yaw` (0 = north, clockwise). Without y the ground is used. */
  place(x, y, z, yaw = this.yaw, pitch = 0) {
    this.feet.set(x, y ?? 0, z)
    const f = this.physics.floor(x, z, (y ?? 1e3) + 0.6)
    if (Number.isFinite(f)) this.feet.y = f
    this.eye = this.feet.y
    this.yaw = yaw
    this.pitch = pitch
    this.velocity.set(0, 0, 0)
    this.fall = 0
    this.landing = null
    this.sync()
  }
  /** Start flying where one stands. */
  rise() {
    this.fly = true
    this.fall = 0
    this.landing = null
    this.velocity.y = 0
  }
  /** Come down on what lies below. Where one cannot stand, returns 'water' or 'nothing' and keeps flying. */
  land(wet = () => false) {
    const { x, y, z } = this.feet, to = this.physics.floor(x, z, y + 0.55)
    if (!Number.isFinite(to)) return 'nothing'
    if (this.physics.underWater(x, z, to) || wet(x, to, z)) return 'water'
    this.fly = false
    this.fall = 0
    this.velocity.set(0, 0, 0)
    this.landing = { from: y, to, t: 0, time: this.calm ? 0 : clamp(0.35 + Math.sqrt(Math.abs(y - to)) / 9, 0.35, 3.2) }
    return null
  }
  sync() {
    const { camera } = this
    camera.position.set(this.feet.x, this.eye + EYE + this.bob, this.feet.z)
    camera.rotation.set(this.pitch, -this.yaw, 0)
    camera.updateMatrixWorld()
  }
  update(dt) {
    const k = (c) => (this.keys.has(c) ? 1 : 0)
    const live = this.enabled ? 1 : 0
    if (live) this.look((k('ArrowRight') - k('ArrowLeft')) * dt * 900, (k('ArrowDown') - k('ArrowUp')) * dt * 620)
    const f = live * (k('KeyW') - k('KeyS')), s = live * (k('KeyD') - k('KeyA')), n = Math.max(1, Math.hypot(f, s))
    const run = k('ShiftLeft') || k('ShiftRight')
    const S = Math.sin(this.yaw), C = Math.cos(this.yaw)
    if (this.fly) {
      this.float(dt, f / n, s / n, k('KeyE') + k('Space') - k('KeyQ'), run)
      return this.sync()
    }
    if (this.landing) {
      const l = this.landing, t = l.time ? Math.min(1, (l.t += dt) / l.time) : 1
      this.feet.y = this.eye = l.from + (l.to - l.from) * t * t * (3 - 2 * t)
      if (t === 1) this.landing = null
      return this.sync()
    }
    const speed = run ? 6.2 : 2.3
    const ease = 1 - Math.exp(-dt * 11)
    this.velocity.x += (((S * f + C * s) / n) * speed - this.velocity.x) * ease
    this.velocity.z += (((-C * f + S * s) / n) * speed - this.velocity.z) * ease
    const length = Math.hypot(this.velocity.x, this.velocity.z) * dt, steps = Math.max(1, Math.ceil(length / 0.12))
    const from = this.feet.clone()
    for (let i = 0; i < steps; i++) {
      const old = this.feet.clone()
      this.feet.x += (this.velocity.x * dt) / steps
      this.feet.z += (this.velocity.z * dt) / steps
      this.physics.resolve(this.feet)
      this.physics.resolve(this.feet)
      const y = this.physics.floor(this.feet.x, this.feet.z, this.feet.y + 0.55)
      // Do not walk into deep water, through missing floors or up cliffs.
      if (this.physics.underWater(this.feet.x, this.feet.z, y) || !Number.isFinite(y) || y > this.feet.y + 0.56) {
        this.feet.copy(old)
        this.velocity.multiplyScalar(0.2)
        break
      }
      if (this.fall === 0 && this.feet.y - y < 0.5) this.feet.y = y
    }
    const y = this.physics.floor(this.feet.x, this.feet.z, this.feet.y + 0.55)
    if (this.feet.y > y + 0.02) {
      this.fall += 9.81 * dt
      this.feet.y = Math.max(y, this.feet.y - this.fall * dt)
      if (this.feet.y <= y) this.fall = 0
    } else this.fall = 0
    const moved = Math.hypot(this.feet.x - from.x, this.feet.z - from.z)
    const stride = run ? 1.25 : 0.74
    if (Math.floor(this.walked / stride) !== Math.floor((this.walked + moved) / stride)) this.onStep(run)
    this.walked += moved
    const target = moved > 1e-4 && !this.calm ? Math.sin((this.walked / stride) * Math.PI * 2) * (run ? 0.028 : 0.013) : 0
    this.bob += (target - this.bob) * (1 - Math.exp(-dt * 12))
    this.eye += (this.feet.y - this.eye) * (1 - Math.exp(-dt * 13))
    if (Math.abs(this.feet.y - this.eye) > 1.5) this.eye = this.feet.y
    this.sync()
  }
  /** One step of flight: f forward, s sideways, u up. Speed builds up and dies away, and drops near anything solid. */
  float(dt, f, s, u, run) {
    const { feet, velocity: v, physics } = this
    if (this.enabled) {
      const S = Math.sin(this.yaw), C = Math.cos(this.yaw), c = Math.cos(this.pitch)
      const want = new THREE.Vector3(S * f * c + C * s, f * Math.sin(this.pitch) + u, -C * f * c + S * s)
      if (want.lengthSq() > 1) want.normalize()
      want.multiplyScalar(Math.min(FLIGHT.fastest, this.pace * (run ? 5 : 1)))
      v.lerp(want, 1 - Math.exp(-dt * (want.lengthSq() ? 3.2 : 5)))
    } else v.set(0, 0, 0) // a script, the opening screen or a pause: the camera stays where it is put
    const speed = v.length()
    if (speed < 0.02) {
      v.set(0, 0, 0)
      this.eye = feet.y
      return
    }
    const near = this.ahead(feet, v.clone().divideScalar(speed), 8 + speed * 0.8)
    v.multiplyScalar(Math.min(1, Math.max(5, near * 1.7) / speed))
    // Gentle limits: the ceiling and the edge of the mapped ground.
    v.y = Math.min(v.y, (FLIGHT.ceiling - feet.y) * 1.5)
    const b = this.bounds
    if (b) {
      v.x = clamp(v.x, (b.x0 - feet.x) * 1.5, (b.x1 - feet.x) * 1.5)
      v.z = clamp(v.z, (b.z0 - feet.z) * 1.5, (b.z1 - feet.z) * 1.5)
    }
    const from = feet.clone()
    feet.addScaledVector(v, dt)
    let low = physics.floor(feet.x, feet.z, from.y + 0.3)
    if (!physics.inHole(feet.x, feet.z)) {
      const ground = physics.heightAt(feet.x, feet.z)
      // The side of a cistern is not a slope to be lifted over.
      if (ground > from.y + 1 && physics.inHole(from.x, from.z)) {
        feet.x = from.x
        feet.z = from.z
        v.x = v.z = 0
        low = physics.floor(from.x, from.z, from.y + 0.3)
      } else low = Math.max(low, ground, -0.2)
    }
    // Floors, roofs and vaults stop the way down. Cellars and cisterns are reached by their stairs or from the map.
    const gap = Math.min(0.2, Math.max(0, from.y - low) + dt) // 20 cm above the ground, reached without a jump
    if (feet.y < low + gap) {
      feet.y = low + gap
      v.y = Math.max(0, v.y)
    }
    this.eye = feet.y
  }
  /** Metres to the first thing in direction d (a unit vector), at most `far`. */
  ahead(p, d, far) {
    const { physics } = this, o = new THREE.Vector3(p.x, p.y + 1, p.z), ray = new THREE.Ray(), at = new THREE.Vector3()
    for (let t = 6; t < far; t += 6) if (physics.heightAt(o.x + d.x * t, o.z + d.z * t) > o.y + d.y * t && !physics.inHole(o.x + d.x * t, o.z + d.z * t)) far = t
    for (const m of physics.meshes) {
      ray.origin.copy(o).applyMatrix4(m.inverse)
      ray.direction.copy(d).transformDirection(m.inverse)
      if (!m.box.containsPoint(ray.origin) && !(ray.intersectBox(m.box, at) && at.distanceTo(ray.origin) < far)) continue
      const hit = m.bvh.raycastFirst(ray, THREE.DoubleSide, 0, far)
      if (hit) far = Math.min(far, hit.distance)
    }
    const seen = new Set()
    for (let t = 0; t <= far; t += 12)
      for (const b of physics.near(o.x + d.x * t, o.z + d.z * t)) {
        if (seen.has(b)) continue
        seen.add(b)
        // Slabs in the frame of the box; a column counts as a square one.
        const x = o.x - b.x, z = o.z - b.z, C = b.c ?? 1, S = b.s ?? 0, a = b.r ?? b.a, e = b.r ?? b.b
        let t0 = 0, t1 = far
        for (const [q, w, lo, hi] of [[x * C - z * S, d.x * C - d.z * S, -a, a], [x * S + z * C, d.x * S + d.z * C, -e, e], [o.y, d.y, b.y0, b.y1]]) {
          if (Math.abs(w) < 1e-6) { if (q < lo || q > hi) t0 = 1e9; continue }
          const u = (lo - q) / w, v = (hi - q) / w
          t0 = Math.max(t0, Math.min(u, v))
          t1 = Math.min(t1, Math.max(u, v))
        }
        if (t0 <= t1) far = Math.min(far, t0)
      }
    return far
  }
}
