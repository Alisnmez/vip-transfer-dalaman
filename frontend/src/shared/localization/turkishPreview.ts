// Turkish URLs work on both deployments. Only publicSite() can enable indexing.
// Booking steps share their existing history entries and in-memory form state.
export function basePath(path: string) {
  return path.replace(/^\/tr(?=\/|$)/, '').replace(/\/$/, '') || '/'
}
export function turkishPath(path: string) {
  const base = basePath(path)
  return base === '/' ? '/tr' : '/tr' + base
}
