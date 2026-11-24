import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { git, readServiceWorkerVersion, releaseMetadata } from './scripts/release-lib.mjs'

/**
 * Emits dist/release.json so every deployed build records exactly what it was built from.
 * RELEASE_COMMIT_SHA / RELEASE_BRANCH_NAME (set by the Dockerfile from Coolify's SOURCE_COMMIT / COOLIFY_BRANCH) win;
 * git is only the fallback for local builds.
 */
function releaseInfo() {
  return {
    name: 'campus-release-info',
    apply: 'build',
    generateBundle() {
      const metadata = releaseMetadata({
        commitSha: process.env.RELEASE_COMMIT_SHA || git(['rev-parse', 'HEAD']),
        branch: process.env.RELEASE_BRANCH_NAME || git(['rev-parse', '--abbrev-ref', 'HEAD']),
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
