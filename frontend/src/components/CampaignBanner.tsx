import { useEffect, useState } from 'react'
import { request } from '../features/booking/api'
type TariffCampaign = { name: string; endsAt: string; currentTariff: boolean }
type Campaign = { id: number; type: 'PERCENTAGE' | 'FIXED'; value: number; restricted: boolean; endsAt: string | null }
export function CampaignBanner({ language }: { language: string }) {
 const [tariffs,setTariffs]=useState<TariffCampaign[]>([])
 useEffect(()=>{let live=true;request<TariffCampaign[]>((import.meta.env.VITE_API_BASE_URL||'')+'/partner-campaigns').then(data=>{if(live)setTariffs(data.filter(c=>c.currentTariff&&Date.parse(c.endsAt)>Date.now()))}).catch(()=>{});return()=>{live=false}},[])
 const [campaigns,setCampaigns]=useState<Campaign[]>([])
 useEffect(()=>{let live=true;const refresh=()=>{request<Campaign[]>((import.meta.env.VITE_API_BASE_URL||'')+'/campaigns').then(data=>{if(live)setCampaigns(data.filter(c=>!c.endsAt||Date.parse(c.endsAt)>Date.now()))}).catch(()=>{if(live)setCampaigns([])})};refresh();const timer=window.setInterval(refresh,30000);return()=>{live=false;window.clearInterval(timer)}},[])
 const active=campaigns
 if(!active.length&&!tariffs.length)return null
 const messages=active.map(c=>{const amount=c.type==='PERCENTAGE'?c.value+'%':'£'+c.value;return language==='de'?amount+' Rabatt auf '+(c.restricted?'ausgewählte Transfers':'Transfers'):language==='ru'?'Скидка '+amount+' на '+(c.restricted?'выбранные трансферы':'трансферы'):amount+' off '+(c.restricted?'selected transfers':'transfers')})
 if(tariffs.length)messages.push(language==='de'?'Aktuelle Angebotspreise sind bereits im angezeigten Preis enthalten.':language==='ru'?'Текущие цены по акции уже включены в указанную стоимость.':'Current offer prices are already included in the displayed fare.')
 return <div className="overflow-hidden bg-admin-primary px-4 py-2 text-center text-sm font-semibold text-white"><style>{'@keyframes campaign-scroll{from{transform:translateX(-100%)}to{transform:translateX(100%)}} @media(prefers-reduced-motion:no-preference){.campaign-scroll{animation:campaign-scroll 18s linear infinite}.campaign-scroll:hover{animation-play-state:paused}}'}</style><div className="campaign-scroll">{messages.join(' · ')}</div></div>
}
