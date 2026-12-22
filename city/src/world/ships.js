// Puts the fleet of monuments/ships.js on the water: moored in the harbours and along the Golden Horn, at anchor, under sail
// on the Marmara and the Bosphorus. Hulls rise, roll and pitch with the swell. One draw call per ship in view.
import * as THREE from 'three/webgpu'
import { modelWorldMatrixInverse, uniform, vec4 } from 'three/tsl'
import { parse } from '../engine/models.js'
import { archMaterial } from '../engine/archmat.js'
import { LID, WAKES, lidMaterial } from './water.js'

const { PI, sin, cos, hypot, abs, floor } = Math
const rnd = (k) => { const x = sin(k * 127.1 + 311.7) * 43758.5453; return x - floor(x) }
const LENGTH = { dromon: 34, chelandion: 29, merchant: 17, coaster: 12.5, fishing: 7, skiff: 5, ferry: 9, 'barge-stone': 15, 'barge-timber': 16 }
/** Length and beam over all, with spur and steering oars; galleys with their oars taken in. */
const SIZE = { dromon: [35, 5.6], chelandion: [31, 5.8], merchant: [17.2, 5.3], coaster: [13.2, 4.1], fishing: [7.6, 2.2], skiff: [5.8, 1.8], ferry: [9.4, 2.3], 'barge-stone': [15.9, 4.8], 'barge-timber': [16.9, 4.6] }
const DRAUGHT = { dromon: 1.3, chelandion: 1.2, merchant: 1.4, coaster: 1.1 }
const inside = (x, z, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c } return c }

export class Ships {
  static async load(world) {
    const [buffer, geo, berths] = await Promise.all([
      fetch(world.base + 'models/ships.bin').then((r) => { if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error('ships.bin'); return r.arrayBuffer() }),
      fetch(world.base + 'data/geo.json').then((r) => r.json()),
      fetch(world.base + 'data/berths.json').then((r) => r.json()).catch(() => []),
    ])
    return new Ships(world, parse(buffer), geo, berths)
  }
  constructor(world, file, geo, berths) {
    this.world = world
    this.time = 0
    this.kinds = new Map(file.head.protos.map((p) => [p.name, p.lods.map((l) => ({ far: l.far, geometry: file.geometry(l.mesh) }))]))
    const before = uniform(new THREE.Matrix4()).onObjectUpdate(({ object }) => object.userData.before)
    const { material, shadow } = archMaterial({ doubleSided: false, moving: (p) => before.mul(modelWorldMatrixInverse.mul(vec4(p, 1))).xyz.sub(p) })
    this.material = material
    this.shadowMaterial = shadow
    this.lid = lidMaterial()
    this.ships = []
    this.meshes = []
    this.frustum = new THREE.Frustum()
    this.moor(geo, berths)
    this.sail()
  }
  add(kind, x, z, yaw, options = {}) {
    const lods = this.kinds.get(kind)
    if (!lods) return null
    const { scene, shadows } = this.world, id = this.ships.length, base = kind.replace(/-(port|star|moored)$/, ''), length = LENGTH[base]
    const mesh = new THREE.Mesh(lods[0].geometry, this.material), box = lods[0].geometry.boundingBox
    mesh.matrixAutoUpdate = mesh.frustumCulled = false
    mesh.userData.before = new THREE.Matrix4()
    scene.add(mesh)
    this.meshes.push(mesh)
    const s = { kind, x, z, yaw, mesh, lods, length, phase: rnd(id + 1) * 50, sphere: new THREE.Sphere(new THREE.Vector3(), box.max.distanceTo(box.min) / 2), mid: (box.max.y + box.min.y) / 2, calm: this.world.water?.shelterAt?.(x, z) ?? 0.6, fresh: true, ...options }
    
    const cover = this.kinds.get(base + '-lid')
    if (cover && this.world.water) {
      s.cover = new THREE.Mesh(cover[0].geometry, this.lid)
      s.cover.matrixAutoUpdate = s.cover.frustumCulled = false
      s.cover.renderOrder = LID
      scene.add(s.cover)
    }
    this.ships.push(s)
    this.place(s, 0)
    // Moored hulls throw a shadow; the shadow maps are only redrawn now and then, so ships under way do not.
    if (!s.route) {
      s.cast = new THREE.Mesh(lods[1].geometry, this.shadowMaterial)
      s.cast.matrixAutoUpdate = false
      s.cast.matrixWorld.copy(mesh.matrixWorld)
      shadows.scene.add(s.cast)
    }
    return s
  }
  /** Is there enough water for this hull, and no neighbour in the way? */
  free(kind, x, z, yaw) {
    const { heights } = this.world, L = LENGTH[kind], need = -(DRAUGHT[kind] ?? 0.7), c = cos(yaw), s = sin(yaw), half = L / 2 + 0.5, wide = L * 0.17 + 1.2
    for (const t of [-1, -0.5, 0, 0.5, 1]) for (const w of [-1, 0, 1]) if (heights.at(x - t * half * s + w * wide * 0.6 * c, z - t * half * c - w * wide * 0.6 * s) > need) return false
    return this.ships.every((o) => {
      const d = hypot(o.x - x, o.z - z)
      if (d > (L + o.length) / 2 + 2) return true
      // Side by side is fine: compare along and across the other hull
      const u = abs((x - o.x) * cos(o.yaw) - (z - o.z) * sin(o.yaw))
      return abs(sin(yaw - o.yaw)) < 0.3 && u > wide + o.length * 0.17 + 1.5
    })
  }
  moor(geo, berths) {
    const { heights } = this.world, port = (name) => geo.harbours.find((h) => h.name.includes(name))?.poly
    // At the quays: only the berths the harbours leave free (public/data/berths.json), bow to the open water. Not all are taken.
    const choice = ['merchant', 'coaster', 'coaster', 'fishing', 'merchant', 'barge-timber', 'coaster', 'skiff', 'merchant', 'ferry', 'coaster', 'barge-stone', 'fishing']
    berths.forEach((b, i) => {
      if (b.length < 30 && rnd(i * 3.7 + 0.4) < 0.24) return
      const c = cos(b.yaw), s = sin(b.yaw), first = floor(rnd(i * 5.3 + 2) * choice.length)
      const list = b.length >= 30 ? ['chelandion-moored', 'merchant'] : choice.map((_, k) => choice[(first + k) % choice.length])
      const kind = list.find((k) => {
        const base = k.replace('-moored', ''), [L, B] = SIZE[base]
        return L <= b.length - 0.4 && B <= b.beam - 0.2 && [-0.5, -0.25, 0, 0.25, 0.42].every((t) => heights.at(b.x + s * t * L, b.z + c * t * L) < -(DRAUGHT[base] ?? 0.6))
      })
      if (!kind) return
      const [L, B] = SIZE[kind.replace('-moored', '')], pair = B < 2.6, turned = /barge|skiff|fishing/.test(kind) && rnd(i + 0.7) < 0.35
      // Stern close to the quay; two small boats share a berth
      for (const side of pair && rnd(i * 2.9) < 0.6 ? [-1, 1] : [0]) {
        const back = Math.max(0, (b.length - L) / 2 - 0.4 - rnd(i + side * 9) * 1.2), off = side * (b.beam / 2 - B / 2 - 0.3)
        this.add(side > 0 && kind === 'fishing' ? 'skiff' : kind, b.x + s * back + c * off, b.z + c * back - s * off, b.yaw + (turned ? PI : 0) + (rnd(i * 1.9 + side) - 0.5) * 0.05)
      }
    })
    // Warships ride at anchor in the middle of the basins, clear of quays, berths and the slipways of the arsenal
    const slips = [-397, -793], anchor = (kind, name, count, seed) => {
      const poly = port(name), L = LENGTH[kind], spots = []
      if (!poly) return
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, d = Math.max(...zs) - z0
      for (let k = 0; k < 500; k++) {
        const x = x0 + rnd(seed + k * 1.7) * w, z = z0 + rnd(seed + k * 2.3 + 9) * d
        if (!inside(x, z, poly) || heights.at(x, z) > -1.5 || hypot(x - slips[0], z - slips[1]) < 45 + L / 2) continue
        if (berths.some((b) => hypot(b.x - x, b.z - z) < (b.length + L) / 2 + 5)) continue
        let land = 70
        for (let a = 0; a < 6.28; a += 0.4) for (let r = 8; r < land; r += 4) if (heights.at(x + cos(a) * r, z + sin(a) * r) > -0.8) land = r
        spots.push([land, x, z])
      }
      spots.sort((a, b) => b[0] - a[0])
      let n = 0
      for (const [land, x, z] of spots) {
        const yaw = -0.67 + (rnd(x) - 0.5) * 0.5 // into the north-easterly wind
        if (n >= count || land < L / 2 + 6) break
        if (this.free(kind, x, z, yaw)) (this.add(kind, x, z, yaw), n++)
      }
    }
    anchor('dromon', 'Neorion', 2, 100)
    anchor('chelandion', 'Neorion', 1, 140)
    anchor('dromon', 'Kontoskalion', 2, 210)
    anchor('chelandion', 'Kontoskalion', 1, 240)
    anchor('merchant', 'Sophia', 2, 330)
    anchor('dromon', 'Sophia', 1, 300)
    // Small craft drawn up to the far shore of the Golden Horn, which has no quays
    for (let k = 0, n = 0; k < 900 && n < 14; k++) {
      const x = -1500 + rnd(k * 1.31) * 2100, z = -2300 + rnd(k * 2.17 + 5) * 1000, kind = ['skiff', 'fishing', 'coaster', 'ferry'][k % 4]
      if (heights.at(x, z) > -1 || heights.at(x, z - 45) < 0) continue
      const gx = heights.at(x + 5, z) - heights.at(x - 5, z), gz = heights.at(x, z + 5) - heights.at(x, z - 5), yaw = Math.atan2(-gx, -gz) + (rnd(k * 3.3) - 0.5) * 0.22
      if (hypot(gx, gz) > 0.02 && this.free(kind, x, z, yaw)) (this.add(kind, x, z, yaw), n++)
    }
    for (const [kind, x, z] of [['merchant', -1050, 900], ['coaster', -640, 860], ['merchant', 330, 690], ['coaster', 420, -900], ['merchant', 520, -660], ['chelandion', -100, 960]])
      if (heights.at(x, z) < -1.5) this.add(kind, x, z, -0.67 + (rnd(x) - 0.5) * 0.4)
  }
  sail() {
    const { heights } = this.world, wind = [-0.62, 0.78]
    const routes = [
      ['merchant', [[-7000, 2600], [-3200, 1500], [-900, 1250], [600, 900], [900, -300], [760, -1300], [1500, -2600]], 2.1],
      ['merchant', [[1200, 5200], [700, 2600], [500, 1200], [-600, 1050], [-2300, 1250], [-5200, 2500]], 1.9],
      ['coaster', [[1750, 1500], [900, 600], [420, 380], [560, -500], [-50, -1050], [-700, -1250]], 1.6],
      ['coaster', [[-3400, 1250], [-1800, 980], [-500, 940], [350, 1050], [1500, 2300]], 1.7],
      ['dromon', [[-2600, 2100], [-900, 1650], [500, 1500], [1100, 300], [900, -900]], 2.6],
      ['dromon', [[2400, -4600], [1700, -2900], [1050, -1400], [900, 200], [300, 1700]], 2.4],
      ['merchant', [[4200, 6400], [2000, 3900], [900, 2100], [-1200, 1900], [-4200, 3600]], 1.8],
      ['coaster', [[2900, -6000], [2100, -3700], [1250, -1700], [800, -600]], 1.7],
      ['merchant', [[-5200, 5200], [-1800, 3300], [1500, 3800], [3900, 7300]], 2],
      ['coaster', [[-600, 2700], [600, 2300], [1500, 1200], [1350, 100]], 1.5],
      ['ferry', [[330, -900], [700, -1120], [1150, -1330]], 1],
      ['ferry', [[-150, -960], [-240, -1200], [-300, -1420]], 0.9],
    ]
    for (const [i, [kind, points, speed]] of routes.entries()) {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))), length = curve.getLength(), at = curve.getPointAt(0.5)
      // Never over land
      if (Array.from({ length: 60 }, (_, k) => curve.getPointAt(k / 59)).some((p) => heights.at(p.x, p.z) > -1.2)) continue
      const d = curve.getTangentAt(0.5), lee = Math.sign(-d.z * wind[0] + d.x * wind[1]) || 1, back = -lee
      const pick = (side) => (kind === 'ferry' ? kind : kind + (side > 0 ? '-star' : '-port'))
      this.add(pick(lee), at.x, at.z, 0, { route: curve, routeLength: length, speed, start: rnd(i * 9.1 + 2), there: this.kinds.get(pick(lee)), home: this.kinds.get(pick(back)) })
    }
  }
  place(s, dt) {
    const t = this.time, { mesh } = s
    let { x, z, yaw } = s, heel = 0
    if (s.route) {
      // To and fro along the route
      const f = (s.start * 2 + (t * s.speed) / s.routeLength) % 2, k = f < 1 ? f : 2 - f, p = s.route.getPointAt(k), d = s.route.getTangentAt(k), way = f < 1 ? 1 : -1
      s.lods = way > 0 ? s.there : s.home
      s.course = [d.x * way, d.z * way]
      x = s.x = p.x
      z = s.z = p.z
      s.yaw = yaw = Math.atan2(-d.x * way, -d.z * way) + 0.02 * sin(t * 0.11 + s.phase)
      // Sails belly to lee and the hull leans the same way
      heel = s.length > 10 ? (s.lods === this.kinds.get(s.kind.replace(/-(port|star)$/, '-star')) ? -0.05 : 0.05) : 0
    }
    const L = s.length, sea = 0.12 + 0.88 * s.calm, w = 6.3 / (2.2 + L * 0.09), a = t * w + s.phase
    const heave = sea * (0.1 * sin(a) + 0.06 * sin(a * 0.63 + 1)) * (14 / (10 + L)) * 1.5, roll = heel + sea * (0.05 * sin(a * 0.74 + 2) + 0.02 * sin(a * 1.3)) * (12 / (6 + L * 0.8)), pitch = sea * 0.024 * sin(a * 0.9 + 0.7) * (16 / (8 + L * 0.7))
    mesh.userData.before.copy(mesh.matrixWorld)
    E.set(pitch, yaw + sea * 0.012 * sin(a * 0.21), roll, 'YXZ')
    mesh.matrixWorld.compose(V.set(x, heave, z), Q.setFromEuler(E), ONE)
    if (s.fresh || !dt) (mesh.userData.before.copy(mesh.matrixWorld), (s.fresh = false))
    s.cover?.matrixWorld.copy(mesh.matrixWorld)
    s.sphere.center.set(x, s.mid, z)
  }
  /** Behind buildings or a hill, judged by the depth of the last frames. */
  hidden({ x, z, length, mid }) {
    const r = length / 2 + 1, y = mid * 2 + 1
    B.min.set(x - r, -0.5, z - r)
    B.max.set(x + r, y, z + r)
    return !!this.world.occlusion?.box(B)
  }
  /** Tells the water where hulls under way are: the nearest few within sight. */
  wakes(eye) {
    const w = this.world.water?.wakes
    if (!w) return
    let n = 0
    for (const s of this.ships) {
      if (!s.route || n === WAKES || hypot(s.x - eye.x, s.z - eye.z) > 1700) continue
      const box = s.lods[0].geometry.boundingBox, beam = SIZE[s.kind.replace(/-(port|star)$/, '')][1]
      // At the water line the hull is shorter and narrower than over all.
      w.at.array[n].set(s.x, s.z, ...s.course)
      w.hull.array[n++].set(-box.min.z * 0.86, box.max.z * 0.86, beam * 0.42, s.speed)
    }
    w.count.value = n
  }
  update(dt, camera) {
    this.time += dt
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    for (const s of this.ships) if (s.route) this.place(s, dt)
    this.wakes(camera.position)
    for (const s of this.ships) {
      const d = s.sphere.center.distanceTo(camera.position) - s.sphere.radius, on = d < Math.min(7000, s.length * 300) && this.frustum.intersectsSphere(s.sphere) && !(d > 15 && this.hidden(s))
      // Moored ships only rock while somebody looks
      if (on && !s.route) (s.mesh.visible || (s.fresh = true), this.place(s, dt))
      s.mesh.visible = on
      if (s.cover) s.cover.visible = on && d < 300
      if (on) s.mesh.geometry = (s.lods.find((l) => d < l.far) ?? s.lods.at(-1)).geometry
    }
  }
}
const E = new THREE.Euler(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), M4 = new THREE.Matrix4(), B = new THREE.Box3()
