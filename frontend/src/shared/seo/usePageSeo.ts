import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getCanonicalUrl, getSeoPage, seoConfig } from './config'
import { turkishPreviewEnabled } from '../localization/turkishPreview'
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

export function usePageSeo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const page = getSeoPage(pathname, turkishPreviewEnabled())
    const canonical = getCanonicalUrl(pathname)
    const localized = matchLocalizedRoute(pathname, turkishPreviewEnabled())
    const currentPath = pathname.replace(/\/$/, '') || '/'
    for (const script of prerenderedSchemas) {
      if (script.dataset.prerenderPath === currentPath) {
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
    setMeta('og:locale', localized?.language === 'de' ? 'de_DE' : localized?.language === 'ru' ? 'ru_RU' : localized?.language === 'tr' ? 'tr_TR' : seoConfig.defaultLocale, 'property')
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
    if (localized && canonical) {
      for (const { language, path } of routeAlternates(localized.slug)) {
        const alternate = document.createElement('link')
        alternate.rel = 'alternate'
        alternate.hreflang = language
        alternate.href = seoConfig.siteUrl + path
        document.head.appendChild(alternate)
      }
    }
    return () => prerenderedSchemas.forEach(script => script.remove())
  }, [pathname])
}
