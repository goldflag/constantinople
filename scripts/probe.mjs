// Offline only. Render an untonemapped cubemap from the tour itself. Convert
// to a linear-light panorama with a 4:1 headroom for window highlights.
import * as THREE from 'three/webgpu'
import { visibleOrnaments } from '../src/geometry.js'

export async function capture(center) {
  const { renderer, scene } = window.walk
  const n = 512,
    width = 2048,
    height = 1024
  const target = new THREE.RenderTarget(n, n, { type: THREE.HalfFloatType })
  const view = new THREE.PerspectiveCamera(90, 1, 0.14, 390)
  view.position.set(...center)
  const faces = []
  for (const forward of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]) {
    view.up.set(0, forward[1] ? 0 : 1, -forward[1])
    view.lookAt(view.position.clone().add(new THREE.Vector3(...forward)))
    visibleOrnaments(view)
    renderer.setRenderTarget(target)
    renderer.render(scene, view)
    renderer.setRenderTarget(null)
    const data = await renderer.readRenderTargetPixelsAsync(target, 0, 0, n, n)
    faces.push({ data: new Uint16Array(data.buffer), axes: view.matrixWorld.toArray() })
  }
  target.dispose()
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d'),
    image = ctx.createImageData(width, height)
  const encode = Uint8ClampedArray.from({ length: 65536 }, (_, i) => {
    const v = THREE.DataUtils.fromHalfFloat(i) / 4
    return 255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v)
  })
  for (let row = 0; row < height; row++) {
    const phi = (Math.PI * (row + 0.5)) / height,
      y = Math.cos(phi)
    for (let col = 0; col < width; col++) {
      const theta = 2 * Math.PI * ((col + 0.5) / width - 0.5)
      const x = Math.cos(theta) * Math.sin(phi),
        z = Math.sin(theta) * Math.sin(phi)
      const d = Math.max(Math.abs(x), Math.abs(y), Math.abs(z))
      const index = d === Math.abs(x) ? (x > 0 ? 0 : 1) : d === Math.abs(y) ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5
      const { axes: A, data } = faces[index]
      const u = (1 + (x * A[0] + y * A[1] + z * A[2]) / d) * 0.5
      const v = (1 - (x * A[4] + y * A[5] + z * A[6]) / d) * 0.5
      const source = (Math.min(n - 1, Math.floor(v * n)) * n + Math.min(n - 1, Math.floor(u * n))) * 4
      const dst = (row * width + col) * 4
      for (let j = 0; j < 3; j++) image.data[dst + j] = encode[data[source + j]]
      image.data[dst + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return c.toDataURL('image/webp', 0.87)
}
