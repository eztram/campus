const PRODUCTION_API_URL = 'https://api.eztram.co/elo/v1'
const DEFAULT_API_URL = import.meta.env.MODE === 'development'
  ? '/elo-api'
  : PRODUCTION_API_URL

export const API_URL = (
  import.meta.env.VITE_ELO_API_URL || DEFAULT_API_URL
).replace(/\/$/, '')

const DEFAULT_ACADEMIC_API_URL = import.meta.env.MODE === 'development'
  ? '/elo-api/public'
  : '/api/academic'

export const ACADEMIC_API_URL = (
  import.meta.env.VITE_ELO_ACADEMIC_API_URL || DEFAULT_ACADEMIC_API_URL
).replace(/\/$/, '')
