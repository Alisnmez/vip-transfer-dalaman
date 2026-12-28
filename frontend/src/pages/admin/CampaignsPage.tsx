import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { londonInput } from '../../features/booking/londonTime'
import { PartnerCampaigns } from './PartnerCampaigns'
import { listPartners, listOffers, saveOffer } from '../../features/booking/partnerAdminApi'
import type { Partner, PricingOffer, OfferChange } from '../../features/booking/partnerAdminApi'
import { campaignPricingChangeEvent, useTransferPrices } from '../../features/booking/useTransferPrices'
import { bookingVehicles } from '../../features/booking/bookingVehicles'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'
import { campaignDates, matchesCampaignSearch, offerValueError, toggleCampaignSelection } from './campaignForm'
import { CampaignBannerView, bannerPattern, bannerPalettes, campaignBannerAppearance, campaignBannerContent, campaignStripWidthClass, validBannerColor } from '../../components/CampaignBanner'
import type { BannerCampaign } from '../../components/CampaignBanner'
import type { BannerTemplate } from '../../features/booking/partnerAdminApi'
import { languages } from '../../shared/localization/language'
// Custom banner overrides are stored only for the existing server-supported languages.
type CampaignMessageLanguage = keyof typeof languages

const empty: OfferChange = { partnerId: null, code: null, name: '', active: false, startsAt: null, endsAt: null, dateBasis: 'BOOKING', discountType: 'PERCENTAGE', discountValue: 10, commissionType: null, commissionValue: null, usageLimit: null, destinations: [], vehicles: [], bannerEnabled: false, bannerTemplate: 'CLEAN_TRAVEL', bannerBackground: null, bannerTextColor: null, bannerMessage: {}, bannerSpeed: 24, priceIncludesDiscount: false }
const field = 'mt-1 w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-base font-normal focus:border-secondary focus:ring-secondary'
const secondaryButton = 'rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-admin-primary disabled:opacity-50'

type Choice = { value: string; label: string }
function SearchableChoices({ label, searchLabel, options, selected, onChange }: {
  label: string; searchLabel: string; options: Choice[]; selected: string[]; onChange: (values: string[]) => void
}) {
  const t = useAdminCopy()
  const [query, setQuery] = useState('')
  const hintId = useId()
  const visible = options.filter(option => matchesCampaignSearch(option.label, query))
  return <fieldset className="min-w-0 rounded-lg border border-outline-variant p-3">
    <legend className="px-1 text-sm font-semibold text-admin-primary">{t(label)}</legend>
    <p id={hintId} className="text-xs text-on-surface-variant">{selected.length ? t("[0] selected — only these are eligible.", selected.length) : t("All are eligible. Select items only to restrict this offer.")}</p>
    <label className="mt-2 block text-sm">{searchLabel}<input type="search" className={field} placeholder={searchLabel} value={query} onChange={event => setQuery(event.target.value)} /></label>
    <div className="mt-2 max-h-40 space-y-1 overflow-y-auto" aria-describedby={hintId}>
      {visible.map(option => <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded px-1 py-2 text-sm hover:bg-slate-50">
        <input type="checkbox" className="rounded border-outline-variant text-secondary focus:ring-secondary" checked={selected.includes(option.value)} onChange={() => onChange(toggleCampaignSelection(selected, option.value))} />{option.label}
      </label>)}
      {!visible.length && <p className="py-2 text-sm text-on-surface-variant">{options.length ? t("No matches. Try another search.") : t("No options available yet. All remain eligible.")}</p>}
    </div>
    <button type="button" disabled={!selected.length} onClick={() => onChange([])} className="mt-2 text-sm font-medium text-secondary underline disabled:opacity-50">{t("Clear selection (use all)")}</button>
  </fieldset>
}

export function CampaignsPage() {
  const t = useAdminCopy()
  const [partnerFilter, setPartnerFilter] = useState('')
  const [offers, setOffers] = useState<PricingOffer[]>([])
  const [partners, setPartners] = useState<Partner[]>([])
  const [draft, setDraft] = useState<OfferChange>(empty)
  const [id, setId] = useState<number>()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [selectionKey, setSelectionKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [mobilePreview, setMobilePreview] = useState(false)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!editorOpen || !dialog) return
    dialog.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog.close(); document.body.style.overflow = previousOverflow }
  }, [editorOpen])
  const [checkedAt, setCheckedAt] = useState(() => Date.now())
  const { prices } = useTransferPrices()
  const [previewLanguage, setPreviewLanguage] = useState<CampaignMessageLanguage>('en')
  const { processing, run } = useAsyncAction()
  useEffect(() => {
    let live = true
    Promise.all([listOffers(), listPartners()]).then(([o, p]) => {
      if (live) { setOffers(o); setPartners(p); setCheckedAt(Date.now()) }
    }).catch(() => { if (live) setLoadError('Unable to load offers. Refresh before creating or editing an offer.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])
  function patch(change: Partial<OfferChange>) { setDraft(current => ({ ...current, ...change })); setError(''); setNotice('') }
  function reset() { setId(undefined); setDraft(empty); setStart(''); setEnd(''); setError(''); setNotice(''); setSelectionKey(key => key + 1) }
  function create() { reset(); setEditorOpen(true) }
  function edit(offer: PricingOffer) {
    setEditorOpen(true)
    setId(offer.id); setDraft(offer); setStart(offer.startsAt ? londonInput(offer.startsAt) : ''); setEnd(offer.endsAt ? londonInput(offer.endsAt) : ''); setError(''); setNotice('')
    setSelectionKey(key => key + 1)
  }
  function duplicate(offer: PricingOffer) {
    reset()
    const copy: OfferChange = { ...offer, name: (offer.name.slice(0, 248) + ' (copy)'), active: false, version: undefined, code: offer.partnerId === null ? null : '', destinations: [...offer.destinations], vehicles: [...offer.vehicles], bannerMessage: { ...offer.bannerMessage } }
    const { id: _id, usedCount: _usedCount, version: _version, ...settings } = { ...offer, ...copy }
    void _id; void _usedCount; void _version
    setDraft(settings); setStart(offer.startsAt ? londonInput(offer.startsAt) : ''); setEnd(offer.endsAt ? londonInput(offer.endsAt) : ''); setEditorOpen(true)
  }
  function toggle(offer: PricingOffer) {
    void run(async () => {
      setError(''); setNotice('')
      try {
        const updated = await saveOffer({ ...offer, active: !offer.active }, offer.id)
        setOffers(current => current.map(row => row.id === updated.id ? updated : row)); setCheckedAt(Date.now())
        window.dispatchEvent(new Event(campaignPricingChangeEvent)); setNotice('Campaign status saved.')
      } catch { setError('Unable to confirm campaign status. Refresh before retrying; the current settings have been kept on screen.') }
    })
  }
  function status(offer: PricingOffer) {
    if (!offer.active) return 'Inactive'
    if (offer.endsAt && Date.parse(offer.endsAt) <= checkedAt) return 'Expired'
    if (offer.startsAt && Date.parse(offer.startsAt) > checkedAt) return 'Scheduled'
    return 'Active'
  }
  const dates = campaignDates(start, end, false, draft)
  const valueError = offerValueError(draft.discountType, draft.discountValue, draft.usageLimit, offers.find(offer => offer.id === id)?.usedCount)
  const isCoupon = draft.partnerId !== null
  const bannerError = !isCoupon && (
    (draft.bannerBackground && !validBannerColor(draft.bannerBackground)) || (draft.bannerTextColor && !validBannerColor(draft.bannerTextColor))
    ? 'Use a six-digit hex colour (#RRGGBB), or leave it blank for the template default.'
    : draft.bannerSpeed !== undefined && draft.bannerSpeed !== 0 && (!Number.isInteger(draft.bannerSpeed) || draft.bannerSpeed < 8 || draft.bannerSpeed > 120)
      ? 'Banner speed must be a whole number from 8 to 120 seconds.' : ''
  )
  const preview: BannerCampaign = { ...draft, id: id ?? 0, type: draft.discountType, value: draft.discountValue, restricted: !!(draft.destinations.length || draft.vehicles.length), startsAt: dates.startsAt, endsAt: dates.endsAt }
  const appearance = campaignBannerAppearance(preview)
  const designGroup = (template: BannerTemplate) => {
    if (!bannerPattern(template)) return 'Classic'
    return ['CLEAN_TRAVEL', 'GOLD_LINE', 'MED_BREEZE', 'SOFT_NEUTRAL', 'AIRPORT_MOTION'].includes(template) ? 'Year-round' : 'Seasonal'
  }
  function selectBannerTemplate(template: BannerTemplate) {
    const next = { ...preview, bannerTemplate: template }
    // Explicitly choosing the classic preset should not reactivate the old automatic Gold default.
    const explicitBackground = campaignBannerAppearance(next).template !== template ? bannerPalettes[template].background : undefined
    patch(explicitBackground === undefined ? { bannerTemplate: template } : { bannerTemplate: template, bannerBackground: explicitBackground })
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || loadError) return
    const localError = dates.error || valueError || bannerError || (!draft.name.trim() ? 'Enter a name for this offer.' : '')
    if (localError) { setError(localError); return }
    void run(async () => {
      setError(''); setNotice('')
      try {
        await saveOffer({ ...draft, startsAt: dates.startsAt, endsAt: dates.endsAt }, id)
        setOffers(await listOffers()); setCheckedAt(Date.now()); reset(); setEditorOpen(false); window.dispatchEvent(new Event(campaignPricingChangeEvent)); setNotice('Offer saved.')
      } catch { setError('Unable to confirm save. Check values and refresh before retrying; the offer may have changed or the coupon code may already be in use.') }
    })
  }
  const destinations = [...new Set([...prices.map(price => price.destination), ...draft.destinations])].sort()
  const vehicles = [...bookingVehicles.map(vehicle => ({ value: vehicle.id, label: vehicle.name })),
    ...draft.vehicles.filter(value => !bookingVehicles.some(vehicle => vehicle.id === value)).map(value => ({ value, label: t("[0] (existing selection)", value) }))]
  const partner = partners.find(item => item.id === draft.partnerId)
  return <section className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="font-title-lg text-title-lg text-on-surface">{t("Campaign Management")}</h1>
      <p className="mt-2 text-sm text-on-surface-variant">{t("Manage discounts, affiliate coupons and separate booking bonus periods.")}</p></div>
      <button type="button" disabled={processing || loading || !!loadError} onClick={create} className="rounded-lg bg-admin-primary px-4 py-2 text-white">{t("+ Create Campaign")}</button>
    </div>
    {loading && <p role="status">{t("Loading offers...")}</p>}
    {loadError && <p role="alert" className="text-error">{t(loadError)}</p>}
    {!editorOpen && error && <p role="alert" className="text-error">{t(error)}</p>}
    {!editorOpen && notice && <p role="status" className="text-secondary">{t(notice)}</p>}
    {[{ title: 'General Offers', affiliate: false }, { title: 'Partner coupons', affiliate: true }].map(group => {
      const groupOffers = offers.filter(offer => (offer.partnerId !== null) === group.affiliate)
      const visibleOffers = group.affiliate && partnerFilter
        ? groupOffers.filter(offer => String(offer.partnerId) === partnerFilter)
        : groupOffers
      return <section key={group.title} aria-label={t(group.title)} className={`space-y-4 rounded-2xl border p-4 sm:p-6 ${group.affiliate ? 'border-teal-200 bg-teal-50' : 'border-indigo-200 bg-indigo-50'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-bold text-admin-primary">{t(group.title)}</h2>
          <p className="mt-1 text-sm text-slate-700">{group.affiliate ? t("Codes guests enter at checkout, grouped here by referral partner.") : t("Public discounts for eligible transfers.")}</p>
        </div>
        {group.affiliate && <Link to="/admin/partners" className="rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-semibold text-teal-900">{t("Manage partners")}</Link>}
      </div>
      {group.affiliate && <label className="block max-w-sm text-sm font-semibold">{t("Filter by partner")} <select className={field} value={partnerFilter} onChange={event => setPartnerFilter(event.target.value)}>
          <option value="">{t("All partners")}</option>
          {partners.map(item => <option key={item.id} value={item.id}>{item.name}{item.archived ? ' ' + t("(archived)") : ''}</option>)}
        </select>
      </label>}
      {!loading && !loadError && visibleOffers.length === 0 && <p className="text-sm text-on-surface-variant">{partnerFilter && group.affiliate ? t("No coupons for this partner.") : t("No offers in this group.")}</p>}
      <div className="grid gap-3 lg:grid-cols-2">{visibleOffers.map(offer => <article key={offer.id} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold text-admin-primary">{offer.name}</h3><p className="text-sm">{offer.discountValue}{offer.discountType === 'PERCENTAGE' ? '%' : ' ' + t("GBP / transfer")} · {t(status(offer))}</p></div>
          <button type="button" role="switch" aria-label={t("Enable [0]", offer.name)} aria-checked={offer.active} disabled={processing || loading || !!loadError || editorOpen} onClick={() => toggle(offer)} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 ${offer.active ? 'bg-green-700' : 'bg-slate-400'}`}><span aria-hidden="true" className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${offer.active ? 'translate-x-5' : ''}`} /></button>
        </div>
        {!group.affiliate && offer.code && <p className="break-words text-sm">{t("Coupon:")} {offer.code}</p>}
        {group.affiliate && <dl className="grid gap-3 rounded-lg bg-teal-50 p-3 text-sm sm:grid-cols-2">
          <div><dt className="text-teal-800">{t("Partner")}</dt><dd className="break-words font-semibold">{partners.find(item => item.id === offer.partnerId)?.name ?? t("Partner #[0]", offer.partnerId)}</dd></div>
          <div><dt className="text-teal-800">{t("Coupon code")}</dt><dd className="break-all font-mono font-bold">{offer.code || '—'}</dd></div>
        </dl>}
        <p className="text-sm">{t("Starts:")} {offer.startsAt ? londonInput(offer.startsAt).replace('T', ' ') : t("No restriction")}<br/>{t("Ends:")} {offer.endsAt ? londonInput(offer.endsAt).replace('T', ' ') : t("No restriction")} {t("(UK)")}</p>
        <p className="text-xs text-on-surface-variant">{t("Usage:")} {offer.usedCount}/{offer.usageLimit ?? t("Unlimited")} · {offer.dateBasis === 'BOOKING' ? t("Booking dates") : t("Travel dates")}{offer.bannerEnabled ? ' ' + t("· Banner enabled") : ''}{offer.priceIncludesDiscount ? ' ' + t("· Already included in tariff") : ''}</p>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={processing || editorOpen} className={secondaryButton} onClick={() => edit(offer)}>{t("Edit")}</button><button type="button" disabled={processing || editorOpen} className={secondaryButton} onClick={() => duplicate(offer)}>{t("Duplicate")}</button></div>
      </article>)}</div>
    </section>})}
    {editorOpen && <dialog ref={dialogRef} aria-labelledby="campaign-editor-title" className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-6xl overflow-y-auto bg-white p-0 text-on-surface shadow-2xl backdrop:bg-slate-950/45" onCancel={event => {
      event.preventDefault()
      if (!processing) { reset(); setEditorOpen(false) }
    }}><form id="offer-editor" onSubmit={submit} className="space-y-4 p-4 sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-secondary">{t("Extra discounts & partner coupons")}</p>
        <button type="button" className="float-right rounded-lg px-3 py-2 text-sm text-secondary" disabled={processing} onClick={() => { reset(); setEditorOpen(false) }}>{t("Close")}</button>
        <h2 id="campaign-editor-title" className="mt-1 text-xl font-bold text-admin-primary">{id === undefined ? t("Create offer") : t("Edit offer")}</h2>
        <p className="mt-1 text-sm text-on-surface-variant">{t("An extra discount changes the eligible transfer price unless it is already included in the published tariff. Saved changes do not rewrite historical booking terms.")}</p>
      </div>
      <fieldset disabled={processing || loading || !!loadError} className="min-w-0 space-y-4 disabled:opacity-60">
        <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-bold text-admin-primary">{t("1. Offer details")}</legend>
          <label className="text-sm font-medium"><span>{t("Name")}</span><input id="offer-name" className={field} required maxLength={255} placeholder={t("e.g. Summer transfer discount")} value={draft.name} onChange={event => patch({ name: event.target.value })} /></label>
          <div><label className="text-sm font-medium"><span>{t("Partner")}</span><select className={field} disabled={id !== undefined} value={draft.partnerId ?? ''} onChange={event => patch(event.target.value ? { partnerId: Number(event.target.value), code: '', commissionType: 'FIXED', commissionValue: 0, bannerEnabled: false, priceIncludesDiscount: false } : { partnerId: null, code: null, commissionType: null, commissionValue: null })}>
            <option value="">{t("General campaign")}</option>{partners.filter(item => !item.archived || item.id === draft.partnerId).map(item => <option key={item.id} value={item.id}>{item.name}{!item.active || item.archived ? ' ' + t("(inactive)") : ''}</option>)}
          </select></label><p className="mt-1 text-xs text-on-surface-variant">{id !== undefined ? t("The partner cannot be changed after creation.") : t("Choose a partner for a coupon; leave General campaign for a public discount.")}</p></div>
          {isCoupon && <>
            <div><label className="text-sm font-medium"><span>{t("Coupon code")}</span><input className={field} required pattern="[A-Z0-9_-]+" maxLength={64} placeholder={t("e.g. VILLA10")} value={draft.code ?? ''} onChange={event => patch({ code: event.target.value.toUpperCase() })} /></label><p className="mt-1 text-xs text-on-surface-variant">{t("Letters, numbers, hyphens and underscores only. Guests enter this at checkout.")}</p></div>
            <p className="self-center rounded-lg bg-slate-50 p-3 text-sm">{t("Reservation commission:")} <strong>{t("£1.50 up to and including £70; £2 above £70.")}</strong> {t("Historical terms remain unchanged.")}</p>
          </>}
          <label className="text-sm font-medium"><span>{t("Discount type")}</span><select className={field} value={draft.discountType} onChange={event => patch({ discountType: event.target.value as 'PERCENTAGE' | 'FIXED' })}><option value="PERCENTAGE">{t("Percent (%)")}</option><option value="FIXED">{t("Fixed amount (GBP)")}</option></select></label>
          <div><label className="text-sm font-medium"><span>{t("Discount value")}</span><input className={field} type="number" min="0.01" max={draft.discountType === 'PERCENTAGE' ? '99.99' : undefined} step="0.01" required placeholder={draft.discountType === 'PERCENTAGE' ? t("e.g. 10") : t("e.g. 5.00")} value={draft.discountValue} aria-invalid={!!valueError} aria-describedby={valueError ? 'offer-value-error' : 'offer-discount-help'} onChange={event => patch({ discountValue: Number(event.target.value) })} /></label>
            <p id="offer-discount-help" className="mt-1 text-xs text-on-surface-variant">{draft.discountType === 'PERCENTAGE' ? t("Percentage off each eligible transfer; must be below 100%.") : t("GBP off each eligible transfer, not once per reservation.")}</p>
          </div>
          {!isCoupon && <div className="rounded-lg bg-slate-50 p-3 sm:col-span-2"><label className="flex items-start gap-2 text-sm font-semibold text-admin-primary"><input type="checkbox" className="mt-1 rounded border-outline-variant text-secondary focus:ring-secondary" checked={draft.priceIncludesDiscount ?? false} aria-describedby="offer-included-help" onChange={event => patch({ priceIncludesDiscount: event.target.checked })} />{t("Discount already included in published tariff")}</label><p id="offer-included-help" className="mt-1 text-xs text-on-surface-variant">{t("Enable only when the displayed tariff already includes this saving. The campaign will not apply an extra discount at checkout. Editing a name or banner does not change this setting.")}</p></div>}
        </fieldset>
        <fieldset className="grid min-w-0 gap-3 border-t border-outline-variant pt-4 sm:grid-cols-2">
          <legend className="pr-2 text-sm font-bold text-admin-primary">{t("2. Eligibility & timing")}</legend>
          <div><label className="text-sm font-medium"><span>{t("Date basis")}</span><select className={field} value={draft.dateBasis} onChange={event => patch({ dateBasis: event.target.value as 'BOOKING' | 'TRAVEL' })}><option value="BOOKING">{t("Booking date")}</option><option value="TRAVEL">{t("Travel date")}</option></select></label><p className="mt-1 text-xs text-on-surface-variant">{draft.dateBasis === 'BOOKING' ? t("Checks when the reservation is made, not the pickup date.") : t("Checks the scheduled transfer date, not when the reservation is made.")}</p></div>
          <div><label className="text-sm font-medium"><span>{t("Usage limit")}</span><input className={field} type="number" min="1" step="1" placeholder={t("Unlimited")} value={draft.usageLimit ?? ''} onChange={event => patch({ usageLimit: event.target.value ? Number(event.target.value) : null })} /></label><p className="mt-1 text-xs text-on-surface-variant">{t("Optional. Leave blank for unlimited use.")}</p></div>
          <label className="text-sm font-medium"><span>{t("Starts (UK time, GMT/BST)")}</span><input className={field} type="datetime-local" value={start} aria-describedby="offer-time-help offer-date-error" aria-invalid={!!dates.error} onChange={event => { setStart(event.target.value); setError(''); setNotice('') }} /></label>
          <label className="text-sm font-medium"><span>{t("Ends (UK time, GMT/BST)")}</span><input className={field} type="datetime-local" value={end} aria-describedby="offer-time-help offer-date-error" aria-invalid={!!dates.error} onChange={event => { setEnd(event.target.value); setError(''); setNotice('') }} /></label>
          <p id="offer-time-help" className="text-xs text-on-surface-variant sm:col-span-2">{t("UK time (GMT/BST). Start is included; end is exclusive. To include the whole last day, end at 00:00 the following day. Blank dates mean no start/end restriction.")}</p>
          <p id="offer-date-error" role={dates.error ? 'alert' : undefined} className="text-sm text-error sm:col-span-2">{t(dates.error)}</p>
          <SearchableChoices key={`destinations-${selectionKey}`} label={t("Destinations (none = all)")} searchLabel={t("Search destinations")} options={destinations.map(value => ({ value, label: value }))} selected={draft.destinations} onChange={values => patch({ destinations: values })} />
          <SearchableChoices key={`vehicles-${selectionKey}`} label={t("Vehicles (none = all)")} searchLabel={t("Search vehicles")} options={vehicles} selected={draft.vehicles} onChange={values => patch({ vehicles: values })} />
        </fieldset>
        {!isCoupon && <fieldset className="min-w-0 space-y-4 border-t border-outline-variant pt-4">
          <legend className="pr-2 text-sm font-bold text-admin-primary">{t("3. Public campaign banner")}</legend>
          <div className="rounded-lg bg-slate-50 p-3"><label className="flex items-center gap-2 text-sm font-semibold text-admin-primary"><input type="checkbox" role="switch" className="rounded border-outline-variant text-secondary focus:ring-secondary" checked={draft.bannerEnabled ?? false} onChange={event => patch({ bannerEnabled: event.target.checked })} />{t("Show campaign banner")}</label><p className="mt-1 text-xs text-on-surface-variant">{t("Only active general campaigns using booking dates appear publicly during their start/end window. A travel-date campaign never appears in the public banner.")}</p></div>
          {draft.bannerEnabled && draft.dateBasis === 'TRAVEL' && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t("This banner is configured but hidden publicly because the campaign uses travel dates. Choose Booking date to make it eligible.")}</p>}
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <fieldset className="min-w-0 sm:col-span-2">
              <legend className="mb-2 text-sm font-semibold">{t("Banner design")}</legend>
              {['Year-round', 'Seasonal', 'Classic'].map(group => <details key={group} open={group === 'Year-round' || group === designGroup(appearance.template) || undefined} className="border-b border-outline-variant py-2">
                <summary className="cursor-pointer text-sm font-medium">{t(group)}</summary>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(Object.keys(bannerPalettes) as BannerTemplate[]).filter(template => designGroup(template) === group).map(template => {
                    const palette = bannerPalettes[template]
                    return <label key={template} className={`cursor-pointer rounded-lg border p-2 text-xs ${appearance.template === template ? 'border-secondary ring-1 ring-secondary' : 'border-outline-variant'}`}>
                      <span aria-hidden="true" className="mb-2 block h-10 rounded" style={{ backgroundColor: palette.background, backgroundImage: bannerPattern(template), backgroundSize: '132px auto' }} />
                      <input type="radio" name="banner-design" checked={appearance.template === template} onChange={() => selectBannerTemplate(template)} /> {t(palette.label)}
                    </label>
                  })}
                </div>
              </details>)}
            </fieldset>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.bannerSpeed !== 0} onChange={event => patch({ bannerSpeed: event.target.checked ? 24 : 0 })} />{t("Animate banner messages and background")}</label>
            <div><label className="text-sm font-medium">{t("Scroll cycle (seconds)")}<input className={field} type="number" disabled={draft.bannerSpeed === 0} min="8" max="120" step="1" value={draft.bannerSpeed === 0 ? '' : draft.bannerSpeed === undefined ? 24 : Number.isFinite(draft.bannerSpeed) ? draft.bannerSpeed : ''} aria-describedby="offer-speed-help" onChange={event => patch({ bannerSpeed: event.target.value === '' ? NaN : Number(event.target.value) })} /></label><p id="offer-speed-help" className="mt-1 text-xs text-on-surface-variant">{t("8–120 seconds. Higher values move more slowly. Guests can pause; reduced-motion preferences are respected.")}</p></div>
            <div><label className="text-sm font-medium">{t("Background colour override")}<input className={field} placeholder={bannerPalettes[appearance.template].background} pattern="#[0-9a-fA-F]{6}" maxLength={7} value={draft.bannerBackground ?? ''} onChange={event => patch({ bannerBackground: event.target.value || null })} /></label><div className="mt-2 flex items-center gap-2"><input aria-label={t("Pick banner background colour")} type="color" className="h-8 w-10 cursor-pointer rounded border border-outline-variant" value={appearance.background} onChange={event => patch({ bannerBackground: event.target.value })} /><button type="button" className="text-xs text-secondary underline" onClick={() => patch({ bannerBackground: null })}>{t("Use template background")}</button></div></div>
            <div><label className="text-sm font-medium">{t("Text colour override")}<input className={field} placeholder={bannerPalettes[appearance.template].text} pattern="#[0-9a-fA-F]{6}" maxLength={7} value={draft.bannerTextColor ?? ''} onChange={event => patch({ bannerTextColor: event.target.value || null })} /></label><div className="mt-2 flex items-center gap-2"><input aria-label={t("Pick banner text colour")} type="color" className="h-8 w-10 cursor-pointer rounded border border-outline-variant" value={appearance.text} onChange={event => patch({ bannerTextColor: event.target.value })} /><button type="button" className="text-xs text-secondary underline" onClick={() => patch({ bannerTextColor: null })}>{t("Use template text colour")}</button></div></div>
          </div>
          <p id="offer-banner-message-help" className="text-xs text-on-surface-variant">{t("Optional first message in each language. The selected theme supplies the default headline. The deadline follows your campaign dates, and offers other than 5% show the actual discount. Safe placeholders:")} {'{name}'}, {'{discount}'}, {'{endDate}'} {t("(last included UK day). HTML is displayed as text. Check readability after changing colours.")}</p>
          <div className="grid min-w-0 gap-3 lg:grid-cols-3">{(Object.keys(languages) as CampaignMessageLanguage[]).map(messageLanguage => <label key={messageLanguage} className="min-w-0 text-sm font-medium">{languages[messageLanguage]} message<textarea className={`${field} min-h-24 resize-y`} lang={messageLanguage} rows={3} aria-describedby="offer-banner-message-help" placeholder={campaignBannerContent({ ...preview, bannerMessage: {} }, messageLanguage).headline} value={draft.bannerMessage?.[messageLanguage] ?? ''} onChange={event => patch({ bannerMessage: { ...draft.bannerMessage, [messageLanguage]: event.target.value } })} /></label>)}</div>
          {bannerError && <p role="alert" className="text-sm text-error">{t(bannerError)}</p>}
          <div className="-mx-4 min-w-0 border-y border-outline-variant py-3 sm:mx-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-4"><h3 className="text-sm font-semibold text-admin-primary">{t("Live banner preview")}</h3><label className="flex items-center gap-2 text-sm">{t("Language")}<select className="rounded-lg border border-outline-variant bg-white px-2 py-1" value={previewLanguage} onChange={event => setPreviewLanguage(event.target.value as CampaignMessageLanguage)}>{(Object.keys(languages) as CampaignMessageLanguage[]).map(value => <option key={value} value={value}>{languages[value]}</option>)}</select></label></div>
            <label className="mb-2 flex items-center gap-2 px-4 text-sm"><input type="checkbox" checked={mobilePreview} onChange={event => setMobilePreview(event.target.checked)} />{t("Mobile width (414px)")}</label>
            <div style={{ container: 'campaign-strip / inline-size', maxWidth: mobilePreview ? 414 : undefined }}><div className={campaignStripWidthClass}><CampaignBannerView campaign={preview} language={previewLanguage} /></div></div>
            <p className="mt-2 text-xs text-on-surface-variant">{t("Preview remains visible while editing, even when the offer is inactive, banner is off, or dates are outside the current window. Save to publish eligible settings.")}</p>
          </div>
        </fieldset>}
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-admin-primary"><input type="checkbox" role="switch" className="rounded border-outline-variant text-secondary focus:ring-secondary" checked={draft.active} onChange={event => patch({ active: event.target.checked })} />{t("Active")}</label>
          <span className="text-xs text-on-surface-variant">{draft.active ? t("Enabled when the dates and other eligibility rules match.") : t("Saved as inactive; guests cannot use it yet.")}</span>
        </div>
      </fieldset>
      {valueError && <p id="offer-value-error" role="alert" className="text-sm text-error">{t(valueError)}</p>}
      <aside aria-label={t("Current offer draft")} className="rounded-lg border border-secondary/20 bg-secondary/5 p-3 text-sm">
        <h3 className="font-semibold text-admin-primary">{t("Current draft")}</h3>
        <p className="mt-1 break-words">{draft.name || t("Unnamed offer")} · {isCoupon ? t("[0] coupon [1]", partner?.name || t('Partner'), draft.code || t('(add code)')) : t("General discount")} · {draft.discountType === 'PERCENTAGE' ? `${draft.discountValue}%` : t("£[0] per transfer", draft.discountValue)}{draft.priceIncludesDiscount ? ' ' + t("(already included in tariff; no extra discount)") : ''} · {draft.active ? t("Active") : t("Inactive")}</p>
        <p className="mt-1 text-xs text-on-surface-variant">{draft.dateBasis === 'BOOKING' ? t("Booking dates") : t("Travel dates")}: {start.replace('T', ' ') || t("No start restriction")} → {end.replace('T', ' ') || t("No end restriction")} {t("(UK; end excluded).")} {draft.destinations.length ? t("[0] destinations", draft.destinations.length) : t("All destinations")} · {draft.vehicles.length ? t("[0] vehicles", draft.vehicles.length) : t("All vehicles")} · {draft.usageLimit === null ? t("Unlimited use") : t("Limit: [0]", draft.usageLimit)}</p>
      </aside>
      {loadError && <p role="alert" className="text-sm text-error">{t(loadError)}</p>}
      {error && <p role="alert" className="text-sm text-error">{t(error)}</p>}{notice && <p role="status" className="text-sm text-secondary">{t(notice)}</p>}
      <div className="flex flex-wrap gap-3"><ProcessingButton type="submit" disabled={loading || !!loadError} processing={processing} processingLabel={t("Saving...")} className="rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">{t("Save offer")}</ProcessingButton><button type="button" disabled={processing} onClick={() => { reset(); setEditorOpen(false) }} className={secondaryButton}>{t("Cancel")}</button></div>
    </form></dialog>}
    <PartnerCampaigns />

  </section>
}
