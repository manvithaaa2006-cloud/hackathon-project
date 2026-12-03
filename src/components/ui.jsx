import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Star, X } from 'lucide-react';

/* ---------------------------------------------------------------- */
/* Image with graceful gradient fallback (never shows a broken img) */
/* ---------------------------------------------------------------- */
export function SafeImage({ src, alt = '', className = '', fallbackSeed = 0, rounded = 'rounded-2xl' }) {
  // stage 0 = primary source, 1 = public backup photo, 2 = gradient
  const [stage, setStage] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStage(0);
    setLoaded(false);
  }, [src]);

  // Deterministic public fallback (picsum is keyless and CDN-hosted) so a real
  // photo still appears if the primary image host is unreachable.
  const seed =
    (alt || 'farm').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'farm';
  const backupSrc = `https://picsum.photos/seed/${seed}-${fallbackSeed}/600/400`;

  const gradients = [
    'from-forest-300 via-leaf-400 to-forest-600',
    'from-earth-400 via-cream-300 to-forest-400',
    'from-leaf-400 via-forest-300 to-earth-400',
    'from-forest-500 via-leaf-500 to-cream-300',
    'from-cream-400 via-leaf-400 to-forest-500',
  ];
  const g = gradients[Math.abs(fallbackSeed) % gradients.length];

  if (stage === 2 || !src) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br ${g} ${rounded} ${className}`}>
        <span className="text-3xl opacity-70">🌿</span>
      </div>
    );
  }

  const activeSrc = stage === 1 ? backupSrc : src;

  return (
    <div className={`relative overflow-hidden ${rounded} ${className}`}>
      {!loaded && (
        <div className={`absolute inset-0 animate-pulse bg-gradient-to-br ${g}`} aria-hidden="true" />
      )}
      <img
        src={activeSrc}
        alt={alt}
        loading="lazy"
        onError={() => {
          setLoaded(false);
          setStage((s) => (s === 0 ? 1 : 2));
        }}
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Star rating (display + input)                                     */
/* ---------------------------------------------------------------- */
export function StarRating({ value = 0, onChange, size = 16, showValue = false, className = '' }) {
  const [hover, setHover] = useState(0);
  const interactive = typeof onChange === 'function';
  const shown = hover || value;

  return (
    <div className={`flex items-center gap-0.5 ${className}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!interactive}
          onClick={() => interactive && onChange(n)}
          onMouseEnter={() => interactive && setHover(n)}
          onMouseLeave={() => interactive && setHover(0)}
          className={interactive ? 'cursor-pointer p-0.5 transition-transform hover:scale-110' : 'cursor-default p-0.5'}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          <Star
            size={size}
            className={n <= shown ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-forest-950/25'}
            strokeWidth={1.8}
          />
        </button>
      ))}
      {showValue && (
        <span className="ml-1.5 text-xs font-semibold text-forest-950/70">{value ? value.toFixed(1) : '—'}</span>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Order status badge                                                */
/* ---------------------------------------------------------------- */
const STATUS_STYLE = {
  requested: 'bg-amber-100 text-amber-800',
  accepted: 'bg-blue-100 text-blue-800',
  sealed: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-brand-100 text-brand-800',
  declined: 'bg-red-100 text-red-700',
  disputed: 'bg-red-100 text-red-700',
};

export function StatusBadge({ status, label }) {
  return (
    <span className={`chip ${STATUS_STYLE[status] || 'bg-brand-100 text-brand-800'}`}>{label || status}</span>
  );
}

/* Verified / state badges (reference design system exact styles) */
const BADGE_TONES = {
  emerald: 'badge-emerald',
  blue: 'badge-blue',
  amber: 'badge-amber',
  slate: 'badge-slate',
  red: 'badge-red',
};

export function Badge({ tone = 'emerald', icon: Icon, children, className = '' }) {
  return (
    <span className={`${BADGE_TONES[tone] || BADGE_TONES.emerald} ${className}`}>
      {Icon && <Icon size={12} />}
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------- */
/* Stat card                                                         */
/* ---------------------------------------------------------------- */
export function StatCard({ icon: Icon, label, value, hint, tone = 'forest', className = '' }) {
  const tones = {
    forest: 'bg-forest-50 text-forest-700',
    leaf: 'bg-leaf-400/20 text-forest-800',
    earth: 'bg-earth-400/15 text-earth-700',
    amber: 'bg-amber-100 text-amber-700',
    blue: 'bg-blue-50 text-blue-700',
  };
  return (
    <div className={`card card-pad ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-forest-950/50">{label}</p>
          <p className="mt-1.5 truncate font-display text-2xl font-extrabold text-forest-950">{value}</p>
          {hint && <p className="mt-1 text-xs text-forest-950/55">{hint}</p>}
        </div>
        {Icon && (
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${tones[tone] || tones.forest}`}>
            <Icon size={18} />
          </span>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Modal                                                             */
/* ---------------------------------------------------------------- */
export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[1500] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-forest-950/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className={`relative z-10 w-full ${maxWidth} max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6`}
            role="dialog"
            aria-modal="true"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="font-display text-lg font-extrabold text-forest-950">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl p-1.5 text-forest-950/50 transition hover:bg-forest-50 hover:text-forest-900"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------------------------------------------------------------- */
/* Misc                                                              */
/* ---------------------------------------------------------------- */
export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />;
}

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="card card-pad flex flex-col items-center justify-center gap-3 py-12 text-center">
      {Icon && (
        <span className="grid h-14 w-14 place-items-center rounded-3xl bg-forest-50 text-forest-600">
          <Icon size={24} />
        </span>
      )}
      <h3 className="font-display text-base font-bold text-forest-950">{title}</h3>
      {body && <p className="max-w-sm text-sm text-forest-950/60">{body}</p>}
      {action}
    </div>
  );
}

export function Pill({ children, tone = 'forest', className = '' }) {
  const tones = {
    forest: 'bg-forest-100 text-forest-800',
    cream: 'bg-cream-200 text-forest-900',
    amber: 'bg-amber-100 text-amber-800',
    earth: 'bg-earth-400/20 text-earth-700',
    red: 'bg-red-100 text-red-700',
    blue: 'bg-blue-100 text-blue-700',
  };
  return <span className={`chip ${tones[tone] || tones.forest} ${className}`}>{children}</span>;
}

export function ProgressBar({ value = 0, className = '' }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-forest-100 ${className}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-leaf-500 to-forest-700 transition-all duration-500"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
