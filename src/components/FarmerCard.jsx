import { Link } from 'react-router-dom';
import { BadgeCheck, MapPin, Package, Truck } from 'lucide-react';
import { SafeImage, StarRating, Pill } from './ui.jsx';
import { img } from '../lib/images.js';
import { formatKm } from '../lib/geo.js';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function FarmerCard({ farmer, index = 0, compact = false }) {
  const { t } = useLanguage();
  if (!farmer) return null;

  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="relative">
        <SafeImage
          src={img(farmer.imagePrompt || 'Karnataka farmland landscape', 'landscape_4_3')}
          alt={farmer.farmName}
          rounded="rounded-none"
          fallbackSeed={index + 3}
          className={compact ? 'h-28 w-full' : 'h-36 w-full'}
        />
        {farmer.verified && (
          <span className="chip absolute left-3 top-3 bg-white/90 text-forest-800 backdrop-blur">
            <BadgeCheck size={12} /> {t('farmer.verified')}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="truncate font-display text-base font-bold text-forest-950">{farmer.farmName}</h3>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-forest-950/60">
          <MapPin size={12} />
          <span className="truncate">
            {farmer.village}, {farmer.district}
            {farmer.distanceKm != null ? ` · ${formatKm(farmer.distanceKm)}` : ''}
          </span>
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {farmer.ratingCount ? (
            <StarRating value={farmer.avgRating} size={13} showValue />
          ) : (
            <span className="text-[11px] text-forest-950/45">{t('farmer.noReviews')}</span>
          )}
          <Pill tone="cream">
            <Package size={11} /> {farmer.inStockCount}/{farmer.cropCount}
          </Pill>
          <Pill tone="forest">
            <Truck size={11} /> {farmer.deliveryRadiusKm} {t('common.km')}
          </Pill>
        </div>

        <Link to={`/farmer/${farmer.id}`} className="btn-ghost btn-sm mt-4 w-full">
          {t('farmer.profileTitle')}
        </Link>
      </div>
    </article>
  );
}
