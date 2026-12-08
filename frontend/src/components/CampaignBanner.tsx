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
export function campaignBannerMessage(campaign: BannerCampaign, language: Language) {
  const name = campaign.name?.trim() || ({ en: 'Transfer offer', de: 'Transferangebot', ru: 'Предложение на трансфер' }[language])
  const discount = campaignBannerDiscount(campaign, language)
  const endDate = londonCampaignEndDate(campaign.endsAt, language)
  const scope = campaign.restricted
    ? { en: 'selected transfers', de: 'ausgewählte Transfers', ru: 'выбранные трансферы' }[language]
    : { en: 'transfers', de: 'Transfers', ru: 'трансферы' }[language]
  const defaults = {
    en: campaign.priceIncludesDiscount ? `${name} · ${discount} tariff discount already included in the displayed fare` : `${name} · ${discount} tariff discount on ${scope}`,
    de: campaign.priceIncludesDiscount ? `${name} · ${discount} Tarifrabatt bereits im angezeigten Preis enthalten` : `${name} · ${discount} Tarifrabatt auf ${scope}`,
    ru: campaign.priceIncludesDiscount ? `${name} · Тарифная скидка ${discount} уже включена в указанную стоимость` : `${name} · Тарифная скидка ${discount} на ${scope}`,
  }
  const ending = endDate ? { en: ` · Book by ${endDate} (UK time)`, de: ` · Buchen bis ${endDate} (UK-Zeit)`, ru: ` · Бронируйте до ${endDate} (время Великобритании)` }[language] : ''
  const step = formatCurrency(0.5, 'GBP', language)
  const rounding = {
    en: ` · Final GBP fare rounded up in ${step} increments; actual saving shown with price`,
    de: ` · GBP-Endpreis in Schritten von ${step} aufgerundet; tatsächliche Ersparnis beim Preis`,
    ru: ` · Итоговая цена GBP округляется вверх с шагом ${step}; фактическая экономия указана рядом с ценой`,
  }[language]
  const custom = campaign.bannerMessage?.[language]
  const replacements: Record<string, string> = { name, discount, endDate }
  // A single pass prevents values containing placeholders from being interpreted again.
  const message = typeof custom === 'string' && custom.trim()
    ? custom.replace(/\{(name|discount|endDate)\}/g, (_, key: string) => replacements[key])
    : defaults[language] + ending
  return message + rounding
}

const copy = {
  en: { offer: 'Special offer', region: 'Current transfer offer', pause: 'Pause offer animation', resume: 'Resume offer animation' },
  de: { offer: 'Aktuelles Angebot', region: 'Aktuelles Transferangebot', pause: 'Angebotsanimation pausieren', resume: 'Angebotsanimation fortsetzen' },
  ru: { offer: 'Спецпредложение', region: 'Текущее предложение на трансфер', pause: 'Приостановить анимацию предложения', resume: 'Продолжить анимацию предложения' },
}
const bannerCss = `
@keyframes dw-campaign-right { from { transform: translateX(-50%); } to { transform: translateX(0); } }
.dw-campaign { position:relative; isolation:isolate; display:flex; align-items:center; gap:12px; min-width:0; max-width:100%; min-height:40px; padding:3px max(16px, calc((100% - 80rem) / 2)); overflow:hidden; background:var(--banner-bg); color:var(--banner-text); border-block:1px solid color-mix(in srgb,currentColor 14%,transparent); font-size:13px; }
.dw-campaign::before { content:''; position:absolute; inset:0; z-index:-1; pointer-events:none; background-image:var(--banner-pattern); background-position:center; background-size:176px 62px; opacity:.19; }
.dw-campaign--LUXURY { font-family:Georgia,serif; letter-spacing:.035em; }
.dw-campaign--LUXURY::before { background:linear-gradient(115deg,transparent 25%,#ffffff0a 50%,transparent 75%); }
.dw-campaign--SEASONAL::before { background:radial-gradient(ellipse at 0% 100%,#ffffff15,transparent 48%),radial-gradient(ellipse at 100% 0%,#ffffff12,transparent 48%); }
.dw-campaign--MODERN::before { background:repeating-linear-gradient(120deg,transparent 0 65px,#ffffff07 65px 90px); }
.dw-campaign-badge { flex:none; display:flex; align-items:center; gap:8px; font-size:10px; font-weight:700; letter-spacing:.12em; text-transform:uppercase; }
.dw-campaign-mark { width:7px; height:7px; background:currentColor; border-radius:50%; }
.dw-campaign--LUXURY .dw-campaign-mark { border-radius:0; transform:rotate(45deg); }
.dw-campaign--SEASONAL .dw-campaign-mark { width:10px; border-radius:10px 0; }
.dw-campaign--MODERN .dw-campaign-badge { padding:5px 8px; border:1px solid currentColor; border-radius:4px; }
.dw-campaign-viewport { flex:1; min-width:0; overflow:hidden; container-type:inline-size; }
.dw-campaign-track { display:flex; width:max-content; animation:dw-campaign-right var(--banner-speed) linear infinite; }
.dw-campaign-group { display:flex; flex:0 0 auto; min-width:100cqw; align-items:center; justify-content:space-around; }
.dw-campaign-item { display:flex; align-items:center; gap:24px; padding-inline:12px; white-space:nowrap; font-weight:600; }
.dw-campaign-item::after { content:'·'; opacity:.55; }
.dw-campaign[data-paused=true] .dw-campaign-track, .dw-campaign:hover .dw-campaign-track, .dw-campaign:focus-within .dw-campaign-track { animation-play-state:paused; }
.dw-campaign-toggle { flex:none; display:grid; place-items:center; width:32px; height:32px; border:1px solid color-mix(in srgb,currentColor 30%,transparent); border-radius:50%; color:inherit; background:transparent; cursor:pointer; }
.dw-campaign-toggle:hover { background:color-mix(in srgb,currentColor 10%,transparent); }
.dw-campaign-toggle:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
.dw-campaign-static { display:none; min-width:0; flex:1; margin:0; overflow-wrap:anywhere; }
.dw-campaign-sr { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; border:0; }
@container campaign-strip (max-width:520px) { .dw-campaign { gap:8px; padding-inline:10px; font-size:12px; } .dw-campaign-badge-label { display:none; } .dw-campaign--MODERN .dw-campaign-badge { padding:5px; } }
.dw-campaign[data-static=true] :is(.dw-campaign-viewport,.dw-campaign-toggle) { display:none; }
.dw-campaign[data-static=true] .dw-campaign-static { display:block; }
@media(prefers-reduced-motion:reduce) { .dw-campaign-viewport,.dw-campaign-toggle { display:none; } .dw-campaign-track { animation:none; } .dw-campaign-static { display:block; } }
`

// This exact renderer is used both publicly and in the admin live preview.
export function CampaignBannerView({ campaign, language }: { campaign: BannerCampaign; language: Language }) {
  const [paused, setPaused] = useState(false)
  const appearance = bannerAppearance(campaign)
  const message = campaignBannerMessage(campaign, language)
  const labels = copy[language]
  const style = { '--banner-pattern': bannerPattern(appearance.template), '--banner-bg': appearance.background, '--banner-text': appearance.text, '--banner-speed': `${appearance.speed}s` } as CSSProperties
  return <section className={`dw-campaign dw-campaign--${appearance.template}`} style={style} data-static={campaign.bannerSpeed === 0} data-paused={paused} aria-label={labels.region}>
    <style>{bannerCss}</style>
    <span className="dw-campaign-badge" aria-hidden="true"><span className="dw-campaign-mark" /><span className="dw-campaign-badge-label">{labels.offer}</span></span>
    <p className="dw-campaign-sr">{message}</p>
    <div className="dw-campaign-viewport" aria-hidden="true"><div className="dw-campaign-track">
      {[0, 1].map(group => <div className="dw-campaign-group" key={group}><span className="dw-campaign-item">{message}</span></div>)}
    </div></div>
    <p className="dw-campaign-static" aria-hidden="true">{message}</p>
    <button type="button" className="dw-campaign-toggle" aria-label={paused ? labels.resume : labels.pause} aria-pressed={paused} onClick={() => setPaused(value => !value)}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">{paused ? <path d="M3 1 11 6 3 11Z" /> : <path d="M2 1h3v10H2zM7 1h3v10H7z" />}</svg>
    </button>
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
