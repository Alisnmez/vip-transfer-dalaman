import { useAdminCopy } from '../shared/localization/adminCopy'
import { LanguageProvider } from '../shared/localization/LanguageProvider'
import { languageOptions, useLanguage } from '../shared/localization/language'
import { DispatchNotices } from '../pages/admin/DispatchPanel'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { clearAdminCredentials, setAdminCredentials } from '../features/booking/adminCredentials'
import { checkAdminAccess, createAdminSession, endAdminSession } from '../features/booking/api'
import { BookingApiError } from '../features/booking/api/errors'
import { ProcessingButton } from '../components/ProcessingButton'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/admin/bookings', label: 'Bookings', icon: 'list_alt' },
  { to: '/admin/calendar', label: 'Calendar', icon: 'calendar_month' },
  { to: '/admin/driver-receipts', label: 'Driver receipts', icon: 'account_balance_wallet' },
  { to: '/admin/management-requests', label: 'Manage Booking Requests', icon: 'manage_search' },
  { to: '/admin/route-prices', label: 'Route Prices', icon: 'payments' },
  { to: '/admin/campaigns', label: 'Campaigns & Coupons', icon: 'local_offer' },
  { to: '/admin/partners', label: 'Partners', icon: 'handshake' },
  { to: '/admin/reviews', label: 'Customer Reviews', icon: 'rate_review' }
]

export function AdminLayout() {
  return <LanguageProvider><AdminContent /></LanguageProvider>
}

function AdminLanguage() {
  const { language, setLanguage } = useLanguage()
  if (!languageOptions().tr) return null
  return (
    <select aria-label={language === 'tr' ? 'Yönetim paneli dili' : 'Admin language'} value={language === 'tr' ? 'tr' : 'en'}
      onChange={event => setLanguage(event.target.value === 'tr' ? 'tr' : 'en')}
      className="min-h-11 w-full rounded-lg border border-outline-variant bg-white px-3 text-sm font-semibold text-admin-primary">
      <option lang="en" value="en">English</option>
      <option lang="tr" value="tr">Türkçe</option>
    </select>
  )
}

function AdminContent() {
  const t = useAdminCopy()
  const location = useLocation()
  // Ask for an explicit sign-in on direct dashboard entry. Internal navigation keeps the layout.
  const [directDashboard] = useState(() => /^\/admin\/?$/i.test(location.pathname))
  const [authenticated, setAuthenticated] = useState<boolean | null>(directDashboard ? false : null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [checking, setChecking] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (directDashboard) return
    let active = true
    void checkAdminAccess().then(
      () => { if (active) setAuthenticated(true) },
      () => { if (active) setAuthenticated(false) },
    )
    return () => { active = false }
  }, [directDashboard])

  async function handleSignOut() {
    try {
      await endAdminSession()
    } catch {
      // The session cookie may be blocked by Safari. Clear the in-memory
      // fallback regardless; a page refresh cannot restore those credentials.
    } finally {
      clearAdminCredentials()
      setAuthenticated(false)
      setPassword('')
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError('')
    setChecking(true)
    setAdminCredentials(username, password)
    try {
      await createAdminSession()
      // Keep credentials in memory for Safari's cross-site-cookie fallback.
      // They are cleared on logout or page refresh, never stored persistently.
      setAuthenticated(true)
      setPassword('')
    } catch (error) {
      clearAdminCredentials()
      if (error instanceof BookingApiError && (error.status === 401 || error.status === 403)) {
        setLoginError('Invalid admin username or password.')
      } else {
        setLoginError('Unable to contact the admin service. Check your connection and try again.')
      }
    } finally {
      setChecking(false)
    }
  }

  if (authenticated === null) {
    return <main role="status" className="min-h-screen flex items-center justify-center">{t("Checking admin session…")}</main>
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center p-6">
        <form onSubmit={(event) => { void handleLogin(event) }} className="w-full max-w-sm space-y-5 rounded-xl bg-white p-8 border border-outline-variant shadow-lg">
          <AdminLanguage />
          <h1 className="text-2xl font-bold text-admin-primary">{t("Admin sign in")}</h1>
          <p className="text-sm text-on-surface-variant">{t("Sign in to view private booking requests. Your password is never saved in browser storage. Your session may require signing in again after refreshing on browsers that block cross-site cookies.")}</p>
          <label className="block text-sm font-semibold">{t("Username")} <input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="mt-2 w-full rounded-lg border p-3" />
          </label>
          <label className="block text-sm font-semibold">{t("Password")} <input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border p-3" />
          </label>
          {checking && <p role="status" className="text-sm text-on-surface-variant">{t("Signing in to DalamanWay. Please keep this page open.")}</p>}
          {loginError && <p role="alert" className="text-error text-sm">{t(loginError)}</p>}
          <ProcessingButton processing={checking} processingLabel={t("Signing in...")} type="submit" className="w-full rounded-lg bg-admin-primary p-3 font-semibold text-white disabled:opacity-50">{t("Sign in")}</ProcessingButton>
        </form>
      </main>
    )
  }

  const usesCustomPageChrome = ['/admin/bookings', '/admin/calendar'].includes(
    location.pathname,
  )
  // Only the calendar needs a viewport-sized canvas. Bookings must scroll as a page.
  const usesFixedDesktopViewport = location.pathname === '/admin/calendar'

  return (
    <div className="min-h-screen min-w-0 bg-admin-background text-admin-on-surface">
      <div className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-outline-variant bg-admin-primary px-4 text-white md:hidden">
        <span className="font-bold">{t("VIP Transfer Admin")}</span>
        <div className="flex items-center gap-2"><DispatchNotices />
        <button type="button" aria-label={menuOpen ? t("Close navigation") : t("Open navigation")} aria-expanded={menuOpen} aria-controls="admin-navigation" onClick={() => setMenuOpen(!menuOpen)} className="rounded-lg border border-white/40 px-3 py-2 text-sm font-semibold">{menuOpen ? t("Close") : t("Menu")}</button></div>
      </div>
      {menuOpen && <button type="button" aria-label={t("Close navigation")} className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setMenuOpen(false)} /> }
      <aside id="admin-navigation" className={`${menuOpen ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-admin-primary px-4 py-6 shadow-md transition-transform md:translate-x-0` }>
        <div className="mb-10 px-2">
          <div className="flex items-center justify-between gap-2"><h1 className="text-title-lg font-title-lg text-primary-fixed">
            VIP Transfer
          </h1>
          <div className="hidden md:block"><DispatchNotices /></div></div>
          <p className="text-label-xs text-on-primary-container opacity-70">{t("Management System")} </p>
        </div>

        <nav aria-label={t("Admin navigation")} className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={`${item.to}-${item.label}`}
              to={item.to}
              end={item.end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                [
                  'flex min-h-12 w-full items-center gap-3 rounded-lg px-4 py-3 font-semibold transition-colors',
                  isActive
                    ? 'text-primary-fixed-dim bg-primary-container/30'
                    : 'text-on-primary-container hover:text-primary-fixed-dim hover:bg-primary-container/20',
                ].join(' ')
              }
            >
              <span aria-hidden="true" className="material-symbols-outlined inline-flex w-6 shrink-0 items-center justify-center text-2xl leading-none">{item.icon}</span>
              <span className="min-w-0 flex-1 text-body-md leading-tight">{t(item.label)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto border-t border-primary-container/30 pt-6 space-y-1">
          <AdminLanguage />
          <button type="button" className="w-full rounded-lg border border-primary-container/50 px-4 py-2 text-on-primary-container" onClick={() => { void handleSignOut() }}>{t("Sign out")}</button>
        </div>
      </aside>

      <main
        className={
          usesFixedDesktopViewport
            ? 'min-w-0 md:ml-64 flex min-h-[calc(100dvh-4rem)] flex-col md:h-screen md:min-h-0 md:overflow-hidden'
            : 'min-w-0 md:ml-64 min-h-[calc(100dvh-4rem)] md:min-h-screen flex flex-col'
        }
      >
        {!usesCustomPageChrome && (
          <header className="h-16 w-full sticky top-0 z-40 bg-surface-container-lowest border-b border-outline-variant flex items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-4 flex-1">
            <span className="font-title-lg text-title-lg text-admin-primary">{t("Operations Hub")} </span>

          </div>


          </header>
        )}

        <Outlet />
        <nav aria-label={t("Mobile shortcuts")} className="sticky bottom-0 z-30 mt-auto flex justify-around border-t bg-white md:hidden">{[['/admin','Home'],['/admin/bookings','Bookings'],['/admin/calendar','Calendar']].map(([to,label])=><NavLink key={label} className="flex min-h-12 items-center px-2 font-semibold" to={to}>{t(label)}</NavLink>)}</nav>

        {!usesCustomPageChrome && (
          <footer className="mt-auto w-full py-4 bg-surface-container-low border-t border-outline-variant flex justify-between items-center px-4 sm:px-8">
          <div className="text-label-sm text-on-surface-variant">
            © {new Date().getFullYear()} {t("VIP Transfer. Internal administration.")} </div>


          </footer>
        )}
      </main>
    </div>
  )
}
