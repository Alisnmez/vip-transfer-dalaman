import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getCanonicalUrl, getSeoPage, seoConfig } from './config'
import { turkishPath } from '../localization/turkishPreview'
import { pageAlternates, turkishPage } from '../localization/turkishPages'
import { matchLocalizedRoute, routeAlternates } from '../localization/route-locales'

// Marked scripts belong to the initial document. Keep their nodes so Back can
// restore them without leaving the initial page's schema on a different route.
const prerenderedSchemas = typeof document === 'undefined'
  ? []
  : Array.from(document.head.querySelectorAll<HTMLScriptElement>('script[data-prerender-path]'))

function setMeta(name: string, content: string, attribute: 'name' | 'property' = 'name') {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, name)
    document.head.appendChild(element)
  }
  element.content = content
}

export function usePageSeo(language?: string) {
  const { pathname, search } = useLocation()
  const origins = new URLSearchParams(search).getAll('origin')
  const regional = /^\/(?:(?:de|ru|tr)\/)?(?:routes|booking)(?:\/|$)/i.test(pathname) && origins.length > 0 &&
    (origins.length !== 1 || !['DLM', 'DALAMAN AIRPORT'].includes(origins[0].trim().toUpperCase()))

  useEffect(() => {
    const currentPath = (language === 'tr' && turkishPage(pathname) ? turkishPath(pathname) : pathname).replace(/\/$/, '') || '/'
    const page = getSeoPage(currentPath)
    const canonical = regional ? null : getCanonicalUrl(currentPath)
    const localized = matchLocalizedRoute(currentPath)
    for (const script of prerenderedSchemas) {
      if (!regional && script.dataset.prerenderPath === currentPath) {
        if (!script.isConnected) document.head.appendChild(script)
      } else {
        script.remove()
      }
    }
    document.title = page.title
    setMeta('description', page.description)
    // The preview environment must never accidentally become indexed.
    setMeta('robots', canonical && page.indexable !== false ? 'index,follow' : 'noindex,nofollow')
    setMeta('og:title', page.title, 'property')
    setMeta('og:description', page.description, 'property')
    setMeta('og:type', page.openGraphType ?? 'website', 'property')
    setMeta('og:locale', localized?.language === 'de' || currentPath === '/de/booking' ? 'de_DE' : localized?.language === 'ru' ? 'ru_RU' : language === 'tr' ? 'tr_TR' : seoConfig.defaultLocale, 'property')
    setMeta('og:site_name', seoConfig.brandName, 'property')

    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (canonical && page.indexable !== false) {
      if (!link) {
        link = document.createElement('link')
        link.rel = 'canonical'
        document.head.appendChild(link)
      }
      link.href = canonical
      setMeta('og:url', canonical, 'property')
    } else {
      link?.remove()
      document.head.querySelector('meta[property="og:url"]')?.remove()
    }
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(link => link.remove())
    if (canonical && page.indexable !== false) {
      for (const { language, path } of (localized ? routeAlternates(localized.slug) : pageAlternates(currentPath))) {
        const alternate = document.createElement('link')
        alternate.rel = 'alternate'
        alternate.hreflang = language
        alternate.href = seoConfig.siteUrl + path
        document.head.appendChild(alternate)
      }
    }
    return () => prerenderedSchemas.forEach(script => script.remove())
  }, [pathname, language, regional])
}
