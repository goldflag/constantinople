import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// The city plan lives in data/, next to the scripts that make it. The built app needs a copy.
const cityPlan = {
  name: 'city-plan',
  generateBundle() {
    for (const f of ['geo.json', 'sites.json']) this.emitFile({ type: 'asset', fileName: 'data/' + f, source: JSON.stringify(JSON.parse(readFileSync(new URL('data/' + f, import.meta.url)))) })
  },
}
export default defineConfig({
  plugins: [cityPlan],
  base: './',
  // Several people and tools share this server: never reload a page under someone's feet.
  server: { hmr: false, watch: { ignored: [new URL('data', import.meta.url).pathname + '/**', '**/monuments/**', '**/tools/**'] } },
  build: { target: 'esnext', chunkSizeWarningLimit: 2500 },
  optimizeDeps: { include: ['three/webgpu', 'three/tsl', 'three-mesh-bvh'], entries: ['index.html'] },
})
