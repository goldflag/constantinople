// Fetches packed files (tools/stream.mjs) and turns them back into the arrays they were, off the main thread.
import { unshuffle } from './unpack.js'

onmessage = async ({ data: { id, url } }) => {
  try {
    const r = await fetch(url)
    if (!r.ok) throw new Error(url + ' ' + r.status)
    const counted = new TransformStream({ transform(part, out) { postMessage({ id, got: part.byteLength }); out.enqueue(part) } })
    const b = new Uint8Array(await new Response(r.body.pipeThrough(counted).pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
    const n = new DataView(b.buffer).getUint32(0, true), { size, segments } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)))
    const buffer = unshuffle(b.subarray(4 + n), segments, size)
    postMessage({ id, buffer }, [buffer])
  } catch (e) {
    postMessage({ id, error: String(e?.message ?? e) })
  }
}
