import { formatCurrency } from '../features/booking/formatters'
import { useLanguage } from '../shared/localization/language'

export type PriceDisplayProps = {
  amount: number
  original?: number | null
  saving?: number | null
  currency?: 'GBP' | 'EUR'
  className?: string
  compact?: boolean
  savingsOnly?: boolean
}

const priceCopy = {
  en: { original: 'Normal tariff', current: 'Current price', saving: 'You save', missing: 'Unavailable' },
  de: { original: 'Regulärer Tarif', current: 'Aktueller Preis', saving: 'Sie sparen', missing: 'Nicht verfügbar' },
  ru: { original: 'Обычный тариф', current: 'Текущая цена', saving: 'Вы экономите', missing: 'Недоступно' },
  tr: { original: 'Normal tarife', current: 'Güncel fiyat', saving: 'Tasarrufunuz', missing: 'Mevcut değil' }, lt: { original: "Įprasta kaina", current: "Dabartinė kaina", saving: "Sutaupote", missing: "Nėra" },
}

/** Presentation only: final fares and any comparison/saving must come from the server. */
export function PriceDisplay({ amount, original, saving, currency = 'GBP', className = '', compact = false, savingsOnly = false }: PriceDisplayProps) {
  const { language } = useLanguage()
  const copy = priceCopy[language]
  if (!Number.isFinite(amount) || amount < 0) return <span className={className}>{copy.missing}</span>
  const hasSaving = typeof original === 'number' && Number.isFinite(original) && original > 0 && original > amount
    && typeof saving === 'number' && Number.isFinite(saving) && saving > 0

  if (savingsOnly && !hasSaving) return null
  return (
    <span className={`inline-flex ${savingsOnly ? 'flex-wrap items-center gap-x-3' : 'flex-col'} gap-y-1 align-middle tabular-nums ${className}`}>
      {hasSaving && <span className="text-xs font-normal text-slate-500">
        <span>{copy.original}: </span><s>{formatCurrency(original, currency, language)}</s>
      </span>}
      {!savingsOnly && <span className={`font-bold leading-tight text-admin-primary ${compact ? 'text-lg' : 'text-2xl sm:text-3xl'}`}>
        <span className="sr-only">{copy.current}: </span>{formatCurrency(amount, currency, language)}
      </span>}
      {hasSaving && <span className="text-xs font-semibold leading-snug text-secondary">
        {copy.saving} {formatCurrency(saving, currency, language)}
      </span>}
    </span>
  )
}
