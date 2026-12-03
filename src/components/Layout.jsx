import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mic, X } from 'lucide-react';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

/** Global floating assistant launcher (works on every page). */
function AssistantFab() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  const [tip, setTip] = useState(false);

  if (location.pathname === '/assistant') return null;

  return (
    <div className="fixed bottom-5 right-4 z-[1200] flex flex-col items-end gap-2 sm:bottom-7 sm:right-7">
      <AnimatePresence>
        {tip && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className="max-w-[15rem] rounded-2xl border border-forest-100 bg-white px-3.5 py-2.5 shadow-soft"
          >
            <div className="flex items-start gap-2">
              <p className="text-xs font-medium text-forest-950/80">{t('assistant.welcome')}</p>
              <button
                type="button"
                onClick={() => setTip(false)}
                className="shrink-0 rounded-lg p-0.5 text-forest-950/40 hover:text-forest-900"
                aria-label="Close"
              >
                <X size={12} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => navigate('/assistant')}
        onMouseEnter={() => setTip(true)}
        className="group relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-leaf-500 to-forest-800 text-white shadow-soft transition hover:scale-105"
        aria-label={t('nav.assistant')}
      >
        <span className="absolute inset-0 animate-pulseRing rounded-full bg-forest-500/40" aria-hidden="true" />
        <Mic size={22} className="relative" />
        <span className="sr-only">{t('nav.assistant')}</span>
      </button>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const bgVideo = pathname.startsWith('/farmer')
    ? '/videos/farmer-bg.mp4'
    : pathname === '/'
      ? '/videos/hero-bg.mp4'
      : null;

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Full-webpage live video background (normal solid bg on Field Officer page) */}
      {bgVideo && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
          <video
            key={bgVideo}
            src={bgVideo}
            autoPlay
            loop
            muted
            playsInline
            poster="/images/agritech-hero-cinematic.jpg"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-cream-100/45" />
        </div>
      )}

      <Navbar />
      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative z-10 flex-1"
      >
        <Outlet />
      </motion.main>
      <div className="relative z-10">
        <Footer />
      </div>
      <AssistantFab />
    </div>
  );
}
