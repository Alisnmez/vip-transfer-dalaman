import { turkishPublicPaths } from '../shared/localization/turkishPages'
import { LanguageProvider } from '../shared/localization/LanguageProvider'
import { localizedRouteCopy, matchLocalizedRoute, routeLanguages } from '../shared/localization/route-locales'
import { createBrowserRouter, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { bookingFlowId, isBookingFlowComplete, readReceiptFromStorages, type BookingReceipt } from '../features/booking/receipt'
import { trackPublicPage } from '../features/analytics/analytics'

import { useLanguage } from '../shared/localization/language'
// eslint-disable-next-line react-refresh/only-export-components
const AdminLayout = lazy(() => import('../layouts/AdminLayout').then(module => ({ default: module.AdminLayout })))

// eslint-disable-next-line react-refresh/only-export-components
function AdminLoading() {
  const { language } = useLanguage()
  return <div role="status">{language === 'tr' ? 'Yükleniyor…' : 'Loading...'}</div>
}
import { PublicLayout } from '../layouts/PublicLayout'
// eslint-disable-next-line react-refresh/only-export-components
const DriverReceiptsPage = lazy(() => import('../pages/admin/DriverReceiptsPage').then(module => ({ default: module.DriverReceiptsPage })))
const CalendarPage = lazy(() => import('../pages/admin/CalendarPage').then((module) => ({ default: module.CalendarPage })))
// eslint-disable-next-line react-refresh/only-export-components
const BookingDetailPage = lazy(() => import('../pages/admin/BookingDetailPage').then((module) => ({ default: module.BookingDetailPage })))
// eslint-disable-next-line react-refresh/only-export-components
const BookingListPage = lazy(() => import('../pages/admin/BookingListPage').then((module) => ({ default: module.BookingListPage })))
// eslint-disable-next-line react-refresh/only-export-components
const ReviewModerationPage = lazy(() => import('../pages/admin/ReviewModerationPage').then((module) => ({ default: module.ReviewModerationPage })))
// eslint-disable-next-line react-refresh/only-export-components
const BookingManagementRequestsPage = lazy(() => import('../pages/admin/BookingManagementRequestsPage').then((module) => ({ default: module.BookingManagementRequestsPage })))
// eslint-disable-next-line react-refresh/only-export-components
const RoutePricePage = lazy(() => import('../pages/admin/RoutePricePage').then((module) => ({ default: module.RoutePricePage })))
// eslint-disable-next-line react-refresh/only-export-components
const DashboardPage = lazy(() => import('../pages/admin/DashboardPage').then((module) => ({ default: module.DashboardPage })))
// eslint-disable-next-line react-refresh/only-export-components
const PartnersPage = lazy(() => import('../pages/admin/PartnersPage').then((module) => ({ default: module.PartnersPage })))
// eslint-disable-next-line react-refresh/only-export-components
const CampaignsPage = lazy(() => import('../pages/admin/CampaignsPage').then((module) => ({ default: module.CampaignsPage })))
import { BookingConfirmationPage } from '../pages/public/BookingConfirmationPage'
import { AirportPreview } from '../pages/public/AirportPreview'
import { catalogueHost, requestedAirport, savedAirport } from '../features/booking/airportSelection'
import { BookingFormPage } from '../pages/public/BookingFormPage'
import { BookingPassengerPage } from '../pages/public/BookingPassengerPage'
import { BookingLookupPage } from '../pages/public/BookingLookupPage'
import { BookingPolicyPage } from '../pages/public/BookingPolicyPage'
import { TravelGuidePage } from '../pages/public/TravelGuidePage'
import { travelGuides } from '../content/guides'

// Router-local layout helpers are not exported; keeping them here avoids unnecessary files.
// eslint-disable-next-line react-refresh/only-export-components
function ScrollToTop() {
  const { pathname, search } = useLocation()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useLayoutEffect(() => {
    trackPublicPage(pathname)
  }, [pathname, search])
  return null
}

// eslint-disable-next-line react-refresh/only-export-components
function PublicPageLayout() {
  const { pathname } = useLocation()
  return <LanguageProvider routeLanguage={/^\/tr(?:\/|$)/.test(pathname) ? 'tr' : /^\/de\/booking\/?$/.test(pathname) ? 'de' : matchLocalizedRoute(pathname)?.language}><ScrollToTop /><PublicLayout /></LanguageProvider>
}

// eslint-disable-next-line react-refresh/only-export-components
function BookingJourneyLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const flow = bookingFlowId(location.state)
  const { pathname, search, hash } = location

  useEffect(() => {
    if (!flow) {
      // Tag this entry in place, so fresh links keep their normal navigation and query parameters.
      void navigate({ pathname, search, hash }, {
        replace: true, state: { bookingFlowId: crypto.randomUUID() },
      })
    }
  }, [flow, navigate, pathname, search, hash])

  if (!flow) return null
  if (isBookingFlowComplete(flow)) {
    let receipt: BookingReceipt | null = null
    try { receipt = readReceiptFromStorages([sessionStorage]) } catch { /* No receipt to display. */ }
    if (!receipt || receipt.flowId !== flow) return <Navigate to="/booking/lookup" replace />
    if (pathname !== '/booking/confirmation') return <Navigate to="/booking/confirmation" replace state={location.state} />
    // Keep the accepted snapshot for this render, even at the expiry boundary.
    return <Outlet context={receipt} />
  }
  const airport = requestedAirport(search)
  if (airport === 'invalid' || (airport !== 'DLM' && !catalogueHost(window.location.hostname))) {
    return <AirportPreview airport="invalid" />
  }
  if (/\/booking\/(passenger|confirmation)\/?$/i.test(pathname)) {
    const saved = savedAirport()
    if ((saved ?? 'DLM') !== airport) return <AirportPreview airport="invalid" />
  }
  return <Outlet key={airport} />
}

const translatedRoutes = routeLanguages.filter(language => language !== 'en').flatMap(language =>
  Object.keys(localizedRouteCopy).map(slug => ({
    path: `${language}/routes/${slug}`, lazy: async () => ({ Component: (await import('../pages/public/RouteDetailPage')).RouteDetailPage }),
  })),
)

const publicPages: import('react-router-dom').RouteObject[] = [
  { index: true, lazy: async () => ({ Component: (await import('../pages/public/HomePage')).HomePage }) },
  { path: 'routes', lazy: async () => ({ Component: (await import('../pages/public/RoutesPage')).RoutesPage }) },
  { path: 'routes/:slug', lazy: async () => ({ Component: (await import('../pages/public/RouteDetailPage')).RouteDetailPage }) },
  { path: 'guides', lazy: async () => ({ Component: (await import('../pages/public/GuidesIndexPage')).GuidesIndexPage }) },
  ...travelGuides.map(guide => ({ path: guide.path.slice(1), element: <TravelGuidePage guide={guide} /> })),
  { path: 'vehicles', lazy: async () => ({ Component: (await import('../pages/public/InfoPages')).VehiclesPage }) },
  { path: 'services', lazy: async () => ({ Component: (await import('../pages/public/InfoPages')).ServicesPage }) },
  { path: 'partners/account', lazy: async () => ({ Component: (await import('../pages/public/PartnerPortalPage')).PartnerPortalPage }) },
  { path: 'tr/partners/account', lazy: async () => ({ Component: (await import('../pages/public/PartnerPortalPage')).PartnerPortalPage }) },
  { path: 'partners', lazy: async () => ({ Component: (await import('../pages/public/PartnerApplicationPage')).PartnerApplicationPage }) },
  { path: 'contact', lazy: async () => ({ Component: (await import('../pages/public/InfoPages')).ContactPage }) },
  { path: 'faq', lazy: async () => ({ Component: (await import('../pages/public/InfoPages')).FAQPage }) },
  { path: 'reviews', lazy: async () => ({ Component: (await import('../pages/public/ReviewsPage')).ReviewsPage }) },
  { element: <BookingJourneyLayout />, children: [
    { path: 'booking', element: <BookingFormPage /> },
    { path: 'de/booking', element: <BookingFormPage /> },
    { path: 'booking/passenger', element: <BookingPassengerPage /> },
    { path: 'booking/confirmation', element: <BookingConfirmationPage /> },
  ] },
  { path: 'booking/lookup', element: <BookingLookupPage /> },
  { path: 'booking-policy', element: <BookingPolicyPage /> },
]

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicPageLayout />,
    children: [
      ...publicPages,
      ...translatedRoutes,
      ...publicPages.filter(page => page.index || (page.path && turkishPublicPaths.includes('/' + page.path)))
        .map(page => ({ path: page.index ? 'tr' : 'tr/' + page.path, lazy: page.lazy, element: page.element })),
      { element: <BookingJourneyLayout />, children: [{ path: 'tr/booking', element: <BookingFormPage /> }] },
      { path: 'tr/booking/lookup', element: <BookingLookupPage /> },
    ],
  },
  {
    path: '/admin',
    element: <Suspense fallback={null}><AdminLayout /></Suspense>,
    children: [
      { index: true, element: <Suspense fallback={<AdminLoading />}><DashboardPage /></Suspense> },
      { path: 'driver-receipts', element: <Suspense fallback={<AdminLoading />}><DriverReceiptsPage /></Suspense> },
      { path: 'calendar', element: <Suspense fallback={<AdminLoading />}><CalendarPage /></Suspense> },
      { path: 'bookings', element: <Suspense fallback={<AdminLoading />}><BookingListPage /></Suspense> },
      { path: 'reviews', element: <Suspense fallback={<AdminLoading />}><ReviewModerationPage /></Suspense> },
      { path: 'management-requests', element: <Suspense fallback={<AdminLoading />}><BookingManagementRequestsPage /></Suspense> },
      { path: 'bookings/:bookingId', element: <Suspense fallback={<AdminLoading />}><BookingDetailPage /></Suspense> },
      { path: 'fleet-management', element: <Navigate to="/admin/bookings" replace /> },
      { path: 'partners', element: <Suspense fallback={<AdminLoading />}><PartnersPage /></Suspense> },
      { path: 'campaigns', element: <Suspense fallback={<AdminLoading />}><CampaignsPage /></Suspense> },
      { path: 'route-prices', element: <Suspense fallback={<AdminLoading />}><RoutePricePage /></Suspense> },
      { path: 'dispatch-hub', element: <Navigate to="/admin/bookings" replace /> },
      { path: 'analytics', element: <Navigate to="/admin/bookings" replace /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])
