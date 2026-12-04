import { useEffect, useState } from 'react'
import { listPartners, listOffers, saveOffer } from '../../features/booking/partnerAdminApi'
import type { Partner, PricingOffer, OfferChange } from '../../features/booking/partnerAdminApi'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import { bookingVehicles } from '../../features/booking/bookingVehicles'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'

const empty: OfferChange = { partnerId: null, code: null, name: '', active: false, startsAt: null, endsAt: null, dateBasis: 'BOOKING', discountType: 'PERCENTAGE', discountValue: 10, commissionType: null, commissionValue: null, usageLimit: null, destinations: [], vehicles: [] }
const londonFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
function londonInput(iso: string) {
 const parts = Object.fromEntries(londonFormatter.formatToParts(new Date(iso)).map(p => [p.type,p.value]))
 return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute
}
function londonInstant(value: string) {
 const utc = Date.parse(value+':00Z')
 const matches = [utc, utc-3600000].filter(t => londonInput(new Date(t).toISOString())===value)
 if(matches.length!==1) throw new Error('Choose an unambiguous UK time outside the clock-change hour.')
 return new Date(matches[0]).toISOString()
}
const field = 'w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal'
export function CampaignsPage() {
 const [offers,setOffers] = useState<PricingOffer[]>([])
 const [partners,setPartners] = useState<Partner[]>([])
 const [draft,setDraft] = useState<OfferChange>(empty)
 const [id,setId] = useState<number>()
 const [error,setError] = useState('')
 const [notice,setNotice] = useState('')
 const [loading,setLoading] = useState(true)
 const { prices } = useTransferPrices()
 const { processing,run } = useAsyncAction()
 useEffect(() => { let live=true; Promise.all([listOffers(),listPartners()]).then(([o,p])=>{if(live){setOffers(o);setPartners(p)}}).catch(()=>{if(live)setError('Unable to load offers.')}).finally(()=>{if(live)setLoading(false)});return ()=>{live=false} },[])
 function patch(change: Partial<OfferChange>) { setDraft(d=>({...d,...change})) }
 function reset(){setId(undefined);setDraft(empty)}
 function submit(e: React.FormEvent<HTMLFormElement>){e.preventDefault();void run(async()=>{setError('');setNotice('');try{await saveOffer(draft,id);setOffers(await listOffers());reset();setNotice('Offer saved.')}catch{setError('Unable to confirm save. Check values and refresh before retrying.')}})}
 const destinations=[...new Set(prices.map(p=>p.destination))].sort()
 return <section className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
 <div><p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">Pricing management</p><h1 className="font-title-lg text-title-lg text-on-surface">Campaigns &amp; Coupons</h1></div>
 <form onSubmit={submit} className="glass-card space-y-4 rounded-xl p-4 sm:p-6"><h2 className="font-bold">{id===undefined?'Create offer':'Edit offer'}</h2>
 <p className="text-sm text-on-surface-variant">Campaign dates use UK time (GMT/BST). The end time is exclusive.</p><fieldset disabled={processing||loading} className="grid gap-4 sm:grid-cols-2">
 <label>Name<input className={field} required maxLength={255} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
 <label>Partner<select className={field} disabled={id!==undefined} value={draft.partnerId??''} onChange={e=>patch(e.target.value?{partnerId:Number(e.target.value),code:'',commissionType:'PERCENTAGE',commissionValue:5}:{partnerId:null,code:null,commissionType:null,commissionValue:null})}><option value="">General campaign</option>{partners.filter(p=>!p.archived||p.id===draft.partnerId).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 {draft.partnerId!==null&&<><label>Coupon code<input className={field} required pattern="[A-Z0-9_-]+" maxLength={64} value={draft.code??''} onChange={e=>patch({code:e.target.value.toUpperCase()})}/></label><label>Commission type<select className={field} value={draft.commissionType??'PERCENTAGE'} onChange={e=>patch({commissionType:e.target.value as 'PERCENTAGE'|'FIXED'})}><option value="PERCENTAGE">Percent</option><option value="FIXED">GBP</option></select></label><label>Commission value<input className={field} type="number" min="0" step="0.01" required value={draft.commissionValue??0} onChange={e=>patch({commissionValue:Number(e.target.value)})}/></label></>}
 <label>Discount type<select className={field} value={draft.discountType} onChange={e=>patch({discountType:e.target.value as 'PERCENTAGE'|'FIXED'})}><option value="PERCENTAGE">Percent</option><option value="FIXED">GBP</option></select></label>
 <label>Discount value<input className={field} type="number" min="0.01" step="0.01" required value={draft.discountValue} onChange={e=>patch({discountValue:Number(e.target.value)})}/></label>
 <label>Date basis<select className={field} value={draft.dateBasis} onChange={e=>patch({dateBasis:e.target.value as 'BOOKING'|'TRAVEL'})}><option value="BOOKING">Booking date</option><option value="TRAVEL">Travel date</option></select></label>
 {(['startsAt','endsAt'] as const).map(key=><label key={key}>{key==='startsAt'?'Starts (UK time, GMT/BST)':'Ends (UK time, GMT/BST)'}<input className={field} type="datetime-local" value={draft[key]?londonInput(draft[key]):''} onChange={e=>{try{patch({[key]:e.target.value?londonInstant(e.target.value):null});setError('')}catch{setError('Choose an unambiguous UK time outside the clock-change hour.')}}}/></label>)}
 <label>Usage limit<input className={field} type="number" min="1" step="1" value={draft.usageLimit??''} onChange={e=>patch({usageLimit:e.target.value?Number(e.target.value):null})}/></label>
 <label>Destinations (none = all)<select multiple className={field} value={draft.destinations} onChange={e=>patch({destinations:Array.from(e.target.selectedOptions,o=>o.value)})}>{destinations.map(d=><option key={d}>{d}</option>)}</select></label>
 <label>Vehicles (none = all)<select multiple className={field} value={draft.vehicles} onChange={e=>patch({vehicles:Array.from(e.target.selectedOptions,o=>o.value)})}>{bookingVehicles.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
 <label className="flex items-center gap-2"><input type="checkbox" checked={draft.active} onChange={e=>patch({active:e.target.checked})}/>Active</label>
 </fieldset><ProcessingButton type="submit" processing={processing} processingLabel="Saving..." className="rounded-lg bg-admin-primary px-4 py-2 text-white">Save offer</ProcessingButton><button type="button" disabled={processing} onClick={reset} className="ml-3 rounded-lg border px-4 py-2">Clear</button></form>
 {loading&&<p role="status">Loading offers...</p>}{error&&<p role="alert" className="text-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <div className="glass-card overflow-x-auto rounded-xl p-4"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-admin-primary text-white"><tr>{['Offer','Code','Discount','Status','Usage','Actions'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{offers.map(o=><tr key={o.id} className="border-t border-outline-variant"><td className="p-3">{o.name}</td><td className="p-3">{o.code??'—'}</td><td className="p-3">{o.discountValue}{o.discountType==='PERCENTAGE'?'%':' GBP'}</td><td className="p-3">{o.active?'Enabled':'Disabled'}</td><td className="p-3">{o.usedCount}/{o.usageLimit??'Unlimited'}</td><td className="p-3"><button type="button" disabled={processing} className="rounded-lg border px-3 py-2" onClick={()=>{setId(o.id);setDraft(o)}}>Edit</button></td></tr>)}</tbody></table></div></section>
}
