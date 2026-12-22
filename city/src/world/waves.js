// Wind sea by inverse FFT: three nested tiles of waves, summed in the shader. Plain WebGPU compute, about 0.3 ms.
// Two array textures come out, one layer per tile, with all mip levels:
//   offset: horizontal and vertical displacement in metres (x, y, z), a = light focused by the surface one metre down
//   slope:  dy/dx, dy/dz, mean of slope² (so that a coarse mip still knows how rough it is), a = foam
import * as THREE from 'three/webgpu'

export const N = 256
export const TILES = [173, 37.3, 8.1] // metres
const G = 9.81

/** Spectra. wind in m/s, `to` = heading of the waves in world [x, z]. */
function spectrum(size, k0, k1, seed, { wind, to, fetch, swell }) {
  let s = seed
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())
  // JONSWAP peak and level for the given wind and fetch.
  const wp = 22 * ((G * G) / (wind * fetch)) ** (1 / 3), alpha = 0.076 * ((wind * wind) / (fetch * G)) ** 0.22
  const dk = (2 * Math.PI) / size, half = N / 2
  const energy = (kx, kz) => {
    const k = Math.hypot(kx, kz)
    if (k < k0 || k >= k1) return 0
    const w = Math.sqrt(G * k), dw = G / (2 * w)
    const sig = w <= wp ? 0.07 : 0.09
    const S = ((alpha * G * G) / w ** 5) * Math.exp(-1.25 * (wp / w) ** 4) * 3.3 ** Math.exp(-((w - wp) ** 2) / (2 * sig * sig * wp * wp))
    // Waves near the peak run with the wind, short ones spread out in all directions.
    const cos = (kx * to[0] + kz * to[1]) / k, r = w / wp
    const p = r < 1 ? 9 * r ** 2 : Math.max(1.1, 9 * r ** -1.6)
    const spread = (Math.max(0, 0.5 + 0.5 * cos) ** p * 0.94 + 0.06) / (2 * Math.PI * (0.94 * mean(p) + 0.06))
    let e = (S * spread * dw) / k
    // A low swell left over from another day.
    if (swell) {
      const q = Math.sqrt(G * ((2 * Math.PI) / swell.length)), c = (kx * swell.to[0] + kz * swell.to[1]) / k
      e += ((swell.height / 4) ** 2 * Math.exp(-((w - q) ** 2) / (2 * (0.09 * q) ** 2))) / (0.09 * q * 2.507) * (Math.max(0, c) ** 14 / 0.67) * (dw / k)
    }
    return e
  }
  const cache = new Map()
  function mean(p) {
    const key = Math.round(p * 20)
    if (!cache.has(key)) {
      let m = 0
      for (let i = 0; i < 64; i++) m += (0.5 + 0.5 * Math.cos((i / 64) * 2 * Math.PI)) ** p / 64
      cache.set(key, m)
    }
    return cache.get(key)
  }
  const h = new Float32Array(N * N * 2)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const kx = (i < half ? i : i - N) * dk, kz = (j < half ? j : j - N) * dk
      const a = i === half || j === half || !(i || j) ? 0 : 0.5 * dk * Math.sqrt(energy(kx, kz))
      h[(j * N + i) * 2] = gauss() * a
      h[(j * N + i) * 2 + 1] = gauss() * a
    }
  const out = new Float32Array(N * N * 4)
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = (j * N + i) * 2, b = (((N - j) % N) * N + ((N - i) % N)) * 2
      out.set([h[a], h[a + 1], h[b], -h[b + 1]], a * 2)
    }
  return out
}

const common = /* wgsl */ `
const N = ${N}u;
const L = array<f32, 3>(${TILES.map((t) => t.toFixed(4)).join(', ')});
struct Params { time: f32, dt: f32, chop: f32, foam: f32 };
@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read> h0: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> D: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> foam: array<f32>;
fn mul(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
`
const evolve = common + /* wgsl */ `
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = id.z; let k = c * N * N + id.y * N + id.x;
  let f = vec2f(select(vec2i(id.xy), vec2i(id.xy) - i32(N), id.xy >= vec2u(N / 2u))) * 6.28318530718 / L[c];
  let l = max(length(f), 1e-5);
  let w = sqrt(9.81 * l * (1.0 + l * l * 7.4e-6)) * P.time;
  let e = vec2f(cos(w), sin(w));
  let a = h0[k];
  let h = mul(a.xy, vec2f(e.x, -e.y)) + mul(a.zw, e);
  let i = vec2f(-h.y, h.x);
  let dx = i * f.x / l; let dz = i * f.y / l;
  let xz = -h * f.x * f.y / l; let xx = -h * f.x * f.x / l; let zz = -h * f.y * f.y / l;
  let sx = i * f.x; let sz = i * f.y;
  // Two real fields travel in each complex one: a + i b.
  let j = vec2f(-1.0, 1.0);
  D[k * 2u] = vec4f(dx + j * dz.yx, h + j * xz.yx);
  D[k * 2u + 1u] = vec4f(sx + j * sz.yx, xx + j * zz.yx);
}`
const fft = (rows) => common + /* wgsl */ `
var<workgroup> A: array<vec4f, 256>;
var<workgroup> B: array<vec4f, 256>;
fn cm(a: vec4f, t: vec2f) -> vec4f { return vec4f(a.x * t.x - a.y * t.y, a.x * t.y + a.y * t.x, a.z * t.x - a.w * t.y, a.z * t.y + a.w * t.x); }
fn im(a: vec4f) -> vec4f { return vec4f(-a.y, a.x, -a.w, a.z); }
fn at(g: vec3u, i: u32) -> u32 { return (g.z * N * N + ${rows ? 'g.y * N + i' : 'i * N + g.y'}) * 2u; }
fn rev(i: u32) -> u32 { return ((i & 3u) << 6u) | ((i & 12u) << 2u) | ((i & 48u) >> 2u) | (i >> 6u); }
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) g: vec3u, @builtin(local_invocation_index) me: u32) {
  for (var q = 0u; q < 4u; q++) { let i = me * 4u + q; let s = at(g, rev(i)); A[i] = D[s]; B[i] = D[s + 1u]; }
  workgroupBarrier();
  var m = 1u;
  for (var stage = 0u; stage < 4u; stage++) {
    let o = me % m; let base = (me / m) * 4u * m + o;
    let t = 6.28318530718 * f32(o) / f32(4u * m);
    let w1 = vec2f(cos(t), sin(t)); let w2 = mul(w1, w1); let w3 = mul(w2, w1);
    {
      let a = A[base]; let b = cm(A[base + m], w1); let c = cm(A[base + 2u * m], w2); let d = cm(A[base + 3u * m], w3);
      let p = a + c; let q = a - c; let r = b + d; let s = im(b - d);
      A[base] = p + r; A[base + m] = q + s; A[base + 2u * m] = p - r; A[base + 3u * m] = q - s;
    }
    {
      let a = B[base]; let b = cm(B[base + m], w1); let c = cm(B[base + 2u * m], w2); let d = cm(B[base + 3u * m], w3);
      let p = a + c; let q = a - c; let r = b + d; let s = im(b - d);
      B[base] = p + r; B[base + m] = q + s; B[base + 2u * m] = p - r; B[base + 3u * m] = q - s;
    }
    workgroupBarrier();
    m = m * 4u;
  }
  for (var q = 0u; q < 4u; q++) { let i = me * 4u + q; let s = at(g, i); D[s] = A[i]; D[s + 1u] = B[i]; }
}`
const finish = common + /* wgsl */ `
@group(0) @binding(4) var offsetOut: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(5) var slopeOut: texture_storage_2d_array<rgba16float, write>;
fn cell(c: u32, p: vec2u) -> u32 { return c * N * N + (p.y & 255u) * N + (p.x & 255u); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let c = id.z; let k = cell(c, id.xy);
  let a = D[k * 2u]; let b = D[k * 2u + 1u];
  let jx = 1.0 + P.chop * b.z; let jz = 1.0 + P.chop * b.w; let jxz = P.chop * a.w;
  let J = jx * jz - jxz * jxz;
  let s = clamp(b.xy / max(vec2f(jx, jz), vec2f(0.35)), vec2f(-1.6), vec2f(1.6));
  // Curvature focuses sunlight on the sea floor.
  let e = L[c] / f32(N);
  let r = D[cell(c, id.xy + vec2u(1u, 0u)) * 2u + 1u].xy; let l = D[cell(c, id.xy + vec2u(255u, 0u)) * 2u + 1u].xy;
  let t = D[cell(c, id.xy + vec2u(0u, 1u)) * 2u + 1u].xy; let d = D[cell(c, id.xy + vec2u(0u, 255u)) * 2u + 1u].xy;
  let f = 0.125 / e;
  let area = (1.0 + f * (r.x - l.x)) * (1.0 + f * (t.y - d.y)) - f * f * (r.y - l.y) * (t.x - d.x);
  let focus = clamp(1.0 / max(abs(area), 0.12), 0.25, 8.0);
  let fresh = clamp((P.foam - J) * 1.6, 0.0, 1.0);
  let old = max(foam[k] * exp(-P.dt * 0.55) - P.dt * 0.03, 0.0);
  foam[k] = max(old, fresh);
  textureStore(offsetOut, id.xy, c, vec4f(P.chop * a.x, a.z, P.chop * a.y, focus));
  textureStore(slopeOut, id.xy, c, vec4f(s, dot(s, s), foam[k]));
}`
const mip = /* wgsl */ `
@group(0) @binding(0) var a: texture_2d_array<f32>;
@group(0) @binding(1) var b: texture_2d_array<f32>;
@group(0) @binding(2) var A: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(3) var B: texture_storage_2d_array<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy) * 2; let c = i32(id.z);
  if (any(id.xy >= textureDimensions(A))) { return; }
  let i = vec2i(1, 0);
  textureStore(A, id.xy, c, 0.25 * (textureLoad(a, p, c, 0) + textureLoad(a, p + i, c, 0) + textureLoad(a, p + i.yx, c, 0) + textureLoad(a, p + 1, c, 0)));
  textureStore(B, id.xy, c, 0.25 * (textureLoad(b, p, c, 0) + textureLoad(b, p + i, c, 0) + textureLoad(b, p + i.yx, c, 0) + textureLoad(b, p + 1, c, 0)));
}`

export class Waves {
  constructor(renderer, { wind = 6.2, to = [-0.62, 0.78], fetch = 16000, chop = 0.92, swell = { height: 0.16, length: 34, to: [0.35, -0.94] } } = {}) {
    const device = (this.device = renderer.backend.device)
    this.chop = chop
    const make = (name) => {
      const t = new THREE.StorageArrayTexture(N, N, TILES.length)
      t.name = name
      t.type = THREE.HalfFloatType
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.generateMipmaps = true
      t.anisotropy = 8
      renderer.initTexture(t)
      return t
    }
    this.offset = make('Sea offsets')
    this.slope = make('Sea slopes')
    const gpu = [this.offset, this.slope].map((t) => renderer.backend.get(t).texture)
    const cells = N * N * TILES.length, S = GPUBufferUsage
    const h0 = device.createBuffer({ size: cells * 16, usage: S.STORAGE | S.COPY_DST })
    const edge = TILES.map((t) => (2 * Math.PI * N) / 2 / t)
    // Each tile takes the wavelengths that it resolves better than the next larger one.
    const cut = [0, (2 * Math.PI / TILES[1]) * 5, (2 * Math.PI / TILES[2]) * 5, edge[2] * 0.9]
    TILES.forEach((size, c) => device.queue.writeBuffer(h0, c * N * N * 16, spectrum(size, cut[c] || 1e-3, cut[c + 1], 11 + c * 7, { wind, to, fetch, swell })))
    const data = device.createBuffer({ size: cells * 32, usage: S.STORAGE })
    const foam = device.createBuffer({ size: cells * 4, usage: S.STORAGE })
    this.params = device.createBuffer({ size: 16, usage: S.UNIFORM | S.COPY_DST })
    const C = GPUShaderStage.COMPUTE
    const base = [
      { binding: 0, visibility: C, buffer: { type: 'uniform' } }, { binding: 1, visibility: C, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: C, buffer: { type: 'storage' } }, { binding: 3, visibility: C, buffer: { type: 'storage' } },
      ...[4, 5].map((binding) => ({ binding, visibility: C, storageTexture: { format: 'rgba16float', viewDimension: '2d-array' } })),
    ]
    const layout = device.createBindGroupLayout({ entries: base })
    const pipe = (code, l = layout) => device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [l] }), compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } })
    const level = (t, l) => t.createView({ dimension: '2d-array', baseMipLevel: l, mipLevelCount: 1 })
    this.group = device.createBindGroup({ layout, entries: [this.params, h0, data, foam].map((buffer, binding) => ({ binding, resource: { buffer } })).concat(gpu.map((t, i) => ({ binding: 4 + i, resource: level(t, 0) }))) })
    this.steps = [[pipe(evolve), [N / 8, N / 8]], [pipe(fft(true)), [1, N]], [pipe(fft(false)), [1, N]], [pipe(finish), [N / 8, N / 8]]]
    const mipLayout = device.createBindGroupLayout({ entries: [
      ...[0, 1].map((binding) => ({ binding, visibility: C, texture: { viewDimension: '2d-array' } })),
      ...[2, 3].map((binding) => ({ binding, visibility: C, storageTexture: { format: 'rgba16float', viewDimension: '2d-array' } })),
    ] })
    this.mip = pipe(mip, mipLayout)
    this.mips = Array.from({ length: Math.log2(N) }, (_, l) => [
      device.createBindGroup({ layout: mipLayout, entries: [level(gpu[0], l), level(gpu[1], l), level(gpu[0], l + 1), level(gpu[1], l + 1)].map((resource, binding) => ({ binding, resource })) }),
      Math.ceil(N / 2 ** (l + 1) / 8),
    ])
  }
  /** Advance to `time` seconds and hand the work to the GPU. */
  update(time, dt) {
    const { device } = this
    device.queue.writeBuffer(this.params, 0, new Float32Array([time, Math.min(dt, 0.1), this.chop, 0.42]))
    const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass()
    pass.setBindGroup(0, this.group)
    for (const [p, [x, y]] of this.steps) {
      pass.setPipeline(p)
      pass.dispatchWorkgroups(x, y, TILES.length)
    }
    pass.setPipeline(this.mip)
    for (const [g, n] of this.mips) {
      pass.setBindGroup(0, g)
      pass.dispatchWorkgroups(n, n, TILES.length)
    }
    pass.end()
    device.queue.submit([encoder.finish()])
  }
}
