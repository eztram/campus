import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { guardProblems, releaseMetadata, serviceWorkerVersion } from './release-lib.mjs'

const SHA = 'a'.repeat(40)
const OTHER = 'b'.repeat(40)

describe('deploy guard', () => {
  const clean = { status: '', head: SHA, remoteHead: SHA, branch: 'recover/campus-admin', expectedBranch: 'recover/campus-admin' }

  it('passes only for a clean tree whose HEAD is published on origin', () => {
    expect(guardProblems(clean)).toEqual([])
  })

  it('blocks a dirty working tree', () => {
    expect(guardProblems({ ...clean, status: ' M src/App.jsx' })).toHaveLength(1)
  })

  it('blocks local-only commits and missing remote branches', () => {
    expect(guardProblems({ ...clean, remoteHead: OTHER })[0]).toContain('Haz push antes de desplegar')
    expect(guardProblems({ ...clean, remoteHead: '' })[0]).toContain('no existe')
  })

  it('blocks building from another branch', () => {
    expect(guardProblems({ ...clean, branch: 'main' })[0]).toContain('se esperaba')
  })
})

describe('release metadata', () => {
  it('records sha, branch, build time and service worker version', () => {
    expect(releaseMetadata({ commitSha: SHA, branch: 'recover/campus-admin', builtAt: '2026-11-24T00:00:00.000Z', serviceWorker: 'campus-shell-v12' }))
      .toEqual({ commit_sha: SHA, branch: 'recover/campus-admin', built_at: '2026-11-24T00:00:00.000Z', service_worker_version: 'campus-shell-v12' })
    expect(() => releaseMetadata({ commitSha: 'abc', branch: 'x', serviceWorker: 'v' })).toThrow('full git SHA')
  })

  it('reads the version from the shipped service worker, which is v12 for this release', () => {
    const version = serviceWorkerVersion(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'))
    expect(version).toBe('campus-shell-v12')
  })
})
