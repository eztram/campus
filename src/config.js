const DEFAULT_API_URL = 'https://api.eztram.co/elo/v1'

export const API_URL = (
  import.meta.env.VITE_ELO_API_URL || DEFAULT_API_URL
).replace(/\/$/, '')
