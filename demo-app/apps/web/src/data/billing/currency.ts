// ISO-4217 minor-unit precision helpers, mirroring platform/pkg/currency/minor_unit.go.
// Never hardcode `/ 100` or `* 100` across currencies: zero-decimal currencies
// (JPY, KRW, ...) use factor 1, and three-decimal currencies (BHD, KWD, ...) use 1000.

const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
])

const THREE_DECIMAL_CURRENCIES = new Set([
  'BHD',
  'IQD',
  'JOD',
  'KWD',
  'LYD',
  'OMR',
  'TND',
])

/**
 * ISO-4217 standard fraction digits for a currency code (0, 2, or 3).
 * When an explicit `decimalPlaces` override from the server is valid (0..4), it wins.
 */
export function currencyMinorUnitDigits(currencyCode?: string, decimalPlaces?: number): number {
  if (
    typeof decimalPlaces === 'number'
    && Number.isInteger(decimalPlaces)
    && decimalPlaces >= 0
    && decimalPlaces <= 4
  ) {
    return decimalPlaces
  }
  const normalized = (currencyCode ?? '').trim().toUpperCase()
  if (!normalized) return 2
  if (ZERO_DECIMAL_CURRENCIES.has(normalized)) return 0
  if (THREE_DECIMAL_CURRENCIES.has(normalized)) return 3
  try {
    const resolved = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: normalized,
    }).resolvedOptions()
    if (typeof resolved.maximumFractionDigits === 'number') {
      return resolved.maximumFractionDigits
    }
  } catch {
    // Unknown code falls back to 2 decimals for display resilience.
  }
  return 2
}

/** Minor units per 1 major unit (1, 100, or 1000). */
export function currencyMinorUnitFactor(currencyCode?: string, decimalPlaces?: number): number {
  const digits = currencyMinorUnitDigits(currencyCode, decimalPlaces)
  return 10 ** digits
}

/** Convert minor units (int64 wire value) into major-unit float for Intl formatting. */
export function minorToMajorAmount(
  minorUnits: string | number | undefined,
  currencyCode?: string,
  decimalPlaces?: number,
): number {
  const parsed = Number(minorUnits ?? 0)
  if (!Number.isFinite(parsed)) return 0
  return parsed / currencyMinorUnitFactor(currencyCode, decimalPlaces)
}

/** Convert major-unit numeric input into integer minor units for the given currency. */
export function majorToMinorUnits(
  majorAmount: number,
  currencyCode?: string,
  decimalPlaces?: number,
): number {
  if (!Number.isFinite(majorAmount)) return 0
  return Math.round(majorAmount * currencyMinorUnitFactor(currencyCode, decimalPlaces))
}

/** Validate and normalize an external URL, strictly enforcing `https:` protocol. */
export function strictHttpsUrl(rawUrl: string | undefined | null): string | null {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : ''
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null
    return parsed.href
  } catch {
    return null
  }
}
