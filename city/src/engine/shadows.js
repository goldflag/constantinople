// Cached shadow clipmap. The sun and the city do not move, so each level is redrawn only after the camera has
// walked a fraction of its width, at most one level per frame. What does move (people, animals) has two layers of its own, see moving().
import * as THREE from 'three/webgpu'
import { LEVELS, MOVING, SHADOW_SIZE, SUN, levels, right, shadowMap, up } from './shading.js'

export class Shadows {
  constructor(renderer) {
    this.renderer = renderer
    this.scene = new THREE.Scene()
    this.scene.matrixWorldAutoUpdate = false
    this.cameras = [...LEVELS, ...MOVING].map((r) => {
      const c = new THREE.OrthographicCamera(-r, r, r, -r, 0, r * 2 + 1400)
      c.matrixAutoUpdate = false
      c.matrixWorldAutoUpdate = false
      return c
    })
    this.done = LEVELS.map(() => null)
    this.before = [] // fn(level, camera, eye): pick what to draw
    this.clear = new THREE.Color(0, 0, 0)
  }
  /** Draw again, all levels or only the first n. */
  invalidate(n = this.done.length) {
    this.done.fill(null, 0, n)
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
    const cam = this.aim(i, LEVELS[i], eye)
    for (const fn of this.before) fn(i, cam, eye)
    this.render(this.scene, i, cam)
    this.done[i] = eye.clone()
  }
  /** Draws the scene of the moving things into layer k of MOVING, round the point `at`. */
  moving(k, at, scene) {
    this.render(scene, LEVELS.length + k, this.aim(LEVELS.length + k, MOVING[k], at))
  }
  aim(i, r, at) {
    const texel = (2 * r) / SHADOW_SIZE, cam = this.cameras[i]
    const x = Math.round(at.dot(right) / texel) * texel, y = Math.round(at.dot(up) / texel) * texel
    const depth = at.dot(SUN) + r + 700
    cam.matrixWorld.makeBasis(right, up, SUN).setPosition(right.clone().multiplyScalar(x).addScaledVector(up, y).addScaledVector(SUN, depth))
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    cam.updateProjectionMatrix()
    levels.array[i].set(x, y, r, 1)
    return cam
  }
  render(scene, i, cam) {
    const { renderer } = this, target = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), mrt = renderer.getMRT()
    renderer.setMRT(null)
    renderer.setClearColor(this.clear, 0)
    renderer.setRenderTarget(shadowMap, i)
    renderer.render(scene, cam)
    renderer.setRenderTarget(target)
    renderer.setClearColor(color, alpha)
    renderer.setMRT(mrt)
  }
}
