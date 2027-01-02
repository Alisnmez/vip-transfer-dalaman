import { Link } from 'react-router-dom'
import { supportEmail } from '../../features/booking/support'
import { about } from '../../features/info/about'
import { useLanguage } from '../../shared/localization/language'
import { turkishPath } from '../../shared/localization/turkishPreview'
import { brandProfiles } from '../../shared/seo/brandProfiles'
import { PublicNavbar } from './PublicNavbar'

export function AboutPage() {
  const { language } = useLanguage()
  const copy = about[language]
  const href = (path: string) => language === 'tr' ? turkishPath(path) : path

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <PublicNavbar />
      <main className="mx-auto max-w-6xl px-gutter pb-20 pt-32" lang={language}>
        <header className="max-w-3xl">
          <h1 className="mb-5 break-words font-display-lg text-3xl text-admin-primary sm:text-display-lg">{copy.heading}</h1>
          <p className="text-xl leading-8 text-on-surface-variant">{copy.intro}</p>
        </header>
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-3 lg:gap-16">
          <div className="min-w-0 divide-y divide-outline-variant border-y border-outline-variant lg:col-span-2">
            {copy.sections.map(([title, detail]) => (
              <section key={title} className="py-6">
                <h2 className="mb-2 text-xl font-bold text-admin-primary">{title}</h2>
                <p className="leading-7 text-on-surface-variant">{detail}</p>
              </section>
            ))}
            <div className="py-6">
              <Link className="inline-flex min-h-11 items-center rounded-lg bg-admin-primary px-6 py-3 font-semibold text-white" to={href('/routes')}>
                {copy.routes}
              </Link>
            </div>
          </div>
          <aside className="min-w-0 rounded-2xl bg-primary p-6 text-white">
            <h2 className="text-lg font-semibold"><Link className="underline underline-offset-4" to={href('/contact')}>{copy.contact}</Link></h2>
            <a className="mt-3 block break-all text-sm leading-6 text-white/90 hover:underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>
            <h2 className="mt-6 border-t border-white/25 pt-6 font-semibold">{copy.profiles}</h2>
            <ul className="mt-2">
              {brandProfiles.map(({ name, url }) => (
                <li key={name}>
                  <a className="flex min-h-11 items-center justify-between gap-3 hover:underline" href={url} rel="me noreferrer">
                    {name}<span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </main>
    </div>
  )
}
