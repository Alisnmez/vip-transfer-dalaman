/* eslint-disable react-refresh/only-export-components -- Admin preview and scoped tests share the banner's pure helpers. */
import { useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { CSSProperties } from 'react'
import { request } from '../features/booking/api'
import type { BannerTemplate, CampaignBannerSettings } from '../features/booking/partnerAdminApi'
import { londonCampaignEndDate } from '../features/booking/londonTime'
import { parseLanguage, useLanguage } from '../shared/localization/language'
import { localizedRouteCopy, matchLocalizedRoute } from '../shared/localization/route-locales'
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
export function campaignBannerDiscount(campaign: BannerCampaign, language: Language | 'tr') {
  const locale = language === 'lt' ? 'lt-LT' : language === 'de' ? 'de-DE' : language === 'ru' ? 'ru-RU' : language === 'tr' ? 'tr-TR' : 'en-GB'
  const value = Number.isFinite(campaign.value) ? campaign.value : 0
  return campaign.type === 'PERCENTAGE'
    ? language === 'tr' ? `%${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)}` : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)}%`
    : formatCurrency(value, 'GBP', language)
}
const themeHeadlines: Record<BannerTemplate, Record<Language | 'tr', string>> = {
  MINIMAL: { en: "Start your holiday with a private Dalaman transfer", de: "Starten Sie Ihren Urlaub mit einem privaten Dalaman-Transfer", ru: "Начните отдых с частного трансфера из Даламана", tr: "Tatilinize Dalaman’dan özel transferle başlayın", lt: "Pradėkite atostogas privačiu pervežimu iš Dalamano" },
  LUXURY: { en: "Private transfers to your resort for less", de: "Private Transfers zum Urlaubsort zum Sparpreis", ru: "Частный трансфер до курорта со скидкой", tr: "Tatil beldenize özel transfer fırsatı", lt: "Privatus pervežimas į kurortą pigiau" },
  SEASONAL: { en: "This season’s Dalaman transfer offers", de: "Saisonangebote für Dalaman-Transfers", ru: "Сезонные предложения на трансферы из Даламана", tr: "Dalaman transferlerinde sezon fırsatları", lt: "Šio sezono pervežimų iš Dalamano pasiūlymai" },
  MODERN: { en: "Your Dalaman transfer, now for less", de: "Ihr Dalaman-Transfer jetzt günstiger", ru: "Ваш трансфер из Даламана теперь дешевле", tr: "Dalaman transferinizde tasarruf fırsatı", lt: "Pervežimas iš Dalamano dabar pigesnis" },
  NEW_YEAR: { en: "New Year sale on Dalaman airport transfers", de: "Neujahrsrabatt auf Flughafentransfers in Dalaman", ru: "Новогодние скидки на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde yılbaşı fırsatları", lt: "Naujametinė nuolaida pervežimams iš Dalamano oro uosto" },
  VALENTINE: { en: "A getaway for two? Save on your airport transfer", de: "Urlaub zu zweit? Sparen Sie beim Flughafentransfer", ru: "Поездка вдвоём? Сэкономьте на трансфере из аэропорта", tr: "İki kişilik tatiliniz için transfer fırsatları", lt: "Kelionė dviese? Sutaupykite keliaudami iš oro uosto" },
  SPRING: { en: "Spring savings on Dalaman airport transfers", de: "Frühlingsrabatt auf Flughafentransfers in Dalaman", ru: "Весенние скидки на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde bahar fırsatları", lt: "Pavasario nuolaidos pervežimams iš Dalamano oro uosto" },
  EASTER: { en: "Planning an Easter break? Save on your transfer", de: "Osterurlaub geplant? Sparen Sie beim Transfer", ru: "Планируете отдых на Пасху? Сэкономьте на трансфере", tr: "Paskalya tatiliniz için transfer fırsatları", lt: "Planuojate Velykų atostogas? Sutaupykite kelionei" },
  EARLY_SUMMER: { en: "Early summer deals on Dalaman transfers", de: "Zum Sommerstart beim Dalaman-Transfer sparen", ru: "Скидки на трансферы из Даламана к началу лета", tr: "Yaz başına özel Dalaman transfer fırsatları", lt: "Vasaros pradžios pasiūlymai keliaujantiems iš Dalamano" },
  MED_TRAVEL: { en: "Heading to the Turkish coast? Save on your transfer", de: "An die türkische Küste? Sparen Sie beim Transfer", ru: "На побережье Турции? Сэкономьте на трансфере", tr: "Türkiye kıyılarına özel transfer fırsatları", lt: "Vykstate į Turkijos pakrantę? Sutaupykite kelionei" },
  PEAK_SUMMER: { en: "Summer sale on Dalaman airport transfers", de: "Sommerrabatt auf Flughafentransfers in Dalaman", ru: "Летние скидки на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde yaz fırsatları", lt: "Vasaros nuolaidos pervežimams iš Dalamano oro uosto" },
  LUX_HOLIDAY: { en: "Save on a private transfer to your hotel or villa", de: "Sparen Sie beim Privattransfer zum Hotel oder zur Villa", ru: "Скидка на частный трансфер до отеля или виллы", tr: "Otelinize veya villanıza özel transfer fırsatları", lt: "Sutaupykite vykdami privačiu automobiliu į viešbutį ar vilą" },
  LATE_SUMMER: { en: "Late summer escape? Save on your Dalaman transfer", de: "Urlaub im Spätsommer? Sparen Sie beim Dalaman-Transfer", ru: "Отдых в конце лета? Сэкономьте на трансфере из Даламана", tr: "Yaz sonu Dalaman transfer fırsatları", lt: "Vasaros pabaigos atostogos? Iš Dalamano keliaukite pigiau" },
  AUTUMN: { en: "Autumn transfer offers from Dalaman Airport", de: "Herbstangebote für Transfers ab Flughafen Dalaman", ru: "Осенние предложения на трансферы из аэропорта Даламана", tr: "Dalaman Havalimanı'ndan sonbahar transfer fırsatları", lt: "Rudens pasiūlymai pervežimams iš Dalamano oro uosto" },
  HALLOWEEN: { en: "Halloween sale on Dalaman airport transfers", de: "Halloween-Rabatt auf Flughafentransfers in Dalaman", ru: "Скидки к Хэллоуину на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde Cadılar Bayramı fırsatları", lt: "Helovino nuolaidos pervežimams iš Dalamano oro uosto" },
  BLACK_FRIDAY: { en: "Black Friday deals on Dalaman airport transfers", de: "Black-Friday-Angebote für Flughafentransfers in Dalaman", ru: "Чёрная пятница: скидки на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde Black Friday fırsatları", lt: "Juodojo penktadienio pasiūlymai pervežimams iš Dalamano oro uosto" },
  WINTER: { en: "Winter transfer savings from Dalaman Airport", de: "Winterrabatt auf Transfers ab Flughafen Dalaman", ru: "Зимние скидки на трансферы из аэропорта Даламана", tr: "Dalaman Havalimanı'ndan kış transfer fırsatları", lt: "Žiemą iš Dalamano oro uosto keliaukite pigiau" },
  XMAS_CLASSIC: { en: "Christmas offer on Dalaman airport transfers", de: "Weihnachtsangebot für Flughafentransfers in Dalaman", ru: "Рождественское предложение на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde Noel fırsatları", lt: "Kalėdinis pervežimų iš Dalamano oro uosto pasiūlymas" },
  XMAS_PREMIUM: { en: "Christmas offer on Dalaman airport transfers", de: "Weihnachtsangebot für Flughafentransfers in Dalaman", ru: "Рождественское предложение на трансферы из аэропорта Даламана", tr: "Dalaman havalimanı transferlerinde Noel fırsatları", lt: "Kalėdinis pervežimų iš Dalamano oro uosto pasiūlymas" },
  EARLY_BOOKING: { en: "Book ahead and save on your Dalaman transfer", de: "Dalaman-Transfer früh buchen und sparen", ru: "Бронируйте трансфер из Даламана заранее и экономьте", tr: "Dalaman transferinizi erken ayırtın, fırsatlardan yararlanın", lt: "Užsisakykite pervežimą iš Dalamano iš anksto ir sutaupykite" },
  LAST_MINUTE: { en: "Last-minute plans? Check our transfer offers", de: "Kurzfristige Reise? Entdecken Sie unsere Transferangebote", ru: "Поездка в последний момент? Посмотрите предложения на трансферы", tr: "Son dakika transfer fırsatlarını inceleyin", lt: "Paskutinės minutės planai? Peržiūrėkite pasiūlymus" },
  CLEAN_TRAVEL: { en: "Private airport transfers at discounted fares", de: "Private Flughafentransfers zum Sparpreis", ru: "Частные трансферы из аэропорта со скидкой", tr: "Özel havalimanı transferlerinde fiyat fırsatları", lt: "Privatūs pervežimai iš oro uosto su nuolaida" },
  GOLD_LINE: { en: "Save on private transfers from Dalaman Airport", de: "Sparen Sie bei Privattransfers ab Flughafen Dalaman", ru: "Скидки на частные трансферы из аэропорта Даламана", tr: "Dalaman Havalimanı'ndan özel transfer fırsatları", lt: "Sutaupykite keliaudami iš Dalamano oro uosto" },
  MED_BREEZE: { en: "From Dalaman to the coast for less", de: "Von Dalaman günstiger an die Küste", ru: "Из Даламана на побережье со скидкой", tr: "Dalaman'dan sahil beldelerine transfer fırsatları", lt: "Iš Dalamano į pakrantę pigiau" },
  SOFT_NEUTRAL: { en: "Save on the ride to your hotel or villa", de: "Sparen Sie bei der Fahrt zum Hotel oder zur Villa", ru: "Поездка до отеля или виллы со скидкой", tr: "Otelinize veya villanıza transfer fırsatları", lt: "Į viešbutį ar vilą vykite pigiau" },
  AIRPORT_MOTION: { en: "Landing at Dalaman? Save on your onward transfer", de: "Landung in Dalaman? Sparen Sie beim Transfer", ru: "Прилетаете в Даламан? Сэкономьте на трансфере", tr: "Dalaman'a mı geliyorsunuz? Transfer fırsatlarını inceleyin", lt: "Leidžiatės Dalamane? Sutaupykite tęsdami kelionę" },
}

const copy = {
  en: { offer: 'Special offer', region: 'Current transfer offer', included: 'Already included in the fare', payment: 'No deposit. Pay your driver in cash.', fare: 'See transfer prices', routeFares: 'See transfer prices' },
  de: { offer: 'Aktuelles Angebot', region: 'Aktuelles Transferangebot', included: 'Bereits im Fahrpreis enthalten', payment: 'Keine Anzahlung. Bar beim Fahrer zahlen.', fare: 'Transferpreise ansehen', routeFares: 'Transferpreise ansehen' },
  ru: { offer: 'Спецпредложение', region: 'Текущее предложение на трансфер', included: 'Скидка уже включена в стоимость', payment: 'Без предоплаты. Оплата водителю наличными.', fare: 'Посмотреть цены на трансфер', routeFares: 'Посмотреть цены на трансфер' },
  tr: { offer: 'Özel fırsat', region: 'Güncel transfer fırsatı', included: 'Fiyata zaten dahil', payment: 'Ön ödeme yok. Şoförünüze nakit ödeyin.', fare: 'Transfer fiyatlarını görün', routeFares: 'Güzergâhınızın fiyatlarını görün' }, lt: { offer: "Specialus pasiūlymas", region: "Aktualus pervežimo pasiūlymas", included: "Jau įskaičiuota į kainą", payment: "Be avanso. Mokėkite vairuotojui grynaisiais.", fare: "Peržiūrėti kainas", routeFares: "Peržiūrėti kainas" },
}
const ukYear = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric' })
const ukTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function campaignBannerContent(campaign: BannerCampaign, language: Language | 'tr', now = Date.now()) {
  const labels = copy[language]
  const discount = campaignBannerDiscount(campaign, language)
  const template = campaignBannerAppearance(campaign).template
  const fullDate = londonCampaignEndDate(campaign.endsAt, language)
  const expiry = Date.parse(campaign.endsAt ?? '')
  const locale = language === 'lt' ? 'lt-LT' : language === 'de' ? 'de-DE' : language === 'ru' ? 'ru-RU' : language === 'tr' ? 'tr-TR' : 'en-GB'
  const date = fullDate && ukYear.format(expiry - 1) === ukYear.format(now)
    ? new Intl.DateTimeFormat(locale, { timeZone: 'Europe/London', day: 'numeric', month: 'long' }).format(expiry - 1)
    : fullDate
  const time = date ? ukTime.format(expiry) : ''
  const deadline = date ? {
    en: `Book by ${date}${time !== '00:00' ? ` · ${time} UK time` : ''}`,
    de: `Bis ${date}${time !== '00:00' ? `, ${time} Uhr (UK-Zeit)` : ''} buchen`,
    ru: `Бронируйте по ${date}${time !== '00:00' ? ` до ${time} по времени Великобритании` : ''}`,
    tr: `Son rezervasyon: ${date}${time !== '00:00' ? ` · ${time} Birleşik Krallık saati` : ''}`, lt: `Užsisakykite iki ${date}${time !== '00:00' ? ` · ${time} JK laiku` : ''}`,
  }[language] : ''
  const values: Record<string, string> = { name: campaign.name?.trim() || labels.offer, discount, endDate: fullDate }
  const override = language === 'tr' || language === 'lt' ? undefined : campaign.bannerMessage?.[language]?.trim()
  const custom = override?.replace(/\{(name|discount|endDate)\}/g, (_, key: string) => values[key])
  const small = campaign.type === 'PERCENTAGE' && campaign.value === 5
  const exact = {
    en: `${discount} off ${campaign.restricted ? 'selected transfers' : 'transfers'}`,
    de: `${discount} Rabatt auf ${campaign.restricted ? 'ausgewählte Transfers' : 'Transfers'}`,
    ru: `Скидка ${discount} на ${campaign.restricted ? 'некоторые трансферы' : 'трансферы'}`,
    tr: `${campaign.restricted ? 'Seçili transferlerde' : 'Transferlerde'} ${discount} indirim`, lt: `${discount} nuolaida ${campaign.restricted ? 'atrinktiems pervežimams' : 'pervežimams'}`,
  }[language]
  const christmas = template === 'XMAS_CLASSIC' || template === 'XMAS_PREMIUM'
  const restrictedScope = {
    en: 'Selected transfers only',
    de: 'Nur ausgewählte Transfers',
    ru: 'Только на отдельные трансферы',
    tr: 'Yalnızca seçili transferlerde', lt: "Tik atrinktiems pervežimams",
  }[language]
  const themedHeadline = christmas && campaign.restricted && small ? {
    en: 'Christmas offer on selected Dalaman transfers',
    de: 'Weihnachtsangebot für ausgewählte Dalaman-Transfers',
    ru: 'Рождественское предложение на отдельные трансферы из Даламана',
    tr: 'Seçili Dalaman transferlerinde Noel fırsatları', lt: "Kalėdinis pasiūlymas atrinktiems pervežimams iš Dalamano",
  }[language] : themeHeadlines[template][language]
  const showExact = !small && (!override?.includes('{discount}') || campaign.restricted)
  const showScope = small && campaign.restricted && (!christmas || !!custom)
  const headline = [custom || themedHeadline, showExact ? exact : showScope ? restrictedScope : ''].filter(Boolean).join(' · ')
  return { headline, deadline, routeFares: labels.routeFares, payment: labels.payment, included: campaign.priceIncludesDiscount ? labels.included : '' }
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
.dw-campaign-main:hover .dw-campaign-track,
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
 .dw-campaign-group[data-copy] { display:none; }
}
`

export function CampaignBannerView({ campaign, language, fareHref, onFareClick, now }: {
  campaign: BannerCampaign; language: Language; fareHref?: string | null; onFareClick?: () => void; now?: number;
}) {
  const descriptionId = useId()
  const [previewNow] = useState(Date.now)
  const labels = copy[language]
  const { headline, deadline, routeFares, payment, included } = campaignBannerContent(campaign, language, now ?? previewNow)
  const appearance = campaignBannerAppearance(campaign)
  const pattern = bannerPattern(appearance.template) ?? bannerPattern('CLEAN_TRAVEL')
  const moving = campaign.bannerSpeed !== 0
  const style = { '--banner-pattern': pattern, '--banner-bg': appearance.background, '--banner-text': appearance.text, '--banner-speed': `${appearance.speed}s` } as CSSProperties
  const hasFareAction = fareHref !== null
  const fareInSecondMessage = !deadline && hasFareAction
  const messages = [headline, deadline || (fareInSecondMessage ? routeFares + ' →' : routeFares), payment]
  const content = <span className="dw-campaign-track" aria-hidden="true">
    {Array.from({ length: moving ? 10 : 1 }, (_, group) =>
      <span className="dw-campaign-group" key={group} data-copy={group > 0 || undefined}>
        <span className="dw-campaign-art" />
        {messages.map((message, index) => <span className="dw-campaign-item" data-message={index} key={index}>
          <strong className={index === 0 && group === 0 ? 'dw-campaign-headline dw-campaign-slide-text' : index === 1 && fareInSecondMessage ? 'dw-campaign-slide-text dw-campaign-cta' : 'dw-campaign-slide-text'}>{message}</strong>
          {index === 0 && included && <span className="dw-campaign-secondary">{included}</span>}
        </span>)}
        {deadline && hasFareAction && <span className="dw-campaign-item dw-campaign-secondary dw-campaign-cta">{labels.fare} →</span>}
      </span>)}
  </span>
  return <section className={`dw-campaign dw-campaign--${appearance.template}`} style={style} data-static={!moving} data-moving={moving} aria-label={labels.region}>
    <style>{bannerCss}</style>
    <span className="sr-only" id={descriptionId}>{[headline, included, deadline || routeFares, payment].filter(Boolean).join(' · ')}</span>
    {fareHref ? <Link className="dw-campaign-main" aria-label={labels.fare} aria-describedby={descriptionId} to={fareHref} onClick={onFareClick}>{content}</Link> : <div className="dw-campaign-main">{content}</div>}
  </section>
}

export type VisibleCampaignTheme = Pick<ReturnType<typeof campaignBannerAppearance>, 'template' | 'background' | 'text'>

export function CampaignBanner(props: {
  language?: string
  onThemeChange?: (theme: VisibleCampaignTheme | null) => void
} = {}) {
  const { language: globalLanguage, setLanguage } = useLanguage()
  const { pathname, search } = useLocation()
  const previewTheme = testCampaignTheme(typeof window === 'undefined' ? '' : (window.location?.hostname || ''), pathname, search)
  const language = props.language ? parseLanguage(props.language) : globalLanguage
  const route = matchLocalizedRoute(pathname)
  const bookingPath = language === 'tr' ? '/tr/booking' : '/booking'
  const fareHref = /^\/(?:tr\/)?booking(?:\/|$)/i.test(pathname) ? null
    : route ? `${bookingPath}?destination=${encodeURIComponent(localizedRouteCopy[route.slug].destination)}` : bookingPath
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
  return <>
    <div className="relative top-20 z-30 min-w-0" style={{ container: 'campaign-strip / inline-size' }}><div className={campaignStripWidthClass}>{active.map(campaign => <CampaignBannerView key={campaign.id} campaign={campaign} language={language} now={now} fareHref={fareHref} onFareClick={() => setLanguage(language)} />)}</div></div>
  </>
}
