import { useId, type CSSProperties } from 'react'
import type { VisibleCampaignTheme } from '../../components/CampaignBanner'
import { isCampaignThemeTestHost } from '../../components/testCampaignTheme'
import { goldLineTestScene, homeCampaignScenes, motifs } from './homeCampaignMotifs'
import { frostFronds } from './frostFronds'
import { sleighSilhouette } from './sleighSilhouette'
import { seasonalSilhouettes } from './seasonalSilhouettes'
import './homeCampaignArt.css'

type Slot = 'hero' | 'card' | 'routes'
type SeasonalTemplate = keyof typeof homeCampaignScenes
type Motif = keyof typeof motifs

function isSeasonal(template: VisibleCampaignTheme['template']): template is SeasonalTemplate {
  return Object.hasOwn(homeCampaignScenes, template)
}

function palette({ template, background, text }: VisibleCampaignTheme) {
  // Default gold-lettered themes use their existing gold ink. A custom strip background
  // otherwise drives the drawing so another Halloween colour, for example, stays distinct.
  const gilt = (template === 'GOLD_LINE' && background.toUpperCase() === '#202C35')
    || (template === 'XMAS_PREMIUM' && background.toUpperCase() === '#153D38')
    || (template === 'BLACK_FRIDAY' && background.toUpperCase() === '#1C1C20')
    || (template === 'LUX_HOLIDAY' && background.toUpperCase() === '#25383D')
  const ink = gilt ? text : background
  return {
    hero: `color-mix(in srgb, ${ink} 48%, white)`,
    detail: `color-mix(in srgb, ${ink} 64%, #293444)`,
  }
}

function Drawing({ motif, x, y, scale, angle = 0, detail = false }: {
  motif: Motif; x: number; y: number; scale: number; angle?: number; detail?: boolean
}) {
  return <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${angle} 32 32)`} data-home-art-motif={motif}>
    <path d={motifs[motif]} vectorEffect={detail ? 'non-scaling-stroke' : undefined} strokeWidth={detail ? 1.4 : undefined} />
  </g>
}

const cornerFlourishes = {
  trail: 'M150 128Q117 137 97 120T48 109m102-1q-33 10-53-5T55 92m95 27q-31 13-57-2T76 93',
  coast: 'M150 127q-19-4-31 4t-31-3-42-9m104-7q-17-5-32 4t-27-4-34-6m93 14q-23-9-37 1t-34-6',
  garland: 'M149 133q-24 0-46-11T61 92m84 47q-15-20-19-38l-8-20m11 26q-14 3-25-6m8 12q-19 6-27-2m8 5-11-13',
}
const edgePaths = {
  trail: 'M0 16c128-10 220 9 340 9s204-14 315-14 218 10 345 1',
  coast: 'M0 18c194-11 294 7 490 7s319-24 510-9',
  garland: 'M0 10c167 1 329 15 500 15S822 9 1000 10',
}

export function HomeCampaignArt({ theme, slot }: { theme: VisibleCampaignTheme | null; slot: Slot }) {
  const fernId = useId()
  if (!theme) return null
  const isTestGoldLine = theme.template === 'GOLD_LINE' && typeof window !== 'undefined'
    && isCampaignThemeTestHost(window.location.hostname)
  const scene = isSeasonal(theme.template) ? homeCampaignScenes[theme.template]
    : isTestGoldLine ? goldLineTestScene : null
  if (!scene) return null
  const ink = palette(theme)
  const classic = theme.template === 'XMAS_CLASSIC'
  const svg = {
    'aria-hidden': true as const, focusable: 'false' as const, 'data-home-campaign-art': theme.template,
    fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  }

  const illustration = isSeasonal(theme.template) && theme.template !== 'XMAS_CLASSIC'
    ? seasonalSilhouettes[theme.template] : null

  if (slot === 'card') {
    const cardTone = classic ? '#34689a' : theme.template === 'GOLD_LINE' && theme.background.toUpperCase() === '#202C35'
      ? `color-mix(in srgb, ${theme.text} 70%, #77511c)` : ink.detail
    const style = { '--dw-corner-tone': cardTone, color: classic ? '#f5fbff' : cardTone } as CSSProperties
    return <svg {...svg} className={`dw-home-art dw-home-art--card${classic ? ' dw-home-art--frost' : ''}`}
      style={style} viewBox="0 0 150 140" preserveAspectRatio="none">
      {classic ? <g data-home-art-motif="frost">
        <defs><path id={fernId} d={frostFronds} /></defs>
        <g transform="translate(149 139)" stroke="#fff" strokeWidth="1.1">
          {[[-7, 1.04], [-28, .81], [-45, .96], [-65, .71], [-81, 1.18]].map(([angle, scale]) =>
            <use key={angle} href={`#${fernId}`} transform={`rotate(${angle}) scale(${scale})`} />)}
        </g>
      </g> : <>
        <path d={cornerFlourishes[scene.edge]} strokeWidth=".9" opacity=".5" />
        {illustration
          ? <path data-home-art-motif={theme.template} d={illustration} transform="translate(46 57) scale(1.05)"
              stroke="none" fill="currentColor" fillRule="evenodd" />
          : <Drawing motif={scene.corner} x={86} y={65} scale={.82} detail />}
      </>}
    </svg>
  }

  if (slot === 'routes') return <svg {...svg} className="dw-home-art dw-home-art--routes" style={{ color: ink.detail }} viewBox="0 0 180 34">
    <path d="M1 17h60m58 0h60" opacity=".56" strokeWidth="1.25" />
    <Drawing motif={scene.divider} x={77} y={4} scale={.41} />
    <Drawing motif={classic ? "hoof" : scene.corner} x={61} y={13} scale={.25} />
  </svg>

  return <>
    <svg {...svg} className="dw-home-art dw-home-art--left" style={{ color: ink.hero }} viewBox="0 0 96 76">
      <Drawing motif={scene.left[0]} x={0} y={0} scale={1.08} />
      <Drawing motif={scene.left[1]} x={72} y={0} scale={.23} />
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--right" style={{ color: classic ? '#fff1d2' : ink.hero }}
      viewBox={classic ? '0 0 454 145' : '0 0 228 80'}>
      {classic ? <path data-home-art-motif="sleigh-team" fill="currentColor" stroke="none"
        fillRule="evenodd" d={sleighSilhouette} /> : illustration ?
        <path data-home-art-motif={theme.template} fill="currentColor" stroke="none" fillRule="evenodd"
          transform="translate(101 0) scale(1.22)" d={illustration} /> :
        <Drawing motif={scene.right[2]} x={160} y={7} scale={.93} />}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--edge" style={{ color: ink.hero }} viewBox="0 0 1000 32" preserveAspectRatio="none">
      <path d={edgePaths[scene.edge]} strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
      <path d={edgePaths[scene.edge]} transform="translate(0 4)" opacity=".42" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
    </svg>
  </>
}
