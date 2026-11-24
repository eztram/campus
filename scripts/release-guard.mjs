#!/usr/bin/env node
// Fails unless the tree is clean and local HEAD == origin/<release branch>.
// Run before every release build: `npm run release:check`.
import { RELEASE_BRANCH, currentGitState, guardProblems } from './release-lib.mjs'

const state = currentGitState(RELEASE_BRANCH)
const problems = guardProblems({ ...state, expectedBranch: RELEASE_BRANCH })

if (problems.length) {
  console.error('Deploy bloqueado:')
  for (const problem of problems) console.error(`- ${problem}`)
  process.exit(1)
}

console.log(`OK: ${state.head} está publicado en origin/${RELEASE_BRANCH} y el working tree está limpio.`)
