import { defineConfig } from 'vite'

// Keep the handset lightweight. Only a playing screen needs the WebGL renderer.
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/three/build/three.core.js')) return 'three-core'
          if (id.includes('/three/build/')) return 'three-renderer'
        },
      },
    },
  },
})
