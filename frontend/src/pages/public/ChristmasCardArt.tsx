import { useId } from 'react'
import { frostFronds } from './frostFronds'

// Separate growth points along the glass edges give each fern its own direction and length.
const crystalSprays = [
  [152, 74, -12, .55], [149, 98, -30, .39], [151, 129, -8, .83],
  [150, 141, -35, .89], [146, 141, -55, .81], [115, 142, -73, .67],
  [79, 141, -83, .56], [51, 142, -66, .32],
] as const

export function ChristmasCardArt({ vehicle }: { vehicle: boolean }) {
  const id = useId()
  const fern = id + '-fern'
  const sprays = id + '-sprays'
  const glass = id + '-glass'
  const gilding = id + '-gold'
  return <>
    <svg aria-hidden="true" focusable="false" className="dw-home-art dw-home-art--card dw-home-art--frost"
      data-home-campaign-art="XMAS_CLASSIC" viewBox="0 0 150 140" preserveAspectRatio="none" fill="none">
      <defs>
        <path id={fern} d={frostFronds} />
        <g id={sprays}>
          {crystalSprays.map(([x, y, angle, scale]) =>
            <use key={x + ':' + y} href={'#' + fern} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`} />)}
        </g>
      </defs>
      <g data-home-art-motif="frost" strokeLinecap="round">
        <use href={'#' + sprays} transform="translate(-.6 .7)" stroke="#5d889e" strokeWidth="2.1" opacity=".58" />
        <use href={'#' + sprays} stroke="#fbffff" strokeWidth="1.45" />
        <path fill="#fff" opacity=".93" d="m138 54 1.1 3.8 2.8 1.1-2.8 1.1-1.1 4-1-4-3-1.1 3-1.1zM93 123l.8 3.3 2.7.8-2.7 1-.8 3.2-.8-3.2-2.6-1 2.6-.8z" />
      </g>
    </svg>
    {vehicle && <svg aria-hidden="true" focusable="false" className="dw-home-art dw-card-bauble"
      data-home-campaign-art="XMAS_CLASSIC" viewBox="0 0 52 66" fill="none">
      <defs>
        <radialGradient id={glass} cx="30%" cy="24%" r="83%">
          <stop stopColor="#ea9991" /><stop offset=".33" stopColor="#bd4650" />
          <stop offset=".72" stopColor="#913340" /><stop offset="1" stopColor="#5c2434" />
        </radialGradient>
        <linearGradient id={gilding} x2="1" y2=".8" gradientUnits="objectBoundingBox">
          <stop stopColor="#967138" /><stop offset=".45" stopColor="#faeac0" /><stop offset="1" stopColor="#b48b47" />
        </linearGradient>
      </defs>
      <g stroke="#b48c50" strokeWidth="1.2">
        <path d="M31 0v24M11 0v14" />
        <ellipse cx="31" cy="27" rx="2.3" ry="3" />
      </g>
      <path d="m11 13 1.6 4.7 4.5 1.2-4.5 1.5L11 25l-1.6-4.6-4.4-1.5 4.4-1.2z" fill={'url(#' + gilding + ')'} />
      <circle cx="31" cy="44" r="13" fill={'url(#' + glass + ')'} stroke="#853943" strokeWidth=".8" />
      <path d="M19.2 39.5q11.8 13.2 23.6 0M18.5 43q12.5 13.4 25 0" stroke="#f4d395" strokeWidth="1.15" />
      <path d="M22.4 38.8q1-3 4.1-4" stroke="#fff1d2" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M27.3 29h7.4l1.2 4.1-2.4-.5-2.5.8-2.2-.8-2.4.5z" fill={'url(#' + gilding + ')'} stroke="#a27e41" strokeWidth=".55" />
      <circle cx="31" cy="51" r="1.05" fill="#eed092" />
    </svg>}
  </>
}
