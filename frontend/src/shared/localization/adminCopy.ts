import { useLanguage } from './language'
import { adminText } from './adminTranslations'

function english(key: string | number | null, ...values: unknown[]) {
  return adminText('en', String(key ?? ''), ...values)
}

function turkish(key: string | number | null, ...values: unknown[]) {
  return adminText('tr', String(key ?? ''), ...values)
}

export function useAdminCopy() {
  return useLanguage().language === 'tr' ? turkish : english
}
