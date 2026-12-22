// Export the same static scene for the optional offline irradiance bake.
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
try {
  const read = (name) => vite.ssrLoadModule('/src/' + name + '.js')
  const { flush } = await read('geometry')
  const { lamps } = await read('details')
  const { reconstruct } = await read('reconstruction')
  const { places, floorLevel } = await read('visit')
  reconstruct()
  const meshes = []
  const path = process.argv[2] ?? 'scene.bin'
  const parts = []
  const mesh = {
    add({ name, geometry: g }) {
      const m = name.split(':')[1]
      if (['hills', 'olive', 'fir', 'light', 'oil', 'water', 'sea', 'stream'].includes(m)) return
      const p = g.attributes.position.array,
        ix = g.index.array
      const type = m === 'glass' || m === 'window' ? 1 : m === 'canopy' ? 2 : 0
      meshes.push(name)
      parts.push(
        Buffer.from(new Uint32Array([type, p.length / 3, ix.length / 3]).buffer),
        Buffer.from(p.buffer),
        Buffer.from(new Uint32Array(ix).buffer),
      )
    },
  }
  const detailed = process.argv.includes('--carvings')
  if (detailed) {
    mesh.addInstances = (name, { attributes, index }, placements) => {
      for (const [i, { transform }] of placements.entries()) {
        const position = attributes.position.clone().applyMatrix4(transform)
        mesh.add({ name: name + '.' + i, geometry: { attributes: { position }, index } })
      }
    }
  }
  flush(
    mesh,
    new Proxy(
      {},
      {
        get() {
          return {}
        },
      },
    ),
  )
  writeFileSync(
    path,
    Buffer.concat([
      Buffer.from(new Uint32Array([lamps.length]).buffer),
      Buffer.from(new Float32Array(lamps.flat()).buffer),
      ...parts,
    ]),
  )
  // Sidecar files are for the optional surface check. The bake uses only
  // the binary mesh data and light positions.
  writeFileSync(path + '.meshes', meshes.join('\n') + '\n')
  const eyes = places.map(({ at: [x, z], level }) =>
    [x, floorLevel(x, z, level ?? 'ground', 0) + 1.72, z].join(' '),
  )
  if (detailed)
    eyes.push(
      '12 1.72 2',
      '15 1.72 0',
      '14.5 1.72 -4.8',
      '22.3 1.72 4',
      '23 12.72 4',
      '-2 1.72 -17',
      '3 1.72 46',
      '0 0.87 51',
      '15.4 12.72 26.9',
      '0 12.72 36.1',
    )
  writeFileSync(path + '.views', eyes.join('\n') + '\n')
} finally {
  await vite.close()
}
