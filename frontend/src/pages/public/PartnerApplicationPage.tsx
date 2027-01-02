import { partnerText } from '../../shared/localization/partnerPortal'
import { useState } from 'react'
import { useLanguage } from '../../shared/localization/language'
import { PublicNavbar } from './PublicNavbar'
import { request } from '../../features/booking/api'
import { createRetryKeyStore } from '../../features/booking/retryKeys'
const keys = createRetryKeyStore(null, () => crypto.randomUUID())
const field = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200'
// Translation only: the existing partner policy, thresholds and submission workflow are unchanged.
const partnerLt: Record<string, string> = {
  "DalamanWay partnerships": "DalamanWay partnerystė",
  "A better arrival for your guests.": "Patogesnė kelionės pradžia jūsų svečiams.",
  "A rewarding partnership for you.": "Naudinga partnerystė jums.",
  "For villa hosts, hotels, travel advisors and local businesses. Refer guests to a private Dalaman Airport transfer with your own customer discount code.": "Vilų šeimininkams, viešbučiams, kelionių konsultantams ir vietos įmonėms. Rekomenduokite svečiams privatų pervežimą iš Dalamano oro uosto ir suteikite jiems savo nuolaidos kodą.",
  "Apply to become a partner": "Tapkite partneriu",
  "Simple referrals": "Paprasta rekomenduoti",
  "Share your dedicated code. Your guests book directly with DalamanWay.": "Pasidalykite savo kodu. Svečiai užsisakys kelionę tiesiogiai per „DalamanWay“.",
  "Clear commission": "Aiškus komisinis atlygis",
  "Earn £1.50 on reservations up to £70, or £2 above £70, based on the final discounted booking total.": "Kai galutinė užsakymo suma po nuolaidos neviršija 70 £, gausite 1,50 £. Kai ji didesnė nei 70 £, gausite 2 £.",
  "Useful reporting": "Veiklos ataskaitos",
  "Receive weekly performance summaries, with monthly commission payment management.": "Kas savaitę gaukite rezultatų suvestines. Komisinio atlygio mokėjimai tvarkomi kas mėnesį.",
  "Grow together, one booking at a time": "Kiekvienas užsakymas padeda mums augti kartu",
  "Commission is earned once per reservation after the booking is completed and customer payment is received. A return booking counts once. Cancelled and fully refunded bookings do not qualify; partial refunds are reviewed.": "Komisinis atlygis skiriamas vieną kartą už įvykdytą ir kliento apmokėtą užsakymą. Kelionė į abi puses skaičiuojama vieną kartą. Atlygis neskiriamas už atšauktus užsakymus arba grąžinus visą sumą. Dalinio grąžinimo atvejai vertinami atskirai.",
  "Cumulative campaign bonuses": "Kaupiamosios kampanijos premijos",
  "Milestone bonuses accumulate within the agreed campaign period. The booking creation date, not the travel date, determines its campaign. Your saved booking terms remain valid after the campaign ends.": "Premijos už pasiektus tikslus sumuojamos per sutartą kampanijos laikotarpį. Kampanija nustatoma pagal užsakymo sukūrimo datą. Užfiksuotos užsakymo sąlygos galioja ir kampanijai pasibaigus.",
  "Applications are reviewed by our team. Applying does not automatically activate a partner account or discount.": "Paraiškas peržiūri mūsų komanda. Pateikus paraišką partnerio paskyra ir nuolaida automatiškai neaktyvinamos.",
  "Tell us about your business": "Papasakokite apie savo veiklą",
  "Application received": "Paraiška gauta",
  "Thank you. Our team will review your details and contact you about the next steps.": "Ačiū. Peržiūrėsime pateiktus duomenis ir susisieksime dėl tolesnių veiksmų.",
  "Your name": "Jūsų vardas",
  "Business email": "Darbo el. paštas",
  "Business or property name": "Įmonės ar apgyvendinimo vietos pavadinimas",
  "How would you refer guests?": "Kaip rekomenduotumėte mus svečiams?",
  "Website": "Interneto svetainė",
  "We use these details to review and respond to your application. For data access or removal requests, contact": "Šiuos duomenis naudojame jūsų paraiškai įvertinti ir į ją atsakyti. Jei norite susipažinti su duomenimis arba juos pašalinti, rašykite",
  "We could not confirm your application. Please try again; a retry will not create a duplicate.": "Nepavyko patvirtinti paraiškos. Bandykite dar kartą. Antra paraiška nebus sukurta.",
  "Sending application...": "Paraiška siunčiama…",
  "Send partner application": "Siųsti partnerystės paraišką"
}

const partnerTr: Record<string, string> = {
  "DalamanWay partnerships": "DalamanWay iş ortaklıkları",
  "A better arrival for your guests.": "Misafirleriniz için daha iyi bir karşılama.",
  "A rewarding partnership for you.": "Sizin için kazançlı bir iş ortaklığı.",
  "For villa hosts, hotels, travel advisors and local businesses. Refer guests to a private Dalaman Airport transfer with your own customer discount code.": "Villa sahipleri, oteller, seyahat danışmanları ve yerel işletmeler için. Kendi müşteri indirim kodunuzla misafirlerinizi özel Dalaman Havalimanı transferine yönlendirin.",
  "Apply to become a partner": "İş ortaklığına başvur",
  "Simple referrals": "Kolay yönlendirme",
  "Share your dedicated code. Your guests book directly with DalamanWay.": "Size özel kodunuzu paylaşın. Misafirleriniz doğrudan DalamanWay üzerinden rezervasyon yapar.",
  "Clear commission": "Şeffaf komisyon",
  "Earn £1.50 on reservations up to £70, or £2 above £70, based on the final discounted booking total.": "İndirim sonrası toplam rezervasyon tutarı üzerinden £70 ve altındaki rezervasyonlarda £1,50; £70 üzerindeki rezervasyonlarda £2 kazanın.",
  "Useful reporting": "Yararlı raporlar",
  "Receive weekly performance summaries, with monthly commission payment management.": "Haftalık performans özetleri ve aylık komisyon ödeme yönetimi.",
  "Grow together, one booking at a time": "Her rezervasyonda birlikte büyüyelim",
  "Commission is earned once per reservation after the booking is completed and customer payment is received. A return booking counts once. Cancelled and fully refunded bookings do not qualify; partial refunds are reviewed.": "Rezervasyon tamamlanıp müşteri ödemesi alındığında, rezervasyon başına bir kez komisyon kazanılır. Gidiş-dönüş rezervasyonu bir kez sayılır. İptal edilen ve tamamen iade edilen rezervasyonlar kapsam dışıdır; kısmi iadeler incelenir.",
  "Cumulative campaign bonuses": "Birikimli kampanya bonusları",
  "Milestone bonuses accumulate within the agreed campaign period. The booking creation date, not the travel date, determines its campaign. Your saved booking terms remain valid after the campaign ends.": "Hedef bonusları kararlaştırılan kampanya döneminde birikir. Kampanyayı seyahat tarihi değil, rezervasyonun oluşturulma tarihi belirler. Kaydedilen rezervasyon koşullarınız kampanya bittikten sonra da geçerli kalır.",
  "Applications are reviewed by our team. Applying does not automatically activate a partner account or discount.": "Başvurular ekibimiz tarafından incelenir. Başvuru, iş ortağı hesabını veya indirimi otomatik olarak etkinleştirmez.",
  "Tell us about your business": "İşletmeniz hakkında bilgi verin",
  "Application received": "Başvurunuz alındı",
  "Thank you. Our team will review your details and contact you about the next steps.": "Teşekkür ederiz. Ekibimiz bilgilerinizi inceleyip sonraki adımlar için sizinle iletişime geçecek.",
  "Your name": "Adınız",
  "Business email": "İş e-posta adresi",
  "Business or property name": "İşletme veya tesis adı",
  "How would you refer guests?": "Misafirleri nasıl yönlendireceksiniz?",
  "Website": "İnternet sitesi",
  "We use these details to review and respond to your application. For data access or removal requests, contact": "Bu bilgileri başvurunuzu incelemek ve yanıtlamak için kullanırız. Verilere erişim veya silme talepleri için iletişime geçin:",
  "We could not confirm your application. Please try again; a retry will not create a duplicate.": "Başvurunuzun alındığını doğrulayamadık. Tekrar deneyin; yeniden deneme mükerrer başvuru oluşturmaz.",
  "Sending application...": "Başvuru gönderiliyor...",
  "Send partner application": "İş ortaklığı başvurusunu gönder"
}
export function PartnerApplicationPage() {
 const { language } = useLanguage()
 const t = (message: string) => language === 'lt' ? partnerLt[message] ?? message : language === 'tr' ? partnerTr[message] ?? message : message
 const [name,setName]=useState(''),[email,setEmail]=useState(''),[business,setBusiness]=useState(''),[message,setMessage]=useState(''),[website,setWebsite]=useState('')
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('')
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');const slot=JSON.stringify({name,email,business,message});try{await request(`${import.meta.env.VITE_API_BASE_URL||''}/partner-applications`,{method:'POST',body:JSON.stringify({name,email,business,message,website,requestKey:keys.getOrCreate(slot)})});keys.clear(slot);setDone(true)}catch{setError('We could not confirm your application. Please try again; a retry will not create a duplicate.')}finally{setBusy(false)}}
 return <><PublicNavbar/><main className="pt-20 bg-slate-50 text-slate-900"><section className="bg-primary px-5 py-14 text-white sm:py-20"><div className="mx-auto max-w-6xl"><p className="text-sm font-bold uppercase tracking-widest text-teal-200">{t("DalamanWay partnerships")}</p><h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">{t("A better arrival for your guests.")}<br/><span className="text-teal-200">{t("A rewarding partnership for you.")}</span></h1><p className="mt-6 max-w-2xl text-lg text-white/85">{t("For villa hosts, hotels, travel advisors and local businesses. Refer guests to a private Dalaman Airport transfer with your own customer discount code.")}</p><a href="#partner-application" className="mt-8 inline-flex rounded-xl bg-white px-6 py-3 font-bold text-primary">{t("Apply to become a partner")}</a> <a className="mt-4 inline-flex rounded-xl border border-white px-6 py-3 font-bold text-white" href={language === 'tr' ? '/tr/partners/account' : '/partners/account'}>{partnerText(language)('login')}</a></div></section>
 <section className="mx-auto grid max-w-6xl gap-5 px-5 py-12 md:grid-cols-3">{[['Simple referrals','Share your dedicated code. Your guests book directly with DalamanWay.'],['Clear commission','Earn £1.50 on reservations up to £70, or £2 above £70, based on the final discounted booking total.'],['Useful reporting','Receive weekly performance summaries, with monthly commission payment management.']].map(([title,text])=><article key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold">{t(title)}</h2><p className="mt-3 leading-relaxed text-slate-600">{t(text)}</p></article>)}</section>
 <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 lg:grid-cols-2"><div><h2 className="text-3xl font-bold">{t("Grow together, one booking at a time")}</h2><p className="mt-4 leading-relaxed text-slate-600">{t("Commission is earned once per reservation after the booking is completed and customer payment is received. A return booking counts once. Cancelled and fully refunded bookings do not qualify; partial refunds are reviewed.")}</p><h3 className="mt-8 text-xl font-bold">{t("Cumulative campaign bonuses")}</h3><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{[[25,5],[50,15],[100,40],[250,125],[500,300],[1000,750]].map(([count,bonus])=><div key={count} className="rounded-xl bg-teal-50 p-4"><strong className="text-2xl text-teal-800">£{bonus}</strong><p className="text-sm">{language === 'lt' ? `Kai tinkamų užsakymų skaičius pasiekia ${count}` : language === 'tr' ? `${count} uygun rezervasyonda` : `at ${count} eligible bookings`}</p></div>)}</div><p className="mt-4 text-sm text-slate-600">{t("Milestone bonuses accumulate within the agreed campaign period. The booking creation date, not the travel date, determines its campaign. Your saved booking terms remain valid after the campaign ends.")}</p><p className="mt-6 text-sm">{t("Applications are reviewed by our team. Applying does not automatically activate a partner account or discount.")}</p></div>
 <div id="partner-application" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><h2 className="text-2xl font-bold">{t("Tell us about your business")}</h2>{done?<div role="status" className="mt-6 rounded-xl bg-teal-50 p-6"><h3 className="font-bold text-teal-900">{t("Application received")}</h3><p className="mt-2">{t("Thank you. Our team will review your details and contact you about the next steps.")}</p></div>:<form onSubmit={e=>{void submit(e)}} className="mt-6 space-y-4"><label className="block font-medium">{t("Your name")}<input className={field} required maxLength={255} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label className="block font-medium">{t("Business email")}<input type="email" className={field} required maxLength={254} autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="block font-medium">{t("Business or property name")}<input className={field} required maxLength={255} autoComplete="organization" value={business} onChange={e=>setBusiness(e.target.value)}/></label><label className="block font-medium">{t("How would you refer guests?")}<textarea className={field} rows={4} maxLength={2000} value={message} onChange={e=>setMessage(e.target.value)}/></label><div hidden aria-hidden="true"><label>{t("Website")}<input tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></label></div><p className="text-sm text-slate-600">{t("We use these details to review and respond to your application. For data access or removal requests, contact")} <a className="underline" href="mailto:info@dalamanway.com">info@dalamanway.com</a>.</p>{error&&<p role="alert" className="text-red-700">{t(error)}</p>}<button disabled={busy} className="w-full rounded-xl bg-primary px-6 py-3 font-bold text-white disabled:opacity-60">{t(busy?'Sending application...':'Send partner application')}</button></form>}</div></section></main></>
}
