// The static build and the client must agree on which origins are indexable.
export function publicSite(value?: string) {
  const origin = value?.trim().replace(/\/$/, '') ?? ''
  return origin === 'https://dalamanway.com' || origin === 'https://www.dalamanway.com' ? origin : ''
}
