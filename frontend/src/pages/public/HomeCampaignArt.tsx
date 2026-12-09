import type { CSSProperties } from 'react'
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

// The Halloween reference sets the anchor positions. Theme data supplies shapes only.
const heroAnchors = {
  left: [[0, 0, 1.08], [72, 0, .23]],
  right: [[85, 0, .57], [130, 9, .65], [174, 13, .70]],
} as const

// Fine, forked fronds grow inward from the bottom-right, as in the Christmas reference.
const iceFronds = [
  'M150 140Q126 127 111 99T83 74M124 121l-1-26m-3 19-17-4m15-3-7-17m-3 6-14-2m24 13 3-10m-9 4-2-9m-18-8-7-1',
  'M150 140Q135 125 134 99T120 61M139 119l7-21m-9 11-11-8m9-1 6-15m-8 9-7-9m5 3 2-17m-7 6-9-6m10 11 1-10',
  'M150 140Q117 139 93 124T51 112M125 135l-17-19m8 18-21-1m11-6-7-14m2 14-13 1m5-4-10-12m4 8-11-1m6-4-5-7m0 9-12 1',
  'M148 140Q142 118 149 101T146 78M146 117l-5-12m7 4 2-11m-2-1-7-8M151 140Q133 138 122 131m15 6-6-10m1 8-11 0',
  'M147 139q-15-4-24-9t-17-5m25 8-8-10m4 8-13 2m4-5-7-6M144 137q-7-16-11-20m7 9-2-12m1 10-10-5',
]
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
    const cardTone = classic ? '#34689a' : theme.template === 'GOLD_LINE' && theme.background.toUpperCase() === '#202C35'
      ? `color-mix(in srgb, ${theme.text} 70%, #77511c)` : ink.detail
    const style = { '--dw-corner-tone': cardTone, color: classic ? '#f5fbff' : cardTone } as CSSProperties
    return <svg {...svg} className={`dw-home-art dw-home-art--card${classic ? ' dw-home-art--frost' : ''}`}
      style={style} viewBox="0 0 150 140">
      {classic ? <g data-home-art-motif="frost" strokeWidth="1.18">
        {iceFronds.map(d => <path key={d} d={d} />)}
        <Drawing motif="snow" x={121} y={65} scale={.22} />
        <Drawing motif="snow" x={107} y={87} scale={.13} />
        <Drawing motif="snow" x={69} y={103} scale={.12} />
      </g> : <>
        <path d={cornerFlourishes[scene.edge]} strokeWidth="1.15" opacity=".58" />
        <Drawing motif={scene.divider} x={73} y={97} scale={.43} detail />
        <Drawing motif={scene.corner} x={113} y={105} scale={.53} angle={scene.corner === 'web' ? 180 : 0} detail />
        <Drawing motif={scene.divider} x={124} y={44} scale={.31} detail />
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
      {heroAnchors.left.map(([x, y, scale], index) => <Drawing key={x} motif={scene.left[index]} {...{ x, y, scale }} />)}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--right" style={{ color: ink.hero }} viewBox="0 0 228 80">
      {heroAnchors.right.map(([x, y, scale], index) => <Drawing key={x} motif={scene.right[index]} {...{ x, y, scale }} />)}
      {classic && <path d="M118 22l13-1m37 5 10 2m38 0 9-5" opacity=".72" strokeDasharray="2 3.5" />}
    </svg>
    <svg {...svg} className="dw-home-art dw-home-art--edge" style={{ color: ink.hero }} viewBox="0 0 1000 32" preserveAspectRatio="none">
      <path d={edgePaths[scene.edge]} strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
      <path d={edgePaths[scene.edge]} transform="translate(0 4)" opacity=".42" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
    </svg>
  </>
}
