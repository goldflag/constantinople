// Draws people, animals and what they carry. All meshes of kit/figure.js lie in one vertex and one index buffer, all frames of all clips in one
// storage buffer. The vertex shader poses every figure from nine vectors of state (see add). One draw object covers every mesh and level of detail
// (a list of indirect draws), one for near and one for far figures, and one for each of the two layers of moving shadows (engine/shadows.js).
import * as THREE from 'three/webgpu'
import {
  Discard, Fn, If, attribute, cameraPosition, cos, dot, float, floor, fract, frontFacing, int, mix, normalize, positionGeometry, positionWorld, pow, round, select, sin, smoothstep,
  step, storage, texture, uint, uniformArray, uv, varyingProperty, vec2, vec3, vec4,
} from 'three/tsl'
import { unpack } from '../../kit/figure.js'
import { figureMaterials } from '../../kit/figures/materials.js'
import { spread } from '../engine/probes.js'
import { CONTACT, MOVING, SHADOW_BIAS, bump, contactMap, contactSquare, lit, motion, openSky, restlessOut, shared, skyIrradiance, u } from '../engine/shading.js'
import { velocityOut } from '../engine/archmat.js'

const TOUCH = 5, CLOSE = 1024 // spots per figure on the contact map, figures on it
const STATE = 9, MOST = 4096, DYES = 8, LIST = MOST * 10, NEAR = 1 // levels 0…NEAR are blended between frames and clips
const get = (url, kind) => fetch(url).then((r) => (r.ok && !r.headers.get('content-type')?.includes('html') ? r[kind]() : null)).catch(() => null)
const each = async (list, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]) })) }

/** A damaged file costs only the figure it holds. */
const open = (map, name, b) => { try { map.set(name, unpack(b)) } catch (e) { console.warn('Figure left out: ' + name + ', ' + e.message) } }

export class Figures {
  /** Loads whatever the index files name. Rigs or meshes that are missing are left out. */
  static async load(world) {
    const dir = world.base + 'models/figures/', found = (await Promise.all(['people', 'animals'].map((n) => get(dir + 'index-' + n + '.json', 'json')))).filter(Boolean)
    const rigs = new Map(), meshes = new Map(), wanted = found.flatMap((f) => f.rigs.map((r) => [r, (f.prefix ?? '') + 'rig-' + r + '.bin']))
    await Promise.all(wanted.map(async ([name, file]) => { const b = await get(dir + file, 'arrayBuffer'); if (b) open(rigs, name, b) }))
    await each(found.flatMap((f) => f.meshes.map((m) => [m, (f.prefix ?? '') + m.id + '.bin'])), 8, async ([m, file]) => {
      if (!rigs.has(m.rig)) return
      const b = await get(dir + file, 'arrayBuffer')
      if (b) open(meshes, m.id, b)
    })
    if (!meshes.size) return null
    const figures = new Figures(world, rigs, meshes)
    await figures.surfaces(world.base + 'tex/figures/')
    return figures
  }
  constructor(world, rigs, meshes) {
    this.world = world
    this.merge(rigs, meshes)
    this.slots = 0
    this.state = new Float32Array(MOST * STATE * 4)
    this.stateAttr = new THREE.StorageBufferAttribute(this.state, 4)
    this.list = new Uint32Array(LIST)
    this.pairs = new Uint32Array(LIST * 2)
    this.shown = true
    this.drawn = this.tris = 0
  }
  // ---------------------------------------------------------------- one buffer for all
  merge(rigs, meshes) {
    // Clips: every looped clip gets its first frame once more at the end, so that frame n+1 always exists
    this.rigs = new Map()
    let rows = 0
    const packs = []
    for (const [name, { head, array }] of rigs) {
      const B = head.bones.length, clips = new Map(), first = rows / 3, bone = (n) => head.bones.findIndex((b) => b.name.toLowerCase() === n)
      let frames = 0
      for (const c of head.clips) {
        const m = array(Float32Array, c.at, c.frames * B * 12)
        clips.set(c.name, { ...c, first: frames, matrices: m })
        packs.push([m, rows], [c.loop === false ? m.subarray((c.frames - 1) * B * 12) : m.subarray(0, B * 12), rows + c.frames * B * 3])
        frames += c.frames + 1
        rows += (c.frames + 1) * B * 3
      }
      const h = bone('head')
      this.rigs.set(name, { id: this.rigs.size, name, first, B, bones: head.bones, clips, head: h, jaw: bone('jaw'), pivot: h < 0 ? [0, 0, 0] : head.bones[h].head, header: head })
    }
    const mats = new Float32Array(rows * 4)
    for (const [m, at] of packs) mats.set(m, at * 4)
    this.clipAttr = new THREE.StorageBufferAttribute(mats, 4)
    let n = 0, t = 0
    for (const { head } of meshes.values()) for (const { mesh } of head.lods) (n += mesh.n), (t += mesh.tris * 3)
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tex = new Float32Array(n * 2), col = new Uint8Array(n * 4), bone = new Uint8Array(n * 4), weight = new Uint8Array(n * 4), idx = new Uint32Array(t)
    this.meshes = new Map()
    this.ranges = []
    this.used = new Set()
    n = t = 0
    for (const [id, { head, array }] of meshes) {
      const lods = head.lods.map(({ far, mesh: m }) => {
        const src = array(m.wide ? Uint32Array : Uint16Array, m.idx, m.tris * 3), ns = array(Int8Array, m.nor, m.n * 4)
        pos.set(array(Float32Array, m.pos, m.n * 3), n * 3)
        nor.set(ns, n * 4)
        tex.set(array(Float32Array, m.uv, m.n * 2), n * 2)
        col.set(array(Uint8Array, m.col, m.n * 4), n * 4)
        bone.set(array(Uint8Array, m.bone, m.n * 4), n * 4)
        weight.set(array(Uint8Array, m.weight, m.n * 4), n * 4)
        for (let i = 0; i < src.length; i++) idx[t + i] = src[i] + n
        for (let i = 3; i < ns.length; i += 4) this.used.add(ns[i] & 63)
        const range = this.ranges.length
        this.ranges.push({ first: t, count: src.length })
        n += m.n
        t += src.length
        return { far, range }
      })
      this.meshes.set(id, { id, head, lods, rig: this.rigs.get(head.rig), index: this.meshes.size })
    }
    const R = this.ranges.length
    this.byIndex = [...this.meshes.values()]
    this.geometry = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.BufferAttribute(tex, 2), color: new THREE.BufferAttribute(col, 4, true), bone: new THREE.BufferAttribute(bone, 4), weight: new THREE.BufferAttribute(weight, 4, true), index: new THREE.BufferAttribute(idx, 1) }
    // Four draw objects: near, far, and the two layers of shadow
    this.commands = new Uint32Array(R * 4 * 5)
    for (let k = 0; k < 4; k++) this.ranges.forEach((r, i) => this.commands.set([r.count, 0, r.first, 0, 0], (k * R + i) * 5))
    this.commandAttr = new THREE.IndirectStorageBufferAttribute(this.commands, 5)
    this.counts = new Uint32Array(R * 4)
    this.starts = new Uint32Array(R * 4)
  }
  // ---------------------------------------------------------------- surfaces
  async surfaces(dir) {
    const { renderer } = this.world, { device } = renderer.backend, ids = [...this.used].filter((i) => figureMaterials[i]).sort((a, b) => a - b), layer = new Map(ids.map((id, i) => [id, i])), n = Math.max(1, ids.length), size = 1024
    const make = (srgb) => {
      const rt = new THREE.RenderTarget(size, size, { depth: n, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), t = rt.texture
      t.isArrayTexture = true
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 4
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      renderer.initRenderTarget(rt)
      return t
    }
    const maps = [make(true), make(false)], plain = (k) => createImageBitmap(new ImageData(new Uint8ClampedArray(size * size * 4).map((_, i) => (k ? [128, 128, 255, 255] : [235, 235, 235, 205])[i % 4]), size), { premultiplyAlpha: 'none' })
    this.missing = []
    await each(ids.flatMap((id) => [[id, 'a', 0], [id, 'n', 1]]), 6, async ([id, kind, k]) => {
      const file = String(id).padStart(2, '0') + '_' + kind + '.webp', b = await get(dir + file, 'blob')
      if (!b) this.missing.push(file)
      const source = b ? await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size }) : await plain(k)
      device.queue.copyExternalImageToTexture({ source }, { texture: renderer.backend.get(maps[k]).texture, origin: { x: 0, y: 0, z: layer.get(id) }, premultipliedAlpha: false }, [size, size])
      source.close()
    })
    for (const m of maps) renderer.backend.textureUtils.generateMipmaps(m)
    const kinds = { solid: 0, skin: 1, hair: 2, cloth: 3, metal: 4, eye: 5 }
    this.table = shared(uniformArray(Array.from({ length: 128 }, (_, i) => {
      const m = figureMaterials[i >> 1]
      if (!m) return new THREE.Vector4(0, 1, 0, 0)
      return i & 1 ? new THREE.Vector4(m.cut ?? -1, m.metal ?? 0, m.sheen ?? 0, m.thin ?? 0) : new THREE.Vector4(layer.get(i >> 1) ?? 0, m.size || 1, kinds[m.kind] ?? 0, m.bump ?? 1)
    })))
    this.albedo = texture(maps[0])
    this.relief = texture(maps[1])
  }
  /** colors: Uint32Array, DYES colours (0xRRGGBB) for each of n figures. Call once, before the first frame. */
  build(colors) {
    const { scene } = this.world
    this.before = new Float32Array((colors.length / DYES) * 8)
    this.stamp = new Int32Array(colors.length / DYES).fill(-9)
    const nodes = {
      state: storage(this.stateAttr, 'vec4', MOST * STATE).toReadOnly(), clips: storage(this.clipAttr, 'vec4', this.clipAttr.count).toReadOnly(),
      dyes: storage(new THREE.StorageBufferAttribute(colors, 1), 'uint', colors.length).toReadOnly(),
      // first matrix of the rig, bones, head bone, jaw (it turns with the head); then the joint the head turns on
      rigs: shared(uniformArray([...this.rigs.values()].flatMap((r) => [new THREE.Vector4(r.first, r.B, r.head, r.jaw), new THREE.Vector4(...r.pivot, 0)]))),
    }
    const list = new THREE.InstancedBufferAttribute(this.list, 1)
    list.setUsage(THREE.DynamicDrawUsage)
    this.listAttr = list
    const put = (into, material, name) => {
      const g = new THREE.InstancedBufferGeometry(), { index, ...rest } = this.geometry
      g.setIndex(index)
      for (const [k, a] of Object.entries(rest)) g.setAttribute(k, a)
      g.setAttribute('iid', list)
      g.instanceCount = 1
      g.setIndirect(this.commandAttr, [])
      const mesh = new THREE.Mesh(g, material)
      mesh.name = 'figures ' + name
      mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false
      into.add(mesh)
      return mesh
    }
    const shade = this.shadowMaterial(nodes)
    this.contacts(nodes)
    this.scenes = MOVING.map(() => { const s = new THREE.Scene(); s.matrixWorldAutoUpdate = false; return s })
    this.draws = [put(scene, this.material(nodes, true), 'near'), put(scene, this.material(nodes, false), 'far'), put(this.scenes[0], shade, 'shadow'), put(this.scenes[1], shade, 'far shadow')]
  }
  /** Vertex stage: rest pose → world. fine: between two frames and two clips, head turned. Returns { now, normal, old } as functions to call inside an Fn. */
  skin({ state, clips, rigs }, fine) {
    const slot = attribute('iid', 'uint').mul(STATE), S = (k) => state.element(slot.add(k)), bone = attribute('bone', 'uvec4'), weight = attribute('weight', 'vec4')
    const own = S(4).toVar(), code = uint(own.w).toVar(), rig = rigs.element(int(code.shiftRight(uint(16)).mul(2))).toVar(), joint = rigs.element(int(code.shiftRight(uint(16)).mul(2).add(1))).xyz
    const person = code.bitAnd(uint(65535)), B = uint(rig.y), first = uint(rig.x), rest = positionGeometry
    const turned = (by) => { const c = cos(by), s = sin(by), q = rest.sub(joint); return joint.add(vec3(q.x.mul(c).sub(q.z.mul(s)), q.y, q.x.mul(s).add(q.z.mul(c)))) }
    const spin = (n, by) => { const c = cos(by), s = sin(by); return vec3(n.x.mul(c).sub(n.z.mul(s)), n.y, n.x.mul(s).add(n.z.mul(c))) }
    /** where: x, y, z, yaw; anim: frame of clip A, frame of clip B, share of B, size */
    const pose = (where, anim, n, out, look = own.x, size = anim.w) => {
      const p = vec3(0).toVar(), m = n ? vec3(0).toVar() : null, start = (f) => first.add(uint(floor(f)).mul(B)), a = start(fine ? anim.x : anim.z.greaterThan(0.5).select(anim.y, anim.x).add(0.5)).toVar(), ka = fract(anim.x).toVar(), b = fine ? start(anim.y).toVar() : null, kb = fine ? fract(anim.y).toVar() : null
      const head = fine ? turned(look).toVar() : null, nh = fine && n ? spin(n, look).toVar() : null
      for (const c of ['x', 'y', 'z', 'w']) {
        const w = weight[c], i = bone[c]
        If(w.greaterThan(0), () => {
          const isHead = fine ? float(i).equal(rig.z).or(float(i).equal(rig.w)) : null, q = vec4(fine ? select(isHead, head, rest) : rest, 1).toVar(), qn = n ? (fine ? select(isHead, nh, n).toVar() : n) : null
          const row = (r) => {
            const at = (from) => clips.element(from.add(i).mul(uint(3)).add(uint(r)))
            if (!fine) return at(a).toVar()
            const v = mix(at(a), at(a.add(B)), ka).toVar()
            If(anim.z.greaterThan(0), () => { v.assign(mix(v, mix(at(b), at(b.add(B)), kb), anim.z)) })
            return v
          }
          const [x, y, z] = [row(0), row(1), row(2)]
          p.addAssign(vec3(dot(x, q), dot(y, q), dot(z, q)).mul(w))
          if (n) m.addAssign(vec3(dot(x.xyz, qn), dot(y.xyz, qn), dot(z.xyz, qn)).mul(w))
        })
      }
      // Girth, size, the slope of the ground under long bodies, heading (0 = north, clockwise)
      const g = p.mul(vec3(own.y, 1, own.y)).mul(size).toVar(), c = cos(where.w).toVar(), s = sin(where.w).toVar()
      g.y.subAssign(g.z.mul(own.z))
      if (n) out.assign(normalize(vec3(m.x.mul(c).sub(m.z.mul(s)), m.y, m.x.mul(s).add(m.z.mul(c)))))
      return where.xyz.add(vec3(g.x.mul(c).sub(g.z.mul(s)), g.y, g.x.mul(s).add(g.z.mul(c))))
    }
    return { S, pose, person }
  }
  material(nodes, fine) {
    const m = new THREE.NodeMaterial(), vN = varyingProperty('vec3', 'fN'), vOld = varyingProperty('vec3', 'fOld'), vTint = varyingProperty('vec3', 'fTint'), vId = varyingProperty('float', 'fId'), vRoom = [0, 1, 2].map((k) => varyingProperty('vec4', 'fRoom' + k)), vIn = varyingProperty('float', 'fIn')
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    m.positionNode = Fn(() => {
      const { S, pose, person } = this.skin(nodes, fine), n4 = attribute('normal', 'vec4'), color = attribute('color', 'vec4')
      const now = pose(S(0).toVar(), S(1).toVar(), n4.xyz, vN).toVar(), then = S(3).toVar(), old = pose(S(2).toVar(), then, null, null, then.w, S(1).w)
      vOld.assign(old.sub(now))
      vRoom.forEach((r, k) => r.assign(S(5 + k)))
      vIn.assign(S(8).x)
      vId.assign(n4.w.mul(127))
      const dye = nodes.dyes.element(person.mul(DYES).add(uint(color.w.mul(255).add(0.5)).bitAnd(uint(DYES - 1)))).toVar()
      const rgb = vec3(float(dye.shiftRight(uint(16)).bitAnd(uint(255))), float(dye.shiftRight(uint(8)).bitAnd(uint(255))), float(dye.bitAnd(uint(255)))).div(255)
      vTint.assign(color.rgb.pow(2.2).mul(rgb.pow(2.2)))
      return now
    })()
    m.colorNode = Fn(() => {
      const p = positionWorld, id = int(round(vId)).bitAnd(63).toVar(), a = this.table.element(id.mul(2)).toVar(), b = this.table.element(id.mul(2).add(1)).toVar(), layer = int(a.x), w = uv().div(a.y)
      const color = this.albedo.sample(w).depth(layer).toVar(), relief = this.relief.sample(w).depth(layer).toVar()
      Discard(relief.a.lessThan(b.x))
      const geo = normalize(vN).mul(frontFacing.select(float(1), float(-1))).toVar(), n = fine ? bump(geo, p, w, relief.rg, a.w).toVar() : geo
      const kind = a.z, is = (k) => step(kind.sub(k).abs(), 0.5), skin = is(1).toVar(), hair = is(2).toVar(), cloth = is(3).toVar()
      const albedo = color.rgb.mul(vTint).clamp(0, 0.92).toVar(), v = normalize(cameraPosition.sub(p)), away = cameraPosition.distance(p)
      velocityOut.assign(motion(p, vOld))
      // With a minus on every figure, below -0.9 on the move: see figureNode in engine/taau.js
      restlessOut.assign(smoothstep(0, 0.0012, vOld.length().div(away)).mul(0.2).add(vOld.length().greaterThan(0.0015).select(float(1), float(0.01))).negate())
      // Fibres that stand up on wool catch the light along the edge of a fold; skin and thin cloth let a little of the sun through.
      const rim = pow(dot(n, v).abs().oneMinus(), 3).mul(cloth.mul(0.2).add(b.z)).add(pow(dot(n, v).abs().oneMinus(), 4).mul(hair.mul(0.14)))
      // In a room the light baked for its walls, taken where the figure stands, instead of the light of the sky
      const from = spread(vRoom), room = { at: () => ({ blend: vIn, irradiance: (d) => from(d), specular: (r, rough) => from(r, mix(float(2.1), float(1), rough)).div(Math.PI) }) }
      const fuzz = mix(skyIrradiance(n).mul(openSky(p)), from(n), vIn).mul(mix(albedo, vec3(dot(albedo, vec3(0.333))), 0.35)).mul(rim).mul(relief.b)
      const through = vec3(0.55, 0.16, 0.08).mul(skin).add(vec3(0.12).mul(cloth)).add(vec3(0.2).mul(hair)).add(b.w)
      return vec4(lit({ probe: room, albedo, normal: n, geo, rough: color.a, metal: b.y, ao: relief.b, sss: through, emissive: fuzz, gloss: hair.mul(-0.35).add(1), at: p.add(u.sunDir.mul(away.mul(0.002).add(0.03).min(0.16))) }), 1)
    })()
    return m
  }
  shadowMaterial(nodes) {
    const m = new THREE.NodeMaterial(), vId = varyingProperty('float', 'fId'), vWalks = varyingProperty('float', 'fWalks')
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    m.positionNode = Fn(() => {
      const { S, pose } = this.skin(nodes, false)
      vId.assign(attribute('normal', 'vec4').w.mul(127))
      const now = S(0).toVar()
      vWalks.assign(now.xyz.distance(S(2).xyz).greaterThan(0.0015).select(float(-1), float(1)))
      return pose(now, S(1).toVar(), null, null)
    })()
    m.fragmentNode = Fn(() => {
      const id = int(round(vId)).bitAnd(63).toVar(), a = this.table.element(id.mul(2)), b = this.table.element(id.mul(2).add(1))
      Discard(this.relief.sample(uv().div(a.y)).depth(int(a.x)).level(2).a.lessThan(b.x))
      // With a minus: on the move, see shadeOut in engine/shading.js (a colorNode would be cut off at 0)
      return vec4(dot(positionWorld, u.castDir).add(SHADOW_BIAS).mul(vWalks.sign()), 0, 0, 1)
    })()
    return m
  }
  /** The contact map: a small dark ellipse under every foot, hoof and wheel, and a faint wide one under the body. It follows the pose; a lifted foot leaves none. */
  contacts(nodes) {
    const spots = []
    for (const rig of this.rigs.values()) {
      const own = [], find = (re) => rig.bones.findIndex((b) => re.test(b.name)), put = (i, x, z, long, wide, dark) => i >= 0 && own.push([new THREE.Vector4(i, long, wide, dark), new THREE.Vector4(x, rig.bones[i].head[1], z, 0)])
      const hip = Math.max(0, find(/^(hips|pelvis|body|root)$/i)), h = rig.bones[hip].head, foot = (re, long, wide, dark, ahead) => { const i = find(re); if (i >= 0) put(i, rig.bones[i].head[0], rig.bones[i].head[2] - ahead, long, wide, dark) }
      if (find(/^foot\.?L$/i) >= 0) { const k = h[1] / 0.91; for (const s of ['L', 'R']) foot(new RegExp('^foot\\.?' + s + '$', 'i'), 0.27 * k, 0.17 * k, 0.9, 0.05 * k); put(hip, h[0], h[2], 0.84 * k, 0.9 * k, 0.7) }
      else if (find(/^foot-fore/) >= 0) { const k = h[1], chest = rig.bones[Math.max(0, find(/^chest$/))].head; for (const n of ['fore', 'hind']) for (const s of ['L', 'R']) foot(new RegExp('^foot-' + n + '\\.' + s), 0.19 * k, 0.17 * k, 0.88, 0.02); put(hip, 0, (h[2] + chest[2]) / 2, Math.abs(h[2] - chest[2]) * 0.5 + 0.55 * k, 0.6 * k, 0.55) }
      else if (find(/^toes/) >= 0) { const k = h[1]; for (const s of ['L', 'R']) foot(new RegExp('^toes\\.' + s), 0.2 * k, 0.17 * k, 0.75, 0); put(hip, 0, 0, 1 * k, 0.8 * k, 0.5) }
      else put(hip, 0, 0, 1.2, 0.95, 0.6)
      while (own.length < TOUCH) own.push([new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4()])
      spots.push(...own.slice(0, TOUCH).flat())
    }
    const table = shared(uniformArray(spots)), P = [], idx = []
    for (let k = 0; k < TOUCH; k++) { const o = k * 4; P.push(-1, -1, k, 1, -1, k, 1, 1, k, -1, 1, k); idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    const g = new THREE.InstancedBufferGeometry(), m = new THREE.NodeMaterial(), vQ = varyingProperty('vec2', 'cQ'), vA = varyingProperty('vec3', 'cA')
    this.near = new THREE.InstancedBufferAttribute(new Uint32Array(CLOSE), 1)
    this.near.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('iid', this.near)
    g.setIndex(idx)
    g.instanceCount = 1
    m.lights = m.fog = m.depthTest = m.depthWrite = false
    m.side = THREE.DoubleSide
    m.transparent = true
    m.blending = THREE.CustomBlending
    // Darkness adds up like shades laid over each other; alpha keeps the height of the upper floor
    m.blendEquation = THREE.AddEquation
    m.blendSrc = THREE.OneFactor
    m.blendDst = THREE.OneMinusSrcColorFactor
    m.blendEquationAlpha = THREE.MaxEquation
    m.blendSrcAlpha = m.blendDstAlpha = THREE.OneFactor
    m.vertexNode = Fn(() => {
      const slot = attribute('iid', 'uint').mul(STATE), S = (k) => nodes.state.element(slot.add(k)), where = S(0).toVar(), anim = S(1).toVar(), own = S(4).toVar(), rig = uint(own.w).shiftRight(uint(16)).toVar(), q = positionGeometry
      const e = int(rig.mul(TOUCH).add(uint(q.z)).mul(2)).toVar(), size = table.element(e).toVar(), rest = table.element(e.add(1)).toVar(), R = nodes.rigs.element(int(rig.mul(2)))
      const from = uint(R.x).add(uint(floor(anim.z.greaterThan(0.5).select(anim.y, anim.x).add(0.5))).mul(uint(R.y))).add(uint(size.x)).mul(uint(3)), v = vec4(rest.xyz, 1)
      const at = vec3(dot(nodes.clips.element(from), v), dot(nodes.clips.element(from.add(uint(1))), v), dot(nodes.clips.element(from.add(uint(2))), v)).toVar()
      // Along the figure and across it, then turned to its heading
      const local = at.xz.add(vec2(q.x.mul(size.z), q.y.mul(size.y))).mul(anim.w), c = cos(where.w), s = sin(where.w)
      const world = where.xz.add(vec2(local.x.mul(c).sub(local.y.mul(s)), local.x.mul(s).add(local.y.mul(c))))
      vQ.assign(q.xy)
      // Feet: gone when 14 cm off the ground. Bodies: darker the lower they are.
      const lift = at.y.sub(rest.y), foot = smoothstep(0.14, 0.01, lift), body = smoothstep(0.1, -0.75, lift.div(rest.y.max(0.05))).mul(0.8).add(0.75)
      vA.assign(vec3(size.w.mul(rest.y.lessThan(0.12).select(foot, body)).min(0.92), where.y.sub(at.z.mul(anim.w).mul(own.z)), where.xyz.distance(S(2).xyz).greaterThan(0.0015).select(float(1), float(0))))
      const n = world.sub(contactSquare.xy).div(contactSquare.z)
      return vec4(n.x, n.y.negate(), 0.5, 1)
    })()
    m.fragmentNode = Fn(() => {
      const k = vQ.dot(vQ).oneMinus().toVar()
      k.lessThan(0.02).discard()
      const dark = k.mul(k).mul(vA.x).toVar()
      return vec4(dark, dark.mul(vA.z), 0, vA.y)
    })()
    this.touch = new THREE.Mesh(g, m)
    this.touch.frustumCulled = false
    this.touch.matrixAutoUpdate = false
    this.floor = new THREE.Scene()
    this.floor.matrixWorldAutoUpdate = false
    this.floor.add(this.touch)
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.none = new THREE.Color(0, 0, 0)
  }
  /** Draws the contact map for the square in front of the visitor. */
  touchdown(eye, ahead) {
    const { renderer } = this.world, s = this.state, texel = (CONTACT * 2) / contactMap.width, x = Math.round((eye.x + ahead.x * CONTACT * 0.75) / texel) * texel, z = Math.round((eye.z + ahead.z * CONTACT * 0.75) / texel) * texel
    let n = 0
    for (let k = 0; k < this.slots && n < CLOSE; k++) { const o = k * STATE * 4; if (Math.abs(s[o] - x) < CONTACT && Math.abs(s[o + 2] - z) < CONTACT) this.near.array[n++] = k }
    if (!n && !this.touched) return
    this.touched = n > 0
    contactSquare.value.set(x, z, CONTACT)
    this.touch.visible = n > 0
    this.touch.geometry.instanceCount = Math.max(1, n)
    this.near.clearUpdateRanges()
    this.near.addUpdateRange(0, n)
    this.near.needsUpdate = n > 0
    const target = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()).clone(), alpha = renderer.getClearAlpha(), mrt = renderer.getMRT()
    renderer.setMRT(null)
    renderer.setClearColor(this.none, 0)
    renderer.setRenderTarget(contactMap)
    renderer.render(this.floor, this.eye)
    renderer.setRenderTarget(target)
    renderer.setClearColor(color, alpha)
    renderer.setMRT(mrt)
  }
  // ---------------------------------------------------------------- every frame
  begin(frame) {
    this.frame = frame
    this.slots = this.entries = 0
    this.counts.fill(0)
  }
  /**
   * One figure: person = index into the colours, meshes = indices of its meshes, away = distance, seen = is it in the picture,
   * shade = 0 no shadow, 1 far layer, 2 both. fa, fb: frames counted from the start of the rig, share: of clip B.
   */
  /** State of a slot: place and heading; frames of two clips, share of the second, size; both as they were in the last frame; look, girth, slope, rig and person; light of the room (12 numbers from `room`, at `r`) and how much it counts. */
  add(person, rig, meshes, x, y, z, yaw, size, girth, slope, look, fa, fb, share, away, seen, shade, room, r) {
    if (this.slots >= MOST || this.entries > LIST - 40) return
    const s = this.state, slot = this.slots++, o = slot * STATE * 4, b = this.before, q = person * 8
    if (this.stamp[person] !== this.frame - 1) { b[q] = x; b[q + 1] = y; b[q + 2] = z; b[q + 3] = yaw; b[q + 4] = fa; b[q + 5] = fb; b[q + 6] = share; b[q + 7] = look }
    this.stamp[person] = this.frame
    s[o] = x; s[o + 1] = y; s[o + 2] = z; s[o + 3] = yaw; s[o + 4] = fa; s[o + 5] = fb; s[o + 6] = share; s[o + 7] = size
    // Kept for the next frame: place, frames of the clips, and how far the head was turned (instead of the size, which hardly ever changes)
    for (let k = 0; k < 8; k++) { s[o + 8 + k] = b[q + k]; b[q + k] = k < 7 ? s[o + k] : look }
    s[o + 16] = look; s[o + 17] = girth; s[o + 18] = slope; s[o + 19] = rig * 65536 + person
    if ((s[o + 32] = room[r + 12]) > 0) for (let k = 0; k < 12; k++) s[o + 20 + k] = room[r + k]
    const R = this.ranges.length, { pairs, counts } = this
    for (let k = 0; k < meshes.length; k++) {
      const { lods } = this.byIndex[meshes[k]], last = lods.length - 1
      let l = 0
      while (l < last && away >= lods[l].far) l++
      const tell = (list, level) => { const c = list * R + lods[Math.min(level, last)].range; pairs[this.entries * 2] = c; pairs[this.entries++ * 2 + 1] = slot; counts[c]++ }
      if (seen) tell(l <= NEAR ? 0 : 1, l)
      if (shade > 1) tell(2, Math.min(3, l + 1))
      if (shade) tell(3, 3)
    }
  }
  finish() {
    const { counts, starts, commands, pairs, list } = this, R = this.ranges.length
    let n = 0
    this.tris = 0
    for (let c = 0; c < counts.length; c++) {
      starts[c] = n
      commands[c * 5 + 1] = counts[c]
      commands[c * 5 + 4] = n
      n += counts[c]
      if (c < R * 2) this.tris += (counts[c] * this.ranges[c % R].count) / 3
    }
    for (let i = 0; i < this.entries; i++) list[starts[pairs[i * 2]]++] = pairs[i * 2 + 1]
    for (let k = 0; k < 4; k++) {
      const offsets = []
      for (let c = k * R; c < (k + 1) * R; c++) if (counts[c]) offsets.push(c * 20)
      this.draws[k].geometry.indirectOffset = offsets
      this.draws[k].visible = this.shown && offsets.length > 0
    }
    this.drawn = this.slots
    if (!n) return
    const send = (attr, count) => { attr.clearUpdateRanges(); attr.addUpdateRange(0, count); attr.needsUpdate = true }
    send(this.stateAttr, this.slots * STATE * 4)
    send(this.listAttr, n)
    this.commandAttr.needsUpdate = true
  }
}
