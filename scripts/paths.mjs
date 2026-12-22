import { createServer } from 'vite'
import { Group, DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three/webgpu'
import assert from 'node:assert/strict'
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const read = (name) => vite.ssrLoadModule('/src/' + name + '.js')
  const { move, places, floorLevel, locationAt, locationInfo, placeKey, shortcutIndex, collide } =
    await read('visit')
  const { reconstruct } = await read('reconstruction')
  reconstruct()
  // Some scenery is outside the collision map. Trace the walking route
  // against the actual rendered triangles as a separate clearance check.
  const walls = new Group()
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const { flush } = await read('geometry')
  flush(walls, new Proxy({}, { get: () => material }))
  for (const mesh of walls.children) mesh.geometry.computeBoundingBox()
  const ray = new Raycaster(),
    start = new Vector3(),
    end = new Vector3()
  const blocked = new Set()
  function checkClearance(a, b) {
    for (const y of [0.81, 1.72]) {
      start.set(a.x, a.h + y, a.z)
      end.set(b.x, b.h + y, b.z)
      ray.far = start.distanceTo(end)
      if (ray.far < 0.001) continue
      ray.set(start, end.sub(start).normalize())
      const hits = ray.intersectObject(walls)
      if (hits.length) {
        const { object, point } = hits[0]
        blocked.add(
          object.name +
            ' near ' +
            point
              .toArray()
              .map((x) => x.toFixed(2))
              .join(', '),
        )
      }
    }
  }
  const pose = (index) => {
    const [x, z, yaw] = places[index].at
    return { x, z, yaw, level: places[index].level ?? 'ground', lane: 0 }
  }
  const height = (p) => floorLevel(p.x, p.z, p.level, p.lane)
  for (let i = 0; i < places.length; i++) {
    const key = placeKey(i)
    assert.equal(shortcutIndex((places[i].key ? 'Key' : 'Digit') + key), i, 'Shortcut ' + key)
    let p = pose(i)
    collide(p)
    assert.equal(locationAt(p.x, p.z, p.level), i)
    assert.deepEqual(p, pose(i), places[i].name + ' should not be inside an obstacle.')
  }
  const p = pose(0)
  const walk = (x, z) => {
    const d = Math.hypot(x - p.x, z - p.z)
    p.yaw = Math.atan2(x - p.x, p.z - z)
    let h = height(p),
      previous = { ...p, h },
      slope = null,
      from = previous
    const n = Math.ceil(d / 0.089)
    for (let i = 0; i < n; i++) {
      move(p, 1, 0, d / n, 1)
      assert.ok(Math.abs(height(p) - h) < 0.22, 'Sudden change in walking height')
      const dy = height(p) - h
      if (slope !== null && Math.abs(dy - slope) > 0.0001) {
        checkClearance(from, previous)
        from = previous
      }
      slope = dy
      h = height(p)
      previous = { x: p.x, z: p.z, h }
    }
    checkClearance(from, previous)
    assert.ok(
      Math.hypot(p.x - x, p.z - z) < 0.05,
      'Blocked going toward ' + x + ',' + z + ' at ' + JSON.stringify(p),
    )
  }
  move(p, 1, 0, 10, 6.2)
  assert.ok(p.z < 27)
  console.log('Straight walk into nave', p)
  walk(0, 29)
  walk(0, 1.74)
  assert.equal(height(p), 1.92)
  walk(0, -8)
  assert.equal(height(p), 0)
  walk(0, -19)
  assert.equal(height(p), 0.415)
  walk(3.4, -20)
  walk(3.4, -28)
  walk(0, -30)
  walk(0, -36.5)
  assert.ok(height(p) > 1.25)
  console.log('Across ambo, solea and sanctuary to the apse', p)
  walk(0, -30)
  walk(-3.4, -28)
  walk(-3.4, -20)
  walk(0, -19)
  walk(0, 29)
  walk(0, 41.5)
  walk(-40, 41.5)
  assert.equal(locationInfo(locationAt(p.x, p.z, p.level), p.lane).name, 'Gallery Ramp')
  assert.equal(p.lane, 0)
  const path = [
    [-40, 35],
    [-28.65, 35],
    [-28.65, 41.5],
    [-40, 41.5],
  ]
  for (let i = 0; i < 2; i++) for (const xy of path) walk(...xy)
  walk(-40, 35)
  walk(-20, 35)
  walk(0, 33.3)
  assert.equal(height(p), 11)
  console.log('Gallery reached', p)
  const stopAtRail = (side) => {
    p.yaw = (side * -Math.PI) / 2
    move(p, 1, 0, 4, 4)
    assert.ok(p.x * side >= 16.2 && p.x * side < 16.35, 'Side railing')
    assert.equal(height(p), 11)
    assert.equal(locationAt(p.x, p.z, p.level), side < 0 ? 10 : 11)
  }
  p.yaw = 0
  move(p, 1, 0, 3, 5)
  assert.ok(p.z > 31.86 && p.z < 32.19, 'West railing')
  walk(0, 34.83)
  for (const side of [-1, 1]) {
    const x = side * 22.3
    walk(x, 34.83)
    walk(x, 0)
    stopAtRail(side)
    walk(x, 0)
    walk(x, -27)
    walk(side * 20.17, -28.4)
    walk(side * 11.61, -29.67)
    walk(x, -29.67)
    walk(x, 26.7)
    walk(side * 17.43, 27.83)
    walk(side * 17.43, 34.83)
    walk(0, 34.83)
    assert.equal(height(p), 11)
    console.log(side < 0 ? 'North promenade passed' : 'South promenade passed')
  }
  // Approach every curved railing from different directions, including
  // diagonal pushes into the joints on either side of the capitals.
  const innerRadius = 10.38 * Math.cos(Math.PI / 20)
  function aboveDeck(x, z) {
    if (z >= 31.66) return true
    const a = Math.abs(x),
      b = Math.abs(z)
    if (b <= 13.65) return a >= 15.71
    if (b <= 17.6) return a >= 18.15
    if (a < 7.77) return false
    return b >= 27.98 || Math.hypot(a - 7.77, b - 17.6) >= innerRadius
  }
  for (const s of [-1, 1]) {
    for (let z = -30; z <= 30; z += 0.25) {
      for (const angle of [-0.69, 0, 0.69]) {
        const probe = { ...p, x: s * 22.3, z, yaw: (-s * Math.PI) / 2 + angle }
        for (let i = 0; i < 20; i++) {
          move(probe, 1, 0, 1, 0.98)
          assert.ok(aboveDeck(probe.x, probe.z), 'Walked past railing at ' + JSON.stringify(probe))
        }
      }
    }
  }
  console.log('Gallery edge approaches passed')
  walk(-20, 35)
  walk(-40, 35)
  walk(-40, 41.5)
  for (let j = 0; j < 2; j++) {
    walk(-28.65, 41.5)
    walk(-28.65, 35)
    walk(-40, 35)
    walk(-40, 41.5)
  }
  walk(0, 41.5)
  assert.equal(height(p), 0)
  walk(0, 59)
  walk(6.5, 63)
  walk(7.5, 72.2)
  walk(42.5, 72.2)
  walk(58, 73.2)
  console.log('Return to courtyard and terrace reached', p)
  move(p, 1, 0, 10, 6)
  assert.ok(p.x < 59.1)
  assert.equal(
    blocked.size,
    0,
    'Visible geometry intersects the walking path\n' + Array.from(blocked).join('\n'),
  )
  console.log('All routes passed.')
} finally {
  await vite.close()
}
