/** Devises prises en charge. Ajouter une entrée ici suffit pour en proposer une nouvelle. */
export const CURRENCIES = {
  XAF: { label: 'Franc CFA (CEMAC)', symbol: 'FCFA', decimals: 0 },
  XOF: { label: 'Franc CFA (UEMOA)', symbol: 'FCFA', decimals: 0 },
  CDF: { label: 'Franc congolais', symbol: 'FC', decimals: 0 },
  USD: { label: 'Dollar américain', symbol: '$', decimals: 2 },
} as const

export type CurrencyCode = keyof typeof CURRENCIES

const numberFormatters = new Map<number, Intl.NumberFormat>()

function numberFormat(decimals: number) {
  let f = numberFormatters.get(decimals)
  if (!f) {
    f = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
    numberFormatters.set(decimals, f)
  }
  return f
}

export function formatMoney(amount: number, currency: CurrencyCode = 'XAF') {
  const c = CURRENCIES[currency]
  const value = numberFormat(c.decimals).format(amount)
  return currency === 'USD' ? `${c.symbol}${value}` : `${value} ${c.symbol}`
}

/** Version compacte pour les axes de graphique : 1,2 M, 350 k… */
export function formatCompact(amount: number) {
  if (Math.abs(amount) >= 1_000_000)
    return `${numberFormat(1).format(amount / 1_000_000)} M`
  if (Math.abs(amount) >= 1_000) return `${Math.round(amount / 1_000)} k`
  return numberFormat(0).format(amount)
}

export function formatNumber(n: number) {
  return numberFormat(0).format(n)
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Arrondi monétaire selon la devise (pas de centimes en FCFA). */
export function roundMoney(amount: number, currency: CurrencyCode = 'XAF') {
  const factor = 10 ** CURRENCIES[currency].decimals
  return Math.round(amount * factor) / factor
}
