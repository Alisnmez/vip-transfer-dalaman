import { lithuanianGuides, lithuanianGuideUi } from '../../content/guides/lithuanianGuides'
import { Link } from 'react-router-dom'
import { useEffect } from 'react'
import { turkishGuideDate, turkishGuides, turkishGuideSources, turkishGuideUi } from '../../content/guides/turkishGuides'
import { travelGuides } from '../../content/guides'
import { PublicNavbar } from './PublicNavbar'
import { useLanguage } from '../../shared/localization/language'

type Guide = (typeof travelGuides)[number]

export function TravelGuidePage({ guide }: { guide: Guide }) {
  const { language } = useLanguage()
  const tr = language === 'tr'
  const lt = language === 'lt'
  const guideUi = lt ? lithuanianGuideUi : turkishGuideUi
  const article = language === 'lt' ? lithuanianGuides[guide.path] : language === 'tr' ? turkishGuides[guide.path] : 'translations' in guide ? guide.translations[language] : guide
  useEffect(() => {
    document.title = `${article.title} | DalamanWay`
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (description) description.content = article.description
  }, [article])
  return (
    <>
      <PublicNavbar />
      <main className="bg-background">
        <article className="mx-auto max-w-4xl px-gutter pb-12 pt-32 sm:pb-16">
          <nav aria-label={tr || lt ? guideUi.breadcrumb : "Breadcrumb"} className="mb-6 text-sm text-on-surface-variant">
            <Link className="underline" to={tr ? '/tr' : '/'}>{tr || lt ? guideUi.home : "Home"}</Link> <span aria-hidden="true">/</span>{' '}
            <Link className="underline" to={tr ? '/tr/guides' : '/guides'}>{tr || lt ? guideUi.guides : "Travel Guides"}</Link> <span aria-hidden="true">/</span> {guide.destination}
          </nav>
          <header className="mb-10">
            <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-secondary">{article.category}</p>
            <h1 className="mb-5 break-words text-3xl font-bold leading-tight text-on-surface sm:text-5xl">{article.title}</h1>
            <p className="text-lg leading-8 text-on-surface-variant">{article.intro}</p>
            <p className="mt-4 text-sm text-on-surface-variant">{tr || lt ? guideUi.updated : "Updated:"} {tr ? turkishGuideDate(guide.reviewed) : guide.reviewed} · {tr || lt ? guideUi.checkLocal : "Check current opening information and local notices before visiting."}</p>
          </header>

          <div className="space-y-10 text-on-surface">
            {article.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="mb-4 text-2xl font-bold">{section.heading}</h2>
                {'paragraphs' in section && section.paragraphs?.map((paragraph) => <p className="mb-4 leading-7 text-on-surface-variant" key={paragraph}>{paragraph}</p>)}
                {'bullets' in section && section.bullets && <ul className="list-disc space-y-3 pl-6 leading-7 text-on-surface-variant">{section.bullets.map((item) => <li key={item}>{item}</li>)}</ul>}
                {'faqs' in section && section.faqs && <div className="space-y-5">{section.faqs.map((faq) => <div key={faq.question}><h3 className="mb-2 text-lg font-semibold">{faq.question}</h3><p className="leading-7 text-on-surface-variant">{faq.answer}</p></div>)}</div>}
              </section>
            ))}
          </div>

          <aside className="my-12 rounded-2xl bg-primary p-7 text-white sm:p-9">
            <h2 className="mb-3 text-2xl font-bold">{tr || lt ? `${guideUi.moreTime} ${guide.destination}` : `Make more time for your ${guide.destination} plans`}</h2>
            <p className="mb-6 leading-7 text-white/80">{tr || lt ? guideUi.moreTimeIntro : "Arrange a private Dalaman Airport pickup and plan your first day around the places you want to see."}</p>
            <div className="flex flex-wrap gap-4">
              <Link className="rounded-lg bg-secondary px-5 py-3 font-bold text-on-secondary" to={tr ? `/tr/routes/${guide.destinationSlug}` : `/routes/${guide.destinationSlug}`}>{tr || lt ? `${guideUi.privateTransfer} ${guide.transferDestination}` : `View private transfers to ${guide.transferDestination}`}</Link>
              <Link className="rounded-lg border border-white/50 px-5 py-3 font-bold text-white" to={`${tr ? '/tr' : ''}/booking?destination=${encodeURIComponent(guide.transferDestination)}`}>{tr || lt ? guideUi.pickup : "Plan your pickup"}</Link>
            </div>
          </aside>

          <section className="border-t border-outline pt-8">
            <h2 className="mb-4 text-xl font-bold">{tr || lt ? guideUi.furtherReading : "Further reading"}</h2>
            <ul className="list-disc space-y-2 pl-6 text-on-surface-variant">
              {guide.sources.map((source) => <li key={source.url}><a className="underline underline-offset-2" href={tr && source.url.startsWith('/guides/') ? `/tr${source.url}` : source.url} target="_blank" rel="noopener noreferrer">{tr ? turkishGuideSources[source.label] : source.label}</a></li>)}
            </ul>
          </section>

          <nav aria-label={tr || lt ? guideUi.related : "Related pages"} className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-outline pt-6 text-sm font-semibold">
            <Link className="text-secondary underline" to={tr ? '/tr/guides' : '/guides'}>{tr || lt ? guideUi.allGuides : "Explore all travel guides"}</Link>
            <Link className="text-secondary underline" to={tr ? `/tr/routes/${guide.destinationSlug}` : `/routes/${guide.destinationSlug}`}>{guide.transferDestination} {tr || lt ? guideUi.transferDetails : "transfer details"}</Link>
            <Link className="text-secondary underline" to={tr ? '/tr/vehicles' : '/vehicles'}>{tr || lt ? guideUi.compareVehicles : "Compare private vehicles"}</Link>
          </nav>
        </article>
      </main>
    </>
  )
}
