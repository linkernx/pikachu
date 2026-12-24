import React, { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ConfirmProvider } from './components/ConfirmDialog';
import Header from './components/Header';
import Footer from './components/Footer';
import BottomNav from './components/BottomNav';
import InstallPrompt from './components/InstallPrompt';
import { DemoBanner, Spinner } from './components/ui';
import { AutoReveal, ScrollProgress } from './components/motion';
import { MotionConfig, motion } from 'framer-motion';
import { APPLE_EASE } from './components/motion';
import { useAuth } from './lib/store';
import { useLang } from './i18n';

import Home from './pages/Home';
import Shop from './pages/Shop';
import ShopDetails from './pages/ShopDetails';
import ShopOwner from './pages/ShopOwner';
import Shops from './pages/Shops';
import Storefront from './pages/Storefront';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import Checkout from './pages/Checkout';
import Auth from './pages/Auth';
import ResetPassword from './pages/ResetPassword';
import Wishlist from './pages/Wishlist';
import Legal from './pages/Legal';
import Vouchers from './pages/Vouchers';
import ReferralPublic from './pages/ReferralPublic';
import About from './pages/About';
import Help from './pages/Help';
import Collections from './pages/Collections';
import Books from './pages/Books';
import AmazonFinds from './pages/AmazonFinds';
import UsaBlog from './pages/UsaBlog';
import NotFound from './pages/NotFound';
import Reseller, { ResellerOrder, ResellerTrack } from './pages/Reseller';
import ResellerPortal from './pages/ResellerPortal';
import { CUSTOMER_ORIGIN, isResellerHost } from './lib/host';

/* customer dashboard */
import DashboardLayout from './pages/dashboard/Layout';
import Overview from './pages/dashboard/Overview';
import Orders from './pages/dashboard/Orders';
import OrderDetail from './pages/dashboard/OrderDetail';
import OrderReview from './pages/dashboard/Review';
import OrderReturn from './pages/dashboard/Return';
import BookRequests from './pages/dashboard/BookRequests';
import Wallet from './pages/dashboard/Wallet';
import Referral from './pages/dashboard/Referral';
import Notifications from './pages/dashboard/Notifications';
import Profile from './pages/dashboard/Profile';
import Security from './pages/dashboard/Security';
import Addresses from './pages/dashboard/Addresses';
import CustomerSupport from './pages/dashboard/Support';
import RefundHistory from './pages/dashboard/RefundHistory';

/* admin (lazy so customers never download it). If the phone holds a stale
   cached shell pointing at a deleted hashed chunk, the import fails and
   /admin was blank white (Huzaif 2026-12-13) — reload once to fetch the
   fresh shell, then give up to the error boundary instead of looping. */
const AdminApp = lazy(() => import('./pages/admin/AdminApp').catch((e) => {
  const KEY = 'lnx_chunk_reload';
  if (!sessionStorage.getItem(KEY)) {
    sessionStorage.setItem(KEY, '1');
    window.location.reload();
    return new Promise<never>(() => {});
  }
  throw e;
}));

/* Any render crash must show a reload screen, never a blank white page. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <p className="text-5xl">⚠️</p>
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">Something went wrong / কিছু সমস্যা হয়েছে</h1>
        <p className="mt-1 text-sm text-slate-500">Please reload the page. / পেজটা আবার লোড করুন।</p>
        <button onClick={() => { sessionStorage.removeItem('lnx_chunk_reload'); window.location.reload(); }}
          className="mt-6 rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">Reload / আবার লোড করুন</button>
      </div>
    );
  }
}

/* Visitor analytics: one anonymous beacon per public route change.
   visitor_id is a random id in localStorage (no personal data). */
function PageViewTracker() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    try {
      let vid = localStorage.getItem('ribhlife_vid');
      if (!vid) {
        vid = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '');
        localStorage.setItem('ribhlife_vid', vid);
      }
      fetch('/api/analytics/pageview', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: pathname, visitor_id: vid, referrer: document.referrer || '' })
      }).catch(() => { /* tracking must never break the shop */ });
    } catch { /* storage blocked — skip */ }
  }, [pathname]);
  return null;
}

function ScrollTop() {
  const { pathname } = useLocation();
  React.useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as any }); }, [pathname]);
  return null;
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}
/* Publisher panel is login-only (Huzaif 2026-12-20): guests land on the
   separate publisher website entry, never on the panel/catalog. Buyer
   order + tracking pages stay public (customers use those). */
function RequireResellerAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/reseller-portal?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}
function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}&admin=1`} replace />;
  if (!['admin','support'].includes(user.role)) return <Navigate to="/admin-denied" replace />;
  return <>{children}</>;
}

function AdminDenied() {
  const { t } = useLang();
  return (
    <div className="container-app py-24 text-center">
      <p className="text-6xl">🔒</p>
      <h1 className="mt-4 text-2xl font-extrabold text-forest-900">{t('a.accessDenied')}</h1>
      <p className="mt-1 text-sm text-slate-500">{t('a.accessDeniedSub')}</p>
      <a href="/" className="mt-6 inline-block rounded-xl bg-forest-900 px-5 py-2.5 text-sm font-bold text-white">{t('nav.home')}</a>
    </div>
  );
}


/* Old /stores/<slug> links now land on that shop's real storefront. */
function StoreSlugRedirect() {
  const { slug } = useParams();
  return <Navigate to={slug ? `/shop/${slug}` : '/shops'} replace />;
}

/* SPA navigation must update the tab title too — the server shell only
   titles the first page load, so without this every in-app page kept
   the generic "RibhLife — Profit in Every Step" title. Product, shop
   and category pages refine their own title once their data loads. */
function PageTitle() {
  const { pathname } = useLocation();
  const { lang } = useLang();
  React.useEffect(() => {
    const bn = lang === 'bn';
    const seg = pathname.split('/').filter(Boolean);
    const exact: Record<string, [string, string]> = {
      '/': ['RibhLife — Profit in Every Step', 'RibhLife — Profit in Every Step'],
      '/shops': ['Shop Directory | RibhLife', 'শপ ডিরেক্টরি | RibhLife'],
      '/products': ['All products | RibhLife', 'সব পণ্য | RibhLife'],
      '/search': ['Search products | RibhLife', 'পণ্য খুঁজুন | RibhLife'],
      '/cart': ['Cart | RibhLife', 'কার্ট | RibhLife'],
      '/checkout': ['Checkout | RibhLife', 'চেকআউট | RibhLife'],
      '/wishlist': ['Wishlist | RibhLife', 'উইশলিস্ট | RibhLife'],
      '/login': ['Login | RibhLife', 'লগইন | RibhLife'],
      '/register': ['Create account | RibhLife', 'অ্যাকাউন্ট খুলুন | RibhLife'],
      '/signup': ['Create account | RibhLife', 'অ্যাকাউন্ট খুলুন | RibhLife'],
      '/reset-password': ['Reset password | RibhLife', 'পাসওয়ার্ড রিসেট | RibhLife'],
      '/help': ['Help & Support | RibhLife', 'সাহায্য ও সাপোর্ট | RibhLife'],
      '/about': ['About RibhLife — Profit in Every Step', 'RibhLife সম্পর্কে — Profit in Every Step'],
      '/collections': ['Collections | RibhLife', 'কালেকশন | RibhLife'],
      '/books': ['Books | RibhLife', 'বই | RibhLife'],
      '/vouchers': ['Vouchers & offers | RibhLife', 'ভাউচার ও অফার | RibhLife'],
      '/referral': ['Refer & Earn | RibhLife', 'রেফার করে আয় | RibhLife'],
      '/reseller': ['Publisher Panel | RibhLife', 'পাবলিশার প্যানেল | RibhLife'],
      '/reseller-portal': ['RibhLife Publisher Website', 'RibhLife পাবলিশার ওয়েবসাইট'],
    };
    let title = exact[pathname]?.[bn ? 1 : 0];
    if (!title && seg[0] === 'legal') {
      const docs: Record<string, [string, string]> = {
        terms: ['Terms of Service | RibhLife', 'সেবার শর্তাবলি | RibhLife'],
        privacy: ['Privacy Policy | RibhLife', 'গোপনীয়তা নীতি | RibhLife'],
        returns: ['Return & Refund Policy | RibhLife', 'রিটার্ন ও রিফান্ড নীতি | RibhLife'],
        affiliate: ['Affiliate Disclosure | RibhLife', 'অ্যাফিলিয়েট তথ্য | RibhLife'],
        cashback: ['Cashback Policy | RibhLife', 'ক্যাশব্যাক নীতি | RibhLife'],
      };
      title = docs[seg[1]]?.[bn ? 1 : 0];
    }
    if (!title && seg[0] === 'dashboard') {
      const dash: Record<string, [string, string]> = {
        orders: ['My Orders | RibhLife', 'আমার অর্ডার | RibhLife'],
        wallet: ['Wallet | RibhLife', 'ওয়ালেট | RibhLife'],
        referral: ['Referral | RibhLife', 'রেফারেল | RibhLife'],
        notifications: ['Notifications | RibhLife', 'নোটিফিকেশন | RibhLife'],
        profile: ['My Profile | RibhLife', 'আমার প্রোফাইল | RibhLife'],
        security: ['Security | RibhLife', 'নিরাপত্তা | RibhLife'],
        addresses: ['Saved Addresses | RibhLife', 'সংরক্ষিত ঠিকানা | RibhLife'],
        wishlist: ['Wishlist | RibhLife', 'উইশলিস্ট | RibhLife'],
        coupons: ['Coupons | RibhLife', 'কুপন | RibhLife'],
        settings: ['Account Settings | RibhLife', 'অ্যাকাউন্ট সেটিংস | RibhLife'],
        support: ['Support | RibhLife', 'সাপোর্ট | RibhLife'],
        refunds: ['Refund History | RibhLife', 'রিফান্ড ইতিহাস | RibhLife'],
        'book-requests': ['Book Requests | RibhLife', 'বইয়ের অনুরোধ | RibhLife'],
      };
      title = (seg[1] ? dash[seg[1]] : undefined)?.[bn ? 1 : 0]
        || (bn ? 'আমার অ্যাকাউন্ট | RibhLife' : 'My account | RibhLife');
    }
    if (!title && seg[0] === 'admin') title = 'Admin | RibhLife';
    if (!title && seg[0] === 'reseller') title = bn ? 'পাবলিশার প্যানেল | RibhLife' : 'Publisher Panel | RibhLife';
    if (!title && seg[0] === 'collections') title = bn ? 'কালেকশন | RibhLife' : 'Collections | RibhLife';
    if (!title && (seg[0] === 'usa' || seg[0] === 'amazon-finds')) return; // AmazonFinds titles itself
    if (!title && (seg[0] === 'product' || seg[0] === 'shop' || seg[0] === 'category')) return; // page titles itself from data
    document.title = title || 'RibhLife — Profit in Every Step';
  }, [pathname, lang]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith('/admin');
  const isAuth = pathname === '/login' || pathname === '/register' || pathname === '/signup';
  /* Two storefronts in one site (Huzaif 2026-12-17): USA affiliate
     visitors (Pinterest pins land on /amazon-finds) see ONLY the USA
     affiliate storefront — no BD header/footer/bottom-nav, no BD
     products, prices or cashback. BD visitors see the BD shop.
     No geo auto-redirect (SEO + wrong-country risk): clear switch
     on both sides, choice remembered in localStorage. */
  const onResellerHost = isResellerHost();
  const isReseller = onResellerHost || pathname === '/reseller-portal'
    || pathname === '/reseller' || pathname.startsWith('/reseller/');
  /* On reseller.ribhlife.com only the publisher entry/panel/auth live;
     customer shopping paths belong to ribhlife.com. */
  React.useEffect(() => {
    if (!onResellerHost) return;
    const allowed = pathname === '/' || pathname === '/reseller-portal'
      || pathname.startsWith('/reseller') || pathname === '/login'
      || pathname === '/register' || pathname === '/signup'
      || pathname === '/reset-password' || pathname.startsWith('/legal/');
    if (!allowed) window.location.replace(CUSTOMER_ORIGIN + pathname + window.location.search);
  }, [onResellerHost, pathname]);
  const isUsa = pathname === '/amazon-finds' || pathname === '/usa' || pathname.startsWith('/usa/') || pathname.startsWith('/amazon-finds/');
  React.useEffect(() => {
    try { if (isUsa) localStorage.setItem('ribhlife_region', 'usa'); } catch {}
  }, [isUsa]);
  return (
    <MotionConfig reducedMotion="never">
    <ConfirmProvider>
    <div className="flex min-h-screen flex-col">
      <ScrollTop />
      {!isAdmin && <InstallPrompt />}
      <PageTitle />
      <PageViewTracker />
      <AutoReveal />
      {!isAdmin && !isReseller && <ScrollProgress />}
      {!isAdmin && !isUsa && !isReseller && <Header />}
      {!isAdmin && !isAuth && !isUsa && !isReseller && <DemoBanner />}
      {/* Page change: clearly visible Apple rise (Huzaif: animation
          dekha jay na) — 40px + scale + fade, Framer Motion. */}
      <motion.main key={pathname} className="flex-1"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: APPLE_EASE }}>
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={onResellerHost ? <ResellerPortal /> : <Home />} />
          <Route path="/reseller-portal" element={<ResellerPortal />} />
          <Route path="/shops" element={<Shops />} />
          <Route path="/store" element={<Navigate to="/shops" replace />} />
          <Route path="/store/:slug" element={<Storefront />} />
          <Route path="/stores" element={<Navigate to="/shops" replace />} />
          <Route path="/stores/:slug" element={<StoreSlugRedirect />} />
          <Route path="/help" element={<Help />} />
          <Route path="/about" element={<About />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/collections/:slug" element={<Collections />} />
          <Route path="/books" element={<Books />} />
          <Route path="/partner-deals" element={<Navigate to="/shops" replace />} />
          <Route path="/amazon-finds" element={<AmazonFinds />} />
          <Route path="/usa" element={<AmazonFinds />} />
          {/* Direct product link for Pinterest pins: /usa/p/<slug>
              opens the USA page scrolled to + highlighting that
              exact product (Huzaif 2026-12-18). */}
          <Route path="/usa/p/:slug" element={<AmazonFinds />} />
          <Route path="/usa/blog" element={<UsaBlog />} />
          <Route path="/usa/blog/:slug" element={<UsaBlog />} />
          <Route path="/amazon-finds/p/:slug" element={<AmazonFinds />} />
          <Route path="/usa/amazon-finds" element={<Navigate to="/amazon-finds" replace />} />
          <Route path="/products" element={<Shop />} />
          <Route path="/shop/:slug" element={<ShopDetails />} />
          <Route path="/shop-owner" element={<ShopOwner />} />
          <Route path="/category/:slug" element={<Shop categoryFromRoute />} />
          <Route path="/search" element={<Shop searchMode />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/cashback" element={<Navigate to="/reseller" replace />} />
          {/* /how-it-works was the same page as /cashback — one page now. */}
          <Route path="/how-it-works" element={<Navigate to="/reseller" replace />} />
          {/* Guessed / old URLs redirect to the real routes instead of 404. */}
          <Route path="/account" element={<Navigate to="/dashboard" replace />} />
          <Route path="/terms" element={<Navigate to="/legal/terms" replace />} />
          <Route path="/privacy" element={<Navigate to="/legal/privacy" replace />} />
          <Route path="/return-policy" element={<Navigate to="/legal/returns" replace />} />
          <Route path="/orders" element={<Navigate to="/dashboard/orders" replace />} />
          <Route path="/shop" element={<Navigate to="/shops" replace />} />
          <Route path="/partners" element={<Navigate to="/reseller" replace />} />
          <Route path="/refer" element={<Navigate to="/referral" replace />} />
          <Route path="/support" element={<Navigate to="/dashboard/support" replace />} />
          <Route path="/profile" element={<Navigate to="/dashboard/profile" replace />} />
          <Route path="/vouchers" element={<Vouchers />} />
          <Route path="/reseller" element={<RequireResellerAuth><Reseller /></RequireResellerAuth>} />
          <Route path="/reseller/order/:slug" element={<ResellerOrder />} />
          <Route path="/reseller/track" element={<ResellerTrack />} />
          <Route path="/reseller/:shopSlug" element={<RequireResellerAuth><Reseller /></RequireResellerAuth>} />
          <Route path="/referral" element={<ReferralPublic />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          {/* /signup is an alias for /register — the address people expect. */}
          <Route path="/signup" element={<Auth mode="register" />} />
          <Route path="/legal/:doc" element={<Legal />} />

          <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
            <Route index element={<Overview />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:code" element={<OrderDetail />} />
            <Route path="orders/:code/review" element={<OrderReview />} />
            <Route path="orders/:code/return" element={<OrderReturn />} />
            <Route path="book-requests" element={<BookRequests />} />
            <Route path="wallet" element={<Wallet />} />
            <Route path="referral" element={<Referral />} />
            {/* withdrawals now live inside the Wallet page */}
            <Route path="withdrawals" element={<Navigate to="/dashboard/wallet" replace />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
            <Route path="security" element={<Security />} />
            <Route path="addresses" element={<Addresses />} />
            <Route path="wishlist" element={<Wishlist embedded />} />
            <Route path="coupons" element={<Vouchers embedded />} />
            <Route path="settings" element={<Navigate to="/dashboard/profile" replace />} />
            <Route path="support" element={<CustomerSupport />} />
            <Route path="refunds" element={<RefundHistory />} />
          </Route>

          <Route path="/admin-denied" element={<AdminDenied />} />
          <Route path="/admin/*" element={<RequireAdmin><ErrorBoundary><Suspense fallback={<Spinner />}><AdminApp /></Suspense></ErrorBoundary></RequireAdmin>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
        </ErrorBoundary>
      </motion.main>
      {/* Footer homepage only (Huzaif 2026-12-19) — other pages none. */}
      {pathname === '/' && !onResellerHost && <Footer />}
      {/* Mobile bottom nav (sm and below only) + spacer so it never covers
          the footer or page content on phones. */}
      {!isAdmin && !isUsa && !isReseller && <BottomNav />}
      {!isAdmin && !isUsa && !isReseller && <div className="h-[52px] shrink-0 sm:hidden" aria-hidden />}
    </div>
    </ConfirmProvider>
    </MotionConfig>
  );
}
