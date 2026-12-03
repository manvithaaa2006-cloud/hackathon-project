import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Mic,
  Package,
  Settings,
  ShoppingBasket,
  Sprout,
  Store,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { sound } from '../lib/sound.js';
import LanguageSwitcher from './LanguageSwitcher.jsx';

function LeafMark() {
  return (
    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-leaf-500 to-forest-800 shadow-soft">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
        <path d="M19 5c0 8-4.6 12-11.4 12-1 0-1.9-.1-2.6-.4C5.6 9.4 11 5 19 5Z" fill="#dff7e3" />
        <path d="M5 20c2.6-4.8 5.4-7.2 9-8.4" stroke="#25c04b" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export default function Navbar() {
  const { t } = useLanguage();
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [muted, setMuted] = useState(sound.muted);

  useEffect(() => sound.subscribe(setMuted), []);

  useEffect(() => {
    setMobileOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  const links = [
    { to: '/farmer', label: t('nav.farmerPortal'), icon: Sprout },
    { to: '/employee', label: t('nav.employeePortal'), icon: UserCheck },
    { to: '/customer', label: t('nav.customerPortal'), icon: ShoppingBasket },
    { to: '/harvest-calendar', label: t('nav.harvestCalendar'), icon: Calendar },
    { to: '/marketplace', label: t('nav.marketplace'), icon: Store },
    { to: '/assistant', label: t('nav.assistant'), icon: Mic },
  ];

  const linkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition xl:px-3 xl:text-sm ${
      isActive ? 'bg-forest-100 text-forest-900' : 'text-forest-950/70 hover:bg-forest-50 hover:text-forest-900'
    }`;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-[1000] border-b border-forest-100/80 bg-cream-100/85 backdrop-blur-lg">
      <div className="container-x flex h-16 items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2.5">
          <LeafMark />
          <span className="leading-tight">
            <span className="block font-display text-base font-extrabold tracking-tight text-forest-950">
              FarmLink <span className="text-leaf-600">AI</span>
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-widest text-forest-950/45 sm:block">
              Farm to Buyer
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={linkClass}>
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => sound.toggle()}
            className="grid h-9 w-9 place-items-center rounded-xl border border-forest-200 bg-white/80 text-forest-900 transition hover:border-brand-400"
            aria-label={t(muted ? 'sound.unmute' : 'sound.mute')}
            title={t(muted ? 'sound.unmute' : 'sound.mute')}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>

          <LanguageSwitcher compact />

          {!user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="btn-ghost btn-sm">
                {t('nav.login')}
              </Link>
              <Link to="/register" className="btn-primary btn-sm">
                {t('nav.register')}
              </Link>
            </div>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-forest-200 bg-white/80 px-2.5 py-1.5 text-left transition hover:border-forest-400"
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-forest-700 text-xs font-bold text-white">
                  {user.name?.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden leading-tight sm:block">
                  <span className="block max-w-[9rem] truncate text-xs font-bold text-forest-950">{user.name}</span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wide text-forest-600">
                    {role === 'farmer'
                      ? t('common.farmerRole')
                      : role === 'employee'
                      ? t('common.employeeRole')
                      : t('common.buyerRole')}
                  </span>
                </span>
                <ChevronDown size={14} className="text-forest-950/50" />
              </button>

              <AnimatePresence>
                {userOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-forest-100 bg-white p-1.5 shadow-soft"
                  >
                    <div className="px-3 py-2">
                      <p className="truncate text-sm font-bold text-forest-950">{user.name}</p>
                      <p className="truncate text-xs text-forest-950/55">{user.email}</p>
                    </div>
                    <div className="my-1 h-px bg-forest-100" />
                    {role === 'farmer' ? (
                      <>
                        <Link to="/farmer" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                          <Sprout size={15} /> {t('nav.farmerPortal')}
                        </Link>
                        <Link to="/dashboard" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                          <LayoutDashboard size={15} /> {t('nav.dashboard')}
                        </Link>
                      </>
                    ) : role === 'employee' ? (
                      <Link to="/employee" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                        <UserCheck size={15} /> {t('nav.employeePortal')}
                      </Link>
                    ) : (
                      <Link to="/customer" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                        <ShoppingBasket size={15} /> {t('nav.customerPortal')}
                      </Link>
                    )}
                    <Link to="/weather" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                      <Package size={15} /> {t('nav.weather')}
                    </Link>
                    <Link to="/orders" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                      <ShoppingBasket size={15} /> {t('nav.orders')}
                    </Link>
                    <Link to="/profile" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-forest-50">
                      <Settings size={15} /> {t('nav.profile')}
                    </Link>
                    <div className="my-1 h-px bg-forest-100" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      <LogOut size={15} /> {t('nav.logout')}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-xl border border-forest-200 bg-white/80 text-forest-900 lg:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={t('nav.menu')}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-forest-100 bg-cream-50 lg:hidden"
          >
            <div className="container-x flex flex-col gap-1 py-3">
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className={linkClass}>
                  <Icon size={16} />
                  {label}
                </NavLink>
              ))}
              {!user && (
                <div className="mt-2 flex gap-2">
                  <Link to="/login" className="btn-ghost flex-1">
                    {t('nav.login')}
                  </Link>
                  <Link to="/register" className="btn-primary flex-1">
                    {t('nav.register')}
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
