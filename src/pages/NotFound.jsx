import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Compass, Home, Store } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function NotFound() {
  const { t } = useLanguage();

  return (
    <div className="container-x flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md"
      >
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-[2rem] bg-gradient-to-br from-leaf-400 to-forest-700 text-white shadow-soft">
          <Compass size={34} />
        </span>
        <p className="mt-6 font-display text-6xl font-extrabold tracking-tight text-forest-900">404</p>
        <h1 className="mt-2 font-display text-xl font-extrabold text-forest-950">
          {t('market.noResults')}
        </h1>
        <p className="mt-2 text-sm text-forest-950/60">
          {t('landing.heroTitle')}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">
            <Home size={16} /> {t('nav.home')}
          </Link>
          <Link to="/marketplace" className="btn-ghost">
            <Store size={16} /> {t('nav.marketplace')}
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
