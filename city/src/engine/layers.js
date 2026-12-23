// Puts single pictures into the layers of an array texture, with their smaller versions, at any time: first the half-size one, later the sharp one.
const CODE = /* wgsl */ `
@group(0) @binding(0) var image: texture_2d<f32>;
@group(0) @binding(1) var soft: sampler;
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return V(vec4f(p.x * 2 - 1, 1 - p.y * 2, 0, 1), p);
}
@fragment fn smaller(v: V) -> @location(0) vec4f { return textureSampleLevel(image, soft, v.uv, 0); }
// Bilinear, and the picture repeats
fn colour(p: vec2i, s: i32) -> vec4f { return textureLoad(image, (p % s + s) % s, 0); }
@fragment fn plain(v: V) -> @location(0) vec4f {
  let s = i32(textureDimensions(image).x); let q = v.uv * f32(s) - 0.5; let i = vec2i(floor(q)); let f = fract(q);
  return mix(mix(colour(i, s), colour(i + vec2i(1, 0), s), f.x), mix(colour(i + vec2i(0, 1), s), colour(i + vec2i(1, 1), s), f.x), f.y);
}
// Reliefs come as four grey pictures one below the other (tools/stream.mjs)
fn four(p: vec2i, s: i32) -> vec4f {
  let q = (p % s + s) % s;
  return vec4f(textureLoad(image, q, 0).r, textureLoad(image, q + vec2i(0, s), 0).r, textureLoad(image, q + vec2i(0, 2 * s), 0).r, textureLoad(image, q + vec2i(0, 3 * s), 0).r);
}
@fragment fn relief(v: V) -> @location(0) vec4f {
  let s = i32(textureDimensions(image).x); let q = v.uv * f32(s) - 0.5; let i = vec2i(floor(q)); let f = fract(q);
  return mix(mix(four(i, s), four(i + vec2i(1, 0), s), f.x), mix(four(i + vec2i(0, 1), s), four(i + vec2i(1, 1), s), f.x), f.y);
}`

export class Layers {
  constructor(renderer) {
    this.backend = renderer.backend
    this.device = renderer.backend.device
    this.module = this.device.createShaderModule({ code: CODE })
    this.sampler = this.device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    this.pipelines = new Map()
  }
  pipeline(entry, format) {
    const key = entry + format
    if (!this.pipelines.has(key)) this.pipelines.set(key, this.device.createRenderPipeline({ layout: 'auto', vertex: { module: this.module }, fragment: { module: this.module, entryPoint: entry, targets: [{ format }] } }))
    return this.pipelines.get(key)
  }
  /** blob: the picture. grey: it holds four numbers per pixel as four pictures. */
  async put(map, layer, blob, grey = false) {
    const source = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), { device } = this
    const to = this.backend.get(map).texture, { format } = to, given = grey ? 'rgba8unorm' : format
    const from = device.createTexture({ size: [source.width, source.height], format: given, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT })
    device.queue.copyExternalImageToTexture({ source }, { texture: from, premultipliedAlpha: false }, [source.width, source.height])
    source.close()
    const encoder = device.createCommandEncoder(), view = (l) => to.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: l, mipLevelCount: 1 })
    const draw = (entry, input, output) => {
      const pipeline = this.pipeline(entry, format), pass = encoder.beginRenderPass({ colorAttachments: [{ view: output, loadOp: 'clear', storeOp: 'store' }] })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: input }, ...(entry === 'smaller' ? [{ binding: 1, resource: this.sampler }] : [])] }))
      pass.draw(3)
      pass.end()
    }
    draw(grey ? 'relief' : 'plain', from.createView(), view(0))
    for (let l = 1; l < to.mipLevelCount; l++) draw('smaller', view(l - 1), view(l))
    device.queue.submit([encoder.finish()])
    from.destroy()
  }
}
