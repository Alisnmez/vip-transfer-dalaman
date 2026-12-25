// Explicit TEST-only rollout. Do not expose unfinished translations or advertise hreflang on production.
export function isTurkishPreviewHost(hostname: string) {
  return hostname === 'dw-test-web-test.up.railway.app' || hostname === 'localhost' || hostname === '127.0.0.1'
}
export function turkishPreviewEnabled() {
  return typeof window !== 'undefined' && isTurkishPreviewHost(window.location.hostname)
}
