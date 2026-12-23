// Puts the city together: sky, terrain, monuments, everything else that later modules add.
import * as THREE from 'three/webgpu'
import { Fn, cameraPosition, dot, normalize, positionGeometry, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl'
import { createRenderer, Pipeline } from './engine/pipeline.js'
import { ambientOut, loadSky, motion, normalOut, skyRadiance, u } from './engine/shading.js'
import { loadTextures, velocityOut } from './engine/archmat.js'
import { Shadows } from './engine/shadows.js'
import { Instances } from './engine/instances.js'
import { Models } from './engine/models.js'
import { litMaterials } from './engine/probes.js'
import { measureOpenness } from './engine/openness.js'
import { Occlusion } from './engine/occlusion.js'
import { Physics, inside } from './engine/physics.js'
import { Terrain, loadHeights } from './engine/terrain.js'
import { Horizon, loadFar } from './world/horizon.js'
import { Player } from './player/player.js'
import { addNature } from './world/nature.js'
import { loadGround } from './world/ground.js'
import { addFabric } from './world/fabric.js'
import { testCoast } from './world/water.js'

const json = (url) => fetch(url).then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).catch(() => null)

function addSky(scene) {
  const m = new THREE.NodeMaterial()
  m.lights = m.fog = false
  m.side = THREE.BackSide
  m.depthWrite = false
  m.positionNode = cameraPosition.add(positionGeometry.mul(160000))
  m.colorNode = Fn(() => {
    const d = normalize(positionWorld.sub(cameraPosition))
    velocityOut.assign(motion(positionWorld))
    ambientOut.assign(vec3(0))
    normalOut.assign(vec4(0.5, 0.5, 1, 1))
    const disc = smoothstep(0.999978, 0.999988, dot(d, u.sunDir))
    return vec4(skyRadiance(d, 0).add(u.sunColor.mul(disc.mul(60))), 1)
  })()
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  mesh.name = 'sky'
  scene.add(mesh)
}

export async function createWorld(canvas, { report = () => {}, query = new URLSearchParams() } = {}) {
  const base = import.meta.env.BASE_URL
  const renderer = await createRenderer(canvas)
  const scene = new THREE.Scene()
  scene.matrixWorldAutoUpdate = false
  const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 170000)
  const shadows = new Shadows(renderer)
  const instances = new Instances(scene, shadows.scene)
  const pipeline = new Pipeline(renderer, scene, camera, query.get('view'))
  addSky(scene)
  report('Materials', 0)
  const [heights, sites] = await Promise.all([
    query.has('basin') ? testCoast() : loadHeights(base + 'data/').catch(() => {
      // Until the geodata exists: a gentle slope.
      const size = 64, cell = 256, x0 = -8192, z0 = -8192
      const at = (x, z) => 30 + x * 0.002
      const h = new Float32Array(size * size).map((_, i) => at(x0 + (i % size) * cell, 0))
      return { size, cell, x0, z0, h, at }
    }),
    json(base + 'data/sites.json'),
    loadSky(base + 'tex/').catch((e) => console.warn('No sky yet', String(e).slice(0, 120))),
    loadTextures(renderer, base + 'tex/', query.get('tex') === '2k' ? 2048 : 1024, (k) => report('Materials', k)),
  ])
  const physics = new Physics(heights.at)
  const ground = query.has('basin') || query.has('noground') ? null : await loadGround(base + 'data/', heights).catch((e) => console.warn('No ground map', String(e).slice(0, 200)))
  const terrain = new Terrain(scene, heights, { surface: ground?.surface })
  const far = query.has('basin') || query.has('nofar') ? null : await loadFar(base + 'data/').catch((e) => console.warn('No far relief', String(e).slice(0, 200)))
  const horizon = far ? new Horizon(scene, far, terrain, heights) : null
  const models = new Models({ scene, shadowScene: shadows.scene, instances, physics })
  shadows.before.push((level, cam, eye) => instances.shadows(level, cam, eye, cam.right))
  const player = new Player(camera, canvas, physics)
  const world = { ground, renderer, scene, camera, shadows, instances, pipeline, physics, terrain, horizon, models, player, heights, sites: sites ?? [], updates: [], stats: {}, base, query }
  // Monuments: everything in public/models, or ?only=a,b
  const only = query.get('only')?.split(',').filter(Boolean)
  const ids = (await json(base + 'models/index.json')) ?? []
  const wanted = ids.filter((id) => id !== 'houses' && id !== 'ships' && (only ? only.includes(id) : !id.startsWith('test-')))
  if (only ? only.includes('houses') : true) await addFabric(world, report).catch((e) => console.error('Houses failed: ' + e.message))
  let done = 0
  const probes = (world.probes = []) // baked light of the rooms, also for those who walk in them
  await Promise.all(
    wanted.map(async (id) => {
      const site = world.sites.find((s) => s.id === id) ?? { id, x: 0, z: 0, y: id.startsWith('test-') ? heights.at(0, 0) : 0, yaw: 0 } // no site: built in world coordinates
      try {
        const light = query.has('nolight') ? null : await litMaterials(base + 'models/' + id + '.light', site)
        if (light) probes.push(light.probe)
        const info = await models.add(base + 'models/' + id + '.bin', site, light ?? undefined)
        for (const h of info.holes) {
          physics.holes.push(h)
          terrain.addHole(rectangle(h))
        }
      } catch (e) {
        console.error('Model ' + id + ' failed: ' + e.message)
      }
      report('Buildings', ++done / wanted.length)
    }),
  )
  if (!query.has('nomerge')) models.merge()
  models.update(new THREE.Vector3(0, 0, 0))
  if (!query.has('noopen')) measureOpenness({ renderer, shadows, instances, terrain })
  // Are we in a room or a cistern (1) or under the open sky (0)? Raises dust in the sunbeams and tells the sound.
  world.shelter = 0
  const sheltered = () => {
    const eye = camera.position
    if (physics.holes.some((h) => inside(eye.x, eye.z, h) && eye.y < heights.at(eye.x, eye.z))) return 1
    return Math.max(0, ...probes.map((p) => p.indoors(eye)))
  }
  let tick = 0, roof = 0
  const occlusion = (world.occlusion = new Occlusion(renderer, pipeline.view, camera))
  if (query.has('noocclusion')) occlusion.on = false
  if (horizon) world.updates.push(() => horizon.update(camera))
  await addNature(world, report)
  // Pools described by the models themselves replace their painted stand-ins.
  if (world.water)
    for (const info of models.loaded.values()) {
      if (!info.extra.water?.length) continue
      const at = new THREE.Vector3()
      for (const w of info.extra.water) {
        const poly = w.poly.map(([x, z]) => (at.set(x, 0, z).applyMatrix4(info.world), [at.x, at.z]))
        world.water.still({ ...w, poly, y: w.y + info.site.y })
      }
      models.drop(info.id + ':water')
    }
  // Rain water standing in some compartments of the land-wall moat (written by monuments/land-walls.js).
  if (world.water && (!only || only.includes('land-walls')))
    for (const p of (await json(base + 'data/moat-water.json')) ?? []) world.water.still({ ...p, sky: true, tint: 0x8a9468, murk: 0.9, far: 700 })
  world.frame = (dt) => {
    u.time.value += dt
    player.update(dt)
    for (const f of world.updates) f(dt, camera.position)
    camera.updateMatrixWorld()
    const eye = camera.position
    if (tick++ % 12 === 0) roof = sheltered()
    world.shelter += (roof - world.shelter) * (1 - Math.exp(-dt * 1.6))
    pipeline.dust.value = world.shelter * 0.0021
    u.indoor.value = world.shelter * 150
    const a = terrain.update(camera), b = (occlusion.prepare(), models.update(eye, 1, occlusion)), c = instances.update(camera, 1, occlusion)
    shadows.update(eye)
    pipeline.render(dt)
    occlusion.capture()
    world.stats = { terrain: a, far: horizon?.triangles, models: b, instances: c, calls: renderer.info.render.drawCalls }
  }
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    pipeline.resize(w, h, Math.min(devicePixelRatio, 2, Math.sqrt(3.4e6 / (w * h))))
  }
  resize()
  addEventListener('resize', resize)
  return world
}

function rectangle(poly) {
  // Smallest box aligned with the first edge.
  const [a, b] = poly, yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(yaw), s = Math.sin(yaw)
  const q = poly.map(([x, z]) => [x * c - z * s, x * s + z * c])
  const lo = [0, 1].map((k) => Math.min(...q.map((p) => p[k]))), hi = [0, 1].map((k) => Math.max(...q.map((p) => p[k])))
  const m = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]
  return { x: m[0] * c + m[1] * s, z: -m[0] * s + m[1] * c, a: (hi[0] - lo[0]) / 2, b: (hi[1] - lo[1]) / 2, yaw }
}
