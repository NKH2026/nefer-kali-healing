import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Compare from './pages/Compare';
import SeaMoss from './pages/SeaMoss';
import Support from './pages/Support';
import Community from './pages/Community';
import EventDetail from './pages/EventDetail';
import About from './pages/About';
import Wisdom from './pages/Wisdom';
import BlogPost from './pages/BlogPost';
import OrderConfirmation from './pages/OrderConfirmation';
import HealingGuides from './pages/HealingGuides';
import SeaMossGuide from './pages/guides/SeaMossGuide';
import HetHerWombPlusTeaGuide from './pages/guides/HetHerWombPlusTeaGuide';
import StJohnsBushTeaGuide from './pages/guides/StJohnsBushTeaGuide';
import HetHerWombPlusExtractGuide from './pages/guides/HetHerWombPlusExtractGuide';
import BalanceTinctureGuide from './pages/guides/BalanceTinctureGuide';
import RohiniTinctureGuide from './pages/guides/RohiniTinctureGuide';
import HetHerWombTinctureGuide from './pages/guides/HetHerWombTinctureGuide';
import CreosoteBushGuide from './pages/guides/CreosoteBushGuide';
import DreamElixirGuide from './pages/guides/DreamElixirGuide';
import UatchetGuide from './pages/guides/UatchetGuide';
import GullyRootGuide from './pages/guides/GullyRootGuide';
import CashewBarkGuide from './pages/guides/CashewBarkGuide';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsAndConditions from './pages/TermsAndConditions';

// Cart
import { CartProvider, CartDrawer } from './components/cart';

// Admin Imports
import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import Blog from './pages/admin/Blog';
import Products from './pages/admin/Products';
import Events from './pages/admin/Events';
import Coupons from './pages/admin/Coupons';
import Reviews from './pages/admin/Reviews';
import Orders from './pages/admin/Orders';
import AdminSubscriptions from './pages/admin/Subscriptions';
import AdminSettings from './pages/admin/Settings';
import AdminAssistant from './pages/admin/Assistant';
import AdminPathQuiz from './pages/admin/PathQuiz';
import AdminDrafts from './pages/admin/Drafts';
import AdminLayout from './components/admin/AdminLayout';
// Loaded only when an administrator opens it: the 3D world stays out of everyone else's download.
const JyotishaLoka = React.lazy(() => import('./pages/JyotishaLoka'));
const SkyWatch = React.lazy(() => import('./pages/SkyWatch'));
const LivingSky = React.lazy(() => import('./pages/LivingSky'));
const WombRitual = React.lazy(() => import('./pages/WombRitual'));
import ProtectedRoute from './components/admin/ProtectedRoute';


gsap.registerPlugin(ScrollTrigger);

// Scroll to top on route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

import { supabase } from './lib/supabase';
import { ThemeProvider } from './lib/ThemeProvider';
import PageLayer, { SiteMain } from './components/living/PageLayer';
import PathQuiz, { QuizBoundary } from './components/quiz/PathQuiz';

const PathQuizLauncher = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // Stay out of the admin area, and clear of the buy buttons on product pages.
  if (/^\/(admin|order-confirmation|womb-ritual|living-sky|sky-watch|offerings\/.)/.test(pathname)) return null;
  return <QuizBoundary><PathQuiz onNavigate={navigate} home={pathname === '/'} path={pathname} /></QuizBoundary>;
};

const App: React.FC = () => {
  console.log('--- App component rendering ---');
  React.useEffect(() => {
    const checkConnection = async () => {
      console.log('Checking Supabase connection...');
      try {
        const { data, error } = await supabase.from('blog_posts').select('count').limit(1);
        if (error) {
          console.error('Supabase Connection Error:', error.message);
        } else {
          console.log('✅ Supabase Connection Successful! Database is reachable.');
        }
      } catch (err: any) {
        console.error('Supabase Connection Exception:', err.message);
      }
    };
    checkConnection();
  }, []);
  return (
    <ThemeProvider surface="site">
      <CartProvider>
        <Router>
          <ScrollToTop />
          <PathQuizLauncher />
          <QuizBoundary><PageLayer /></QuizBoundary>
          <div className="relative text-white overflow-x-clip">
          <Navbar />
          <CartDrawer />

          <SiteMain>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/offerings" element={<Shop />} />
              <Route path="/offerings/:slug" element={<ProductDetail />} />
              <Route path="/sea-moss" element={<SeaMoss />} />
              <Route path="/womb-ritual" element={<React.Suspense fallback={<div style={{ minHeight: '100vh', background: '#090513' }} />}><WombRitual /></React.Suspense>} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/support" element={<Support />} />
              <Route path="/community" element={<Community />} />
              <Route path="/community/events/:eventId" element={<EventDetail />} />
              <Route path="/wisdom" element={<Wisdom />} />
              <Route path="/wisdom/:slug" element={<BlogPost />} />
              <Route path="/sky-watch" element={<React.Suspense fallback={<div style={{ minHeight: '100vh', background: '#04050d' }} />}><SkyWatch /></React.Suspense>} />
              <Route path="/living-sky" element={<React.Suspense fallback={<div style={{ minHeight: '100vh', background: '#04050d' }} />}><LivingSky /></React.Suspense>} />
              <Route path="/cosmic-deep-dive" element={<Navigate to="/living-sky" replace />} />
              <Route path="/order-confirmation" element={<OrderConfirmation />} />
              <Route path="/healing-guides" element={<HealingGuides />} />
              <Route path="/guides/sea-moss" element={<SeaMossGuide />} />
              <Route path="/guides/het-her-womb-plus-tea" element={<HetHerWombPlusTeaGuide />} />
              <Route path="/guides/st-johns-bush-tea" element={<StJohnsBushTeaGuide />} />
              <Route path="/guides/het-her-womb-plus-extract" element={<HetHerWombPlusExtractGuide />} />
              <Route path="/guides/balance-tincture" element={<BalanceTinctureGuide />} />
              <Route path="/guides/rohini-tincture" element={<RohiniTinctureGuide />} />
              <Route path="/guides/het-her-womb-tincture" element={<HetHerWombTinctureGuide />} />
              <Route path="/guides/creosote-bush" element={<CreosoteBushGuide />} />
              <Route path="/guides/dream-elixir" element={<DreamElixirGuide />} />
              <Route path="/guides/uatchet" element={<UatchetGuide />} />
              <Route path="/guides/gully-root" element={<GullyRootGuide />} />
              <Route path="/guides/cashew-bark" element={<CashewBarkGuide />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsAndConditions />} />

              {/* Admin Routes */}
              <Route path="/admin/login" element={<Login />} />
              {/* Jyotisha Loka: a full-screen 3D world, administrators only for now.
                  Under /admin so the site's navbar and footer stay out of it. */}
              <Route path="/admin/jyotisha-loka" element={
                <ProtectedRoute>
                  <React.Suspense fallback={<div className="fixed inset-0 bg-[#05021a] flex items-center justify-center text-[#f1d38a]">Opening Jyotisha Loka…</div>}>
                    <JyotishaLoka />
                  </React.Suspense>
                </ProtectedRoute>
              } />
              <Route path="/admin" element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }>
                <Route index element={<Dashboard />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="blog" element={<Blog />} />
                <Route path="products" element={<Products />} />
                <Route path="events" element={<Events />} />
                <Route path="coupons" element={<Coupons />} />
                <Route path="reviews" element={<Reviews />} />
                <Route path="orders" element={<Orders />} />
                <Route path="subscriptions" element={<AdminSubscriptions />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="assistant" element={<AdminAssistant />} />
                <Route path="quiz" element={<AdminPathQuiz />} />
                <Route path="drafts" element={<AdminDrafts />} />
              </Route>
            </Routes>
          </SiteMain>

          <Footer />
        </div>
      </Router>
      </CartProvider>
    </ThemeProvider>
  );
};

export default App;

