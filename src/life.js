import * as T from 'three/webgpu'

// A single dynamic mesh for a small flock of swifts. Wing joints describe a
// quicker downstroke followed by a folded recovery, with long gliding intervals.
function swifts(scene) {
  const n = 11
  const verts = new Float32Array(n * 36 * 3)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(verts, 3).setUsage(T.DynamicDrawUsage))
  const material = new T.MeshBasicMaterial({ color: 0x372f28, side: T.DoubleSide })
  const flock = new T.Mesh(geometry, material)
  flock.frustumCulled = false
  scene.add(flock)
  return (t) => {
    let j = 0
    for (let i = 0; i < n; i++) {
      const a = t * 0.185 + i * 0.082 + 2.28
      const w = 21 + 2 * Math.sin(i * 17),
        v = 14 + 3 * Math.cos(i * 3)
      const cx = 5 + w * Math.cos(a) + i * 0.18,
        cz = 68 + v * Math.sin(a),
        cy = 17 + i * 0.41 + Math.sin(a * 3 + i) * 1.21
      const yaw = Math.atan2(-w * Math.sin(a), v * Math.cos(a)),
        s = Math.sin(yaw),
        c = Math.cos(yaw)
      const strength = Math.max(0, Math.sin(2.16 * t + i * 5.2))
      const flap = Math.sin(19 * t + i * 2.41) * strength
      const bank = 0.29 + 0.14 * Math.cos(i + 1.9 * a)
      function point(x, y, z) {
        const q = x * Math.cos(bank) - y * Math.sin(bank),
          r = x * Math.sin(bank) + y * Math.cos(bank)
        verts[j++] = cx + q * c + z * s
        verts[j++] = cy + r
        verts[j++] = cz + z * c - q * s
      }
      for (const k of [-1, 1]) {
        const shoulder = k * 0.037
        const elbow = k * (0.166 - 0.04 * flap * flap)
        const tip = k * (0.34 - 0.08 * flap * flap)
        const h = 0.032 + flap * 0.124,
          b = 0.018 + flap * 0.238
        point(0, 0.023, 0.159)
        point(shoulder, 0, 0)
        point(0, -0.023, -0.158)
        point(0, 0.023, 0.159)
        point(0, -0.037, -0.035)
        point(shoulder, 0, 0)
        point(0, 0, -0.06)
        point(k * 0.064, 0, -0.245)
        point(0, 0, -0.18)
        point(0, 0, 0.069)
        point(elbow, h, 0.054)
        point(0, 0, -0.095)
        point(0, 0, -0.095)
        point(elbow, h, 0.054)
        point(elbow, h, -0.02)
        point(elbow, h, -0.02)
        point(elbow, h, 0.054)
        point(tip, b, -0.121)
      }
    }
    geometry.attributes.position.needsUpdate = true
  }
}

function splashes(scene) {
  const m = new T.MeshBasicMaterial({ color: 0xe1f9ff, transparent: true, opacity: 0.69, depthWrite: false })
  const count = 464
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(0.009, 0), m, count)
  const transform = new T.Object3D()
  drops.frustumCulled = false
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(drops)
  return (t) => {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI) / 4
      const f = (t * (1.64 + 0.33 * Math.sin(i)) + i * 0.61803) % 1
      let y, r, d
      if (i < 200) {
        r = 1.393 + f * 0.72
        y = 1.978 + 0.21 * f - 1.413 * f * f + 0.041 * Math.sin(i)
        d = 0.069 * Math.sin(3 * i)
      } else if (i < 380) {
        r = 2.113 + f * 0.31 * Math.sin(i * 5)
        d = 0.267 * f * Math.cos(i * 18)
        y = 0.791 + (0.83 + 0.41 * Math.sin(i * 2)) * f * (1 - f)
      } else {
        r = f * 0.39 * Math.cos(i * 13)
        d = f * 0.39 * Math.sin(i * 13)
        y = 2.58 + 1.98 * f - 2.53 * f * f
      }
      const size = 0.44 + 0.57 * Math.cos(i) ** 2
      transform.scale.set(size, 1.84 * size, size)
      transform.position.set(
        r * Math.sin(a) + d * Math.cos(a),
        y - 0.85,
        72.5 + r * Math.cos(a) - d * Math.sin(a),
      )
      transform.updateMatrix()
      drops.setMatrixAt(i, transform.matrix)
    }
    drops.instanceMatrix.needsUpdate = true
  }
}

export function motion(scene, camera) {
  const flock = swifts(scene),
    fountain = splashes(scene)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let time = 0,
    last = performance.now(),
    started = false
  return () => {
    const now = performance.now()
    if ((!reduce.matches || !started) && camera.position.z > 31) {
      time += Math.min(0.08, (now - last) * 0.001)
      flock(time)
      fountain(time)
      started = true
    }
    last = now
  }
}
