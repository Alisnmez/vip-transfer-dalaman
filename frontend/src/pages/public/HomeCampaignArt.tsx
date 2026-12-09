import type { VisibleCampaignTheme } from '../../components/CampaignBanner'

type Slot = 'hero' | 'vehicle' | 'routes'

const style = `
.dw-home-art { position:absolute; pointer-events:none; user-select:none; }
.dw-home-art--left { left:clamp(12px,4vw,70px); top:24px; width:clamp(38px,9vw,132px); height:auto; opacity:.68; }
.dw-home-art--right { right:clamp(12px,4vw,70px); top:20px; width:clamp(80px,19vw,286px); height:auto; opacity:.72; }
.dw-home-art--edge { bottom:0; left:0; width:100%; height:clamp(12px,2.4vw,30px); opacity:.65; }
.dw-home-art--vehicle { top:0; right:0; width:24px; height:24px; opacity:.6; }
.dw-home-art--routes { top:28px; left:50%; transform:translateX(-50%); width:clamp(94px,18vw,225px); height:24px; opacity:.72; }
`

const pumpkin = 'M24 13c-4-7-10-4-12 0C3 9 2 24 11 27c4 2 7 0 11 0s7 2 11 0c9-3 8-18-1-14-2-4-8-7-12 0m3-2c-1-4 0-7 4-9M14 13c-3 4-4 10 0 14m16-14c3 4 4 10 0 14'
const star = 'M22 4l3.5 9.5 10 0.6-7.8 6.4 2.5 10-8.2-5.8-8.2 5.8 2.5-10-7.8-6.4 10-.6Z'
const frost = 'M24 0v24M24 7l-4-4m4 10-7-6m7 13-9-5M24 0H0m7 0 4 4m3-4 5 7m5-7L10 15m5-5h-5m10-5v5'
const bat = 'M12 32c14-2 23-10 29-19 0 9 6 13 13 14l4-9 5 8 5-8 4 9c7-1 13-5 13-14 6 9 15 17 29 19-21-3-32 6-37 16-6-7-10-7-14-4-4-3-8-3-14 4-5-10-16-19-37-16Z'

export function HomeCampaignArt({ theme, slot }: { theme: VisibleCampaignTheme | null; slot: Slot }) {
  if (theme?.template !== 'HALLOWEEN' && theme?.template !== 'XMAS_CLASSIC') return null
  const halloween = theme.template === 'HALLOWEEN'
  const artStyle = { color: theme.background }
  const heroStyle = { color: `color-mix(in srgb, ${theme.background} 62%, #fff)` }
  const svg = { 'aria-hidden': true as const, focusable: 'false' as const, 'data-home-campaign-art': theme.template,
    fill: 'none', stroke: 'currentColor', strokeWidth: 1.65, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

  if (slot === 'vehicle') return <svg {...svg} className="dw-home-art dw-home-art--vehicle" style={halloween ? artStyle : { color: '#7199b6' }} viewBox="0 0 24 24">
    <path d={halloween ? 'M24 1H1m23 0v22m-15-22q15 0 15 15M4 1q20 0 20 20M24 1L7 18m10-10 7 2m-13 3 3-12' : frost} />
  </svg>

  if (slot === 'routes') return <svg {...svg} className="dw-home-art dw-home-art--routes" style={artStyle} viewBox="0 0 180 34">
    <path d="M1 17h59m60 0h59" opacity=".58" />
    <g transform="translate(68 0)"><path d={halloween ? pumpkin : star} /></g>
    {!halloween && <path d="M63 26l3 2m-9-7 3 2m61-2-3 2m9 3-3 2" />}
  </svg>

  return <>
    <style>{style}</style>
    <svg {...svg} className="dw-home-art dw-home-art--left" style={heroStyle} viewBox="0 0 92 65">
      {halloween ? <>
        <path d="M1 1h88M1 1v59M1 1l36 57M1 1l69 35M2 14q8 1 11 6 3-6 10-7 0-7 4-12M2 27q15 1 22 11 6-8 19-9 0-14 9-28M2 43q22 0 31 16 11-11 24-10 3-20 18-31 0-10 9-17" />
        <path d="M69 36v12m-5 1 5 4 5-4m-9 9 4-5 4 5m-4-5c-7 0-7 10 0 10s7-10 0-10Z" />
      </> : <><g transform="translate(4 14) scale(.8)"><path d={star} /></g><path d="M61 1v30m-10-8 10 8 10-8m-21 6 11 8 11-8m-22 8 11 8 11-8m-11 8v7m17-35h9m-4.5-4.5v9" /></>}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--right" style={heroStyle} viewBox="0 0 244 78">
      {halloween ? <>
        <g transform="translate(101 19) scale(.75)"><path d={bat} /></g>
        <g transform="translate(22 2) scale(.46)"><path d={bat} /></g>
        <g transform="translate(196 34) scale(.9)"><path d={pumpkin} /></g>
      </> : <>
        <path d="M6 57c10 6 24 7 37 2l18-6c8-2 8-8 4-10M14 53v-7m34 7v-8M6 42c8 2 13 4 20 1l7-8h14l7 6c-5 5-12 7-22 7H14c-5 0-8-2-8-6Z" />
        <path d="M29 33c-2-9 6-15 13-10l5 4m-4 6 8 1 10-10m-9 10 31 2 21-5" />
        {[98, 155].map(x => <g key={x} transform={`translate(${x} 3)`}>
          <path d="M2 34c13 3 23 0 32-6l8-10 10-1 3-4-7-3-5 1-3 8-9 9-20 1-8-4m14 7-3 10-13 8m22-17 4 10-7 9m15-23 4 9 12-1m-15-13 4 5 12-1m-6-19-2-8 4-5m-3 10 6-6 2-4m-10 9-5-3-1-5" />
        </g>)}
        <path d="M208 22l24-11" strokeDasharray="2 6" /><path d="M237 5v10m-5-5h10" />
      </>}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--edge" style={heroStyle} viewBox="0 0 1000 26" preserveAspectRatio="none">
      <path d={halloween ? 'M0 19C144 3 268 24 473 21S784 4 1000 18' : 'M0 7c177-4 249 19 493 15s360-21 507-15'} />
      <path d={halloween ? 'M0 23C144 7 268 28 473 25S784 8 1000 22' : 'M0 11c177-4 249 19 493 15s360-21 507-15'} opacity=".46" />
    </svg>
  </>
}
