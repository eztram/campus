import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

export const RELEASE_BRANCH = process.env.RELEASE_BRANCH || 'recover/campus-admin'

export function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options }).trim()
}

/** Reads `CACHE_NAME` from the service worker so release.json always matches the shipped SW. */
export function serviceWorkerVersion(source) {
  const match = String(source).match(/const CACHE_NAME = '([^']+)'/)
  if (!match) throw new Error('CACHE_NAME not found in public/sw.js')
  return match[1]
}

export function readServiceWorkerVersion(path = 'public/sw.js') {
  return serviceWorkerVersion(readFileSync(path, 'utf8'))
}

export function releaseMetadata({ commitSha, branch, builtAt = new Date().toISOString(), serviceWorker }) {
  if (!/^[0-9a-f]{40}$/.test(commitSha ?? '')) throw new Error('commit_sha must be a full git SHA')
  if (!branch) throw new Error('branch is required')
  if (!serviceWorker) throw new Error('service_worker_version is required')
  return { commit_sha: commitSha, branch, built_at: builtAt, service_worker_version: serviceWorker }
}

/**
 * Pure decision for the deploy guard. A release may only be built from a clean tree
 * whose HEAD is exactly the published tip of the release branch on origin.
 */
export function guardProblems({ status, head, remoteHead, branch, expectedBranch = RELEASE_BRANCH }) {
  const problems = []
  if (status.trim()) problems.push('El working tree tiene cambios sin commit.')
  if (branch !== expectedBranch) problems.push(`La rama actual es "${branch}", se esperaba "${expectedBranch}".`)
  if (!remoteHead) problems.push(`origin/${expectedBranch} no existe o no se pudo leer.`)
  else if (head !== remoteHead) problems.push(`HEAD (${head.slice(0, 7)}) no coincide con origin/${expectedBranch} (${remoteHead.slice(0, 7)}). Haz push antes de desplegar.`)
  return problems
}

export function currentGitState(expectedBranch = RELEASE_BRANCH) {
  const status = git(['status', '--porcelain'])
  const head = git(['rev-parse', 'HEAD'])
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'])
  let remoteHead = ''
  try {
    // ls-remote asks origin directly, so a stale local remote-tracking ref cannot pass the guard.
    remoteHead = git(['ls-remote', 'origin', `refs/heads/${expectedBranch}`], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
      .split(/\s+/)[0] ?? ''
  } catch {
    remoteHead = ''
  }
  return { status, head, branch, remoteHead }
}
