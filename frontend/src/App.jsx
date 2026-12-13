import { lazy, Suspense } from 'react';
import { Navigate, Routes, Route, useLocation, useParams } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import PartnersBar, { PARTNERS_ANCHOR } from './components/PartnersBar/PartnersBar';
import ScrollToTop from './components/ScrollToTop/ScrollToTop';
import { EVENT_DETAILS_PATTERN, LEGACY_ROUTES, ROUTES } from './constants/routes';
import MainPage from './pages/MainPage/MainPage';

// The home page ships in the main bundle (most visits start there). Every other page is its own chunk,
// downloaded when it is opened, so the first load parses less JavaScript and CSS.
const EventsPage = lazy(() => import('./pages/EventsPage/EventsPage'));
const EventDetails = lazy(() => import('./pages/EventDetails/EventDetails'));
const ContactPage = lazy(() => import('./pages/ContactPage/ContactPage'));
const DonationsPage = lazy(() => import('./pages/DonationsPage/DonationsPage'));
const UnsubscribePage = lazy(() => import('./pages/UnsubscribePage/UnsubscribePage'));
const FeedbackRedirectPage = lazy(() => import('./pages/FeedbackRedirectPage/FeedbackRedirectPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage/NotFoundPage'));

// Loaded only when /admin is opened, so visitors of the public site never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));

const isAdminPath = (pathname) => pathname === ROUTES.admin || pathname.startsWith(`${ROUTES.admin}/`);

const App = () => {
  const { pathname } = useLocation();

  if (isAdminPath(pathname)) {
    return (
      <Suspense fallback={null}>
        <AdminApp />
      </Suspense>
    );
  }

  return <PublicSite />;
};

// Old English page URL -> its Romanian replacement, keeping the query string (events filters) and hash.
const LegacyRedirect = ({ to }) => {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
};

const LegacyEventRedirect = () => {
  const { id } = useParams();
  return <LegacyRedirect to={ROUTES.eventDetails(id)} />;
};

const PublicSite = () => (
  <>
    <ScrollToTop />
    <Navbar />
    {/* min-height keeps the footer below the fold while a page chunk loads, so nothing jumps. */}
    <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
    <Routes>
      <Route path={ROUTES.home} element={<MainPage />} />
      <Route path={ROUTES.events} element={<EventsPage />} />
      <Route path={EVENT_DETAILS_PATTERN} element={<EventDetails />} />
      <Route path={ROUTES.contact} element={<ContactPage />} />
      <Route path={ROUTES.donations} element={<DonationsPage />} />
      {/* The Form 230 page is now a section of the donations page; old links (posts, QR codes) land on it. */}
      <Route path={ROUTES.taxForm} element={<Navigate to={{ pathname: ROUTES.donations, hash: '#formular-230' }} replace />} />
      <Route path={ROUTES.taxFormAlias} element={<Navigate to={{ pathname: ROUTES.donations, hash: '#formular-230' }} replace />} />
      {/* The partners page was replaced by the bar above the footer; old links land on it. */}
      <Route path={ROUTES.partners} element={<Navigate to={{ pathname: ROUTES.home, hash: `#${PARTNERS_ANCHOR}` }} replace />} />
      {/* Linked from the newsletter emails; the backend builds the link (App:PublicSiteUrl). */}
      <Route path={ROUTES.unsubscribe} element={<UnsubscribePage />} />
      {/* Short link to the university's teacher evaluation page (intranet.unitbv.ro). */}
      <Route path={ROUTES.feedback} element={<FeedbackRedirectPage />} />
      {/* English URLs used until Dec 2026 (Caddy already answers them with a 301 in production). */}
      <Route path={LEGACY_ROUTES.events} element={<LegacyRedirect to={ROUTES.events} />} />
      <Route path={LEGACY_ROUTES.eventDetails} element={<LegacyEventRedirect />} />
      <Route path={LEGACY_ROUTES.privacyPolicy} element={<LegacyRedirect to={ROUTES.privacyPolicy} />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
    <PartnersBar />
    <Footer />
  </>
);

export default App;
