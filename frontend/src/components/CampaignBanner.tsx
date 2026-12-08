/* eslint-disable react-refresh/only-export-components -- Admin preview and scoped tests share the banner's pure helpers. */
import { useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { CSSProperties } from 'react'
import { request } from '../features/booking/api'
import type { BannerTemplate, CampaignBannerSettings } from '../features/booking/partnerAdminApi'
import { londonCampaignEndDate } from '../features/booking/londonTime'
import { parseLanguage, useLanguage } from '../shared/localization/language'
import type { Language } from '../shared/localization/language'
import { formatCurrency } from '../features/booking/formatters'
import { campaignPricingChangeEvent } from '../features/booking/useTransferPrices'

export type BannerCampaign = CampaignBannerSettings & {
  id: number; name?: string; type: 'PERCENTAGE' | 'FIXED'; value: number;
  restricted: boolean; startsAt?: string | null; endsAt: string | null;
  active?: boolean; dateBasis?: 'BOOKING' | 'TRAVEL'
}
export const bannerPalettes: Record<BannerTemplate, { background: string; text: string; label: string }> = {
  MINIMAL: { background: '#F5F7F8', text: '#19343B', label: 'Minimal · clean & understated' },
  LUXURY: { background: '#17262D', text: '#F5DCAC', label: 'Luxury · midnight & gold' },
  SEASONAL: { background: '#174B45', text: '#FFF5DE', label: 'Seasonal · warm & botanical' },
  MODERN: { background: '#293B86', text: '#FFFFFF', label: 'Modern · bold & geometric' },
  NEW_YEAR: { background: '#112042', text: '#F9E7BF', label: 'New Year Midnight' },
  VALENTINE: { background: '#742D47', text: '#FFF1E8', label: 'Valentine’s Day' },
  SPRING: { background: '#DDEEDB', text: '#204331', label: 'Spring Awakening' },
  EASTER: { background: '#EAE1F4', text: '#453450', label: 'Easter Holiday' },
  EARLY_SUMMER: { background: '#FFE7AD', text: '#513A22', label: 'Early Summer' },
  MED_TRAVEL: { background: '#13657A', text: '#F6FCFB', label: 'Mediterranean Travel' },
  PEAK_SUMMER: { background: '#F9CE77', text: '#443123', label: 'Peak Summer' },
  LUX_HOLIDAY: { background: '#25383D', text: '#F5DEAD', label: 'Luxury Holiday' },
  LATE_SUMMER: { background: '#F6D4BB', text: '#543628', label: 'Late Summer' },
  AUTUMN: { background: '#743F2F', text: '#FFF2D8', label: 'Autumn Travel' },
  HALLOWEEN: { background: '#322539', text: '#FFE2A4', label: 'Halloween' },
  BLACK_FRIDAY: { background: '#1C1C20', text: '#F9DDA6', label: 'Black Friday' },
  WINTER: { background: '#DCECF4', text: '#203D51', label: 'Winter Travel' },
  XMAS_CLASSIC: { background: '#852B35', text: '#FFF0D3', label: 'Christmas Classic' },
  XMAS_PREMIUM: { background: '#153D38', text: '#F0D8A5', label: 'Christmas Premium' },
  EARLY_BOOKING: { background: '#EEE3C9', text: '#403F32', label: 'Early Booking' },
  LAST_MINUTE: { background: '#253B69', text: '#EFF4FF', label: 'Last Minute' },
  CLEAN_TRAVEL: { background: '#F2F5F4', text: '#244247', label: 'Clean Minimal Travel' },
  GOLD_LINE: { background: '#202C35', text: '#F1D7A2', label: 'Luxury Gold Line' },
  MED_BREEZE: { background: '#D5EEEA', text: '#164C51', label: 'Mediterranean Breeze' },
  SOFT_NEUTRAL: { background: '#EDE8E1', text: '#463F3C', label: 'Soft Neutral Elegant' },
  AIRPORT_MOTION: { background: '#DCE6EE', text: '#273F54', label: 'Airport Motion' },
}
export function bannerPattern(template: BannerTemplate) {
  return ['MINIMAL', 'LUXURY', 'SEASONAL', 'MODERN'].includes(template) ? undefined : `url("/campaign-patterns/${template.toLowerCase()}.svg")`
}
export function bannerTemplate(value: unknown): BannerTemplate {
  return typeof value === 'string' && Object.hasOwn(bannerPalettes, value) ? value as BannerTemplate : 'MINIMAL'
}
export function validBannerColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}
export function bannerAppearance(settings: CampaignBannerSettings) {
  const template = bannerTemplate(settings.bannerTemplate)
  const palette = bannerPalettes[template]
  return {
    template,
    background: validBannerColor(settings.bannerBackground) ? settings.bannerBackground : palette.background,
    text: validBannerColor(settings.bannerTextColor) ? settings.bannerTextColor : palette.text,
    speed: Number.isInteger(settings.bannerSpeed) && settings.bannerSpeed! >= 8 && settings.bannerSpeed! <= 120 ? settings.bannerSpeed! : 24,
  }
}
export function campaignBannerActive(campaign: BannerCampaign, now: number) {
  if (campaign.bannerEnabled !== true || campaign.active === false || campaign.dateBasis === 'TRAVEL' || !Number.isFinite(campaign.value) || campaign.value <= 0) return false
  const start = campaign.startsAt == null ? -Infinity : Date.parse(campaign.startsAt)
  const end = campaign.endsAt == null ? Infinity : Date.parse(campaign.endsAt)
  return start <= now && now < end
}
export function campaignBannerDiscount(campaign: BannerCampaign, language: Language) {
  const locale = language === 'de' ? 'de-DE' : language === 'ru' ? 'ru-RU' : 'en-GB'
  const value = Number.isFinite(campaign.value) ? campaign.value : 0
  return campaign.type === 'PERCENTAGE'
    ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)}%`
    : formatCurrency(value, 'GBP', language)
}
const themeTitles: Partial<Record<BannerTemplate, Record<Language, string>>> = {
  NEW_YEAR: { en: 'New Year getaways', de: 'Reisen zum Jahreswechsel', ru: 'Новогодние поездки' },
  VALENTINE: { en: 'Valentine’s escapes', de: 'Reisen zum Valentinstag', ru: 'Поездки ко Дню влюблённых' },
  SPRING: { en: 'Spring arrivals', de: 'Ankommen im Frühling', ru: 'Весенние поездки' },
  EASTER: { en: 'Easter breaks', de: 'Osterferien', ru: 'Пасхальные каникулы' },
  EARLY_SUMMER: { en: 'Start of summer', de: 'Zum Sommeranfang', ru: 'Начало лета' },
  MED_TRAVEL: { en: 'Discover the Turkish coast', de: 'Die türkische Küste entdecken', ru: 'Откройте для себя турецкое побережье' },
  PEAK_SUMMER: { en: 'Summer holidays', de: 'Sommerferien', ru: 'Летние каникулы' },
  LUX_HOLIDAY: { en: 'A leisurely arrival', de: 'Entspannt ankommen', ru: 'Отдых с первых минут' },
  LATE_SUMMER: { en: 'Late summer escapes', de: 'Spätsommerreisen', ru: 'Отдых в конце лета' },
  AUTUMN: { en: 'Autumn on the coast', de: 'Herbst an der Küste', ru: 'Осень на побережье' },
  HALLOWEEN: { en: 'Halloween getaways', de: 'Reisen zu Halloween', ru: 'Поездки на Хэллоуин' },
  BLACK_FRIDAY: { en: 'Black Friday transfers', de: 'Transfers zum Black Friday', ru: 'Трансферы в Чёрную пятницу' },
  WINTER: { en: 'Winter breaks', de: 'Winterurlaub', ru: 'Зимний отдых' },
  XMAS_CLASSIC: { en: 'Christmas getaways', de: 'Weihnachtsreisen', ru: 'Рождественские поездки' },
  XMAS_PREMIUM: { en: 'Festive arrivals', de: 'Ankommen zum Fest', ru: 'Праздничные встречи' },
  EARLY_BOOKING: { en: 'Plan your transfer ahead', de: 'Transfer frühzeitig planen', ru: 'Планируйте трансфер заранее' },
  LAST_MINUTE: { en: 'Last-minute escapes', de: 'Kurzentschlossen verreisen', ru: 'Поездки в последний момент' },
  CLEAN_TRAVEL: { en: 'Your Dalaman transfer', de: 'Ihr Dalaman-Transfer', ru: 'Ваш трансфер в Даламане' },
  GOLD_LINE: { en: 'Arrive in style', de: 'Stilvoll ankommen', ru: 'Приезжайте с комфортом' },
  MED_BREEZE: { en: 'Head for the coast', de: 'Auf ans Meer', ru: 'К морю' },
  SOFT_NEUTRAL: { en: 'A relaxed start', de: 'Ein entspannter Start', ru: 'Спокойное начало отдыха' },
  AIRPORT_MOTION: { en: 'From runway to resort', de: 'Vom Flughafen zum Urlaubsort', ru: 'Из аэропорта на курорт' },
}

// Calendar month selects the low-discount wording, not the campaign's active window.
const monthlyTitles: Record<Language, readonly string[]> = {
  en: ['New Year savings on Dalaman transfers', 'February savings on Dalaman transfers', 'Spring savings on Dalaman transfers', 'April savings on Dalaman transfers', 'May savings on Dalaman transfers', 'Early summer transfer savings', 'Summer savings on Dalaman transfers', 'August savings on Dalaman transfers', 'September savings on Dalaman transfers', 'Autumn savings on Dalaman transfers', 'November savings on Dalaman transfers', 'December savings on Dalaman transfers'],
  de: ['Zum Jahresstart beim Transfer sparen', 'Im Februar beim Transfer sparen', 'Frühlingsrabatt auf Transfers', 'April-Rabatt auf Transfers', 'Im Mai beim Transfer sparen', 'Zum Sommerstart beim Transfer sparen', 'Sommerrabatt auf Dalaman-Transfers', 'Im August beim Transfer sparen', 'September-Rabatt auf Transfers', 'Herbstrabatt auf Transfers', 'Im November beim Transfer sparen', 'Dezember-Rabatt auf Transfers'],
  ru: ['Новогодние скидки на трансферы', 'Февральские скидки на трансферы', 'Весенние скидки на трансферы', 'Апрельские скидки на трансферы', 'Майские скидки на трансферы', 'Скидки на трансферы к началу лета', 'Летние скидки на трансферы', 'Августовские скидки на трансферы', 'Сентябрьские скидки на трансферы', 'Осенние скидки на трансферы', 'Ноябрьские скидки на трансферы', 'Декабрьские скидки на трансферы'],
}
const copy = {
  en: { offer: 'Special offer', region: 'Current transfer offer', included: 'Already included in the fare', bookBy: 'Book by', ukTime: 'UK time', scope: 'Your own private transfer', payment: 'Pay your driver on the day', restricted: 'Selected transfers', fare: 'Check your fare', pause: 'Pause offer animation', resume: 'Resume offer animation', dateLead: 'Book by ', dateTail: ' to save' },
  de: { offer: 'Aktuelles Angebot', region: 'Aktuelles Transferangebot', included: 'Bereits im Fahrpreis enthalten', bookBy: 'Buchen bis', ukTime: 'UK-Zeit', scope: 'Ihr privater Transfer', payment: 'Am Fahrtag beim Fahrer zahlen', restricted: 'Ausgewählte Transfers', fare: 'Preis ansehen', pause: 'Angebotsanimation pausieren', resume: 'Angebotsanimation fortsetzen', dateLead: 'Bis ', dateTail: ' buchen und sparen' },
  ru: { offer: 'Спецпредложение', region: 'Текущее предложение на трансфер', included: 'Скидка уже включена в стоимость', bookBy: 'Бронируйте по', ukTime: 'время Великобритании', scope: 'Ваш индивидуальный трансфер', payment: 'Оплата водителю в день поездки', restricted: 'На некоторые трансферы', fare: 'Узнать цену', pause: 'Приостановить анимацию предложения', resume: 'Продолжить анимацию предложения', dateLead: 'Скидка на бронирования по ', dateTail: '' },
}
const ukMonth = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', month: 'numeric' })
const ukYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric' })
const ukTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function bannerContent(campaign: BannerCampaign, language: Language, now: number) {
  const labels = copy[language]
  const discount = campaignBannerDiscount(campaign, language)
  const name = campaign.name?.trim() || labels.offer
  const fullDate = londonCampaignEndDate(campaign.endsAt, language)
  const expiry = campaign.endsAt ? Date.parse(campaign.endsAt) : NaN
  const start = campaign.startsAt ? Date.parse(campaign.startsAt) : NaN
  const current = Number.isFinite(start) && start > now ? start : now
  const month = Number(ukMonth.format(current))
  const locale = language === 'de' ? 'de-DE' : language === 'ru' ? 'ru-RU' : 'en-GB'
  const date = fullDate && ukYear.format(expiry - 1) === ukYear.format(current)
    ? new Intl.DateTimeFormat(locale, { timeZone: 'Europe/London', day: 'numeric', month: 'long' }).format(expiry - 1)
    : fullDate
  const values: Record<string, string> = { name, discount, endDate: fullDate }
  const custom = campaign.bannerMessage?.[language]?.trim()?.replace(/\{(name|discount|endDate)\}/g, (_, key: string) => values[key])
  const theme = themeTitles[bannerTemplate(campaign.bannerTemplate)]?.[language] || name
  const small = campaign.type === 'PERCENTAGE' && campaign.value === 5
  const exact = {
    en: `${discount} off ${campaign.restricted ? 'selected transfers' : 'transfers'}`,
    de: `${discount} Rabatt auf ${campaign.restricted ? 'ausgewählte Transfers' : 'Transfers'}`,
    ru: `Скидка ${discount} на ${campaign.restricted ? 'некоторые трансферы' : 'трансферы'}`,
  }[language]
  const dateLead = small && month === 12 && !!date && !custom
  const headline = small ? custom || monthlyTitles[language][month - 1] : exact
  const scope = campaign.restricted ? labels.restricted : labels.scope
  const time = fullDate ? ukTime.format(expiry) : ''
  const timeLabel = time && time !== '00:00' ? `${time} ${labels.ukTime}` : ''
  const included = campaign.priceIncludesDiscount ? labels.included : ''
  const actualDeadline = fullDate ? [`${labels.bookBy} ${fullDate}`, timeLabel].filter(Boolean).join(' · ') : ''
  return { title: custom || theme, custom, headline, dateLead, date, timeLabel, included, actualDeadline, small, scope }
}

export function campaignBannerMessage(campaign: BannerCampaign, language: Language, now = Date.now()) {
  const { title, headline, dateLead, date, included, actualDeadline, scope } = bannerContent(campaign, language, now)
  const labels = copy[language]
  const main = dateLead ? labels.dateLead + date + labels.dateTail : headline
  return [...new Set([title, main, scope, included, actualDeadline].filter(Boolean))].join(' · ')
}

const bannerCss = `
@keyframes dw-message-slide {
 0%,28% { transform:translateX(0); }
 33.333%,61.333% { transform:translateX(-100%); }
 66.667%,94.667% { transform:translateX(-200%); }
 100% { transform:translateX(-300%); }
}
@keyframes dw-pattern-drift { to { background-position:-176px center; } }
.dw-campaign { position:relative; isolation:isolate; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; box-sizing:border-box; min-height:70px; padding-inline:12px; background:var(--banner-bg); color:var(--banner-text); border-block:1px solid color-mix(in srgb,currentColor 15%,transparent); }
.dw-campaign-art { position:absolute; inset:0; z-index:-1; pointer-events:none; background-image:var(--banner-pattern); background-repeat:repeat; background-position:0 center; background-size:176px auto; opacity:.24; }
.dw-campaign-main { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:4px 16px; min-width:0; min-height:44px; width:100%; max-width:1040px; margin-inline:auto; padding-block:5px; text-align:center; color:inherit; }
a.dw-campaign-main,.dw-campaign-cta,.dw-campaign-toggle { scroll-margin-block-start:5rem; }
a.dw-campaign-main:focus-visible,.dw-campaign-toggle:focus-visible { outline:2px solid currentColor; outline-offset:1px; border-radius:4px; }
.dw-campaign-viewport { display:block; min-width:0; overflow:hidden; }
.dw-campaign-track { display:flex; width:100%; align-items:center; }
.dw-campaign-slide { box-sizing:border-box; flex:0 0 100%; min-width:0; display:grid; place-items:center; text-align:center; }
.dw-campaign-slide-text { font-size:21px; font-weight:700; line-height:1.16; overflow-wrap:break-word; }
.dw-campaign-secondary { display:inline-flex; flex-wrap:wrap; justify-content:center; align-items:baseline; gap:2px 10px; font-size:14px; line-height:1.22; font-weight:550; overflow-wrap:anywhere; }
.dw-campaign-cta { text-decoration:underline; text-underline-offset:3px; white-space:nowrap; font-weight:700; }
a.dw-campaign-main:hover .dw-campaign-cta { text-decoration-thickness:2px; }
.dw-campaign[data-moving=true] .dw-campaign-track { animation:dw-message-slide 18s ease-in-out infinite; }
.dw-campaign[data-moving=true] .dw-campaign-art { animation:dw-pattern-drift var(--banner-speed) linear infinite; }
.dw-campaign[data-paused=true] :is(.dw-campaign-track,.dw-campaign-art),
a.dw-campaign-main:focus-visible .dw-campaign-track { animation-play-state:paused; }
@media(hover:hover) { a.dw-campaign-main:hover .dw-campaign-track { animation-play-state:paused; } }
.dw-campaign[data-moving=false] .dw-campaign-track { flex-wrap:wrap; justify-content:center; gap:4px 12px; }
.dw-campaign[data-moving=false] .dw-campaign-slide { flex:0 1 auto; }
.dw-campaign[data-moving=false] .dw-campaign-slide[data-copy] { display:none; }
.dw-campaign-toggle { display:grid; place-items:center; width:44px; height:44px; background:transparent; color:inherit; }
@container campaign-strip (max-width:640px) {
 .dw-campaign { min-height:56px; padding-inline:4px; }
 .dw-campaign-main { grid-template-columns:minmax(0,1fr); gap:3px; }
 .dw-campaign-secondary:empty { display:none; }
 .dw-campaign-slide-text { font-size:16px; }
 .dw-campaign-secondary { font-size:12px; column-gap:8px; }
 .dw-campaign-cta { font-size:13px; }
}
@container campaign-strip (max-width:374px) { .dw-campaign { min-height:64px; } }
@media(prefers-reduced-motion:reduce) {
 .dw-campaign[data-moving=true] :is(.dw-campaign-track,.dw-campaign-art) { animation:none; }
 .dw-campaign-track { flex-wrap:wrap; justify-content:center; gap:4px 12px; }
 .dw-campaign-slide { flex:0 1 auto; }
 .dw-campaign-slide[data-copy] { display:none; }
 .dw-campaign-toggle { display:none; }
}
`

export function CampaignBannerView({ campaign, language, fareHref, onFareClick, now }: {
  campaign: BannerCampaign; language: Language; fareHref?: string | null; onFareClick?: () => void; now?: number;
}) {
  const [paused, setPaused] = useState(false)
  const descriptionId = useId()
  const [previewNow] = useState(Date.now)
  const labels = copy[language]
  const { custom, headline, dateLead, date, timeLabel, included, small, scope } = bannerContent(campaign, language, now ?? previewNow)
  const chosen = bannerAppearance(campaign)
  // Older MINIMAL records with no deliberate override use the approved default offer palette.
  const appearance = small && chosen.template === 'MINIMAL' && !validBannerColor(campaign.bannerBackground) && !validBannerColor(campaign.bannerTextColor)
    ? { ...chosen, ...bannerPalettes.GOLD_LINE, template: 'GOLD_LINE' as const }
    : chosen
  const pattern = bannerPattern(appearance.template) ?? bannerPattern('CLEAN_TRAVEL')
  const moving = campaign.bannerSpeed !== 0
  const style = { '--banner-pattern': pattern, '--banner-bg': appearance.background, '--banner-text': appearance.text, '--banner-speed': `${appearance.speed}s` } as CSSProperties
  const firstText = dateLead ? labels.dateLead + date + labels.dateTail : headline
  const lead = dateLead ? <>{labels.dateLead}<span className="dw-campaign-date">{date}</span>{labels.dateTail}</> : headline
  const messages = [lead, labels.scope, labels.payment, lead]
  const content = <>
    <span className="dw-campaign-viewport" aria-hidden="true">
      <span className="dw-campaign-track">
        {messages.map((message, index) => <span className="dw-campaign-slide" key={index} data-copy={index === 3 || undefined}>
          <strong className={index === 0 ? 'dw-campaign-headline dw-campaign-slide-text' : 'dw-campaign-slide-text'}>{message}</strong>
        </span>)}
      </span>
    </span>
    <span className="dw-campaign-secondary">
      {custom && !small && <span>{custom}</span>}
      {campaign.restricted && <span>{scope}</span>}
      {date && !dateLead && <span className="dw-campaign-date">{labels.bookBy} {date}</span>}
      {timeLabel && <span>{timeLabel}</span>}
      {included && <span>{included}</span>}
      {fareHref !== null && <span className="dw-campaign-cta">{labels.fare} <span aria-hidden="true">→</span></span>}
    </span>
  </>
  return <section className={`dw-campaign dw-campaign--${appearance.template}`} style={style} data-static={!moving} data-moving={moving} data-paused={paused} aria-label={labels.region}>
    <style>{bannerCss}</style>
    <span aria-hidden="true" className="dw-campaign-art" />
    <span className="sr-only" id={descriptionId}>{[firstText, labels.scope, labels.payment].join(" · ")}</span>
    {fareHref ? <Link className="dw-campaign-main" aria-label={labels.fare} aria-describedby={descriptionId} to={fareHref} onClick={onFareClick}>{content}</Link> : <div className="dw-campaign-main">{content}</div>}
    {moving && <button type="button" className="dw-campaign-toggle" aria-label={paused ? labels.resume : labels.pause} aria-pressed={paused} onClick={() => setPaused(!paused)}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">{paused ? <path d="M3 1 11 6 3 11Z" /> : <path d="M2 1h3v10H2zM7 1h3v10H7z" />}</svg>
    </button>}
  </section>
}

export function CampaignBanner(props: { language?: string } = {}) {
  const { language: globalLanguage, setLanguage } = useLanguage()
  const { pathname } = useLocation()
  const fareHref = /^\/booking(?:\/|$)/i.test(pathname) ? null : '/booking'
  const language = props.language ? parseLanguage(props.language) : globalLanguage
  const [campaigns, setCampaigns] = useState<BannerCampaign[]>([])
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    let live = true
    let sequence = 0
    let previousResponse: string | null = null
    const refresh = async () => {
      const current = ++sequence
      try {
        const data = await request<BannerCampaign[]>((import.meta.env.VITE_API_BASE_URL || '') + '/campaigns', { cache: 'no-store' })
        if (live && current === sequence) {
          const next = Array.isArray(data) ? data : []
          const response = JSON.stringify(next)
          if (previousResponse !== null && previousResponse !== response) window.dispatchEvent(new Event(campaignPricingChangeEvent))
          previousResponse = response
          setCampaigns(next); setNow(Date.now())
        }
      } catch { if (live && current === sequence) setCampaigns([]) }
    }
    void refresh()
    const refreshTimer = window.setInterval(() => { void refresh() }, 30000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') { setNow(Date.now()); void refresh() }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => { live = false; sequence++; window.clearInterval(refreshTimer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  useEffect(() => {
    const boundaries = campaigns.filter(campaign => campaign.active !== false && campaign.dateBasis !== 'TRAVEL')
      .flatMap(campaign => [campaign.startsAt, campaign.endsAt])
      .map(value => value ? Date.parse(value) : NaN).filter(value => Number.isFinite(value) && value > now)
    if (!boundaries.length) return
    const delay = Math.min(Math.max(1, Math.min(...boundaries) - Date.now()), 2147483647)
    const expiryTimer = window.setTimeout(() => {
      setNow(Date.now())
      window.dispatchEvent(new Event(campaignPricingChangeEvent))
    }, delay)
    return () => window.clearTimeout(expiryTimer)
  }, [campaigns, now])
  const active = campaigns.filter(campaign => campaignBannerActive(campaign, now))
  if (!active.length) return null
  return <div className="relative top-20 z-30 min-w-0 max-w-full" style={{ container: 'campaign-strip / inline-size' }}>{active.map(campaign => <CampaignBannerView key={campaign.id} campaign={campaign} language={language} now={now} fareHref={fareHref} onFareClick={() => setLanguage(language)} />)}</div>
}
