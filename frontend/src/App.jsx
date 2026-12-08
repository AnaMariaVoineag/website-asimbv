import { lazy, Suspense } from 'react';
import { Navigate, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import PartnersBar, { PARTNERS_ANCHOR } from './components/PartnersBar/PartnersBar';
import ScrollToTop from './components/ScrollToTop/ScrollToTop';
import { EVENT_DETAILS_PATTERN, ROUTES } from './constants/routes';
import MainPage from './pages/MainPage/MainPage';

// The home page ships in the main bundle (most visits start there). Every other page is its own chunk,
// downloaded when it is opened, so the first load parses less JavaScript and CSS.
const EventsPage = lazy(() => import('./pages/EventsPage/EventsPage'));
const EventDetails = lazy(() => import('./pages/EventDetails/EventDetails'));
const ContactPage = lazy(() => import('./pages/ContactPage/ContactPage'));
const TaxFormPage = lazy(() => import('./pages/TaxFormPage/TaxFormPage'));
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
      <Route path={ROUTES.taxForm} element={<TaxFormPage />} />
      <Route path={ROUTES.taxFormAlias} element={<TaxFormPage />} />
      {/* The partners page was replaced by the bar above the footer; old links land on it. */}
      <Route path={ROUTES.partners} element={<Navigate to={{ pathname: ROUTES.home, hash: `#${PARTNERS_ANCHOR}` }} replace />} />
      {/* Linked from the newsletter emails; the backend builds the link (App:PublicSiteUrl). */}
      <Route path={ROUTES.unsubscribe} element={<UnsubscribePage />} />
      {/* Short link to the university's teacher evaluation page (intranet.unitbv.ro). */}
      <Route path={ROUTES.feedback} element={<FeedbackRedirectPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
    <PartnersBar />
    <Footer />
  </>
);

export default App;
