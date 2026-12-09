import type { BannerTemplate } from '../../features/booking/partnerAdminApi'

// Small hand-drawn vectors on a common 64 × 64 grid, shared across the four decorative zones.
export const motifs = {
  diamond: 'M6 22 17 10h30l11 12-26 32L6 22Zm0 0h52M17 10l5 12 10 32 10-32 5-12M22 22l10-12 10 12',
  spark: 'M32 5q2 24 27 27-25 2-27 27Q30 34 5 32 30 29 32 5ZM49 7v12m-6-6h12M13 44v12m-6-6h12',
  fireworks: 'M31 28V4m3 25 14-18M37 33l20-8m-19 12 21 5M35 41l11 15m-15-13v16m-4-18L15 56m9-19-20 5m21-9L5 24m22 5L14 12M48 4l3 2M8 11l2 3m46 38 3 2M31 33v4',
  champagne: 'M15 8h29l-2 17c-1 9-5 14-12 14s-11-5-12-14L15 8Zm3 14q12 4 24 0M30 39v16m-10 0h20M50 11l9-5m-6 14h7m-6 6 6 4',
  heart: 'M32 55C20 48 6 38 6 24 6 10 24 7 32 20c8-13 26-10 26 4 0 14-14 24-26 31ZM13 23c0-5 4-9 9-9',
  ribbon: 'M32 28C12 25 5 22 5 13s18-7 27 15C41 6 59 4 59 13s-7 12-27 15Zm0 0c-2 17-11 20-12 30l-7-8-7 1c3-13 18-13 26-23Zm0 0c2 17 11 20 12 30l7-8 7 1c-3-13-18-13-26-23Z',
  blossom: 'M31 25C21 19 25 7 32 7s11 12 1 18c6-11 19-9 22-2s-6 15-17 11c13 3 15 15 7 20-7 4-17-2-14-15-1 13-13 17-18 10-5-7 1-17 14-16-13 1-20-8-15-15s15-4 19 7Zm8 7a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  sprig: 'M8 58Q34 42 54 7M22 48C12 49 8 41 8 33q13 2 14 15Zm11-10c1-10 9-16 21-14-3 10-12 15-21 14Zm2-4c-10-2-13-10-9-21 9 5 12 12 9 21Zm11-15C45 10 50 4 58 3c1 7-5 15-12 16Z',
  egg: 'M32 5c10 0 23 22 23 35 0 12-9 19-23 19S9 52 9 40C9 27 22 5 32 5ZM15 25h34M9 43h46M11 36l10-7 11 7 11-7 10 7m-35 15h1m12 0h1m12 0h1',
  hare: 'M9 47c2-9 13-14 24-9l2-8C21 17 24 5 28 5s9 10 13 19C40 10 45 4 48 6c3 2 2 14-1 19 9 2 14 7 14 13l-11 5-6 9h-8l-1-8c-2 8-7 11-20 11H7c-5 0-5-10 2-8Zm43-15h1',
  swallow: 'M4 28c10 0 17 0 23 4C23 21 20 12 24 6c4 10 14 12 17 24 7-7 12-5 17 1l4 4-8 1c-5 9-19 11-31 6L9 50l5-12L4 28Z',
  sun: 'M47 31a15 15 0 1 1-30 0 15 15 0 0 1 30 0ZM32 3v8m0 40v9M4 31h8m40 0h8M12 11l6 6m28 28 6 6m0-40-6 6M18 45l-6 6',
  sail: 'M32 5v38H7L32 5Zm4 7 19 31H36M5 48h54l-9 8H15L5 48Zm2 13q6-3 12 0t13 0 13 0 12 0',
  coast: 'M3 42c8 2 13 0 18-3l11-12 6 6 8-10 15 17M3 49q7-4 14 0t14 0 14 0 14 0M3 57q7-4 14 0t14 0 14 0 14 0M11 22q4-6 9 0 4-6 9 0',
  parasol: 'M5 33q2-19 26-22 18-1 28 18-7-3-14 4-8-6-14 1-8-5-14 1-6-5-12-2Zm26-22 3-6m-2 29-8 20m-11 2h30m-25 5h32m-19-50q-10 8-14 23m14-23q10 6 14 21',
  shell: 'M26 56C19 50 9 47 7 36c-3-8 1-17 8-17 3-8 8-9 13-7 2-5 8-5 11 0 7-1 11 1 12 7 8 2 10 10 8 17-2 9-10 15-20 20H26Zm6-42v38M16 20l12 32m23-32L37 52M8 35l17 16m33-16L40 51',
  compass: 'M53 32a21 21 0 1 1-42 0 21 21 0 0 1 42 0ZM32 3v8m0 42v8M3 32h8m42 0h8M43 20l-7 16-16 7 7-16 16-7Zm-16 7 9 9',
  palm: 'M29 56c0-11 3-22 6-31M35 25C24 10 11 10 7 24c8-5 17-5 28 1Zm0 0C27 7 37 2 46 7c-5 3-9 9-11 18Zm0 0c5-14 19-13 24-4-8-3-15-1-24 4Zm0 0c14-8 23 0 22 10-5-7-14-9-22-10Zm0 0c-15-4-23 5-20 13 4-7 11-11 20-13ZM14 57q18-6 39 0',
  sunset: 'M7 39h50M5 48h54M13 56h38M17 39a15 15 0 1 1 30 0M32 9v8m-20 4 5 5m35-5-5 5',
  wave: 'M3 38c10 0 15-13 25-13 8 0 13 7 18 7 5 0 9-5 15-5M3 48c10 0 15-10 25-10 8 0 13 7 18 7 5 0 9-4 15-4M25 25c7-8 16-10 22-5-7-1-11 3-12 6',
  maple: 'M30 56l3-12-16 3 2-6L6 31l7-2-1-8 11 4-1-14 7 4 5-10 5 10 7-4-2 15 10-5v8l6 2-13 10 2 6-16-3M33 44l1-23m-1 17-10-8m10 8 12-10',
  acorn: 'M12 25c4-7 25-13 37-3l4 9-6 2C46 49 38 56 33 58 20 52 14 45 13 35l-5-3 4-7Zm1 10 34-2M21 22l9 12m1-15 10 15m-21 0 11-14m2 14 11-13M32 18c-2-5 2-11 11-13',
  web: 'M2 2h59M2 2v57M2 2l32 53M2 2l53 32M2 13q7-1 10 5 3-5 9-5-1-6 4-11M2 26q11 0 17 6 6-7 15-8 0-12 8-22M2 42q15 0 27 8 9-14 17-19 1-15 13-29M51 32v12m-3 7-5-3m4 7-6 3m12-7 5-3m-4 7 5 3m-4-5a5 6 0 1 1-10 0 5 6 0 0 1 10 0Z',
  bat: 'M3 29c12-2 17-9 21-18 0 10 3 14 6 14l2-6 2 6c3 0 6-4 6-14 4 9 9 16 21 18-13-2-15 5-20 11-4-6-7-7-9-2-2-5-5-4-9 2-5-6-7-13-20-11Z',
  pumpkin: 'M32 19c-6-7-12-6-16-1C3 18 3 43 12 48c5 4 10 0 13 3 4 3 9 3 13 0 3-3 8 1 13-3 9-5 9-30-4-30-5-5-11-5-15 1Zm1-3c-3-8 3-12 9-11m-26 14q-7 11 1 27m30-27q7 11-1 27M20 33l5-7 4 7h-9Zm15 0 5-7 4 7h-9Zm-13 6 8 4 4-3 4 3 7-4',
  tag: 'M4 27 27 5h28v28L32 57 4 27Zm39-11a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM17 32l10-10m-3 17 9-9m-3 15 7-7',
  lightning: 'M37 4 12 36h18l-3 24 25-32H34L37 4ZM5 14h12m-9 7h7m34 24h11m-14 7h8',
  mountain: 'M3 53 24 16l11 20 10-16 16 33H3Zm12-21 9-4 9 5m6-2 6-3 6 4M8 59h47',
  snow: 'M32 3v58M7 17l50 30M7 47l50-30M25 8l7 8 7-8M25 56l7-8 7 8M9 25l11-3-4-10m39 27-11 3 4 10M16 52l4-10-11-3m39-27-4 10 11 3',
  pine: 'M4 53C17 43 33 23 59 8M13 44l-1-14m6 9-1-16m6 11v-14m5 9 1-17m5 12 3-15m4 11 5-13M11 47l17 3m-11-8 18 1m-13-6 18-1m-12-5 20-3m-13-2 19-6m-12 1 16-7',
  bauble: 'M31 3v9m-6 0h12v7H25v-7Zm7 7a20 20 0 1 1 0 40 20 20 0 0 1 0-40ZM15 28q17 7 34 0M12 42q20-6 40 0M24 49q8-2 16 0',
  sleigh: 'M3 50c13 8 34 7 54-3 5-3 8-7 4-11M13 51v-7m34 5v-8M4 35c8 1 13 4 22 0l8-5h12l9 6c-6 6-15 9-27 9H13c-5 0-9-4-9-10Zm21-1 2-8c-4-4-2-9 0-11l8-5 8 5-5 3c0 3-1 6-5 7l5 4m1-7 8 3 10-7',
  deer: 'M2 36c12 5 23 3 32-4l8-11 10-1 3-4-8-3-6 2-3 8-8 8-20 1-8-4m15 8-5 10-12 6m25-15 3 10-7 9m15-22 6 8 12-2m-13-13 5 5 11-1m-9-17-2-8 3-5m-2 10 6-6 2-5m-10 10-5-3-1-6',
  hoof: 'M9 33c3-7 8-9 11-6 3 4 1 11-3 17l-3-2-4 6c-6-2-5-10-1-15Zm27-9c4-7 9-9 13-5 2 4 0 11-4 16l-3-2-4 6c-5-2-6-9-2-15Z',
  gift: 'M7 24h50v11H7V24Zm5 11v23h40V35M28 24v34m8-34v34M30 24c-7-1-17-2-17-10 0-10 13-7 19 10 6-17 19-20 19-10 0 8-10 9-17 10',
  calendar: 'M7 16h50v40H7V16Zm0 12h50M19 8v15M45 8v15M21 43l7 6 15-14',
  pin: 'M32 57C25 47 13 37 13 23a19 19 0 0 1 38 0c0 14-12 24-19 34Zm7-34a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  clock: 'M32 7a25 25 0 1 1 0 50 25 25 0 0 1 0-50ZM32 16v17l11 7M7 9l8-5m34 0 8 5',
  plane: 'm4 34 22-9 7-17c2-5 6-4 5 1l-2 15 20-1c4 0 5 3 2 5l-20 9-6 16-5 3 1-16-16 3-7 7v-8l4-4-5-4Z',
} as const

type Motif = keyof typeof motifs
type Placement = readonly [motif: Motif, x: number, y: number, scale: number, angle?: number]
type Scene = {
  left: readonly Placement[]
  right: readonly Placement[]
  corner: Motif
  divider: Motif
  edge: 'trail' | 'coast' | 'garland'
}

// 17 existing calendar/travel themes, not the four base and five non-seasonal patterned presets.
export const homeCampaignScenes = {
  NEW_YEAR: { left: [['fireworks', 2, 2, .88], ['spark', 68, 0, .30]], right: [['champagne', 120, 8, .76], ['fireworks', 49, 5, .82], ['spark', 179, 2, .42]], corner: 'spark', divider: 'fireworks', edge: 'trail' },
  VALENTINE: { left: [['ribbon', 2, 5, .72], ['heart', 60, 4, .45, 16]], right: [['heart', 102, 3, 1, -8], ['heart', 172, 20, .58, 15], ['spark', 83, 12, .23]], corner: 'heart', divider: 'ribbon', edge: 'garland' },
  SPRING: { left: [['sprig', 2, 5, 1], ['blossom', 61, 2, .47]], right: [['blossom', 111, 6, .69], ['sprig', 151, 0, 1], ['blossom', 191, 8, .42]], corner: 'sprig', divider: 'blossom', edge: 'garland' },
  EASTER: { left: [['egg', 1, 7, .82], ['egg', 55, 17, .50, -12]], right: [['hare', 120, 4, 1], ['egg', 184, 20, .48], ['blossom', 99, 22, .30]], corner: 'egg', divider: 'hare', edge: 'garland' },
  EARLY_SUMMER: { left: [['swallow', 1, 5, .82], ['swallow', 61, 18, .42]], right: [['sun', 125, 3, .92], ['swallow', 188, 16, .43]], corner: 'swallow', divider: 'sun', edge: 'trail' },
  MED_TRAVEL: { left: [['sail', 2, 4, .90], ['wave', 61, 25, .48]], right: [['coast', 66, 3, 1.26], ['sail', 162, 5, .78]], corner: 'coast', divider: 'sail', edge: 'coast' },
  PEAK_SUMMER: { left: [['parasol', 2, 3, 1.04]], right: [['sun', 104, 0, .93], ['parasol', 164, 10, .82]], corner: 'sun', divider: 'parasol', edge: 'coast' },
  LUX_HOLIDAY: { left: [['compass', 5, 2, .88], ['spark', 62, 15, .30]], right: [['palm', 100, 4, .87], ['compass', 158, 1, .84], ['spark', 70, 18, .34]], corner: 'spark', divider: 'compass', edge: 'trail' },
  LATE_SUMMER: { left: [['shell', 4, 5, .78], ['wave', 57, 14, .51]], right: [['sunset', 101, 2, 1.05], ['shell', 173, 21, .56]], corner: 'shell', divider: 'sunset', edge: 'coast' },
  AUTUMN: { left: [['maple', 2, 2, .87, -13], ['maple', 62, 11, .38, 17]], right: [['acorn', 96, 7, .64, -12], ['maple', 145, 3, .96, 15]], corner: 'maple', divider: 'acorn', edge: 'garland' },
  HALLOWEEN: { left: [['web', 0, 0, 1.08], ['spark', 72, 0, .23]], right: [['bat', 85, 0, .57], ['bat', 130, 9, .65], ['pumpkin', 174, 13, .70]], corner: 'web', divider: 'pumpkin', edge: 'garland' },
  BLACK_FRIDAY: { left: [['tag', 3, 6, .90], ['spark', 63, 2, .33]], right: [['lightning', 98, 0, .87], ['tag', 155, 11, .84]], corner: 'lightning', divider: 'tag', edge: 'trail' },
  WINTER: { left: [['snow', 2, 0, .78], ['snow', 62, 16, .39]], right: [['mountain', 86, 2, 1.35], ['snow', 178, 1, .57]], corner: 'snow', divider: 'mountain', edge: 'coast' },
  XMAS_CLASSIC: { left: [['pine', 0, 1, 1.12], ['bauble', 56, 20, .58], ['spark', 37, 8, .36]], right: [['sleigh', 30, 11, .99], ['deer', 96, 11, .82], ['deer', 147, 6, .82], ['spark', 200, 1, .36]], corner: 'snow', divider: 'bauble', edge: 'garland' },
  XMAS_PREMIUM: { left: [['pine', 0, 1, 1.08], ['spark', 62, 9, .35]], right: [['pine', 107, 3, 1.05], ['bauble', 180, 9, .65], ['spark', 88, 12, .34]], corner: 'pine', divider: 'gift', edge: 'garland' },
  EARLY_BOOKING: { left: [['calendar', 3, 1, .91], ['pin', 63, 13, .43]], right: [['pin', 112, 11, .82], ['calendar', 169, 5, .75], ['spark', 88, 17, .33]], corner: 'calendar', divider: 'pin', edge: 'trail' },
  LAST_MINUTE: { left: [['clock', 3, 1, .86], ['lightning', 59, 9, .44]], right: [['plane', 141, 0, 1.10], ['clock', 90, 14, .54]], corner: 'clock', divider: 'plane', edge: 'trail' },
} as const satisfies Partial<Record<BannerTemplate, Scene>>

// The currently active neutral TEST strip gets its own subtle gold line treatment.
export const goldLineTestScene = {
  left: [['diamond', 5, 6, .8], ['spark', 62, 12, .39]],
  right: [['diamond', 121, 5, .86], ['spark', 177, 2, .5], ['spark', 101, 28, .27]],
  corner: 'diamond', divider: 'diamond', edge: 'trail',
} as const satisfies Scene
