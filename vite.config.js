import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { git, readServiceWorkerVersion, releaseMetadata } from './scripts/release-lib.mjs'

/** Emits dist/release.json so every deployed build records exactly what it was built from. */
function releaseInfo() {
  return {
    name: 'campus-release-info',
    apply: 'build',
    generateBundle() {
      const metadata = releaseMetadata({
        commitSha: git(['rev-parse', 'HEAD']),
        branch: git(['rev-parse', '--abbrev-ref', 'HEAD']),
        serviceWorker: readServiceWorkerVersion(),
      })
      this.emitFile({ type: 'asset', fileName: 'release.json', source: `${JSON.stringify(metadata, null, 2)}\n` })
    },
  }
}

export default defineConfig({
  plugins: [react(), releaseInfo()],
  server: {
    proxy: {
      '/campus-api': {
        target: 'https://api.eztram.co',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/campus-api/, '/campus/v1'),
      },
    },
  },
})
