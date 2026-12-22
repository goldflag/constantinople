import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  optimizeDeps: { entries: ['index.html'] },
  build: {
    // The renderer contains WebGPU, the shader compiler and a WebGL fallback.
    // Cache it independently from the reconstruction and the controls.
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'renderer'
        },
      },
    },
  },
})
