export function formatMoney(value) {
  const amount = Number(value)
  const safeAmount = Number.isFinite(amount) ? amount : 0
  return `RD$ ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(safeAmount)}`
}

export function formatExpenseDate(value) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const date = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12))
    : new Date(value)
  if (Number.isNaN(date.getTime())) return value ?? ''
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: match ? 'UTC' : 'America/Santo_Domingo',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function receiptHref(receipt) {
  const value = typeof receipt === 'string'
    ? receipt
    : receipt?.public_path ?? receipt?.url
  if (typeof value !== 'string' || !value) return null
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return value
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

export function fundSourceName(fundSource) {
  if (typeof fundSource === 'string' && fundSource.trim()) return fundSource
  if (typeof fundSource?.name === 'string' && fundSource.name.trim()) return fundSource.name
  return 'No especificado'
}

export function expenseData(value) {
  return {
    summary: value?.summary ?? {},
    sources: Array.isArray(value?.sources) ? value.sources : [],
    expenses: Array.isArray(value?.expenses) ? value.expenses : [],
  }
}
