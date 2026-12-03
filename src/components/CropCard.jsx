import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Package, TrendingDown } from 'lucide-react';
import { SafeImage, StarRating, Pill } from './ui.jsx';
import { cropImageFor } from '../data/seed.js';
import { formatKm } from '../lib/geo.js';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function CropCard({ crop, index = 0 }) {
  const { t, lang } = useLanguage();
  if (!crop) return null;

  const localName =
    lang === 'kn' ? crop.meta?.kn || crop.title : lang === 'hi' ? crop.meta?.hi || crop.title : crop.meta?.en || crop.title;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.03, 0.24) }}
      className="card group flex flex-col overflow-hidden"
    >
      <Link to={`/crop/${crop.id}`} className="relative block">
        <SafeImage
          src={crop.image || cropImageFor(crop.cropKey)}
          alt={localName}
          rounded="rounded-none"
          fallbackSeed={index}
          className="h-40 w-full transition-transform duration-500 group-hover:scale-[1.04]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {crop.savingPerKg > 0 && (
            <span className="chip bg-forest-900/85 text-white backdrop-blur">
              <TrendingDown size={12} /> ₹{crop.savingPerKg} {t('weather.saving')}
            </span>
          )}
          {!crop.inStock && <span className="chip bg-forest-950/85 text-cream-100">{t('common.outOfStock')}</span>}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/crop/${crop.id}`}>
              <h3 className="truncate font-display text-base font-bold text-forest-950 hover:text-forest-700">
                {localName}
              </h3>
            </Link>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-forest-950/60">
              <MapPin size={12} />
              <span className="truncate">
                {crop.farmer?.village}
                {crop.distanceKm != null ? ` · ${formatKm(crop.distanceKm)}` : ''}
              </span>
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-lg font-extrabold leading-none text-forest-800">
              ₹{crop.pricePerKg}
              <span className="text-xs font-semibold text-forest-950/50">{t('common.perKg')}</span>
            </p>
            {crop.mandiPricePerKg ? (
              <p className="text-[11px] text-forest-950/45 line-through">₹{crop.mandiPricePerKg}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Pill tone={crop.inStock ? 'forest' : 'red'}>
            <Package size={11} /> {crop.availableKg} {t('common.kg')}
          </Pill>
          {crop.avgRating ? (
            <StarRating value={crop.avgRating} size={13} showValue />
          ) : (
            <span className="text-[11px] text-forest-950/45">{t('farmer.noReviews')}</span>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <Link to={`/crop/${crop.id}`} className="btn-primary btn-sm flex-1">
            {t('market.buyNow')}
          </Link>
          <Link to={`/farmer/${crop.farmer?.id}`} className="btn-ghost btn-sm">
            {t('market.viewFarmer')}
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
