import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// CommonJS modules that need default export fixes
const cjsModules = [
  'base64-js',
  'unicode-trie',
  'pako',
  'tiny-inflate',
  'brotli',
  'inherits',
  'safe-buffer',
  'ieee754',
  'isarray',
  'buffer-from',
  'base64-arraybuffer'
]

// Generic plugin to fix CommonJS default export issues
const cjsDefaultExportFix = (): Plugin => {
  return {
    name: 'cjs-default-export-fix',
    resolveId(id) {
      if (cjsModules.includes(id)) {
        return `\0virtual-${id}`
      }
      return null
    },
    load(id) {
      for (const module of cjsModules) {
        if (id === `\0virtual-${module}`) {
          return `
            import * as ${module.replace(/[^a-zA-Z0-9]/g, '_')} from '${module}'
            export default ${module.replace(/[^a-zA-Z0-9]/g, '_')}
          `
        }
      }
      return null
    }
  }
}

export default defineConfig({
  // Use relative paths so assets like WASM load correctly when served from subpaths or file://
  base: './',
  plugins: [react(), cjsDefaultExportFix()],
  server: {
    port: 3001,
    open: true,
    fs: {
      allow: ['..']
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm')
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
          res.setHeader('Access-Control-Allow-Origin', '*')
        }
        next()
      })
    }
  },
  assetsInclude: ['**/*.wasm'],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          pdfjs: ['pdfjs-dist'],
          pdfcpu: ['pdfcpu-wasm']
        }
      },
      external: ['pdfkit', 'pdf2json', 'jpeg-exif', 'png-js', 'fontkit', 'linebreak']
    }
  },
  optimizeDeps: {
    include: ['pdfjs-dist', ...cjsModules],
    // Prevent prebundling pdfcpu-wasm so its WASM can be loaded from public path
    exclude: ['pdfcpu-wasm', 'pdfkit', 'pdf2json', 'jpeg-exif', 'png-js', 'fontkit', 'linebreak']
  },
  define: {
    global: 'globalThis',
    'process.env': {}
  },
  resolve: {
    alias: {
      'events': 'events',
      'stream': 'stream-browserify',
      'zlib': 'browserify-zlib',
      'fs': 'browserify-fs',
      'crypto': 'crypto-browserify',
      'base64-js': 'base64-js'
    }
  }
})