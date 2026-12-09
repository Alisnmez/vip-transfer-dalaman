import type { VisibleCampaignTheme } from '../../components/CampaignBanner'
import { isCampaignThemeTestHost } from '../../components/testCampaignTheme'
import { goldLineTestScene, homeCampaignScenes, motifs } from './homeCampaignMotifs'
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

const cardFlourishes = {
  trail: 'M4 13h48m-31 4h39m-8-4 9-4h14m-21 8 8-3',
  coast: 'M4 14q8-5 16 0t16 0 16 0 16 0m-48 4q8-5 16 0t16 0 16 0',
  garland: 'M4 16q17 2 28-4t35-5M20 17q2-5 10-5m6 1q8 2 12-4m-2 2q2-5 11-5',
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

  if (slot === 'card') {
    const cardInk = classic ? '#4f789b' : theme.template === 'GOLD_LINE' && theme.background.toUpperCase() === '#202C35'
      ? `color-mix(in srgb, ${theme.text} 52%, #523810)` : ink.detail
    return <svg {...svg} className="dw-home-art dw-home-art--card" style={{ color: cardInk }} viewBox="0 0 128 22">
      {classic ? <>
        <path data-home-art-motif="frost" strokeWidth="1.25"
          d="M126 20H7m119 0V2m-5 18-9-13m4 13-9-7m0 7-10-10m4 10-10-4m4 4L82 7m7 13-10-6m0 6-10-10m3 10-8-5m0 5-10-8m3 8-10-5m0 5-9-5m-2 5-7-3" />
        <Drawing motif="snow" x={103} y={0} scale={.31} detail />
        <Drawing motif="snow" x={66} y={1} scale={.21} detail />
      </> : <>
        <path d={cardFlourishes[scene.edge]} strokeWidth="1.1" opacity=".77" />
        <Drawing motif={scene.divider} x={76} y={4} scale={.22} detail />
        <Drawing motif={scene.corner} x={101} y={0} scale={.33} detail />
      </>}
    </svg>
  }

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
