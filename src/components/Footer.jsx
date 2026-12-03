import { Link } from 'react-router-dom';
import { Github, Mail, MapPin, Mic } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="mt-16 border-t border-forest-100 bg-forest-950 text-cream-100">
      <div className="container-x grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-leaf-500 to-forest-700">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                <path d="M19 5c0 8-4.6 12-11.4 12-1 0-1.9-.1-2.6-.4C5.6 9.4 11 5 19 5Z" fill="#dff7e3" />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold">
              FarmLink <span className="text-leaf-400">AI</span>
            </span>
          </div>
          <p className="mt-4 max-w-md text-sm text-cream-100/70">
            {t('footer.tagline')}
          </p>
          <p className="mt-4 text-xs text-cream-100/50">
            {t('footer.sub')}
          </p>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold uppercase tracking-wider text-leaf-400">{t('footer.platform')}</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-cream-100/75">
            <li><Link to="/farmer" className="hover:text-white">{t('nav.farmerPortal')}</Link></li>
            <li><Link to="/employee" className="hover:text-white">{t('nav.employeePortal')}</Link></li>
            <li><Link to="/customer" className="hover:text-white">{t('nav.customerPortal')}</Link></li>
            <li><Link to="/harvest-calendar" className="hover:text-white">{t('nav.harvestCalendar')}</Link></li>
            <li><Link to="/feedback" className="hover:text-white">{t('footer.feedbackLink')}</Link></li>
            <li><Link to="/marketplace" className="hover:text-white">{t('nav.marketplace')}</Link></li>
            <li><Link to="/map" className="hover:text-white">{t('nav.map')}</Link></li>
            <li><Link to="/weather" className="hover:text-white">{t('nav.weather')}</Link></li>
            <li>
              <Link to="/assistant" className="inline-flex items-center gap-1.5 hover:text-white">
                <Mic size={13} /> {t('nav.assistant')}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold uppercase tracking-wider text-leaf-400">{t('footer.touch')}</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-cream-100/75">
            <li className="flex items-center gap-2"><MapPin size={14} /> Bengaluru, Karnataka</li>
            <li className="flex items-center gap-2"><Mail size={14} /> hello@farmlink.ai</li>
            <li className="flex items-center gap-2"><Github size={14} /> FarmLink AI</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-cream-100/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-5 text-xs text-cream-100/50 sm:flex-row">
          <p>© {new Date().getFullYear()} FarmLink AI. {t('footer.copy')}</p>
          <p>{t('footer.credits')}</p>
        </div>
      </div>
    </footer>
  );
}
