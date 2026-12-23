// Measures, once, how closed-in every spot of the city is. The buildings are drawn from straight above into a height map,
// then each texel looks around in sixteen directions for the skyline.
import * as THREE from 'three/webgpu'
import { Fn, If, Loop, atan, cos, float, ivec2, max, min, sin, smoothstep, sqrt, texture, textureLoad, uv, vec2, vec4 } from 'three/tsl'
import { SHADOW_BIAS, SUN, openArea, openMap, u } from './shading.js'
import { measureBounce } from './bounce.js'

export function measureOpenness({ renderer, shadows, instances, terrain, x0 = -6200, z0 = -4600, span = 8192, size = 4096 }) {
  const cam = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0, 3000)
  cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false
  // Looks down; image right = +X, image up = −Z, so rows run from north to south like v in openSky().
  cam.matrixWorld.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)).setPosition(x0 + span / 2, 1500, z0 + span / 2)
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
  cam.updateProjectionMatrix()
  const tops = new THREE.RenderTarget(size, size, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  const out = new THREE.RenderTarget(size / 2, size / 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
  const eye = new THREE.Vector3(x0 + span / 2, 0, z0 + span / 2)
  const hidden = []
  shadows.scene.traverse((o) => { if (o.isMesh && !o.geometry.isInstancedBufferGeometry && !o.geometry.pending && o.geometry.drawRange.count > 0) { hidden.push([o, o.visible]); o.visible = true } })
  instances.shadows(99, cam, eye, 400) // small things do not close off the sky
  const old = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), mrt = renderer.getMRT()
  renderer.setMRT(null)
  renderer.setClearColor(0, 0)
  u.castDir.value.set(0, 1, 0)
  renderer.setRenderTarget(tops)
  renderer.render(shadows.scene, cam)
  u.castDir.value.copy(SUN)
  for (const [o, v] of hidden) o.visible = v
  const m = new THREE.NodeMaterial()
  m.lights = m.fog = false
  m.depthTest = m.depthWrite = false
  const cell = span / size
  m.fragmentNode = Fn(() => {
    const at = uv().mul(size)
    const ground = (q) => terrain.heightNode(vec2(x0, z0).add(q.mul(cell)))
    const top = (q) => textureLoad(tops.texture, ivec2(q.clamp(0, size - 1))).r.sub(SHADOW_BIAS)
    const base = ground(at).toVar(), seen = float(0).toVar(), high = float(0).toVar(), weight = float(0).toVar()
    Loop({ start: 0, end: 16, name: 'k' }, ({ k }) => {
      const a = float(k).add(0.5).mul(Math.PI / 8), d = vec2(cos(a), sin(a)), slope = float(0).toVar()
      Loop({ start: 0, end: 9, name: 's' }, ({ s }) => {
        const t = float(s).add(1), r = t.mul(t).mul(0.32).add(t.mul(0.8)), h = top(at.add(d.mul(r.div(cell).mul(1.4)))).toVar()
        If(h.greaterThan(-1000), () => {
          slope.assign(max(slope, h.sub(base).sub(1.2).div(r.mul(1.4))))
          const w = float(1).div(r)
          high.addAssign(h.mul(w))
          weight.addAssign(w)
        })
      })
      // Cosine-weighted share of this slice of sky above the skyline.
      const c = float(1).div(slope.mul(slope).add(1))
      seen.addAssign(c)
    })
    const g = weight.greaterThan(0).select(high.div(max(weight, 0.001)), base)
    return vec4(seen.div(16), max(g, base.add(1)), base, max(top(at), base))
  })()
  const quad = new THREE.QuadMesh(m)
  renderer.setRenderTarget(out)
  quad.render(renderer)
  measureBounce({ renderer, terrain, tops, x0, z0, span, size })
  renderer.setRenderTarget(old)
  renderer.setClearColor(color, alpha)
  renderer.setMRT(mrt)
  openMap.value = out.texture
  openArea.value.set(x0, z0, span, 1)
  shadows.invalidate()
  tops.dispose()
}
