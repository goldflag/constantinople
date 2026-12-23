// Measures, once, where sunlit ground and walls throw light into the shade. Uses the height map of the city that openness.js draws from straight above:
// first the height up to which each spot lies in shadow, then each texel looks around in sixteen directions for ground and walls that the sun shines on.
// bounced() in shading.js turns the result into light. Clouds are left out here and come in there.
import * as THREE from 'three/webgpu'
import { Fn, If, Loop, cos, dot, float, ivec2, max, sin, sqrt, textureLoad, uv, vec2, vec4 } from 'three/tsl'
import { SHADOW_BIAS, SUN, bounceMap } from './shading.js'

/** tops: heights of the city, size × size texels over span metres from (x0, z0). Leaves the render target changed: the caller sets it back. */
export function measureBounce({ renderer, terrain, tops, x0, z0, span, size }) {
  const plain = (node) => {
    const m = new THREE.NodeMaterial()
    m.lights = m.fog = false
    m.depthTest = m.depthWrite = false
    m.fragmentNode = node
    return m
  }
  const cell = span / size
  // The height up to which each spot lies in the shadow of what stands sunwards of it.
  const flat = Math.hypot(SUN.x, SUN.z), toSun = vec2(SUN.x / flat, SUN.z / flat), rise = SUN.y / flat
  const shadow = new THREE.RenderTarget(size / 2, size / 2, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
  const shade = plain(Fn(() => {
    const at = uv().mul(size), up = float(-999).toVar()
    Loop({ start: 1, end: 34, name: 's' }, ({ s }) => {
      const t = float(s), r = t.mul(t).mul(0.1).add(t.mul(1.3))
      up.assign(max(up, textureLoad(tops.texture, ivec2(at.add(toSun.mul(r.div(cell))).clamp(0, size - 1))).r.sub(SHADOW_BIAS).sub(r.mul(rise))))
    })
    return vec4(up, 0, 0, 1)
  })())
  // r: share of the ground around that is sunlit. g: how much of the view is filled by sunlit walls, b and a: in which direction they stand.
  const glow = new THREE.RenderTarget(size / 2, size / 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })
  const light = plain(Fn(() => {
    const at = uv().mul(size), base = terrain.heightNode(vec2(x0, z0).add(at.mul(cell))).toVar(), lit = float(0).toVar(), all = float(0).toVar(), walls = float(0).toVar(), where = vec2(0).toVar()
    const top = (q) => textureLoad(tops.texture, ivec2(q.clamp(0, size - 1))).r.sub(SHADOW_BIAS), dark = (q) => textureLoad(shadow.texture, ivec2(q.div(2).clamp(0, size / 2 - 1))).r
    Loop({ start: 0, end: 16, name: 'k' }, ({ k }) => {
      const a = float(k).add(0.5).mul(Math.PI / 8), d = vec2(cos(a), sin(a)).toVar(), slope = float(0.12).toVar(), far = float(0).toVar(), high = float(0).toVar()
      Loop({ start: 0, end: 9, name: 's' }, ({ s }) => {
        const t = float(s).add(1), r = t.mul(t).mul(0.45).add(t.mul(1.1)).toVar(), q = at.add(d.mul(r.div(cell))).toVar(), h = max(top(q), base.sub(9)).toVar(), up = h.sub(base).sub(1.2).div(r)
        If(up.greaterThan(slope), () => { slope.assign(up); far.assign(r); high.assign(h) })
        // Ground is what nothing hides yet and what is no roof.
        const w = float(1).div(r.add(3)).mul(h.sub(base).sub(1.5).greaterThan(r.mul(0.25)).select(float(0), float(1))).mul(slope.lessThan(0.4).select(float(1), float(0)))
        lit.addAssign(w.mul(dark(q).lessThan(h.add(0.8)).select(float(1), float(0))))
        all.addAssign(w)
      })
      const facing = dot(d, toSun).negate().mul(flat).toVar()
      If(far.greaterThan(0).and(facing.greaterThan(0.05)), () => {
        const foot = max(dark(at.add(d.mul(far.sub(2.5).max(0).div(cell)))), base).toVar(), sine = (h) => { const y = h.sub(base).sub(1.5); return y.div(sqrt(y.mul(y).add(far.mul(far)))) }
        const share = max(sine(high).sub(sine(foot)), 0).mul(facing).mul(Math.PI / 8)
        walls.addAssign(share)
        where.addAssign(d.mul(share))
      })
    })
    return vec4(all.greaterThan(0.02).select(lit.div(max(all, 0.02)), dark(at).lessThan(base.add(0.8)).select(float(1), float(0))), walls, where)
  })())
  for (const [m, target] of [[shade, shadow], [light, glow]]) {
    renderer.setRenderTarget(target)
    new THREE.QuadMesh(m).render(renderer)
  }
  bounceMap.value = glow.texture
  shadow.dispose()
}
