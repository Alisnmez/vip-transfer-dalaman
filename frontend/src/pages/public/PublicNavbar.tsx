import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { campaignThemePreviewHref, testCampaignTheme } from '../../components/testCampaignTheme'

import { basePath, turkishPath } from '../../shared/localization/turkishPreview'
import { airportQuery, requestedAirport } from '../../features/booking/airportSelection'
import { languageOptions, parseLanguage, useLanguage } from '../../shared/localization/language'
import { publicNavItems } from './publicNavigation'
import { matchLocalizedRoute, routeLanguagePath } from '../../shared/localization/route-locales'

const navigationCopy = {
  en: { main: 'Main navigation', mobile: 'Mobile navigation', book: 'Book Now', open: 'Open menu', close: 'Close menu', language: 'Website language', explore: 'Explore' },
  de: { main: 'Hauptnavigation', mobile: 'Mobile Navigation', book: 'Jetzt buchen', open: 'Menü öffnen', close: 'Menü schließen', language: 'Sprache der Website', explore: 'Entdecken' },
  ru: { main: 'Главное меню', mobile: 'Мобильное меню', book: 'Забронировать', open: 'Открыть меню', close: 'Закрыть меню', language: 'Язык сайта', explore: 'Обзор' },
  tr: {
    main: "Ana gezinme menüsü",
    mobile: "Mobil gezinme menüsü",
    book: "Rezervasyon Yap",
    open: "Menüyü aç",
    close: "Menüyü kapat",
    language: "Site dili",
    explore: "Keşfet",
  }, lt: { main: "Pagrindinis meniu", mobile: "Mobilusis meniu", book: "Užsisakyti", open: "Atverti meniu", close: "Užverti meniu", language: "Svetainės kalba", explore: "Daugiau" },
}

export function PublicNavbar() {
  const { pathname } = useLocation()
  return <PublicNavbarContent key={pathname} />
}

function PublicNavbarContent() {
  const { language, setLanguage } = useLanguage()
  const { pathname, search, hash, state } = useLocation()
  const origin = requestedAirport(search)
  const bookingSearch = origin === 'invalid' ? '' : airportQuery(origin)
  const pagePath = (path: string) => language === 'tr' ? turkishPath(path)
    : language === 'de' && path === '/booking' ? '/de/booking' : path
  const preview = testCampaignTheme(typeof window === 'undefined' ? '' : window.location.hostname, pathname, search)
  const navigate = useNavigate()
  const localized = matchLocalizedRoute(pathname)
  const copy = navigationCopy[language]
  const [menuOpen, setMenuOpen] = useState(false)
  const [exploreOpen, setExploreOpen] = useState(false)
  const exploreRef = useRef<HTMLDivElement>(null)
  const mainItems = publicNavItems.filter(item => ['/', '/routes', '/vehicles'].includes(item.to))
  const manageItem = publicNavItems.find(item => item.to === '/booking/lookup')
  const exploreItems = publicNavItems.filter(item => ['/services', '/guides', '/faq', '/reviews', '/contact', '/partners'].includes(item.to))

  useEffect(() => {
    if (!exploreOpen) return
    const onPointer = (event: PointerEvent) => {
      if (exploreRef.current && !exploreRef.current.contains(event.target as Node)) setExploreOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExploreOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [exploreOpen])

  return (
    <header className="fixed left-0 top-0 z-50 h-20 w-full border-b border-outline-variant bg-white shadow-sm">
      <div className="mx-auto flex h-full max-w-container-max items-center justify-between gap-3 px-4 sm:px-gutter lg:px-4 xl:px-gutter">
        <Link className="min-w-0 text-lg font-bold leading-tight tracking-tight text-admin-primary sm:text-2xl" onClick={() => setMenuOpen(false)} to={campaignThemePreviewHref(pagePath('/'), preview)}>
          <img src="/dalamanway-logo.svg?v=dw-307c59f2" alt={language === 'tr' ? 'DalamanWay — Özel Havalimanı Transferleri' : 'DalamanWay — Private Airport Transfers'} className="h-10 w-auto max-w-full object-contain sm:h-12 sm:max-w-[240px] lg:max-w-[160px] xl:max-w-[240px]" />
        </Link>

        <nav aria-label={copy.main} className="hidden min-w-0 items-center justify-center gap-2 lg:flex xl:gap-3 2xl:gap-5">
          {mainItems.map((item) => (
            <NavLink
              className={({ isActive }) =>
                `relative whitespace-nowrap text-sm font-semibold transition-colors after:absolute after:left-0 after:top-[calc(100%+8px)] after:h-0.5 after:w-full after:rounded-full after:transition-opacity ${
                  isActive
                    ? 'text-admin-primary after:bg-secondary after:opacity-100'
                    : 'text-on-surface-variant hover:text-admin-primary after:bg-secondary after:opacity-0'
                }`
              }
              end={item.to === '/'}
              key={item.to}
              to={campaignThemePreviewHref(pagePath(item.to), preview)}
            >
              {item.translations[language]}
            </NavLink>
          ))}
          <div className="relative" ref={exploreRef}>
            <button type="button" aria-expanded={exploreOpen} aria-controls="explore-navigation" onClick={() => { setMenuOpen(false); setExploreOpen(open => !open) }} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-on-surface-variant hover:text-admin-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-primary">
              {copy.explore}
              <svg aria-hidden="true" className={`h-4 w-4 shrink-0 ${exploreOpen ? 'rotate-180' : ''}`} viewBox="0 0 16 16" fill="none">
                <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {exploreOpen && (
              <div id="explore-navigation" className="absolute left-0 top-full mt-4 max-h-[calc(100dvh-6rem)] w-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-xl">
                {exploreItems.map(item => (
                  <NavLink key={item.to} to={campaignThemePreviewHref(pagePath(item.to), preview)} onClick={() => setExploreOpen(false)} className={({ isActive }) => 'block rounded-md px-3 py-2 text-sm font-semibold ' + (isActive ? 'bg-slate-100 text-admin-primary' : 'text-slate-700 hover:bg-slate-50')}>
                    {item.translations[language]}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
          {manageItem && <NavLink to={pagePath(manageItem.to)} className={({ isActive }) => 'whitespace-nowrap text-sm font-semibold ' + (isActive ? 'text-admin-primary' : 'text-on-surface-variant hover:text-admin-primary')}>{manageItem.translations[language]}</NavLink>}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <Link className="hidden shrink-0 rounded-lg bg-admin-primary px-4 py-3 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90 sm:inline-flex" to={pagePath('/booking') + bookingSearch}>
            {copy.book}
          </Link>
          <div className="relative shrink-0">
            <select
              aria-label={copy.language}
              className="h-11 w-28 appearance-none rounded-lg border border-slate-200 bg-white bg-none pl-3 pr-9 text-sm font-semibold text-admin-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-primary"
              value={language}
              onChange={event => {
                const next = parseLanguage(event.target.value)
                setLanguage(next)
                const target = localized ? routeLanguagePath(localized.slug, next)
                  : /^\/booking\/(passenger|confirmation)$/.test(pathname) ? pathname
                  : /^\/(?:(?:de|tr)\/)?booking\/?$/.test(pathname)
                    ? (next === 'de' || next === 'tr' ? '/' + next + '/booking' : '/booking')
                    : next === 'tr' ? turkishPath(pathname) : basePath(pathname)
                if (target !== pathname) void navigate({ pathname: target, search, hash }, { replace: true, state })
              }}
            >
              {Object.entries(languageOptions()).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
            </select>
            <svg aria-hidden="true" data-language-chevron className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-admin-primary" viewBox="0 0 16 16" fill="none">
              <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <button
            aria-controls="mobile-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? copy.close : copy.open}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-admin-primary hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-primary lg:hidden"
            onClick={() => { setExploreOpen(false); setMenuOpen(open => !open) }}
            type="button"
          >
            <span translate="no" aria-hidden="true" className="material-symbols-outlined">{menuOpen ? 'close' : 'menu'}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label={copy.mobile} className="absolute left-0 right-0 top-full max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-slate-200 bg-white px-4 pb-5 pt-3 shadow-xl lg:hidden" id="mobile-navigation">
          <div className="mx-auto flex max-w-container-max flex-col gap-1">
            {publicNavItems.map((item) => (
              <NavLink
                className={({ isActive }) => `rounded-lg px-4 py-3 text-base font-semibold ${isActive ? 'bg-slate-100 text-admin-primary' : 'text-slate-700 hover:bg-slate-50'}`}
                end={item.to === '/'}
                key={item.to}
                onClick={() => setMenuOpen(false)}
                to={campaignThemePreviewHref(pagePath(item.to), preview)}
              >
                {item.translations[language]}
              </NavLink>
            ))}
            <Link className="mt-3 rounded-lg bg-admin-primary px-5 py-3 text-center font-semibold text-white" onClick={() => setMenuOpen(false)} to={pagePath('/booking') + bookingSearch}>
              {copy.book}
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}
