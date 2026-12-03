import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, BadgeCheck, CalendarDays, Leaf, MapPin, Phone, Truck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { farmerProfile, reviewsForFarmer, ratingSummary, cropsForFarmer } from '../lib/service.js';
import { img } from '../lib/images.js';
import { SafeImage, StarRating, Pill, EmptyState, ProgressBar } from '../components/ui.jsx';
import CropCard from '../components/CropCard.jsx';
import MapView from '../components/MapView.jsx';

export default function FarmerProfilePage() {
  const { farmerId } = useParams();
  const { t } = useLanguage();

  const farmer = useMemo(() => farmerProfile(farmerId), [farmerId]);
  const reviews = useMemo(() => reviewsForFarmer(farmerId), [farmerId]);
  const rating = useMemo(() => ratingSummary(farmerId), [farmerId]);
  const crops = useMemo(() => cropsForFarmer(farmerId), [farmerId]);

  if (!farmer) {
    return (
      <div className="container-x py-16">
        <EmptyState
          icon={Leaf}
          title={t('market.noResults')}
          action={
            <Link to="/marketplace" className="btn-primary btn-sm">
              {t('nav.marketplace')}
            </Link>
          }
        />
      </div>
    );
  }

  const memberSince = farmer.user?.createdAt
    ? new Date(farmer.user.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : '—';

  return (
    <div className="container-x py-8 lg:py-10">
      <Link to="/marketplace" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-700 hover:underline">
        <ArrowLeft size={15} /> {t('nav.marketplace')}
      </Link>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
        <div className="relative">
          <SafeImage
            src={img(farmer.imagePrompt || 'Karnataka farmland', 'landscape_16_9')}
            alt={farmer.farmName}
            rounded="rounded-none"
            fallbackSeed={5}
            className="h-52 w-full sm:h-72"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/90 via-forest-950/40 to-transparent p-5 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">{farmer.farmName}</h1>
                  {farmer.verified && (
                    <span className="chip bg-white/90 text-forest-800">
                      <BadgeCheck size={12} /> {t('farmer.verified')}
                    </span>
                  )}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-cream-100/85">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} /> {farmer.village}, {farmer.district}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={13} /> {t('farmer.memberSince')} {memberSince}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Pill tone="cream">
                  <Truck size={11} /> {farmer.deliveryRadiusKm} {t('common.km')}
                </Pill>
                <Pill tone="cream">
                  <Leaf size={11} /> {farmer.inStockCount}/{farmer.cropCount} {t('farmer.listings')}
                </Pill>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 card-pad lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="font-display text-base font-bold text-forest-950">{t('farmer.about')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-forest-950/75">{farmer.story}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Pill tone="forest">{farmer.soilType}</Pill>
              {farmer.phone && (
                <Pill tone="cream">
                  <Phone size={11} /> {farmer.phone}
                </Pill>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-forest-100 bg-cream-50 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-3xl font-extrabold text-forest-800">
                  {rating.avg ? rating.avg.toFixed(1) : '—'}
                </p>
                <p className="text-xs text-forest-950/55">
                  {rating.count} {t('common.reviews').toLowerCase()}
                </p>
              </div>
              <StarRating value={Math.round(rating.avg)} size={18} />
            </div>
            <div className="mt-4 space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = rating.distribution[star - 1] || 0;
                const pct = rating.count ? (count / rating.count) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-4 text-xs font-semibold text-forest-950/60">{star}</span>
                    <ProgressBar value={pct} className="flex-1" />
                    <span className="w-5 text-right text-xs text-forest-950/50">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Map */}
      <div className="mt-6">
        <h2 className="mb-3 font-display text-lg font-extrabold text-forest-950">{t('map.title')}</h2>
        <MapView
          farmers={[farmer]}
          center={{ lat: farmer.lat, lng: farmer.lng }}
          zoom={12}
          height="h-[20rem]"
        />
      </div>

      {/* Listings */}
      <section className="mt-8">
        <h2 className="mb-4 font-display text-lg font-extrabold text-forest-950">
          {t('farmer.listings')} <span className="text-forest-950/40">({crops.length})</span>
        </h2>
        {crops.length === 0 ? (
          <EmptyState icon={Leaf} title={t('dash.noCrops')} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {crops.map((c, i) => (
              <CropCard key={c.id} crop={c} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* Reviews */}
      <section className="mt-10">
        <h2 className="mb-4 font-display text-lg font-extrabold text-forest-950">{t('farmer.reviewsTitle')}</h2>
        {reviews.length === 0 ? (
          <EmptyState icon={Leaf} title={t('farmer.noReviews')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {reviews.map((r) => (
              <div key={r.id} className="card card-pad">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-100 text-sm font-bold text-forest-800">
                      {r.buyer?.name?.slice(0, 1).toUpperCase() || 'B'}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-forest-950">{r.buyer?.name || t('common.buyer')}</p>
                      <p className="text-[11px] text-forest-950/50">
                        {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>
                  <StarRating value={r.rating} size={14} />
                </div>
                {r.comment && <p className="mt-3 text-sm leading-relaxed text-forest-950/70">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
