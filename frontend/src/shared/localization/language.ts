import { createContext, useContext } from 'react'
import { turkishPreviewEnabled } from './turkishPreview.ts'

export const languages = { en: 'English', de: 'Deutsch', ru: 'Русский' } as const
export type Language = keyof typeof languages | 'tr'
export function languageOptions(): Partial<Record<Language, string>> {
  return turkishPreviewEnabled() ? { ...languages, tr: 'Türkçe' } : languages
}
export type LocalizedText = Record<Language, string>

export const languageStorageKey = 'dalamanway-language'

export function parseLanguage(value: string | null): Language {
  return value === 'de' || value === 'ru' || (value === 'tr' && turkishPreviewEnabled()) ? value : 'en'
}

export const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void } | null>(null)

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('The public site requires a language provider.')
  return context
}
