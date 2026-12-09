/* eslint-disable react-refresh/only-export-components -- Admin preview and scoped tests share the banner's pure helpers. */
import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import type { CSSProperties } from 'react'
import { request } from '../features/booking/api'
import type { BannerTemplate, CampaignBannerSettings } from '../features/booking/partnerAdminApi'
import { londonCampaignEndDate } from '../features/booking/londonTime'
import { parseLanguage, useLanguage } from '../shared/localization/language'
import type { Language } from '../shared/localization/language'
import { formatCurrency } from '../features/booking/formatters'
import { campaignPricingChangeEvent } from '../features/booking/useTransferPrices'
import { testCampaignTheme } from './testCampaignTheme'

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
// Share the effective display preset with both the editor and public renderer.
export function campaignBannerAppearance(campaign: BannerCampaign) {
  const chosen = bannerAppearance(campaign)
  if (campaign.type === 'PERCENTAGE' && campaign.value === 5 && chosen.template === 'MINIMAL' &&
      !validBannerColor(campaign.bannerBackground) && !validBannerColor(campaign.bannerTextColor)) {
    return { ...chosen, ...bannerPalettes.GOLD_LINE, template: 'GOLD_LINE' as const }
  }
  return chosen
}
export const campaignStripWidthClass = 'w-full min-w-0'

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
  en: ['New Year transfer discount', 'February transfer discount', 'Spring transfer discount', 'April transfer discount', 'May transfer discount', 'Early summer transfer discount', 'Summer transfer discount', 'August transfer discount', 'September transfer discount', 'Autumn transfer discount', 'November transfer discount', 'December transfer discount'],
  de: ['Neujahrsrabatt auf Transfers', 'Februar-Rabatt auf Transfers', 'Frühlingsrabatt auf Transfers', 'April-Rabatt auf Transfers', 'Mai-Rabatt auf Transfers', 'Transferrabatt zum Sommerstart', 'Sommerrabatt auf Dalaman-Transfers', 'August-Rabatt auf Transfers', 'September-Rabatt auf Transfers', 'Herbstrabatt auf Transfers', 'November-Rabatt auf Transfers', 'Dezember-Rabatt auf Transfers'],
  ru: ['Новогодние скидки на трансферы', 'Февральские скидки на трансферы', 'Весенние скидки на трансферы', 'Апрельские скидки на трансферы', 'Майские скидки на трансферы', 'Скидки на трансферы к началу лета', 'Летние скидки на трансферы', 'Августовские скидки на трансферы', 'Сентябрьские скидки на трансферы', 'Осенние скидки на трансферы', 'Ноябрьские скидки на трансферы', 'Декабрьские скидки на трансферы'],
}
const copy = {
  en: { offer: 'Special offer', region: 'Current transfer offer', included: 'Already included in the fare', bookBy: 'Book by', ukTime: 'UK time', scope: 'From arrivals to your door', payment: 'No deposit. Pay your driver.', restricted: 'Selected transfers', fare: 'Check your fare', pause: 'Pause offer animation', resume: 'Resume offer animation', dateLead: 'Discounted private transfers · Book by ', restrictedDateLead: 'Discount on selected transfers · Book by ', dateTail: '' },
  de: { offer: 'Aktuelles Angebot', region: 'Aktuelles Transferangebot', included: 'Bereits im Fahrpreis enthalten', bookBy: 'Buchen bis', ukTime: 'UK-Zeit', scope: 'Vom Flughafen direkt ans Ziel', payment: 'Keine Anzahlung. Beim Fahrer zahlen.', restricted: 'Ausgewählte Transfers', fare: 'Preis ansehen', pause: 'Angebotsanimation pausieren', resume: 'Angebotsanimation fortsetzen', dateLead: 'Rabatt auf Privattransfers · Bis ', restrictedDateLead: 'Rabatt auf ausgewählte Transfers · Bis ', dateTail: ' buchen' },
  ru: { offer: 'Спецпредложение', region: 'Текущее предложение на трансфер', included: 'Скидка уже включена в стоимость', bookBy: 'Бронируйте по', ukTime: 'время Великобритании', scope: 'Из аэропорта прямо по адресу', payment: 'Без предоплаты. Оплата водителю.', restricted: 'На некоторые трансферы', fare: 'Узнать цену', pause: 'Приостановить анимацию предложения', resume: 'Продолжить анимацию предложения', dateLead: 'Скидка на трансферы · Бронируйте по ', restrictedDateLead: 'Скидка на отдельные трансферы · Бронируйте по ', dateTail: '' },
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
  const theme = themeTitles[campaignBannerAppearance(campaign).template]?.[language] || name
  const small = campaign.type === 'PERCENTAGE' && campaign.value === 5
  const exact = {
    en: `${discount} off ${campaign.restricted ? 'selected transfers' : 'transfers'}`,
    de: `${discount} Rabatt auf ${campaign.restricted ? 'ausgewählte Transfers' : 'Transfers'}`,
    ru: `Скидка ${discount} на ${campaign.restricted ? 'некоторые трансферы' : 'трансферы'}`,
  }[language]
  const dateLead = small && month === 12 && !!date && !custom
  const compactDate = dateLead && ukYear.format(expiry - 1) === ukYear.format(current)
    ? new Intl.DateTimeFormat(locale, { timeZone: 'Europe/London', day: 'numeric', month: 'short' }).format(expiry - 1)
    : date
  const headline = small ? custom || monthlyTitles[language][month - 1] : exact
  const scope = campaign.restricted ? labels.restricted : labels.scope
  const time = fullDate ? ukTime.format(expiry) : ''
  const timeLabel = time && time !== '00:00' ? `${time} ${labels.ukTime}` : ''
  const included = campaign.priceIncludesDiscount ? labels.included : ''
  const actualDeadline = fullDate ? [`${labels.bookBy} ${fullDate}`, timeLabel].filter(Boolean).join(' · ') : ''
  const datePrefix = campaign.restricted ? labels.restrictedDateLead : labels.dateLead
  return { title: custom || theme, custom, headline, dateLead, datePrefix, date, compactDate, timeLabel, included, actualDeadline, small, scope }
}

export function campaignBannerMessage(campaign: BannerCampaign, language: Language, now = Date.now()) {
  const { title, headline, dateLead, datePrefix, compactDate, included, actualDeadline, scope } = bannerContent(campaign, language, now)
  const labels = copy[language]
  const main = dateLead ? datePrefix + compactDate + labels.dateTail : headline
  return [...new Set([title, main, scope, included, actualDeadline].filter(Boolean))].join(' · ')
}

const bannerCss = `
@keyframes dw-offer-ticker { to { transform:translateX(-10%); } }
.dw-campaign { position:relative; isolation:isolate; display:grid; grid-template-columns:minmax(0,1fr); align-items:stretch; box-sizing:border-box; min-height:43px; background:var(--banner-bg); color:var(--banner-text); border-block:1px solid color-mix(in srgb,currentColor 15%,transparent); }
.dw-campaign-main { display:grid; min-width:0; align-items:stretch; overflow:hidden; color:inherit; }
a.dw-campaign-main { scroll-margin-block-start:5rem; }
a.dw-campaign-main:focus-visible { outline:2px solid currentColor; outline-offset:-3px; border-radius:4px; }
.dw-campaign-track { display:flex; width:max-content; }
.dw-campaign-group { position:relative; isolation:isolate; display:flex; flex:none; align-items:center; gap:clamp(12px,1.35vw,22px); padding-inline:14px; white-space:nowrap; }
.dw-campaign-art { position:absolute; inset:0; z-index:-1; pointer-events:none; background-image:var(--banner-pattern); background-repeat:repeat; background-position:0 center; background-size:176px auto; opacity:.15; }
.dw-campaign-item { display:inline-flex; align-items:baseline; gap:clamp(12px,1.35vw,22px); }
.dw-campaign-item::after { content:'✧'; opacity:.60; font-size:10px; }
.dw-campaign-slide-text { font-size:15px; font-weight:650; line-height:1.16; }
.dw-campaign-secondary { font-size:13px; line-height:1.22; font-weight:550; }
.dw-campaign-cta { text-decoration:underline; text-underline-offset:3px; font-weight:700; }
a.dw-campaign-main:hover .dw-campaign-cta { text-decoration-thickness:2px; }
.dw-campaign[data-moving=true] .dw-campaign-track { animation:dw-offer-ticker var(--banner-speed) linear infinite; }
.dw-campaign[data-paused=true] .dw-campaign-track,
a.dw-campaign-main:focus-visible .dw-campaign-track { animation-play-state:paused; }
.dw-campaign[data-static=true] .dw-campaign-track { width:100%; min-width:0; }
.dw-campaign[data-static=true] .dw-campaign-group { width:100%; min-width:0; flex-wrap:wrap; justify-content:center; gap:4px 14px; padding:6px 10px; white-space:normal; overflow-wrap:anywhere; }
.dw-campaign[data-static=true] .dw-campaign-item { display:inline; }
.dw-campaign[data-static=true] .dw-campaign-item::after { content:none; }
@container campaign-strip (max-width:640px) {
 .dw-campaign { min-height:38px; }
 .dw-campaign-slide-text { font-size:13.5px; }
 .dw-campaign-secondary { font-size:12px; }
}
@media(prefers-reduced-motion:reduce) {
 .dw-campaign[data-moving=true] .dw-campaign-track { animation:none; width:100%; min-width:0; transform:none; }
 .dw-campaign-group { width:100%; min-width:0; flex-wrap:wrap; justify-content:center; gap:4px 14px; padding:6px 10px; white-space:normal; overflow-wrap:anywhere; }
 .dw-campaign-item { display:inline; }
 .dw-campaign-item::after { content:none; }
 .dw-campaign-group[data-copy],.dw-campaign-toggle { display:none; }
}
`

export function CampaignBannerView({ campaign, language, fareHref, onFareClick, now, paused = false }: {
  campaign: BannerCampaign; language: Language; fareHref?: string | null; onFareClick?: () => void; now?: number; paused?: boolean;
}) {
  const descriptionId = useId()
  const [previewNow] = useState(Date.now)
  const labels = copy[language]
  const { custom, headline, dateLead, datePrefix, date, compactDate, timeLabel, included, small, scope } = bannerContent(campaign, language, now ?? previewNow)
  const appearance = campaignBannerAppearance(campaign)
  const pattern = bannerPattern(appearance.template) ?? bannerPattern('CLEAN_TRAVEL')
  const moving = campaign.bannerSpeed !== 0
  const style = { '--banner-pattern': pattern, '--banner-bg': appearance.background, '--banner-text': appearance.text, '--banner-speed': `${appearance.speed}s` } as CSSProperties
  const firstText = dateLead ? datePrefix + compactDate + labels.dateTail : headline
  const lead = dateLead ? <>{datePrefix}<span className="dw-campaign-date">{compactDate}</span>{labels.dateTail}</> : headline
  const messages = [lead, labels.scope, labels.payment]
  const detail = [
    custom && !small ? custom : '',
    campaign.restricted ? scope : '',
    date && !dateLead ? `${labels.bookBy} ${date}` : '',
    timeLabel,
    included,
  ].filter(Boolean).join(' · ')
  const content = <span className="dw-campaign-track" aria-hidden="true">
    {Array.from({ length: moving ? 10 : 1 }, (_, group) =>
      <span className="dw-campaign-group" key={group} data-copy={group > 0 || undefined}>
        <span className="dw-campaign-art" />
        {messages.map((message, index) => <span className="dw-campaign-item" data-message={index} key={index}>
          <strong className={index === 0 && group === 0 ? 'dw-campaign-headline dw-campaign-slide-text' : 'dw-campaign-slide-text'}>{message}</strong>
        </span>)}
        {detail && <span className="dw-campaign-item dw-campaign-secondary">{detail}</span>}
        {fareHref !== null && <span className="dw-campaign-item dw-campaign-secondary dw-campaign-cta">{labels.fare} →</span>}
      </span>)}
  </span>
  return <section className={`dw-campaign dw-campaign--${appearance.template}`} style={style} data-static={!moving} data-moving={moving} data-paused={paused} aria-label={labels.region}>
    <style>{bannerCss}</style>
    <span className="sr-only" id={descriptionId}>{[firstText, labels.scope, labels.payment, detail].filter(Boolean).join(' · ')}</span>
    {fareHref ? <Link className="dw-campaign-main" aria-label={labels.fare} aria-describedby={descriptionId} to={fareHref} onClick={onFareClick}>{content}</Link> : <div className="dw-campaign-main">{content}</div>}
  </section>
}

export type VisibleCampaignTheme = Pick<ReturnType<typeof campaignBannerAppearance>, 'template' | 'background' | 'text'>

export function CampaignBanner(props: {
  language?: string
  motionControlHost?: HTMLElement | null
  onThemeChange?: (theme: VisibleCampaignTheme | null) => void
} = {}) {
  const { language: globalLanguage, setLanguage } = useLanguage()
  const { pathname, search } = useLocation()
  const previewTheme = testCampaignTheme(typeof window === 'undefined' ? '' : (window.location?.hostname || ''), pathname, search)
  const fareHref = /^\/booking(?:\/|$)/i.test(pathname) ? null : '/booking'
  const language = props.language ? parseLanguage(props.language) : globalLanguage
  const [campaigns, setCampaigns] = useState<BannerCampaign[]>([])
  const [now, setNow] = useState(() => Date.now())
  const [paused, setPaused] = useState(false)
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
  const current = campaigns.filter(campaign => campaignBannerActive(campaign, now))
  // Preview only the top strip's appearance. Price, dates and active campaign state are unchanged.
  const active = previewTheme && current.length ? [
    { ...current[0], bannerTemplate: previewTheme, bannerBackground: null, bannerTextColor: null },
    ...current.slice(1),
  ] : current
  // Match the topmost visible strip. Decoration cannot change the rendered strip or its ordering.
  const primary = active[0] ? campaignBannerAppearance(active[0]) : null
  const { onThemeChange } = props
  const template = primary?.template
  const background = primary?.background
  const text = primary?.text
  useEffect(() => {
    onThemeChange?.(template && background && text ? { template, background, text } : null)
  }, [onThemeChange, template, background, text])
  if (!active.length) return null
  const labels = copy[language]
  const canPause = active.some(campaign => campaign.bannerSpeed !== 0)
  return <>
    <div className="relative top-20 z-30 min-w-0" style={{ container: 'campaign-strip / inline-size' }}><div className={campaignStripWidthClass}>{active.map(campaign => <CampaignBannerView key={campaign.id} campaign={campaign} language={language} now={now} fareHref={fareHref} onFareClick={() => setLanguage(language)} paused={paused} />)}</div></div>
    {props.motionControlHost && canPause && createPortal(
      <button type="button" className="dw-campaign-toggle inline-flex min-h-8 items-center px-3 text-xs font-medium text-secondary underline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setPaused(value => !value)}>
        {paused ? labels.resume : labels.pause}
      </button>, props.motionControlHost,
    )}
  </>
}
