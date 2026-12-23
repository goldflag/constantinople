// Draws people, animals and what they carry. All meshes of kit/figure.js lie in one vertex and one index buffer, all frames of all clips in one
// storage buffer. The vertex shader poses every figure from nine vectors of state (see add). One draw object covers every mesh and level of detail
// (a list of indirect draws), one for near and one for far figures, and one for each of the two layers of moving shadows (engine/shadows.js).
import * as THREE from 'three/webgpu'
import { Discard, Fn, If, attribute, cameraPosition, cos, dot, exp, float, floor, fract, frontFacing, fwidth, int, mix, normalize, positionGeometry, positionWorld, pow, round, select, sin, smoothstep, step, storage, texture, uint, uniformArray, uv, varyingProperty, vec2, vec3, vec4, ceil, exp2, log2 } from 'three/tsl'
import { DYE, unpack } from '../../kit/figure.js'
import { F, figureMaterials } from '../../kit/figures/materials.js'
import { spread } from '../engine/probes.js'
import { CONTACT, MOVING, SHADOW_BIAS, bump, contactMap, contactSquare, lit, motion, noise, openSky, restlessOut, shared, skyIrradiance, u } from '../engine/shading.js'
import { velocityOut } from '../engine/archmat.js'
import { LEISURE, PEOPLE, json, known, picture, read, streamed } from '../engine/files.js'
import { Layers } from '../engine/layers.js'
import { margins, nose, shorten } from './crowd-faces.js'

const TOUCH = 5, CLOSE = 1024 // spots per figure on the contact map, figures on it
const STATE = 9, MOST = 4096, DYES = 8, LIST = MOST * 10, NEAR = 1 // levels 0…NEAR are blended between frames and clips
const get = (path, kind, rank = PEOPLE) => (known(path) ? { json, arrayBuffer: read, blob: picture }[kind](path, rank) : Promise.resolve(null)).catch(() => null)
const each = async (list, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]) })) }

/** How far each point of a cloth lies from its lower edge (hem or cuff), measured along the cloth in units of EDGE metres. The rest is 1; hair and skin get theirs in crowd-faces.js. Found
 *  from the finished meshes: texture coordinates of cloth are metres, v runs down the garment, and what was sewn from one piece hangs together by its indices. */
const EDGE = 0.6
function edges(idx, n, nor, tex) {
  const out = new Uint8Array(n * 4).fill(255), up = new Int32Array(n).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  const kind = (i) => nor[i * 4 + 3] & 63
  for (let t = 0; t < idx.length; t += 3) if (figureMaterials[kind(idx[t])]?.kind === 'cloth') { const a = root(idx[t]); up[root(idx[t + 1])] = a; up[root(idx[t + 2])] = root(a) }
  const low = new Float32Array(n).fill(1e9)
  for (const i of idx) { const r = root(i); if (tex[i * 2 + 1] < low[r]) low[r] = tex[i * 2 + 1] }
  for (const i of idx) if (figureMaterials[kind(i)]?.kind === 'cloth') out[i * 4] = Math.min(255, Math.round(((tex[i * 2 + 1] - low[root(i)]) / EDGE) * 255))
  return out
}

/** A damaged file costs only the figure it holds. */
const open = (map, name, b) => { try { map.set(name, unpack(b)) } catch (e) { console.warn('Figure left out: ' + name + ', ' + e.message) } }

export class Figures {
  /** Loads whatever the index files name. Rigs or meshes that are missing are left out. */
  static async load(world) {
    const dir = 'models/figures/', found = (await Promise.all(['people', 'animals'].map((n) => get(dir + 'index-' + n + '.json', 'json')))).filter(Boolean)
    const rigs = new Map(), meshes = new Map(), wanted = found.flatMap((f) => f.rigs.map((r) => [r, (f.prefix ?? '') + 'rig-' + r + '.bin']))
    await Promise.all(wanted.map(async ([name, file]) => { const b = await get(dir + file, 'arrayBuffer'); if (b) open(rigs, name, b) }))
    await each(found.flatMap((f) => f.meshes.map((m) => [m, (f.prefix ?? '') + m.id + '.bin'])), 8, async ([m, file]) => {
      if (!rigs.has(m.rig)) return
      const b = await get(dir + file, 'arrayBuffer')
      if (b) open(meshes, m.id, b)
    })
    if (!meshes.size) return null
    const figures = new Figures(world, rigs, meshes)
    await figures.surfaces()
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
      // build: how large the rest pose is beside a grown person, 0 for beasts and things on wheels
      this.rigs.set(name, { id: this.rigs.size, name, build: name === 'human' ? 1 : name === 'child' ? 1.2 / 1.7 : 0, first, B, bones: head.bones, clips, head: h, jaw: bone('jaw'), pivot: h < 0 ? [0, 0, 0] : head.bones[h].head, header: head })
    }
    const mats = new Float32Array(rows * 4)
    for (const [m, at] of packs) mats.set(m, at * 4)
    this.clipAttr = new THREE.StorageBufferAttribute(mats, 4)
    let n = 0, t = 0
    for (const { head } of meshes.values()) for (const { mesh } of head.lods) (n += mesh.n), (t += mesh.tris * 3)
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tex = new Float32Array(n * 2), col = new Uint8Array(n * 4), bone = new Uint8Array(n * 4), weight = new Uint8Array(n * 4), zone = new Uint8Array(n * 4), idx = new Uint32Array(t)
    this.meshes = new Map()
    this.ranges = []
    this.used = new Set()
    n = t = 0
    for (const [id, { head, array }] of meshes) {
      const { build } = this.rigs.get(head.rig)
      let face = null
      const lods = head.lods.map(({ far, mesh: m }, level) => {
        const src = array(m.wide ? Uint32Array : Uint16Array, m.idx, m.tris * 3), ns = array(Int8Array, m.nor, m.n * 4), ts = array(Float32Array, m.uv, m.n * 2)
        pos.set(array(Float32Array, m.pos, m.n * 3), n * 3)
        nor.set(ns, n * 4)
        tex.set(ts, n * 2)
        zone.set(edges(src, m.n, ns, ts), n * 4)
        if (build && level <= NEAR) {
          const at = { pos: pos.subarray(n * 3, (n + m.n) * 3), nor: nor.subarray(n * 4, (n + m.n) * 4), idx: src, n: m.n }
          if (!level) face = nose(at, build)
          if (face) shorten(face, at)
          margins(at, zone.subarray(n * 4, (n + m.n) * 4), build)
        }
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
    this.used.add(F.drape).add(F.crumple)
    const R = this.ranges.length
    this.byIndex = [...this.meshes.values()]
    this.geometry = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.BufferAttribute(tex, 2), color: new THREE.BufferAttribute(col, 4, true), bone: new THREE.BufferAttribute(bone, 4), weight: new THREE.BufferAttribute(weight, 4, true), zone: new THREE.BufferAttribute(zone, 4, true), index: new THREE.BufferAttribute(idx, 1) }
    // Four draw objects: near, far, and the two layers of shadow
    this.commands = new Uint32Array(R * 4 * 5)
    for (let k = 0; k < 4; k++) this.ranges.forEach((r, i) => this.commands.set([r.count, 0, r.first, 0, 0], (k * R + i) * 5))
    this.commandAttr = new THREE.IndirectStorageBufferAttribute(this.commands, 5)
    this.counts = new Uint32Array(R * 4)
    this.starts = new Uint32Array(R * 4)
  }
  // ---------------------------------------------------------------- surfaces
  async surfaces() {
    const { renderer } = this.world, { device } = renderer.backend, layers = new Layers(renderer), dir = streamed() ? 'tex/figures-half/' : 'tex/figures/', ids = [...this.used].filter((i) => figureMaterials[i]).sort((a, b) => a - b), layer = new Map(ids.map((id, i) => [id, i])), n = Math.max(1, ids.length), size = 1024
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
      if (b && streamed()) return layers.put(maps[k], layer.get(id), b, k === 1)
      const source = b ? await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size }) : await plain(k)
      device.queue.copyExternalImageToTexture({ source }, { texture: renderer.backend.get(maps[k]).texture, origin: { x: 0, y: 0, z: layer.get(id) }, premultipliedAlpha: false }, [size, size])
      source.close()
    })
    // The streamed city begins with pictures of half the size; there every layer brings its own smaller versions
    if (!streamed()) for (const m of maps) renderer.backend.textureUtils.generateMipmaps(m)
    this.sharpen = () => each(ids.flatMap((id) => [[id, 'a', 0], [id, 'n', 1]]), 3, async ([id, kind, k]) => {
      const b = await get('tex/figures/' + String(id).padStart(2, '0') + '_' + kind + '.webp', 'blob', LEISURE + 0.2)
      if (b) await layers.put(maps[k], layer.get(id), b, k === 1)
    })
    const kinds = { solid: 0, skin: 1, hair: 2, cloth: 3, metal: 4, eye: 5 }
    this.table = shared(uniformArray(Array.from({ length: 192 }, (_, i) => {
      const id = Math.floor(i / 3), m = figureMaterials[id]
      if (!m) return new THREE.Vector4(0, 1, 0, 0)
      return [new THREE.Vector4(layer.get(id) ?? 0, m.size || 1, kinds[m.kind] ?? 0, m.bump ?? 1), new THREE.Vector4(m.cut ?? -1, m.metal ?? 0, m.sheen ?? 0, m.thin ?? 0), new THREE.Vector4(m.gloss ?? { hair: 0.5, skin: 0.5 }[m.kind] ?? 1, m.fold ?? 0, layer.get(F[m.aged]) ?? layer.get(id) ?? 0, m.matt ?? 0)][i % 3]
    })))
    this.folds = [F.drape, F.crumple].map((id) => layer.get(id))
    this.albedo = texture(maps[0])
    this.relief = texture(maps[1])
  }
  /**
   * colors: Uint32Array, DYES colours (0xRRGGBB) for each of n figures; the highest byte holds the pattern of that cloth (PATTERN in crowd-cast.js), for `main` also, times 16, how worn everything is.
   * The colour `coat` is that of woven bands. forms: Float32Array, three numbers for each: belly, stoop, breadth of the shoulders. Call once, before the first frame.
   */
  build(colors, forms) {
    const { scene } = this.world
    this.forms = forms ?? new Float32Array((colors.length / DYES) * 3)
    this.before = new Float32Array((colors.length / DYES) * 8)
    this.stamp = new Int32Array(colors.length / DYES).fill(-9)
    const nodes = {
      state: storage(this.stateAttr, 'vec4', MOST * STATE).toReadOnly(), clips: storage(this.clipAttr, 'vec4', this.clipAttr.count).toReadOnly(),
      dyes: storage(new THREE.StorageBufferAttribute(colors, 1), 'uint', colors.length).toReadOnly(),
      // first matrix of the rig, bones, head bone, jaw (it turns with the head); then the joint the head turns on and `build`
      rigs: shared(uniformArray([...this.rigs.values()].flatMap((r) => [new THREE.Vector4(r.first, r.B, r.head, r.jaw), new THREE.Vector4(...r.pivot, r.build)]))),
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
    const own = S(4).toVar(), code = uint(own.w).toVar(), rig = rigs.element(int(code.shiftRight(uint(16)).mul(2))).toVar(), frame = rigs.element(int(code.shiftRight(uint(16)).mul(2).add(1))).toVar(), joint = frame.xyz
    const person = code.bitAnd(uint(65535)), B = uint(rig.y), first = uint(rig.x), rest = positionGeometry
    // Nobody is built like his neighbour: belly, stoop and breadth of the shoulders move the rest pose, and in the face jaw, nose, cheeks and length. Things in the hands and on the head go along, they have the same rest pose.
    const own8 = S(8).toVar(), build = frame.w, at = rest.div(build.max(0.5)).toVar(), side = at.x.abs().toVar(), form = vec3(0).toVar()
    const hump = (v, mid, wide) => { const q = v.sub(mid).div(wide); return exp(q.mul(q).negate()) }
    // The cloth of the meshes blows up over the belt like a barrel: `slack` draws it in. A belly sits lower, on the belt, and in front only
    const trunk = smoothstep(0.27, 0.19, side).toVar(), deep = at.z.add(0.02).toVar(), slack = hump(at.y, 1.13, 0.095).mul(own8.y.max(0).mul(-0.5).add(1)).mul(0.25).mul(trunk).toVar(), belly = own8.y.mul(hump(at.y, 0.99, 0.125)).mul(trunk).toVar(), out = belly.mul(-0.085).mul(smoothstep(0.05, -0.12, at.z)).toVar(), up = at.y.clamp(1, 1.56).sub(1)
    form.x.assign(belly.mul(0.2).sub(slack.mul(0.35)).mul(at.x).add(at.x.sign().mul(own8.w).mul(smoothstep(0.07, 0.2, side)).mul(smoothstep(0.6, 0.75, at.y))))
    form.z.assign(out.sub(deep.mul(slack)).sub(up.mul(up).mul(own8.z)))
    const tilt = deep.mul(slack).mul(at.y.sub(1.13)).mul(2 / 0.095 ** 2).sub(out.mul(at.y.sub(0.99)).mul(2 / 0.125 ** 2)).mul(build.greaterThan(0.1).select(float(1), float(0))).toVar()
    const bend = (n) => vec3(n.x, n.y.sub(n.z.mul(tilt)), n.z)
    if (fine) {
      const by = (k) => fract(float(person).mul(k)).sub(0.5), face = smoothstep(0.125, 0.1, side).mul(smoothstep(1.46, 1.5, at.y)).mul(smoothstep(0.08, 0.0, at.z)).toVar()
      form.x.addAssign(at.x.mul(by(0.61803).mul(0.17).mul(smoothstep(1.6, 1.53, at.y)).add(by(0.31784).mul(0.13).mul(hump(at.y, 1.557, 0.022)).mul(smoothstep(-0.04, -0.1, at.z)))).mul(face))
      form.y.subAssign(by(0.56984).mul(0.011).mul(smoothstep(1.565, 1.5, at.y)).mul(face))
      // The nose as a whole, from nothing at its root to 2 mm at the tip, wings included
      form.z.subAssign(by(0.75488).mul(0.0042).mul(smoothstep(1.604, 1.562, at.y)).mul(smoothstep(1.538, 1.549, at.y)).mul(smoothstep(0.027, 0.011, side)).mul(smoothstep(-0.09, -0.12, at.z)).mul(face))
    }
    form.mulAssign(build)
    const turned = (by) => { const c = cos(by), s = sin(by), q = rest.sub(joint); return joint.add(vec3(q.x.mul(c).sub(q.z.mul(s)), q.y, q.x.mul(s).add(q.z.mul(c)))) }
    const spin = (n, by) => { const c = cos(by), s = sin(by); return vec3(n.x.mul(c).sub(n.z.mul(s)), n.y, n.x.mul(s).add(n.z.mul(c))) }
    /** where: x, y, z, yaw; anim: frame of clip A, frame of clip B, share of B, size */
    const pose = (where, anim, n, out, look = own.x, size = anim.w) => {
      const p = vec3(0).toVar(), m = n ? vec3(0).toVar() : null, start = (f) => first.add(uint(floor(f)).mul(B)), a = start(fine ? anim.x : anim.z.greaterThan(0.5).select(anim.y, anim.x).add(0.5)).toVar(), ka = fract(anim.x).toVar(), b = fine ? start(anim.y).toVar() : null, kb = fine ? fract(anim.y).toVar() : null
      const head = fine ? turned(look).add(form).toVar() : null, body = rest.add(form).toVar(), nh = fine && n ? spin(n, look).toVar() : null, nb = n ? bend(n).toVar() : null
      for (const c of ['x', 'y', 'z', 'w']) {
        const w = weight[c], i = bone[c]
        If(w.greaterThan(0), () => {
          const isHead = fine ? float(i).equal(rig.z).or(float(i).equal(rig.w)) : null, q = vec4(fine ? select(isHead, head, body) : body, 1).toVar(), qn = n ? (fine ? select(isHead, nh, nb).toVar() : nb) : null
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
    return { S, pose, person, at, build }
  }
  material(nodes, fine) {
    const m = new THREE.NodeMaterial(), vN = varyingProperty('vec3', 'fN'), vOld = varyingProperty('vec3', 'fOld'), vTint = varyingProperty('vec3', 'fTint'), vId = varyingProperty('float', 'fId'), vRoom = [0, 1, 2].map((k) => varyingProperty('vec4', 'fRoom' + k)), vIn = varyingProperty('float', 'fIn')
    // Rest pose at the size of a grown person, height above the ground; distance from the hem, share of hanging folds, pattern, wear; colour of the bands, a number between 0 and 1 for each person
    const vRest = varyingProperty('vec4', 'fRest'), vWear = varyingProperty('vec4', 'fWear'), vBand = varyingProperty('vec4', 'fBand')
    m.lights = m.fog = false
    m.side = THREE.DoubleSide
    const linear = (c) => vec3(float(c.shiftRight(uint(16)).bitAnd(uint(255))), float(c.shiftRight(uint(8)).bitAnd(uint(255))), float(c.bitAnd(uint(255)))).div(255).pow(2.2)
    m.positionNode = Fn(() => {
      const { S, pose, person, at, build } = this.skin(nodes, fine), n4 = attribute('normal', 'vec4'), color = attribute('color', 'vec4'), here = S(0).toVar()
      const now = pose(here, S(1).toVar(), n4.xyz, vN).toVar(), then = S(3).toVar(), old = pose(S(2).toVar(), then, null, null, then.w, S(1).w)
      vOld.assign(old.sub(now))
      vRoom.forEach((r, k) => r.assign(S(5 + k)))
      vIn.assign(S(8).x)
      vId.assign(n4.w.mul(127))
      const slot = uint(color.w.mul(255).add(0.5)).bitAnd(uint(DYES - 1)).toVar(), dyes = (k) => nodes.dyes.element(person.mul(DYES).add(k)), dye = dyes(slot).toVar()
      vTint.assign(color.rgb.pow(2.2).mul(linear(dye)))
      // Skirts and cloaks hang; over the belt the cloth is gathered; what lies on the trunk and the arms has few folds of its own
      const hangs = slot.equal(uint(DYE.cloak)).select(smoothstep(1.42, 1.1, at.y).mul(0.95), smoothstep(1.02, 0.86, at.y).mul(smoothstep(0.3, 0.2, at.x.abs()).max(smoothstep(0.72, 0.66, at.y))).mul(0.9).max(smoothstep(1.2, 1.03, at.y).mul(smoothstep(0.26, 0.2, at.x.abs())).mul(0.45)))
      vRest.assign(vec4(at, now.y.sub(here.y)))
      vWear.assign(vec4(attribute('zone', 'vec4').x, hangs, float(dye.shiftRight(uint(24)).bitAnd(uint(15))), float(dyes(uint(DYE.main)).shiftRight(uint(28))).div(15).max(build.lessThan(0.1).select(float(0.6), float(0)))))
      vBand.assign(vec4(linear(dyes(uint(DYE.coat)).toVar()), fract(float(person).mul(0.61803))))
      return now
    })()
    m.colorNode = Fn(() => {
      const p = positionWorld, id = int(round(vId)).bitAnd(63).toVar(), a = this.table.element(id.mul(3)).toVar(), b = this.table.element(id.mul(3).add(1)).toVar(), c = this.table.element(id.mul(3).add(2)).toVar(), layer = int(a.x), w = uv().div(a.y)
      const color = this.albedo.sample(w).depth(layer).toVar(), relief = this.relief.sample(w).depth(layer).toVar(), aged = fine ? this.albedo.sample(w).depth(int(c.z)).toVar() : null
      const kind = a.z, is = (k) => step(kind.sub(k).abs(), 0.5), skin = is(1).toVar(), hair = is(2).toVar(), cloth = is(3).toVar(), v = normalize(cameraPosition.sub(p)), away = cameraPosition.distance(p).toVar(), chance = noise(3).toVar()
      const inside = frontFacing.select(float(0), float(1)).toVar(), geo = normalize(vN).mul(inside.mul(-2).add(1)).toVar()
      const albedo = color.rgb.toVar(), ao = relief.b.toVar(), slope = relief.rg.mul(2).sub(1).mul(a.w).toVar(), rough = color.a.max(c.w).toVar()
      // Cloth: folds, creases, wear. Everybody has another piece of the pattern of folds
      // The parts of a tunic meet at the height of the armpits, and u jumps there: fading and stains go by the place on the body, folds run out before that line
      const own = floor(vBand.w.mul(16)).div(16), at = uv().add(vec2(own, own.mul(7).fract())), lies = mix(uv(), vec2(vRest.x.add(vRest.z.mul(0.6)), vRest.y), cloth).add(vec2(own, own.mul(7).fract())), masks = this.albedo.sample(lies.mul(0.7)).depth(int(this.folds[0])).rgb.toVar()
      const hang = fine ? this.relief.sample(mix(at, w, skin)).depth(int(mix(float(this.folds[0]), c.z, skin))).toVar() : null, crease = fine ? this.relief.sample(at).depth(int(this.folds[1])).toVar() : null
      const hem = vWear.x.mul(EDGE).toVar(), code = int(round(vWear.z)).toVar(), wear = vWear.w.toVar(), high = vRest.w.toVar(), px = fwidth(hem).add(0.0008).toVar(), step3 = vec3(fwidth(vRest.x), fwidth(vRest.y), fwidth(vRest.z)).toVar(), across = step3.x.add(0.0008).toVar(), faces = smoothstep(0.42, 0.62, step3.x.div(step3.length().add(1e-6))).toVar(), warp = fwidth(uv().x.mul(14)).add(0.01).min(0.5).toVar()
      if (fine) {
        // Years: wrinkles and spots of the old skin, which has the same layout
        const years = vWear.z.div(15).mul(skin).toVar()
        albedo.assign(mix(albedo, aged.rgb, years))
        slope.assign(mix(slope, hang.rg.mul(2).sub(1).mul(a.w).mul(0.55), years))
        ao.assign(mix(ao, hang.b, years))
      }
      albedo.mulAssign(vTint)
      // The eye lies in the shade of its lids, deepest above and in the corners, and its white is no paper white. x, y: tenths of a millimetre from the middle
      const eye = uv().sub(vec2(0.618, 0.076)).mul(1171).toVar(), wet = skin.mul(step(eye.x.abs().max(eye.y.abs()), 82)).toVar(), lid = smoothstep(30, 2, eye.y).mul(smoothstep(66, 26, eye.x.abs())).mul(0.72).add(0.28)
      albedo.mulAssign(mix(vec3(1), vec3(0.86, 0.84, 0.8).mul(lid), wet))
      ao.mulAssign(mix(float(1), lid, wet))
      // Lids and corners of the mouth: no redder than blood makes them; under a collar or a veil it is dark
      const under = smoothstep(0, 0.75, vWear.x).toVar()
      albedo.assign(mix(albedo, vec3(albedo.r, albedo.g.max(albedo.r.mul(0.41)), albedo.b.max(albedo.r.mul(0.21))).mul(under.mul(0.5).add(0.5)), skin.mul(wet.oneMinus())))
      ao.mulAssign(mix(float(1), under.mul(0.7).add(0.3), skin.mul(wet.oneMinus())))
      if (fine) {
        // Hair, strand by strand: each has a number that says how soon it ends towards the tip, the root and the edge of the beard, and how light it is. With distance strands join in twos, fours and eights and so stay wider than a pixel; noise, which shows as a grid on white hair, only comes in beyond that
        const locks = id.equal(int(F.hair)).toVar(), close = id.equal(int(F.fuzz)).toVar(), own = locks.or(close).toVar(), fine1 = uv().x.mul(locks.select(float(340), float(1300))).toVar(), wide1 = fwidth(fine1).mul(1.6).max(1e-4).toVar(), join = exp2(ceil(log2(wide1)).clamp(0, 3)).toVar(), s = fine1.div(join).toVar(), i = floor(s).add(join.mul(7.31)), blur = smoothstep(8, 14, wide1).toVar(), one = join.pow(-0.75).mul(blur.oneMinus()).toVar()
        const strand = mix(fract(sin(i.mul(12.9898)).mul(43758.5453)), chance, blur).toVar(), light = mix(fract(sin(i.mul(78.233).add(3.1)).mul(24634.6345)), float(0.5), one.oneMinus()).toVar()
        const thin = vWear.x.add(masks.b.sub(0.5).mul(0.5)).toVar(), crown = smoothstep(1.585, 1.63, vRest.y).toVar(), full = smoothstep(0.03, locks.select(float(0.5), float(0.9)), thin).max(crown.mul(locks.select(float(0.75), float(0)))).toVar()
        const ends = smoothstep(-0.08, 0.32, uv().y).mul(smoothstep(1.03, 0.86, uv().y)).mul(full.mul(0.85).add(0.15))
        Discard(locks.select(relief.a.lessThan(mix(float(0.12), float(0.8), chance)), relief.a.lessThan(b.x)))
        Discard(locks.and(strand.greaterThan(ends)))
        Discard(close.and(full.lessThan(mix(strand, chance, 0.45).mul(0.97).add(0.02))))
        // Lighter hairs among the dark ones, grey ones with the years; joined strands show the mean of theirs. No hair is as white as paper
        If(own, () => {
          albedo.mulAssign(light.mul(0.75).add(0.6))
          albedo.assign(mix(albedo, albedo.mul(1.5).add(vec3(0.05, 0.032, 0.018)), smoothstep(0.8, 0.95, light).mul(0.6)).add(vec3(0.011, 0.0068, 0.0036)))
          albedo.assign(mix(albedo, vec3(0.3, 0.283, 0.258).mul(light.mul(0.7).add(0.5)), mix(vWear.z.div(15), step(fract(strand.mul(17.3)), vWear.z.div(15)), one).mul(0.85)))
          albedo.divAssign(albedo.mul(1.1).add(1))
        })
      } else Discard(relief.a.lessThan(b.x))
      // Dust of the street: thick on shoes and hems, thinner up to the knee
      const dust = smoothstep(0.45, 0.0, high.add(masks.g.sub(0.5).mul(0.3))).mul(skin.mul(-0.12).add(0.36)).toVar()
      // Blood under the skin, in patches; blemishes
      albedo.assign(mix(albedo, vec3(dot(albedo, vec3(0.3, 0.55, 0.15))), skin.mul(0.13)))
      const blush = masks.r.add(masks.g).sub(1).mul(skin).toVar()
      albedo.mulAssign(vec3(1.05, 0.88, 0.85).sub(1).mul(blush.mul(1.1)).add(1).mul(masks.b.sub(0.5).mul(skin).mul(0.16).add(1)))
      If(cloth.greaterThan(0.5), () => {
        const line = (x, from, to, soft) => smoothstep(from.sub(soft), from.add(soft), x).mul(smoothstep(to.add(soft), to.sub(soft), x)), has = (bit) => code.bitAnd(int(bit)).greaterThan(int(0)).select(float(1), float(0))
        // `faces`: on the sides of a wide skirt x hardly changes and a band would run apart
        const x = vRest.x.abs(), mid = smoothstep(0.95, 0.3, vRest.y).mul(0.06).add(0.088).sub(smoothstep(1.15, 1.45, vRest.y).mul(0.015)), dx = x.sub(mid).abs()
        const f = (n) => float(n), clavus = line(dx, f(-1), f(0.0155), across).max(line(dx, f(0.021), f(0.0245), across)).mul(has(1)).mul(faces), border = line(hem, f(0.03), f(0.062), px).max(line(hem, f(0.071), f(0.0755), px)).mul(has(2))
        const stripe = fract(uv().x.mul(14)), stripes = line(stripe, f(0.1), f(0.24), warp).max(line(stripe, f(0.32), f(0.37), warp)).mul(has(4)), row = hem.mul(16), rows = line(fract(row), f(0.2), f(0.62), px.mul(16)).mul(smoothstep(0.37, 0.36, hem)).mul(smoothstep(0.02, 0.03, hem)).mul(has(8))
        const band = clavus.max(border).max(stripes.mul(0.5)).max(rows).mul(masks.b.sub(0.5).mul(0.2).add(0.93)).clamp(0, 1)
        albedo.assign(mix(albedo, color.rgb.mul(vBand.rgb), band))
        // Sun and washing take the colour from shoulders and ridges, in clouds
        const grey = dot(albedo, vec3(0.3, 0.55, 0.15)), pale = smoothstep(-0.1, 0.9, geo.y).mul(smoothstep(0.7, 1.3, high)).mul(0.45).add(masks.r.mul(0.7)).mul(wear.mul(0.75).add(0.12))
        albedo.assign(mix(albedo, vec3(grey).mul(vec3(1.2, 1.16, 1.06)).add(0.012), pale.mul(0.55).clamp(0, 0.6)))
        albedo.mulAssign(masks.r.sub(0.5).mul(0.42).add(masks.g.sub(0.5).mul(0.2)).mul(wear.mul(0.6).add(0.2)).add(1))
        dust.addAssign(smoothstep(0.11, 0.0, hem.add(masks.r.sub(0.5).mul(0.12))).mul(smoothstep(0.75, 0.2, high)).mul(0.45))
        ao.mulAssign(inside.mul(-0.6).add(1))
        if (fine) {
          const deep = smoothstep(26, 12, away).mul(c.y).toVar(), h = vWear.y.mul(deep).toVar(), k = vWear.y.mul(-0.85).add(1).mul(smoothstep(1.42, 1.62, vRest.y).mul(-0.6).add(1)).mul(smoothstep(0.05, 0.17, vRest.x.abs()).mul(0.4).add(0.65)).mul(smoothstep(0, 0.07, vRest.y.sub(1.23).abs())).mul(deep).toVar()
          slope.mulAssign(smoothstep(6, 1.5, away).mul(0.75))
          slope.addAssign(hang.rg.mul(2).sub(1).mul(h).add(crease.rg.mul(2).sub(1).mul(k)))
          const cave = mix(float(1), hang.b, h).mul(mix(float(1), crease.b, k)).toVar()
          ao.mulAssign(mix(float(1), cave, 0.8))
          albedo.mulAssign(mix(float(0.8), float(1), cave).mul(hang.a.sub(0.5).mul(h).add(crease.a.sub(0.5).mul(k)).mul(0.12).add(1)))
        }
      })
      albedo.assign(mix(albedo, vec3(0.3, 0.245, 0.175), dust.mul(wear.mul(0.85).add(0.15)).clamp(0, 0.7)).clamp(0, 0.92))
      const n = fine ? bump(geo, p, uv(), slope.mul(0.5).add(0.5), 1).toVar() : geo
      velocityOut.assign(motion(p, vOld))
      // With a minus on every figure, below -0.9 on the move: see figureNode in engine/taau.js
      restlessOut.assign(smoothstep(0, 0.0012, vOld.length().div(away)).mul(0.2).add(vOld.length().greaterThan(0.0015).select(float(1), float(0.01))).negate())
      // Fibres that stand up on wool catch the light along the edge of a fold; skin and thin cloth let a little of the sun through.
      const rim = pow(dot(n, v).abs().oneMinus(), 3).mul(cloth.mul(0.3).add(b.z)).add(pow(dot(n, v).abs().oneMinus(), 4).mul(hair.mul(0.14)))
      // In a room the light baked for its walls, taken where the figure stands, instead of the light of the sky
      const from = spread(vRoom), room = { at: () => ({ blend: vIn, irradiance: (d) => from(d), specular: (r, rough) => from(r, mix(float(2.1), float(1), rough)).div(Math.PI) }) }
      const fuzz = mix(skyIrradiance(n).mul(openSky(p)), from(n), vIn).mul(mix(albedo, vec3(dot(albedo, vec3(0.333))), 0.35)).mul(rim).mul(ao)
      const through = vec3(0.3, 0.1, 0.055).mul(skin).add(vec3(0.12).mul(cloth)).add(vec3(0.2).mul(hair)).add(b.w)
      return vec4(lit({ probe: room, albedo, normal: n, geo, rough, metal: b.y, ao, sss: through, emissive: fuzz, gloss: mix(c.x, float(1), wet), at: p.add(u.sunDir.mul(away.mul(0.002).add(0.03).min(0.16))) }), 1)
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
      const id = int(round(vId)).bitAnd(63).toVar(), a = this.table.element(id.mul(3)), b = this.table.element(id.mul(3).add(1))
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
  /** State of a slot: place and heading; frames of two clips, share of the second, size; both as they were in the last frame; look, girth, slope, rig and person; light of the room (12 numbers from `room`, at `r`) and how much it counts; belly, stoop, shoulders. */
  add(person, rig, meshes, x, y, z, yaw, size, girth, slope, look, fa, fb, share, away, seen, shade, room, r) {
    if (this.slots >= MOST || this.entries > LIST - 40) return
    const s = this.state, slot = this.slots++, o = slot * STATE * 4, b = this.before, q = person * 8
    if (this.stamp[person] !== this.frame - 1) { b[q] = x; b[q + 1] = y; b[q + 2] = z; b[q + 3] = yaw; b[q + 4] = fa; b[q + 5] = fb; b[q + 6] = share; b[q + 7] = look }
    this.stamp[person] = this.frame
    s[o] = x; s[o + 1] = y; s[o + 2] = z; s[o + 3] = yaw; s[o + 4] = fa; s[o + 5] = fb; s[o + 6] = share; s[o + 7] = size
    // Kept for the next frame: place, frames of the clips, and how far the head was turned (instead of the size, which hardly ever changes)
    for (let k = 0; k < 8; k++) { s[o + 8 + k] = b[q + k]; b[q + k] = k < 7 ? s[o + k] : look }
    s[o + 16] = look; s[o + 17] = girth; s[o + 18] = slope; s[o + 19] = rig * 65536 + person
    const { forms } = this
    s[o + 33] = forms[person * 3]; s[o + 34] = forms[person * 3 + 1]; s[o + 35] = forms[person * 3 + 2]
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
