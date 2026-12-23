// Renderer and image chain: G-buffer → ambient occlusion → haze → temporal upscaling → bloom → exposure → film curve.
import * as THREE from 'three/webgpu'
import {
  Fn, If, floor, texture, textureSize, fract, screenCoordinate, uint, Loop, agxToneMapping, unpackRGBToNormal, dot, float, getViewPosition, instancedArray, ivec2, length, log2, max, min, mix, mrt, normalize, output, pass, pow,
  rtt, sample, screenUV, smoothstep, storage, textureLoad, uniform, uv, vec2, vec3, vec4, exp2, clamp, exp,
} from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { taau } from './taau.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { aerial, ambientOut, noise, normalOut, restlessOut, cloudShade, openSky, shadeOut, sunBelow, u, underRoof } from './shading.js'
import { velocityOut } from './archmat.js'

export async function createRenderer(canvas) {
  if (!navigator.gpu) throw new Error('WebGPU is not available')
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw new Error('No GPU adapter')
  const want = {}
  for (const k of ['maxSampledTexturesPerShaderStage', 'maxStorageBufferBindingSize', 'maxBufferSize', 'maxColorAttachmentBytesPerSample', 'maxStorageBuffersPerShaderStage', 'maxTextureDimension2D'])
    want[k] = adapter.limits[k]
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, reversedDepthBuffer: true, powerPreference: 'high-performance', requiredLimits: want })
  await renderer.init()
  if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU could not start')
  renderer.toneMapping = THREE.NoToneMapping
  return renderer
}

/** Are there people and animals? ?no=life leaves them out, and so does ?only=… unless ?people=1 asks for them. Walking figures also need more from the temporal filter. */
export const PEOPLE = ((q) => !(q.get('no') ?? '').split(',').includes('life') && (q.get('people') ?? (q.has('only') || q.has('basin') ? '0' : '1')) === '1')(new URLSearchParams(globalThis.location?.search ?? ''))

export class Pipeline {
  constructor(renderer, scene, camera, debug = null) {
    Object.assign(this, { renderer, scene, camera, scale: 0.75, frame: 0 })
    this.exposureBias = uniform(1)
    this.fade = uniform(1)
    this.dust = uniform(0) // sunlight scattered per metre of air, raised indoors
    this.saturation = uniform(1.12)
    this.inside = smoothstep(0.0002, 0.002, this.dust) // rooms are printed softer and lighter than the street
    this.black = mix(float(0.045), float(0.014), this.inside) // what the film shows as black
    const view = (this.view = pass(scene, camera, { samples: 0, type: THREE.HalfFloatType }))
    view.setMRT(mrt({ output, normal: normalOut, ambient: vec4(ambientOut, restlessOut.lessThan(0).select(restlessOut.min(shadeOut.negate()), max(restlessOut, shadeOut))), velocity: velocityOut }))
    view.getTexture('normal').type = THREE.UnsignedByteType
    const velocity = view.getTexture('velocity')
    velocity.format = THREE.RGFormat
    const color = view.getTextureNode(), normal = view.getTextureNode('normal'), ambient = view.getTextureNode('ambient'), depth = view.getTextureNode('depth')
    const occlusion = (this.ao = ao(depth, sample((c) => unpackRGBToNormal(normal.sample(c))), camera))
    occlusion.resolutionScale = 0.5
    occlusion.useTemporalFiltering = true
    occlusion.radius.value = 1.4
    occlusion.thickness.value = 1
    occlusion.samples.value = 12
    occlusion.distanceExponent.value = 1.4
    const invP = uniform(camera.projectionMatrixInverse), world = uniform(camera.matrixWorld), eye = uniform(camera.position)
    // Metres of sunlit air along each line of sight, at a quarter of the size. Window grilles split the light into beams far
    // finer than any affordable number of samples, so the result is averaged over many frames. It is drawn before the frame
    // itself, from the previous frame's depth, and looked up where each point was at that time.
    const old = (this.beams = {
      targets: [0, 1].map(() => new THREE.RenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })),
      invP: uniform(new THREE.Matrix4()), world: uniform(new THREE.Matrix4()), eye: uniform(new THREE.Vector3()), vp: uniform(new THREE.Matrix4()), vpBefore: uniform(new THREE.Matrix4()), keep: uniform(0), turn: 0, fresh: true,
    })
    old.now = texture(old.targets[0].texture)
    old.before = texture(old.targets[1].texture)
    const lookup = (vp, p) => {
      const c = vp.mul(vec4(p, 1))
      return vec2(c.x.div(c.w).mul(0.5).add(0.5), c.y.div(c.w).mul(-0.5).add(0.5))
    }
    const beam = new THREE.NodeMaterial()
    beam.lights = beam.fog = false
    beam.depthTest = beam.depthWrite = false
    beam.fragmentNode = Fn(() => {
      const c = uv(), z = texture(view.renderTarget.depthTexture).sample(c).r
      const v = getViewPosition(c, max(z, 0.000001), old.invP).toVar(), dir = normalize(old.world.mul(vec4(v, 0)).xyz).toVar(), reach = min(length(v), 70).toVar(), n = 40
      const x = uint(screenCoordinate.x).bitAnd(3), y = uint(screenCoordinate.y).bitAnd(3), m = x.bitXor(y)
      const bayer = m.bitAnd(1).mul(8).add(y.bitAnd(1).mul(4)).add(m.shiftRight(1).mul(2)).add(y.shiftRight(1))
      const j = fract(float(bayer).div(16).add(float(u.frame).mul(0.618034))), sum = float(0).toVar()
      Loop({ start: 0, end: n }, ({ i }) => {
        // Only the air of rooms is dusty, not the sunny street beyond the door.
        const at = old.eye.add(dir.mul(reach.mul(float(i).add(j).div(n)))).toVar()
        sum.addAssign(sunBelow(at).mul(underRoof(at)))
      })
      sum.assign(sum.div(n).mul(reach))
      const w = lookup(old.vpBefore, old.eye.add(dir.mul(reach.mul(0.6)))), h = old.before.sample(w).toVar()
      const known = w.x.greaterThan(0).and(w.y.greaterThan(0)).and(w.x.lessThan(1)).and(w.y.lessThan(1)).and(h.g.sub(reach).abs().lessThan(reach.mul(0.25).add(0.3)))
      return vec4(mix(sum, h.r, known.select(old.keep, float(0))), reach, 0, 1)
    })()
    old.quad = new THREE.QuadMesh(beam)
    const composed = Fn(() => {
      const c = uv(), z = depth.sample(c).r
      const col = color.sample(c).rgb.toVar()
      If(z.greaterThan(0), () => {
        const v = getViewPosition(c, z, invP).toVar(), dist = length(v)
        const dir = normalize(world.mul(vec4(v, 0)).xyz)
        // Four-tap gather hides the half-resolution AO pattern before the temporal filter sees it.
        const t = vec2(1).div(vec2(occlusion.getTextureNode().size()))
        const o = occlusion.getTextureNode()
        const a = o.sample(c.add(t.mul(vec2(-0.5, -0.5)))).r.add(o.sample(c.add(t.mul(vec2(0.5, -0.5)))).r).add(o.sample(c.add(t.mul(vec2(-0.5, 0.5)))).r).add(o.sample(c.add(t.mul(vec2(0.5, 0.5)))).r).mul(0.25)
        const fade = smoothstep(180, 420, dist)
        col.subAssign(ambient.sample(c).rgb.mul(mix(a, 1, fade).oneMinus()))
        const [tr, glow] = aerial(dir, dist, eye.y)
        col.assign(max(col, vec3(0)).mul(tr).add(glow))
        If(this.dust.greaterThan(0.0002), () => {
          const far = dist.min(70), size = vec2(textureSize(old.now, 0)), w = lookup(old.vp, eye.add(dir.mul(far))), sum = float(0).toVar(), weight = float(0.0001).toVar()
          // A small blur that leaves out texels at another depth.
          for (const [x, y] of [[-1.5, -0.5], [0.5, -1.5], [1.5, 0.5], [-0.5, 1.5]]) {
            const d = old.now.sample(w.add(vec2(x, y).div(size))).toVar(), k = float(1).div(d.g.sub(far).abs().mul(6).div(far.add(1)).add(0.1))
            sum.addAssign(d.r.mul(k))
            weight.addAssign(k)
          }
          const forward = cloudShade(eye).mul(dot(dir, u.sunDir).mul(0.5).add(0.5).pow(3).mul(1.6).add(0.35))
          col.addAssign(u.sunColor.mul(sum.div(weight).mul(forward).mul(this.dust)))
        })
      })
      return vec4(min(col, vec3(400)), 1)
    })()
    this.composite = rtt(composed, 16, 16, { type: THREE.HalfFloatType, depthBuffer: false })
    const taa = (this.taa = taau(this.composite, depth, view.getTextureNode('velocity'), camera))
    const restless = ambient.sample(uv()).a // see restlessOut
    taa.currentFrameWeight = mix(0.025, 0.28, PEOPLE ? restless.abs().min(1) : restless)
    if (PEOPLE) taa.figureNode = ambient // figures write their restlessness with a minus
    const image = taa.getTextureNode()
    this.bloom = bloom(image, 0.055, 0.6, 0)
    // How bright the picture is around each spot (log2), an eighth of its size. The blur stops at strong edges, so that no halo runs round a roof
    // against the sky. The print lifts what is dark on the whole and holds back what is bright, and leaves the detail in both alone.
    const luma = vec3(0.2126, 0.7152, 0.0722), stops = (q) => log2(max(dot(q, luma), 0.0005)), small = { type: THREE.HalfFloatType, depthBuffer: false }
    const first = rtt(Fn(() => {
      const px = vec2(2).div(vec2(textureSize(image, 0))), c = uv()
      return vec4(vec3([[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([x, y]) => stops(image.sample(c.add(px.mul(vec2(x, y)))).rgb)).reduce((a, b) => a.add(b)).div(5)), 1)
    })(), 16, 16, small)
    const spread = (from, x, y) => rtt(Fn(() => {
      const px = vec2(x, y).div(vec2(textureSize(from, 0))).toVar(), c = uv(), mid = from.sample(c).r.toVar(), sum = mid.toVar(), all = float(1).toVar()
      Loop({ start: 1, end: 8 }, ({ i }) => {
        for (const side of [-1, 1]) {
          const v = from.sample(c.add(px.mul(float(i).mul(2 * side)))).r.toVar(), d = v.sub(mid).div(1.5), w = exp(d.mul(d).add(float(i).mul(float(i)).div(34)).negate())
          sum.addAssign(v.mul(w))
          all.addAssign(w)
        }
      })
      return vec4(vec3(sum.div(all)), 1)
    })(), 16, 16, small)
    const across = spread(first, 1, 0), around = spread(across, 0, 1)
    this.surroundings = [first, across, around]
    // How much of the large differences the print evens out, in the dark; of the bright ones a third. A square has sun and shade side by side and needs it; in a lane
    // all lies in the same shade, and lifting its dark wood and corners would only make it flat.
    this.even = uniform(0.19)
    const wide = mix(mix(float(0.1), float(1), smoothstep(0.72, 0.95, openSky(eye))), float(1), this.inside)
    // Exposure follows the average brightness of the frame like a camera left on automatic.
    const state = instancedArray(new Float32Array([1]), 'float')
    const dt = (this.dt = uniform(0.016)), jump = (this.jump = uniform(0)) // > 0 for a moment after a leap to another place: nobody's eyes have to get used to it
    this.lastEye = new THREE.Vector3(1e9)
    const src = this.composite
    this.meter = Fn(() => {
      const size = vec2(src.size())
      const sum = float(0).toVar(), weight = float(0).toVar()
      Loop({ start: 0, end: 40, name: 'x' }, { start: 0, end: 24, name: 'y' }, ({ x, y }) => {
        const c = vec2(float(x).add(0.5).div(40), float(y).add(0.5).div(24))
        const l = dot(textureLoad(src.value, ivec2(c.mul(size))).rgb, vec3(0.2126, 0.7152, 0.0722))
        const w = float(1.25).sub(length(c.sub(vec2(0.5, 0.55))))
        sum.addAssign(log2(max(l, 0.0004)).mul(w))
        weight.addAssign(w)
      })
      const average = exp2(sum.div(weight))
      const target = clamp(mix(float(0.15), float(0.175), this.inside).div(average).pow(0.86), 0.32, 22)
      const old = state.element(0)
      const rate = max(exp(dt.negate().mul(target.lessThan(old).select(float(2.6), float(1.3)))).oneMinus(), jump.greaterThan(0).select(float(0.35), float(0)))
      old.assign(exp2(mix(log2(max(old, 0.01)), log2(target), rate)))
    })().compute(1)
    const post = Fn(() => {
      const c = uv()
      const e = storage(state.value, 'float', 1).toReadOnly().element(0).mul(this.exposureBias)
      // The picture is drawn smaller than the screen and blended over time, both of which soften it. Sharpened like AMD's RCAS:
      // as much as the neighbours allow without going beyond their range, on values squeezed to 0..1.
      const px = vec2(1).div(vec2(textureSize(image, 0))), squeeze = (q) => q.mul(e).div(max(q.r, max(q.g, q.b)).mul(e).add(1))
      const mid = squeeze(image.rgb).toVar(), near = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([x, y]) => squeeze(max(image.sample(c.add(px.mul(vec2(x, y)))).rgb, 0)).toVar())
      const low = min(min(near[0], near[1]), min(near[2], near[3])), high = max(max(near[0], near[1]), max(near[2], near[3]))
      const room = max(min(low, mid).div(high.mul(4).add(1e-4)).negate(), max(high, mid).oneMinus().div(low.mul(4).sub(4).sub(1e-4)))
      const lobe = clamp(max(room.r, max(room.g, room.b)), -0.1875, 0).mul(0.6)
      const sharp = max(near.reduce((a, b) => a.add(b)).mul(lobe).add(mid).div(lobe.mul(4).add(1)), 0).toVar()
      const crisp = sharp.div(max(max(sharp.r, max(sharp.g, sharp.b)).oneMinus(), 0.002)).div(e)
      const own = stops(crisp).toVar(), tx = vec2(0.5).div(vec2(textureSize(around, 0))), near4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => around.sample(c.add(tx.mul(vec2(x, y)))).r)
      const fits = near4.map((v) => exp(v.sub(own).div(1.5).pow(2).negate()).add(0.001)), field = near4.map((v, i) => v.mul(fits[i])).reduce((a, b) => a.add(b)).div(fits.reduce((a, b) => a.add(b)))
      const under = float(-2.5).sub(field.add(log2(e))).toVar()
      const dodge = exp2(under.mul(under.greaterThan(0).select(this.even, this.even.mul(0.35))).mul(this.inside.mul(-0.5).add(1)).mul(wide).clamp(-0.6, 0.9))
      const hdr = crisp.mul(0.965).add(this.bloom.rgb).mul(dodge)
      const r = length(c.sub(0.5).mul(vec2(1, 0.8)))
      const lens = pow(smoothstep(1.25, 0.25, r), 0.55)
      let x = agxToneMapping(hdr.mul(lens), e)
      // A print curve on top of the neutral AgX look: deeper blacks, whiter whites and more slope in between.
      const y = pow(max(x, 0), vec3(1 / 2.2)).sub(this.black).div(float(0.88).sub(this.black)).clamp(0, 1).toVar()
      x = pow(mix(y, y.mul(y).mul(y.mul(-2).add(3)), mix(float(0.46), float(0.38), this.inside)), vec3(2.2))
      const l = dot(x, vec3(0.2126, 0.7152, 0.0722))
      x = max(mix(vec3(l), x, this.saturation), 0)
      const grain = noise(17).sub(0.5).mul(0.011)
      return vec4(x.add(grain.mul(l.sqrt())).mul(this.fade), 1)
    })()
    this.pipeline = new THREE.RenderPipeline(renderer)
    // ?view=color|normal|ambient|depth|ao|haze shows one stage of the chain.
    const stage = {
      color: () => vec4(color.sample(uv()).rgb, 1), normal: () => vec4(normal.sample(uv()).rgb, 1), ambient: () => vec4(ambient.sample(uv()).rgb, 1),
      depth: () => vec4(vec3(getViewPosition(uv(), depth.sample(uv()).r, invP).z.negate().div(200)), 1), ao: () => vec4(vec3(occlusion.getTextureNode().sample(uv()).r), 1), dust: () => vec4(vec3(this.beams.now.sample(uv()).r.div(20)), 1), haze: () => vec4(this.composite.sample(uv()).rgb, 1),
    }[debug]
    this.pipeline.outputNode = stage ? stage() : post
    this.pipeline.outputColorTransform = true
    this.state = state
  }
  resize(w, h, ratio) {
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.setScale(this.scale)
  }
  setScale(s) {
    this.scale = s
    const d = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.view.setResolutionScale(s)
    this.composite.setSize(Math.floor(d.x * s), Math.floor(d.y * s))
    for (const t of this.surroundings) t.setSize(Math.ceil(d.x / 8), Math.ceil(d.y / 8))
    for (const t of this.beams.targets) t.setSize(Math.ceil((d.x * s) / 4), Math.ceil((d.y * s) / 4))
    this.beams.fresh = true
  }
  drawBeams() {
    const b = this.beams, { renderer, camera } = this
    if (this.frame > 1 && this.dust.value > 0.0002) {
      b.turn ^= 1
      b.now.value = b.targets[b.turn].texture
      b.before.value = b.targets[b.turn ^ 1].texture
      b.keep.value = b.fresh ? 0 : 0.95
      b.fresh = false
      const target = renderer.getRenderTarget(), mrt = renderer.getMRT()
      renderer.setMRT(null)
      renderer.setRenderTarget(b.targets[b.turn])
      b.quad.render(renderer)
      renderer.setRenderTarget(target)
      renderer.setMRT(mrt)
      b.vpBefore.value.copy(b.vp.value)
    } else b.fresh = true
  }
  render(dt) {
    const { camera } = this
    this.drawBeams()
    u.frame.value = this.frame++ % 1024
    this.dt.value = Math.min(dt, 0.1)
    this.jump.value = this.lastEye.distanceTo(camera.position) > Math.max(12, dt * 500) ? 0.6 : Math.max(0, this.jump.value - dt)
    this.lastEye.copy(camera.position)
    u.curVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (this.frame === 1) u.prevVP.value.copy(u.curVP.value)
    this.pipeline.render()
    this.renderer.compute(this.meter)
    u.prevVP.value.copy(u.curVP.value)
    // The next frame's beams are drawn from this frame's depth.
    const b = this.beams
    b.vp.value.copy(u.curVP.value)
    b.invP.value.copy(camera.projectionMatrixInverse)
    b.world.value.copy(camera.matrixWorld)
    b.eye.value.copy(camera.position)
  }
}
