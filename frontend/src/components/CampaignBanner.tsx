/* eslint-disable react-refresh/only-export-components -- Admin preview and scoped tests share the banner's pure helpers. */
import { useEffect, useState } from 'react'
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
  if (campaign.bannerEnabled !== true || campaign.active === false || campaign.dateBasis === 'TRAVEL') return false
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

function bannerContent(campaign: BannerCampaign, language: Language) {
  const discount = campaignBannerDiscount(campaign, language)
  const name = campaign.name?.trim() || copy[language].offer
  const endDate = londonCampaignEndDate(campaign.endsAt, language)
  const template = bannerTemplate(campaign.bannerTemplate)
  const values: Record<string, string> = { name, discount, endDate }
  const custom = campaign.bannerMessage?.[language]?.trim()
  const title = custom?.replace(/\{(name|discount|endDate)\}/g, (_, key: string) => values[key])
    || themeTitles[template]?.[language] || name
  const headline = {
    en: `${discount} off ${campaign.restricted ? 'selected transfers' : 'transfers'}`,
    de: `${discount} Rabatt auf ${campaign.restricted ? 'ausgewählte Transfers' : 'Transfers'}`,
    ru: `Скидка ${discount} на ${campaign.restricted ? 'выбранные трансферы' : 'трансферы'}`,
  }[language]
  const included = campaign.priceIncludesDiscount ? copy[language].included : ''
  let deadline = ''
  if (endDate && campaign.endsAt) {
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(campaign.endsAt))
    deadline = copy[language].bookBy + ' ' + endDate
    if (time !== '00:00') deadline += ` · ${time} ${copy[language].ukTime}`
  }
  return { title, headline, included, deadline }
}

export function campaignBannerMessage(campaign: BannerCampaign, language: Language) {
  const { title, headline, included, deadline } = bannerContent(campaign, language)
  return [title, headline, included, deadline].filter(Boolean).join(' · ')
}

const copy = {
  en: { offer: 'Special offer', region: 'Current transfer offer', included: 'Already included in the fare', bookBy: 'Book by', ukTime: 'UK time', details: 'Fare details', terms: 'Final GBP fares are rounded up to the next £0.50. Your fare shows the actual saving.', pause: 'Pause offer animation', resume: 'Resume offer animation' },
  de: { offer: 'Aktuelles Angebot', region: 'Aktuelles Transferangebot', included: 'Bereits im Fahrpreis enthalten', bookBy: 'Buchen bis', ukTime: 'UK-Zeit', details: 'Preisdetails', terms: 'Endpreise in GBP werden auf die nächsten 0,50 £ aufgerundet. Die tatsächliche Ersparnis steht beim Fahrpreis.', pause: 'Angebotsanimation pausieren', resume: 'Angebotsanimation fortsetzen' },
  ru: { offer: 'Спецпредложение', region: 'Текущее предложение на трансфер', included: 'Скидка уже включена в стоимость', bookBy: 'Бронируйте до', ukTime: 'по времени Великобритании', details: 'Подробнее о цене', terms: 'Итоговая цена округляется вверх с шагом 0,50 £. Фактическая экономия указана рядом с ценой.', pause: 'Приостановить анимацию предложения', resume: 'Продолжить анимацию предложения' },
}

const bannerCss = `
@keyframes dw-pattern-drift { to { transform:translateX(176px); } }
.dw-campaign { position:relative; isolation:isolate; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:8px 18px; min-height:76px; padding:10px max(24px, calc((100% - 76rem) / 2)); overflow:hidden; background:var(--banner-bg); color:var(--banner-text); border-block:1px solid color-mix(in srgb,currentColor 15%,transparent); }
.dw-campaign-art { position:absolute; inset:0; overflow:clip; pointer-events:none; z-index:-1; }
.dw-campaign-art::before { content:''; position:absolute; inset:0 0 0 -176px; pointer-events:none; background-image:var(--banner-pattern); background-size:176px 62px; opacity:.13; }
.dw-campaign[data-moving=true] .dw-campaign-art::before { animation:dw-pattern-drift var(--banner-speed) linear infinite; }
.dw-campaign[data-paused=true] .dw-campaign-art::before { animation-play-state:paused; }
.dw-campaign--LUXURY .dw-campaign-art::before { background:linear-gradient(115deg,transparent 25%,currentColor 50%,transparent 75%); }
.dw-campaign--SEASONAL .dw-campaign-art::before { background:radial-gradient(ellipse at 0% 100%,currentColor,transparent 48%); }
.dw-campaign--MODERN .dw-campaign-art::before { background:repeating-linear-gradient(120deg,transparent 0 65px,currentColor 65px 90px); }
.dw-campaign-main { min-width:0; overflow-wrap:anywhere; }
.dw-campaign-title { margin:0 0 3px; font-size:14px; font-weight:600; line-height:1.3; }
.dw-campaign-facts { display:flex; flex-wrap:wrap; align-items:baseline; gap:3px 14px; }
.dw-campaign-headline { font-size:clamp(19px,2vw,24px); font-weight:750; line-height:1.18; }
.dw-campaign-date,.dw-campaign-included { font-size:15px; font-weight:600; line-height:1.35; }
.dw-campaign-controls { display:flex; align-items:center; gap:12px; }
.dw-campaign-controls button { color:inherit; background:transparent; min-height:32px; }
.dw-campaign-details { text-decoration:underline; text-underline-offset:3px; font-size:13px; }
.dw-campaign-toggle { display:grid; place-items:center; width:32px; border:1px solid currentColor; border-radius:50%; }
.dw-campaign-terms { grid-column:1/-1; margin:0; font-size:14px; }
@container campaign-strip (max-width:640px) {
  .dw-campaign { min-height:88px; padding:10px 14px; gap:6px; align-items:start; }
  .dw-campaign-facts { display:grid; gap:3px; }
  .dw-campaign-controls { flex-direction:column-reverse; gap:1px; align-items:end; }
  .dw-campaign-title { font-size:13px; }
}
@media(prefers-reduced-motion:reduce) { .dw-campaign[data-moving=true] .dw-campaign-art::before { animation:none; } .dw-campaign-toggle { display:none; } }
`

export function CampaignBannerView({ campaign, language }: { campaign: BannerCampaign; language: Language }) {
  const [paused, setPaused] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const appearance = bannerAppearance(campaign)
  const { title, headline, included, deadline } = bannerContent(campaign, language)
  const labels = copy[language]
  const pattern = bannerPattern(appearance.template)
  const moving = !!pattern && campaign.bannerSpeed !== 0
  const style = { '--banner-pattern': pattern, '--banner-bg': appearance.background, '--banner-text': appearance.text, '--banner-speed': `${appearance.speed}s` } as CSSProperties
  return <section className={`dw-campaign dw-campaign--${appearance.template}`} style={style} data-static={campaign.bannerSpeed === 0} data-moving={moving} data-paused={paused} aria-label={labels.region}>
    <style>{bannerCss}</style>
    <span aria-hidden="true" className="dw-campaign-art" />
    <div className="dw-campaign-main">
      <p className="dw-campaign-title">{title}</p>
      <div className="dw-campaign-facts">
        <strong className="dw-campaign-headline">{headline}</strong>
        {included && <span className="dw-campaign-included">{included}</span>}
        {deadline && <span className="dw-campaign-date">{deadline}</span>}
      </div>
    </div>
    <div className="dw-campaign-controls">
      <button type="button" className="dw-campaign-details" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{labels.details}</button>
      {moving && <button type="button" className="dw-campaign-toggle" aria-label={paused ? labels.resume : labels.pause} aria-pressed={paused} onClick={() => setPaused(!paused)}>
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">{paused ? <path d="M3 1 11 6 3 11Z" /> : <path d="M2 1h3v10H2zM7 1h3v10H7z" />}</svg>
      </button>}
    </div>
    {expanded && <p className="dw-campaign-terms">{labels.terms}</p>}
  </section>
}

export function CampaignBanner(props: { language?: string } = {}) {
  const { language: globalLanguage } = useLanguage()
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
  return <div className="relative top-20 z-10 min-w-0 max-w-full" style={{ container: 'campaign-strip / inline-size' }}>{active.map(campaign => <CampaignBannerView key={campaign.id} campaign={campaign} language={language} />)}</div>
}
