import { createContext, useContext } from 'react'

export const languages = { en: 'English', de: 'Deutsch', ru: 'Русский', lt: "Lietuvių" } as const
export type Language = keyof typeof languages | 'tr'
export function languageOptions(): Record<Language, string> {
  return { ...languages, tr: 'Türkçe' }
}
export type LocalizedText = Record<Language, string>

export const languageStorageKey = 'dalamanway-language'

export function parseLanguage(value: string | null): Language {
  return value === 'lt' || value === 'de' || value === 'ru' || value === 'tr' ? value : 'en'
}

export const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void } | null>(null)

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('The public site requires a language provider.')
  return context
}
