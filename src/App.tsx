import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Lenis from 'lenis';
import gsap from 'gsap';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './components/ToastProvider';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { CookieBanner } from './components/CookieBanner';
import { Home } from './pages/Home';
import { ProductPage } from './pages/ProductPage';
import { CookiesPolicyPage, PrivacyPolicyPage, TermsPage } from './pages/LegalPages';
import { prefersReducedMotion, ScrollTrigger } from './animations/gsapAnimations';
import { initOptionalTrackingIfConsented, readCookieConsent } from './utils/consent';

const SmoothScrollController: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [pathname]);

  return null;
};

export default function App() {
  const [cookieBannerOpen, setCookieBannerOpen] = useState(false);
  const [hasSavedConsent, setHasSavedConsent] = useState(false);

  useEffect(() => {
    const existing = readCookieConsent();
    if (existing) {
      setHasSavedConsent(true);
      setCookieBannerOpen(false);
      initOptionalTrackingIfConsented();
    } else {
      setHasSavedConsent(false);
      setCookieBannerOpen(true);
    }
  }, []);

  return (
    <BrowserRouter>
      <ToastProvider>
        <StoreProvider>
          <SmoothScrollController />
          <div className="flex min-h-screen flex-col bg-[#080808] text-[#F5F5F5]">
            <a
              href="#conteudo-principal"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:border focus:border-[#F5F5F5] focus:bg-[#080808] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#F5F5F5]"
            >
              Pular para o conteúdo principal
            </a>
            <Header />
            <main id="conteudo-principal" className="flex-1">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/produto/:slug" element={<ProductPage />} />
                <Route path="/privacidade" element={<PrivacyPolicyPage />} />
                <Route path="/termos" element={<TermsPage />} />
                <Route path="/cookies" element={<CookiesPolicyPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer onOpenCookieSettings={() => setCookieBannerOpen(true)} />
            <CartDrawer />
            <CookieBanner
              open={cookieBannerOpen}
              onDecided={() => {
                setHasSavedConsent(true);
                setCookieBannerOpen(false);
              }}
              onDismissWithoutSaving={
                hasSavedConsent ? () => setCookieBannerOpen(false) : undefined
              }
            />
          </div>
        </StoreProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
