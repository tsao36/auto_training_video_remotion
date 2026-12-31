import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const port = process.env.PORT ? Number(process.env.PORT) : undefined;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep the dashboard's React runtime independent of the lazy player and WebGL scene graph.
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor';
          if (id.includes('node_modules/jszip')) return 'zip-vendor';
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    // A glob scan here also walks the local model repositories and Python environments.
    noDiscovery: true,
    include: [
      'react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', 'react-dom/client',
      'lucide-react', 'jszip', 'three', '@react-three/drei', '@react-three/fiber',
      '@paper-design/shaders-react', 'remotion', '@remotion/captions', '@remotion/layout-utils',
      '@remotion/media', '@remotion/media-utils', '@remotion/paths', '@remotion/player',
      '@remotion/preload', '@remotion/three', '@remotion/transitions',
    ],
  },
  server: {
    host: process.env.HOST || '127.0.0.1',
    open: process.env.OPEN === 'true',
    ...(port ? { port } : {}),
    strictPort: process.env.STRICT_PORT === 'true',
    warmup: {clientFiles: ['./src/main.tsx', './src/index.css', './src/App.tsx']},
    // Runtime data and Python virtualenvs must not be watched by Vite.
    watch: {
      ignored: [
        /(^|[\\/])(?:\.venv[^\\/]*|\.breezyvoice|\.modly|\.moss-tts-nano|\.corrupted-backup|Demo_video)([\\/]|$)/,
        '**/.modly/**',
        '**/.moss-tts-nano/**',
        '**/.corrupted-backup/**',
        '**/__pycache__/**',
        '**/dist/**',
        '**/coverage/**',
        '**/.playwright-mcp/**',
        '**/projects/**',
        '**/out/**',
        '**/output/**',
        '**/previews/**',
        '**/Blender_Model/**',
        '**/video_training/**',
        '**/bgmusic/**',
        '**/tts_pipeline/**',
        '**/public/audio/**',
        '**/public/pptx-media/**',
        '**/public/reference-images/**',
        '**/voice-samples/**',
      ],
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/audio': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/music': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/imported': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/characters': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/pptx-media': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/reference-images': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/output': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
});
