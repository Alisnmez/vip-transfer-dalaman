import type { VisibleCampaignTheme } from '../../components/CampaignBanner'
import { isCampaignThemeTestHost } from '../../components/testCampaignTheme'
import { goldLineTestScene, homeCampaignScenes, motifs } from './homeCampaignMotifs'
import './homeCampaignArt.css'

type Slot = 'hero' | 'vehicle' | 'routes'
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

function Drawing({ motif, x, y, scale, angle = 0 }: {
  motif: Motif; x: number; y: number; scale: number; angle?: number
}) {
  return <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${angle} 32 32)`} data-home-art-motif={motif}>
    <path d={motifs[motif]} />
  </g>
}

const edgePaths = {
  trail: 'M0 16c128-10 220 9 340 9s204-14 315-14 218 10 345 1',
  coast: 'M0 18c194-11 294 7 490 7s319-24 510-9',
  garland: 'M0 10c167 1 329 15 500 15S822 9 1000 10',
}

export function HomeCampaignArt({ theme, slot }: { theme: VisibleCampaignTheme | null; slot: Slot }) {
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

  if (slot === 'vehicle') return <svg {...svg} className="dw-home-art dw-home-art--vehicle" style={{ color: classic ? '#7199b6' : ink.detail }} viewBox="0 0 64 64">
    {classic
      ? <path data-home-art-motif="frost" d="M63 63V2m0 45L39 26m24 7-6-13m6 34L22 30m41 8-15-13M63 63H2m47 0L28 38m8 25-9-14m27 14L30 24m8 39L25 48" strokeWidth="2.4" />
      : <><Drawing motif={scene.corner} x={8} y={7} scale={.85} /><path d="M1 63h30m32 0V33" /></>}
  </svg>

  if (slot === 'routes') return <svg {...svg} className="dw-home-art dw-home-art--routes" style={{ color: ink.detail }} viewBox="0 0 180 34">
    <path d="M1 17h60m58 0h60" opacity=".56" strokeWidth="1.25" />
    <Drawing motif={scene.divider} x={77} y={4} scale={.41} />
    {classic && <Drawing motif="hoof" x={61} y={13} scale={.25} />}
  </svg>

  return <>
    <svg {...svg} className="dw-home-art dw-home-art--left" style={{ color: ink.hero }} viewBox="0 0 96 76">
      {scene.left.map(([motif, x, y, scale, angle]) => <Drawing key={x} {...{ motif, x, y, scale, angle }} />)}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--right" style={{ color: ink.hero }} viewBox="0 0 228 80">
      {scene.right.map(([motif, x, y, scale, angle]) => <Drawing key={x} {...{ motif, x, y, scale, angle }} />)}
      {classic && <path d="M78 34l22-1m43-7 11-3m46 1 18-9" opacity=".72" strokeDasharray="2 3.5" />}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--edge" style={{ color: ink.hero }} viewBox="0 0 1000 32" preserveAspectRatio="none">
      <path d={edgePaths[scene.edge]} strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
      <path d={edgePaths[scene.edge]} transform="translate(0 4)" opacity=".42" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
    </svg>
  </>
}
