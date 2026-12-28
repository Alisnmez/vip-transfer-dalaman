const londonFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export function londonInput(iso: string) {
 const parts = Object.fromEntries(londonFormatter.formatToParts(new Date(iso)).map(p => [p.type,p.value]))
 return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute
}
export function londonInstant(value: string) {
 const utc = Date.parse(value+':00Z')
 const matches = [utc, utc-3600000].filter(t => londonInput(new Date(t).toISOString())===value)
 if(matches.length!==1) throw new Error('Choose an unambiguous UK time outside the clock-change hour.')
 return new Date(matches[0]).toISOString()
}

// Ends are exclusive: midnight on 1 January includes 31 December, not 1 January.
export function londonCampaignEndDate(endsAt: string | null | undefined, language: string = 'en') {
 const instant = endsAt ? Date.parse(endsAt) : NaN
 if (!Number.isFinite(instant)) return ''
 const locale = language === 'lt' ? 'lt-LT' : language === 'de' ? 'de-DE' : language === 'ru' ? 'ru-RU' : language === 'tr' ? 'tr-TR' : 'en-GB'
 return new Intl.DateTimeFormat(locale, {
  timeZone: 'Europe/London', day: 'numeric', month: 'long', year: 'numeric',
 }).format(new Date(instant - 1))
}
