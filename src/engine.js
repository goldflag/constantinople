import { motion } from './life'
import { reconstruct } from './reconstruction'
import * as THREE from 'three/webgpu'
import {
  pass,
  uv,
  vec4,
  mix,
  smoothstep,
  uniform,
  float,
  saturation,
  output,
  rtt,
  textureLoad,
  uvec2,
  screenCoordinate,
  int,
} from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { shafts, depthNormals } from './lighting'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { materials, indoor } from './materials'
import { flush, visibleOrnaments } from './geometry'

export async function startEngine(canvas) {
  const query = new URLSearchParams(location.search)
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    reversedDepthBuffer: !query.has('gl') && !!navigator.gpu,
    forceWebGL: query.has('gl'),
    powerPreference: 'high-performance',
  })
  await renderer.init()
  const webgpu = !!renderer.backend.isWebGPUBackend
  if (!webgpu && !renderer.backend.extensions.has('EXT_clip_control')) renderer.reversedDepthBuffer = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(58, 1, 0.16, 390)
  camera.rotation.order = 'YXZ'
  const mats = await materials(scene)
  const sun = new THREE.DirectionalLight(0xfff2dc, 3.8)
  sun.target.position.set(0, 8, 32)
  sun.position.set(83, 123, 76)
  Object.assign(sun.shadow.camera, { near: 1, far: 280, left: -100, right: 100, top: 83, bottom: -83 })
  sun.shadow.mapSize.set(4096, 4096)
  sun.castShadow = true
  sun.shadow.bias = -0.000058
  sun.shadow.normalBias = 0.036
  sun.shadow.radius = 1.6
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  const sky = new THREE.HemisphereLight(0xdae7ff, 0xffe7cc, 1.04)
  scene.add(sky, sun, sun.target)
  scene.fog = new THREE.FogExp2(0xffeed6, 0.0031)
  reconstruct()
  const triangles = flush(scene, mats)
  const life = motion(scene, camera)
  const pipeline = new THREE.RenderPipeline(renderer)
  const basic = query.has('basic') || !webgpu
  const compact = matchMedia('(pointer: coarse)').matches
  const msaa = !compact
  const exposure = uniform(1)
  const colorStrength = 0.81
  let rays
  if (basic && !(import.meta.env.DEV && query.has('bake'))) {
    // The direct renderer skips the post-processing chain. Apply the same
    // colour correction to each surface before filmic tone mapping.
    const muted = vec4(saturation(output.rgb, colorStrength), output.a)
    for (const material of Object.values(mats)) material.outputNode = muted
  }
  if (!basic) {
    const view = pass(scene, camera, { samples: msaa ? 4 : 0 })
    // Keep millimetre-scale joints and inlay stable across the long nave.
    view.renderTarget.depthTexture.type = THREE.FloatType
    const image = view.getTextureNode()
    let depth = view.getTextureNode('depth')
    if (msaa) {
      // The depth texture is multisampled while GTAO and shafts expect a
      // scalar value per pixel. With reversed depth, the largest sample
      // belongs to the nearest surface.
      const sample = (i) => textureLoad(depth, uvec2(screenCoordinate), int(i)).r
      const nearest = sample(0).max(sample(1)).max(sample(2)).max(sample(3))
      depth = rtt(vec4(nearest), null, null, {
        type: THREE.FloatType,
        format: THREE.RedFormat,
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      })
    }
    const occ = ao(depth, msaa ? depthNormals(depth, camera) : null, camera)
    occ.resolutionScale = 0.75
    occ.radius.value = 1.06
    occ.thickness.value = 1.42
    occ.samples.value = 12
    occ.scale.value = 1.16
    rays = shafts(depth, camera, sun, indoor)
    const shaft = rays.node
    const glow = bloom(image, 0.045, 0.24, 2.15)
    const edge = uv().sub(0.5).length()
    const vig = float(1).sub(smoothstep(0.31, 0.74, edge).mul(0.13))
    const shadow = mix(float(0.28), float(1), occ.getTextureNode().r)
    const radiance = (msaa ? image : fxaa(image)).rgb
      .mul(shadow)
      .add(glow.rgb)
      .add(shaft)
      .mul(vig)
      .mul(exposure)
    pipeline.outputNode = vec4(saturation(radiance, colorStrength), 1)
  }
  // A tight pixel budget keeps high-DPI screens and mobile GPUs responsive.
  let scale = 1,
    frames = 0,
    elapsed = 0
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.65, Math.sqrt((compact ? 1400000 : 2950000) / (w * h))) * scale,
    )
    renderer.setSize(w, h, false)
    rays?.resize(canvas.width, canvas.height)
    camera.aspect = w / h
    camera.fov = camera.aspect < 1 ? Math.min(85, 59 + (1 - camera.aspect) * 40) : 58
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const skyFog = scene.fog.color.clone(),
    indoorsFog = new THREE.Color(0x837c70)
  function render(dt) {
    // Ignore initialization spikes and suspended tabs. Reduce resolution only
    // after a sustained drop in frame rate, with a separate recovery threshold.
    if (dt > 0 && dt < 0.5) {
      elapsed += dt
      frames++
      if (frames >= 90 || elapsed >= 3.5) {
        const fps = frames / elapsed
        const previous = scale
        if (fps < 28) scale = Math.max(0.64, scale - 0.12)
        else if (fps > 54) scale = Math.min(1, scale + 0.06)
        if (previous !== scale) resize()
        frames = 0
        elapsed = 0
      }
    }
    // The switchbacks are fully enclosed even on the west side. Keep
    // exposure stable on either side of the dividing wall.
    const ramp = THREE.MathUtils.smoothstep(-camera.position.x, 25, 30)
    const t = THREE.MathUtils.smoothstep(48 - camera.position.z, 0, 11 - ramp * 7)
    life()
    visibleOrnaments(camera)
    indoor.value = t
    exposure.value = 0.98 + t * 0.97
    renderer.toneMappingExposure = basic ? exposure.value : 1
    scene.fog.color.copy(skyFog).lerp(indoorsFog, t)
    scene.fog.density = 0.0031 + 0.0013 * t
    if (basic) renderer.render(scene, camera)
    else pipeline.render()
  }
  if (import.meta.env.DEV) console.log(webgpu ? 'WebGPU' : 'WebGL 2', triangles, 'triangles')
  return { camera, scene, renderer, render, webgpu }
}
