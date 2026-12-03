import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  ShoppingBasket,
  TrendingDown,
  Truck,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { db } from '../lib/db.js';
import { decorateCrop, cropsForFarmer, createOrder, ratingSummary, reviewsForFarmer } from '../lib/service.js';
import { cropImageFor } from '../data/seed.js';
import { SafeImage, StarRating, Pill, EmptyState } from '../components/ui.jsx';
import { img } from '../lib/images.js';

export default function CropDetails() {
  const { cropId } = useParams();
  const { t, lang } = useLanguage();
  const { user, role } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const crop = useMemo(() => decorateCrop(db.get('crops', cropId)), [cropId]);
  const [quantity, setQuantity] = useState(5);
  const [address, setAddress] = useState(user?.role === 'buyer' ? '' : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const reviews = useMemo(() => (crop ? reviewsForFarmer(crop.farmerId).slice(0, 4) : []), [crop]);
  const rating = useMemo(() => (crop ? ratingSummary(crop.farmerId) : { avg: 0, count: 0 }), [crop]);
  const others = useMemo(
    () => (crop ? cropsForFarmer(crop.farmerId).filter((c) => c.id !== crop.id).slice(0, 3) : []),
    [crop]
  );

  if (!crop) {
    return (
      <div className="container-x py-16">
        <EmptyState
          icon={Package}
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

  const localName =
    lang === 'kn' ? crop.meta?.kn || crop.title : lang === 'hi' ? crop.meta?.hi || crop.title : crop.meta?.en || crop.title;
  const total = +(quantity * crop.pricePerKg).toFixed(2);
  const savings = +(quantity * crop.savingPerKg).toFixed(2);

  const placeOrder = (e) => {
    e.preventDefault();
    if (!user) {
      toast.info(t('cropDetails.needLogin'));
      navigate('/login');
      return;
    }
    if (role !== 'buyer') {
      toast.error(t('cropDetails.needLogin'));
      return;
    }
    setBusy(true);
    const res = createOrder({
      buyerId: user.id,
      cropId: crop.id,
      quantityKg: quantity,
      note,
      deliveryAddress: address,
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error === 'INSUFFICIENT_STOCK' ? t('toast.stockLow') : 'Something went wrong.');
      return;
    }
    toast.success(t('toast.orderRequested'));
    navigate('/orders');
  };

  return (
    <div className="container-x py-8 lg:py-10">
      <Link to="/marketplace" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-700 hover:underline">
        <ArrowLeft size={15} /> {t('nav.marketplace')}
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Left column */}
        <div className="space-y-6">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="card overflow-hidden">
            <SafeImage
              src={cropImageFor(crop.cropKey)}
              alt={localName}
              rounded="rounded-none"
              fallbackSeed={7}
              className="h-72 w-full sm:h-96"
            />
            <div className="card-pad">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
                    {localName}
                  </h1>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-forest-950/60">
                    <MapPin size={13} />
                    {crop.farmer?.village}, {crop.farmer?.district}
                    <span className="text-forest-950/30">•</span>
                    <Link to={`/farmer/${crop.farmer?.id}`} className="font-semibold text-forest-700 hover:underline">
                      {crop.farmer?.farmName}
                    </Link>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-3xl font-extrabold leading-none text-forest-800">
                    ₹{crop.pricePerKg}
                    <span className="text-sm font-semibold text-forest-950/50">{t('common.perKg')}</span>
                  </p>
                  {crop.mandiPricePerKg && (
                    <p className="mt-1 text-xs text-forest-950/50">
                      {t('dash.mandiPrice')}: ₹{crop.mandiPricePerKg}
                      {crop.savingPerKg > 0 && (
                        <span className="ml-1.5 font-bold text-forest-700">−₹{crop.savingPerKg}</span>
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Pill tone={crop.inStock ? 'forest' : 'red'}>
                  <Package size={12} /> {crop.availableKg} {t('common.kg')} {t('common.available').toLowerCase()}
                </Pill>
                {crop.harvestDate && (
                  <Pill tone="cream">
                    <CalendarDays size={12} /> {t('dash.harvestDate')}: {crop.harvestDate}
                  </Pill>
                )}
                {crop.farmer && (
                  <Pill tone="earth">
                    <Truck size={12} /> {t('farmer.deliveryRadius')}: {crop.farmer.deliveryRadiusKm} {t('common.km')}
                  </Pill>
                )}
                {rating.count > 0 && <Pill tone="amber"><StarRating value={rating.avg} size={11} showValue /></Pill>}
              </div>

              <div className="mt-6">
                <h2 className="font-display text-base font-bold text-forest-950">{t('cropDetails.about')}</h2>
                <p className="mt-2 text-sm leading-relaxed text-forest-950/75">{crop.description}</p>
              </div>
            </div>
          </motion.div>

          {/* Farmer card */}
          <div className="card card-pad">
            <h2 className="font-display text-base font-bold text-forest-950">{t('cropDetails.farmerInfo')}</h2>
            <div className="mt-4 flex items-center gap-4">
              <SafeImage
                src={img(crop.farmer?.imagePrompt || 'Karnataka farmland', 'square')}
                alt={crop.farmer?.name}
                rounded="rounded-2xl"
                fallbackSeed={2}
                className="h-16 w-16 shrink-0"
              />
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 font-display text-sm font-bold text-forest-950">
                  {crop.farmer?.name}
                  {crop.farmer?.verified && <BadgeCheck size={15} className="text-leaf-600" />}
                </p>
                <p className="text-xs text-forest-950/60">{crop.farmer?.farmName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-forest-950/60">
                  {rating.count > 0 ? (
                    <StarRating value={rating.avg} size={12} showValue />
                  ) : (
                    <span>{t('farmer.noReviews')}</span>
                  )}
                  {crop.farmer?.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={11} /> {crop.farmer.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {crop.farmer?.story && <p className="mt-4 text-sm leading-relaxed text-forest-950/70">{crop.farmer.story}</p>}
            <Link to={`/farmer/${crop.farmer?.id}`} className="btn-ghost btn-sm mt-4">
              {t('farmer.profileTitle')}
            </Link>
          </div>

          {/* Reviews */}
          <div className="card card-pad">
            <h2 className="font-display text-base font-bold text-forest-950">{t('farmer.reviewsTitle')}</h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-forest-950/55">{t('farmer.noReviews')}</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((r) => (
                  <li key={r.id} className="rounded-2xl border border-forest-100 bg-cream-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-bold text-forest-950">{r.buyer?.name || t('common.buyer')}</p>
                      <StarRating value={r.rating} size={13} />
                    </div>
                    {r.comment && <p className="mt-2 text-sm text-forest-950/70">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right column — order box */}
        <div className="space-y-6">
          <div className="card card-pad lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-extrabold text-forest-950">{t('cropDetails.orderTitle')}</h2>

            <form onSubmit={placeOrder} className="mt-5 space-y-4">
              <div>
                <span className="label">{t('common.quantity')} ({t('common.kg')})</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-forest-200 bg-white text-forest-800 hover:border-forest-400"
                    aria-label="Decrease"
                  >
                    <Minus size={15} />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={crop.availableKg}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.min(crop.availableKg, Number(e.target.value) || 1)))}
                    className="input text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(crop.availableKg, q + 1))}
                    className="grid h-10 w-10 place-items-center rounded-xl border border-forest-200 bg-white text-forest-800 hover:border-forest-400"
                    aria-label="Increase"
                  >
                    <Plus size={15} />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-forest-950/50">
                  {crop.availableKg} {t('common.kg')} {t('common.available').toLowerCase()}
                </p>
              </div>

              <div className="rounded-2xl bg-cream-100 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-forest-950/65">
                    {crop.pricePerKg} × {quantity} {t('common.kg')}
                  </span>
                  <span className="font-semibold text-forest-950">₹{total}</span>
                </div>
                {savings > 0 && (
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1 text-forest-700">
                      <TrendingDown size={13} /> {t('weather.saving')}
                    </span>
                    <span className="font-bold text-forest-700">₹{savings}</span>
                  </div>
                )}
                <div className="mt-3 flex items-center justify-between border-t border-forest-100 pt-3">
                  <span className="font-display text-sm font-bold text-forest-950">{t('cropDetails.total')}</span>
                  <span className="font-display text-xl font-extrabold text-forest-800">₹{total}</span>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="address">{t('cropDetails.deliveryAddress')}</label>
                <textarea
                  id="address"
                  rows={2}
                  required
                  className="input resize-none"
                  placeholder="House / street, area, city"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div>
                <label className="label" htmlFor="note">
                  {t('cropDetails.note')} <span className="text-forest-950/40">({t('common.optional')})</span>
                </label>
                <input
                  id="note"
                  className="input"
                  placeholder="Delivery time, packing needs…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              {!user && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  {t('cropDetails.needLogin')}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || !crop.inStock}
                className="btn-primary w-full py-3"
              >
                {crop.inStock ? (
                  <>
                    <ShoppingBasket size={17} /> {t('cropDetails.sendRequest')}
                  </>
                ) : (
                  t('common.outOfStock')
                )}
              </button>

              <ul className="space-y-1.5 pt-1">
                {[t('orders.accept'), t('orders.sealDispatch'), t('orders.markDelivered'), t('orders.leaveReview')].map((s) => (
                  <li key={s} className="flex items-center gap-2 text-xs text-forest-950/60">
                    <Check size={13} className="text-leaf-600" /> {s}
                  </li>
                ))}
              </ul>
            </form>
          </div>

          {others.length > 0 && (
            <div className="card card-pad">
              <h2 className="font-display text-base font-bold text-forest-950">{t('cropDetails.similar')}</h2>
              <ul className="mt-3 space-y-3">
                {others.map((c) => (
                  <li key={c.id}>
                    <Link to={`/crop/${c.id}`} className="flex items-center gap-3 rounded-2xl border border-forest-100 p-2.5 transition hover:border-forest-300 hover:bg-cream-50">
                      <SafeImage
                        src={cropImageFor(c.cropKey)}
                        alt={c.title}
                        rounded="rounded-xl"
                        fallbackSeed={4}
                        className="h-12 w-12 shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-forest-950">{c.title}</span>
                        <span className="block text-xs text-forest-950/55">
                          ₹{c.pricePerKg}{t('common.perKg')} · {c.availableKg} {t('common.kg')}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
