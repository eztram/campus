const formatters = new Map()

function formatterFor(currency, digits) {
  const key = `${currency}:${digits}`
  if (!formatters.has(key)) {
    let formatter
    try {
      formatter = new Intl.NumberFormat('es-DO', {
        style: 'currency',
        currency,
        currencyDisplay: 'symbol',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    } catch {
      formatter = new Intl.NumberFormat('es-DO', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    }
    formatters.set(key, formatter)
  }
  return formatters.get(key)
}

/** Formats integer cents. Whole amounts drop the decimals: 150000 → RD$1,500. */
export function formatCents(cents, currency) {
  const value = Number.isSafeInteger(cents) ? cents : 0
  const digits = value % 100 === 0 ? 0 : 2
  return formatterFor(String(currency).toUpperCase(), digits).format(value / 100).replace(/\s/g, '')
}

/** Parses user input such as `20`, `20.5` or `20,50` into integer cents. */
export function parseCents(input) {
  const match = String(input ?? '').trim().replace(',', '.').match(/^(\d{1,13})(?:\.(\d{1,2}))?$/)
  if (!match) return null
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}

/** Serializes cents to the decimal string the API expects: 2050 → "20.50". */
export function centsToAmount(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new TypeError('invalid_cents')
  const whole = Math.trunc(cents / 100)
  const rest = cents % 100
  return rest ? `${whole}.${String(rest).padStart(2, '0')}` : String(whole)
}
