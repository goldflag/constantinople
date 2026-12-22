// Skips what stands completely behind other buildings. After each frame the depth image is reduced to a grid that keeps the
// farthest depth of every tile. The grid comes back from the GPU two or three frames later and is compared with bounding boxes.
import * as THREE from 'three/webgpu'
import { Fn, Loop, float, instanceIndex, instancedArray, int, ivec2, min, texture, textureLoad, uniform, vec2 } from 'three/tsl'

const W = 96, H = 60
export class Occlusion {
  constructor(renderer, view, camera) {
    Object.assign(this, { renderer, view, camera, on: true, busy: false, usable: false, turned: true, slack: 0, hiddenParts: 0, hiddenInstances: 0 })
    this.grid = new Float32Array(W * H)
    this.vp = new THREE.Matrix4()
    this.p = new THREE.Matrix4()
    this.eye = new THREE.Vector3()
    this.quaternion = new THREE.Quaternion()
    this.size = uniform(new THREE.Vector2(16, 16))
    this.store = instancedArray(W * H, 'float')
  }
  reducer() {
    const depth = texture(this.view.renderTarget.depthTexture)
    return Fn(() => {
      const tile = vec2(float(int(instanceIndex).mod(W)), float(int(instanceIndex).div(W)))
      const a = ivec2(tile.div(vec2(W, H)).mul(this.size).floor()), b = ivec2(tile.add(1).div(vec2(W, H)).mul(this.size).ceil().min(this.size)), far = float(1).toVar()
      Loop({ start: a.y, end: b.y, type: 'int', condition: '<', name: 'y' }, { start: a.x, end: b.x, type: 'int', condition: '<', name: 'x' }, ({ x, y }) => {
        far.assign(min(far, textureLoad(depth, ivec2(x, y)).r))
      })
      this.store.element(instanceIndex).assign(far)
    })().compute(W * H)
  }
  /** Call after a frame has been drawn. */
  capture() {
    if (!this.on || this.busy) return
    const { camera, renderer } = this, t = this.view.renderTarget
    this.compute ??= this.reducer()
    this.size.value.set(t.width, t.height)
    renderer.compute(this.compute)
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), p = camera.projectionMatrix.clone(), eye = camera.position.clone(), q = camera.quaternion.clone()
    this.busy = true
    renderer.getArrayBufferAsync(this.store.value).then((b) => {
      this.grid = new Float32Array(b)
      this.vp = vp
      this.p = p
      this.eye = eye
      this.quaternion = q
      this.usable = true
    }).catch(() => (this.on = false)).finally(() => (this.busy = false))
  }
  /** Call before culling: how far has the camera moved since the grid was made? */
  prepare() {
    const moved = this.camera.position.distanceTo(this.eye)
    this.active = this.on && this.usable && moved < 8
    this.slack = 0.35 + moved * 1.6
    this.turned = this.camera.quaternion.angleTo(this.quaternion) > 0.004
    this.hiddenParts = this.hiddenInstances = 0
  }
  behind(x0, y0, x1, y1, z) {
    // Parts of the box that were off screen are unknown, unless the camera stands still.
    if (x0 < 0 || y0 < 0 || x1 > 1 || y1 > 1) {
      if (this.turned) return false
      x0 = Math.max(x0, 0), y0 = Math.max(y0, 0), x1 = Math.min(x1, 1), y1 = Math.min(y1, 1)
      if (x0 >= x1 || y0 >= y1) return false
    }
    const i0 = Math.floor(x0 * W), i1 = Math.min(W - 1, Math.floor(x1 * W)), j0 = Math.floor(y0 * H), j1 = Math.min(H - 1, Math.floor(y1 * H)), g = this.grid
    z *= 1.0004
    // Depth is reversed: 1 near, 0 far.
    for (let j = j1; j >= j0; j--) for (let i = i0, o = j * W + i0; i <= i1; i++, o++) if (g[o] <= z) return false
    return true
  }
  box(b) {
    if (!this.active) return false
    const e = this.vp.elements, s = this.slack
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9, near = -1
    for (let k = 0; k < 8; k++) {
      const x = k & 1 ? b.max.x + s : b.min.x - s, y = k & 2 ? b.max.y + s : b.min.y - s, z = k & 4 ? b.max.z + s : b.min.z - s
      const w = e[3] * x + e[7] * y + e[11] * z + e[15]
      if (w < 0.3) return false
      const u = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w) * 0.5 + 0.5, v = ((e[1] * x + e[5] * y + e[9] * z + e[13]) / w) * -0.5 + 0.5, d = (e[2] * x + e[6] * y + e[10] * z + e[14]) / w
      if (u < x0) x0 = u
      if (u > x1) x1 = u
      if (v < y0) y0 = v
      if (v > y1) y1 = v
      if (d > near) near = d
    }
    return this.behind(x0, y0, x1, y1, near)
  }
  sphere(x, y, z, r) {
    if (!this.active) return false
    const e = this.vp.elements, w = e[3] * x + e[7] * y + e[11] * z + e[15], n = w - r - this.slack
    if (n < 0.3) return false
    const p = this.p.elements, u = ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w) * 0.5 + 0.5, v = ((e[1] * x + e[5] * y + e[9] * z + e[13]) / w) * -0.5 + 0.5
    const a = ((r + this.slack) / n) * p[0] * 0.5, b = ((r + this.slack) / n) * p[5] * 0.5
    return this.behind(u - a, v - b, u + a, v + b, (p[14] - p[10] * n) / n)
  }
}
