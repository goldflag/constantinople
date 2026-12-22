import { Data3DTexture, LinearFilter } from 'three/webgpu'
import { positionWorld, faceDirection, normalWorldGeometry, texture3D, vec3 } from 'three/tsl'

// Reassemble the 16 × 19 sheet of horizontal-depth slices into an interpolated
// volume. Each texel stores sky visibility, reflected sunlight and lamp energy.
export function lighting(image) {
  const cols = 16,
    rows = 19,
    w = image.width / cols,
    h = 80
  const c = document.createElement('canvas')
  c.width = w * cols
  c.height = h * rows
  const g = c.getContext('2d')
  g.drawImage(image, 0, 0)
  const source = g.getImageData(0, 0, c.width, c.height).data
  const data = new Uint8Array(source.length)
  for (let k = 0; k < cols * rows; k++)
    for (let y = 0; y < h; y++) {
      const i = 4 * w * ((Math.floor(k / cols) * h + y) * cols + (k % cols))
      data.set(source.subarray(i, i + 4 * w), 4 * w * (k * h + y))
    }
  const volume = new Data3DTexture(data, w, h, cols * rows)
  volume.minFilter = volume.magFilter = LinearFilter
  volume.needsUpdate = true
  const pos = positionWorld.add(normalWorldGeometry.mul(faceDirection).mul(0.39))
  const layer = pos.y.add(1).mul(0.024).add(0.0625).max(0.0625).sqrt().sub(0.25).div(0.012)
  const coord = vec3(pos.x.add(43).div(w * 0.5), layer.add(0.5).div(h), pos.z.add(42).div(152))
  const sample = texture3D(volume, coord).rgb
  return {
    sky: sample.x.pow(2).mul(1.51).add(0.065),
    sun: sample.y.pow(2).mul(0.43),
    lamp: sample.z.pow(2).mul(0.74),
  }
}

import {
  Fn,
  uv,
  float,
  vec4,
  uniform,
  rtt,
  texture,
  Loop,
  interleavedGradientNoise,
  screenCoordinate,
  vec2,
  textureSize,
  getViewPosition,
  lightShadowMatrix,
  If,
} from 'three/tsl'
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js'

// Trace a jittered set of samples through the sun's orthographic shadow map.
// The same window grilles occlude rays in the air and footprints on the pavement.
export function shafts(depth, camera, sun, amount) {
  const steps = 56
  const origin = uniform(camera.position)
  const projection = uniform(camera.projectionMatrixInverse)
  const matrix = uniform(camera.matrixWorld)
  const fog = Fn(() => {
    const scatter = float(0).toVar()
    If(amount.greaterThan(0.01), () => {
      const point = matrix.mul(getViewPosition(uv(), depth.sample(uv()).r, projection)).xyz
      const length = origin.distance(point).min(65)
      const jitter = interleavedGradientNoise(screenCoordinate)
      const first = lightShadowMatrix(sun).mul(vec4(origin, 1)).xyz
      const delta = lightShadowMatrix(sun).mul(
        vec4(point.sub(origin).normalize().mul(length.div(steps)), 0),
      ).xyz
      Loop(steps, ({ i }) => {
        const pos = first.add(delta.mul(float(i).add(jitter)))
        const hit = texture(sun.shadow.map.depthTexture, vec3(pos.x, pos.y.oneMinus(), pos.z).xy).compare(
          pos.z,
        ).r
        scatter.addAssign(hit)
      })
      scatter.mulAssign(length.div(steps))
    })
    return vec4(vec3(scatter.mul(0.041)), 1)
  })
  const texturePass = rtt(fog(), 512, 320)
  const blurred = bilateralBlur(texturePass, 1, 2, 0.145)
  return {
    node: blurred.r.mul(amount).mul(vec3(0.2, 0.183, 0.157)),
    resize(w, h) {
      texturePass.setSize(Math.ceil(0.34 * w), Math.ceil(0.34 * h))
    },
  }
}

// Reconstruct the view-space normal from a scalar depth resolve. At a
// silhouette use the nearer neighbour on each axis, so the other side of
// an arch or a fine wire does not darken the surface behind it.
export function depthNormals(depth, camera) {
  const inverse = uniform(camera.projectionMatrixInverse)
  const size = vec2(textureSize(depth))
  const step = vec2(1).div(size)
  return {
    sample(coord) {
      const at = coord.mul(size).floor().add(0.5).div(size)
      const point = (p) => getViewPosition(p, depth.sample(p).r, inverse)
      const center = point(at)
      function delta(axis) {
        const a = point(at.add(axis)).sub(center)
        const b = center.sub(point(at.sub(axis)))
        return a.z.abs().lessThan(b.z.abs()).select(a, b)
      }
      const right = delta(vec2(step.x, 0)),
        up = delta(vec2(0, step.y.negate()))
      return right.cross(up)
    },
  }
}
