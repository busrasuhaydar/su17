import { installSounds } from './crystal/sound';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initTelemetry, setTelemetryUser, trackScreen } from './lib/telemetry';
import { supabase } from './lib/supabase';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { idbPersister } from './lib/offline';
import './styles/app.css';
import './styles/crystal.css';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { startCrystal } from './crystal/scene';
import { installPageTurn } from './crystal/pageTurn';
installPageTurn();
installSounds();
// krom simge gradyanları (CSS: stroke: url(#cr-ic) yedek renk)
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="cr-ic" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22"><stop offset="0" stop-color="#FF7AC0"/><stop offset=".32" stop-color="#B0246F"/><stop offset=".5" stop-color="#E9479B"/><stop offset=".68" stop-color="#7A1650"/><stop offset="1" stop-color="#D03A8C"/></linearGradient>
  <linearGradient id="cr-ic-teal" gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22"><stop offset="0" stop-color="#5FE8DF"/><stop offset=".35" stop-color="#0B7F86"/><stop offset=".55" stop-color="#2FD6C9"/><stop offset="1" stop-color="#086068"/></linearGradient>
</defs></svg>`);
import { queryClient, useRealtime, useSession } from './lib/data';
import { ToastProvider } from './components/ui';
import { EditorProvider } from './components/Editors';
import { Shell } from './components/Shell';
import { Tips } from './components/Tips';
import Login from './pages/Login';
import Home from './pages/Home';
const CalendarPage = lazy(() => import('./pages/Calendar'));
const DayPage = lazy(() => import('./pages/Day'));
const TasksPage = lazy(() => import('./pages/Tasks'));
const ProjectsPage = lazy(() => import('./pages/Projects'));
const FilesPage = lazy(() => import('./pages/Files'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const SocialPage = lazy(() => import('./pages/Social'));
const ContactsPage = lazy(() => import('./pages/Contacts'));
const IdeasPage = lazy(() => import('./pages/Ideas'));
const LegalPage = lazy(() => import('./pages/Legal'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
import { applySimple } from './lib/prefs';
import { startAutoIcons } from './lib/autoIcons';
import { startI18n } from './lib/i18n';
import { bootBackground } from './crystal/look';
import { startContrastGuard } from './lib/contrast';
applySimple();
startAutoIcons();
startI18n();
void bootBackground();
startContrastGuard();
const NftCollectionsPage = lazy(() => import('./pages/NftCollections'));
const ProjectWorkspace = lazy(() => import('./pages/project/Workspace'));
const OpportunitiesPage = lazy(() => import('./pages/Opportunities'));
const CommonGallery = lazy(() => import('./pages/Gallery'));
const PagesPage = lazy(() => import('./pages/Pages'));
const InboxPage = lazy(() => import('./pages/Inbox'));
const ArtworksPage = lazy(() => import('./pages/Artworks'));
const CertificatePage = lazy(() => import('./pages/Print').then((m) => ({ default: m.CertificatePage })));
const KitPrintPage = lazy(() => import('./pages/Print').then((m) => ({ default: m.KitPrintPage })));
const PriceListPage = lazy(() => import('./pages/Print').then((m) => ({ default: m.PriceListPage })));
const KitPage = lazy(() => import('./pages/Kit'));
const TagsPage = lazy(() => import('./pages/Tags'));
const PagePrint = lazy(() => import('./pages/PagePrint'));
const SummaryPage = lazy(() => import('./pages/Summary'));
const TemplatesPage = lazy(() => import('./pages/Library').then((m) => ({ default: m.TemplatesPage })));
const TrashPage = lazy(() => import('./pages/Library').then((m) => ({ default: m.TrashPage })));
import { todayKey } from './lib/dates';
import { CAL } from './lib/defs';
import { LegacyRedirect } from './lib/legacyRoutes';
import { bakeBoxGlass } from './crystal/boxGlass';
import { paintTitles } from './crystal/titleHues';
import { BOOK_FIT, bookTop, isPhone, isTall, paintTallBook, TALL_W } from './crystal/tallBook';

bakeBoxGlass();
paintTitles();
function CalendarDefault() { return <Navigate to={`/calendar/${CAL.view}`} replace />; }

// computer and tablet: one scale for the whole notebook, centred in the window (down to phone size)
function fitNotebook() {
  const tall = isTall(), st = document.documentElement.style, BOOK_TOP = bookTop();
  // BOOK_TOP: a strip above the notebook for the top buttons (they never touch the notebook); the notebook is a little narrower
  const k = tall ? innerWidth / TALL_W : Math.min(innerWidth / 1672, (innerHeight - BOOK_TOP) / 941) * (isPhone() ? 1 : BOOK_FIT);
  document.documentElement.classList.toggle('tall', tall);
  document.documentElement.classList.toggle('pbook', isPhone());
  st.setProperty('--th', `${(innerHeight - BOOK_TOP) / k}px`);
  st.setProperty('--tt', `${BOOK_TOP / k}px`);
  paintTallBook((innerHeight - BOOK_TOP) / k);
  st.setProperty('--k', String(k));
  st.setProperty('--sx', `${(innerWidth / k - 1672) / 2}px`);
  st.setProperty('--sy', `${BOOK_TOP / k + ((innerHeight - BOOK_TOP) / k - 941) / 2}px`);
}
fitNotebook();
addEventListener('resize', fitNotebook);
// once the page is scrolled, the top-right buttons step aside (see `.ref-scrolled` in crystal.css)
document.addEventListener('scroll', (e) => {
  const el = e.target as HTMLElement;
  if (el.classList?.contains('cb-scroll')) el.classList.toggle('ref-scrolled', el.scrollTop > 4);
}, { capture: true, passive: true });
function CrystalCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => startCrystal(ref.current!), []);
  return <canvas className="cr-canvas" ref={ref} aria-hidden="true" />;
}

const opening = <div className="auth"><span className="cr-loading">Opening the journal…</span></div>;
function App() {
  const session = useSession();
  const loc = useLocation();
  const nav = useNavigate();
  // the "choose a new password" email opens the app signed in for recovery
  const [recovery, setRecovery] = useState(() => /type=recovery/.test(window.location.hash) || window.location.pathname.endsWith('/reset-password'));
  useEffect(() => { const { data } = supabase.auth.onAuthStateChange((e) => { if (e === 'PASSWORD_RECOVERY') setRecovery(true); }); return () => data.subscription.unsubscribe(); }, []);
  useRealtime(!!session);
  useEffect(() => { if (session !== undefined) setTelemetryUser(session?.user.id ?? null); }, [session]);
  useEffect(() => { trackScreen(loc.pathname); }, [loc.pathname]);
  // Privacy Policy and Terms open for everyone, signed in or not (store listings link to them)
  if (/\/(privacy|terms)\/?$/.test(loc.pathname)) return <Suspense fallback={opening}><LegalPage /></Suspense>;
  if (session === undefined) return opening;
  if (!session) return <Login />;
  if (recovery) return <Suspense fallback={opening}><ResetPassword onDone={() => { setRecovery(false); nav('/', { replace: true }); }} /></Suspense>;
  return (
    <EditorProvider>
      <Suspense fallback={<div className="auth"><span className="cr-loading">Opening the journal…</span></div>}>
      <Routes>
        <Route path="print/certificate/:id" element={<CertificatePage />} />
        <Route path="print/price-list" element={<PriceListPage />} />
        <Route path="print/kit/:id" element={<KitPrintPage />} />
        <Route path="print/page/:id" element={<PagePrint />} />
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="calendar" element={<CalendarDefault />} />
          <Route path="calendar/:view/:date?" element={<CalendarPage />} />
          <Route path="day" element={<Navigate to={`/day/${todayKey()}`} replace />} />
          <Route path="day/:date" element={<DayPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:slug/:tab?/:sub?" element={<ProjectWorkspace />} />
          <Route path="social" element={<SocialPage />} />
          <Route path="opportunities/:id?" element={<OpportunitiesPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="collections" element={<NftCollectionsPage />} />
          <Route path="collections/:slug" element={<NftCollectionsPage />} />
          <Route path="pages/:id?" element={<PagesPage />} />
          <Route path="inbox" element={<InboxPage />} />
          <Route path="artworks/:id?" element={<ArtworksPage />} />
          <Route path="kit" element={<KitPage />} />
          <Route path="tags/:id?" element={<TagsPage />} />
          <Route path="gallery" element={<CommonGallery />} />
          <Route path="files" element={<FilesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="templates" element={<TemplatesPage />} />
          <Route path="trash" element={<TrashPage />} />
          <Route path="summary/:period?" element={<SummaryPage />} />
          <Route path="*" element={<LegacyRedirect />} />
        </Route>
      </Routes>
      </Suspense>
    </EditorProvider>
  );
}

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined));

initTelemetry();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister: idbPersister(), maxAge: 7 * 24 * 3600_000, buster: 'v1',
      dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && !['signed', 'search', 'weather', 'backups', 'look', 'bg-gallery'].includes(String(q.queryKey[0])) } }}>
      <ToastProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <CrystalCanvas />
          <Tips />
          <ErrorBoundary><App /></ErrorBoundary>
        </BrowserRouter>
      </ToastProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
);
