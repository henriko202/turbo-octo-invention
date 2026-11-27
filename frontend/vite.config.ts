import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'

/** Where `/api` is forwarded during `vite dev` and `vite preview` (the Go server by default). */
const DEFAULT_API_PROXY_TARGET = 'http://localhost:8080'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiProxy = {
    '/api': { target: env.VITE_API_PROXY_TARGET || DEFAULT_API_PROXY_TARGET, changeOrigin: true },
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: { proxy: apiProxy },
    preview: { proxy: apiProxy },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      exclude: [...configDefaults.exclude],
      restoreMocks: true,
      unstubEnvs: true,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html', 'lcov'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          // Vendor shadcn/ui primitives.
          'src/components/ui/**',
          // Bootstrap and wiring: exercised by `npm run build` and the dev server, not unit tests.
          'src/main.tsx',
          'src/App.tsx',
          'src/router.tsx',
          'src/lib/i18n/index.ts',
          // Type-only files.
          'src/**/*.d.ts',
          'src/**/types.ts',
          // Test helpers.
          'src/test/**',
          'src/**/*.test.{ts,tsx}',
        ],
      },
    },
  }
})
