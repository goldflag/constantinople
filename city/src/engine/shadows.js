// Cached shadow clipmap. The sun and the city do not move, so each level is redrawn only after the camera has
// walked a fraction of its width, at most one level per frame.
import * as THREE from 'three/webgpu'
import { LEVELS, SHADOW_SIZE, SUN, levels, right, shadowMap, up } from './shading.js'

export class Shadows {
  constructor(renderer) {
    this.renderer = renderer
    this.scene = new THREE.Scene()
    this.scene.matrixWorldAutoUpdate = false
    this.cameras = LEVELS.map((r) => {
      const c = new THREE.OrthographicCamera(-r, r, r, -r, 0, r * 2 + 1400)
      c.matrixAutoUpdate = false
      c.matrixWorldAutoUpdate = false
      return c
    })
    this.done = LEVELS.map(() => null)
    this.before = [] // fn(level, camera, eye): pick what to draw
    this.clear = new THREE.Color(0, 0, 0)
  }
  invalidate() {
    this.done.fill(null)
  }
  update(eye, all = false) {
    let budget = all ? LEVELS.length : 1
    for (let i = 0; i < LEVELS.length && budget; i++) {
      const at = this.done[i]
      if (at && at.distanceTo(eye) < LEVELS[i] * 0.16) continue
      this.draw(i, eye)
      budget--
    }
  }
  draw(i, eye) {
    const r = LEVELS[i], texel = (2 * r) / SHADOW_SIZE, cam = this.cameras[i]
    const x = Math.round(eye.dot(right) / texel) * texel, y = Math.round(eye.dot(up) / texel) * texel
    const depth = eye.dot(SUN) + r + 700
    cam.matrixWorld.makeBasis(right, up, SUN).setPosition(right.clone().multiplyScalar(x).addScaledVector(up, y).addScaledVector(SUN, depth))
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    cam.updateProjectionMatrix()
    for (const fn of this.before) fn(i, cam, eye)
    const { renderer } = this, target = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), mrt = renderer.getMRT()
    renderer.setMRT(null)
    renderer.setClearColor(this.clear, 0)
    renderer.setRenderTarget(shadowMap, i)
    renderer.render(this.scene, cam)
    renderer.setRenderTarget(target)
    renderer.setClearColor(color, alpha)
    renderer.setMRT(mrt)
    levels.array[i].set(x, y, r, 1)
    this.done[i] = eye.clone()
  }
}
