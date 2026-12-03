import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldCheck,
  Sprout,
  TrendingDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES, cropImageFor } from '../data/seed.js';
import { db } from '../lib/db.js';
import { sound } from '../lib/sound.js';
import {
  calculatePreBookingSplit,
  createPreBooking,
  standingCropsList,
} from '../lib/service.js';
import { Badge, Modal, SafeImage } from '../components/ui.jsx';

export default function HarvestCalendar() {
  const { t, lang } = useLanguage();
  const { user, role } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [weekFilter, setWeekFilter] = useState('all');
  const [category, setCategory] = useState('all');
  const [bookTarget, setBookTarget] = useState(null);
  const [qtyKg, setQtyKg] = useState(100);

  const allUpcoming = useMemo(
    () => standingCropsList({ category }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category, force]
  );

  const weekCounts = useMemo(() => {
    const counts = { all: allUpcoming.length, 1: 0, 2: 0, 3: 0, 4: 0 };
    allUpcoming.forEach((sc) => {
      counts[sc.weekBucket] = (counts[sc.weekBucket] || 0) + 1;
    });
    return counts;
  }, [allUpcoming]);

  const visible = useMemo(() => {
    if (weekFilter === 'all') return allUpcoming;
    return allUpcoming.filter((sc) => sc.weekBucket === Number(weekFilter));
  }, [allUpcoming, weekFilter]);

  const openBooking = (sc) => {
    setBookTarget(sc);
    setQtyKg(Math.min(100, Math.max(10, sc.availableKg)));
  };

  const split = useMemo(() => {
    if (!bookTarget) return null;
    const gross = Number(qtyKg || 0) * Number(bookTarget.pricePerKg || 0);
    return calculatePreBookingSplit(gross);
  }, [bookTarget, qtyKg]);

  const confirmPreBooking = (e) => {
    e.preventDefault();
    if (!bookTarget) return;
    const buyerId =
      user && role === 'buyer'
        ? user.id
        : db.list('users', (u) => u.role === 'buyer')[0]?.id || 'u-buyer-1';

    const res = createPreBooking({
      standingCropId: bookTarget.id,
      buyerId,
      quantityKg: Number(qtyKg),
    });

    if (!res.ok) {
      sound.alert();
      return toast.error('Not enough estimated yield left for this quantity.');
    }
    sound.success();
    toast.success(
      `Pre-booked ${res.preBooking.bookingNo}! 20% advance (₹${res.preBooking.milestones[0]?.amount}) locked in escrow.`
    );
    setBookTarget(null);
    navigate('/customer');
  };

  const weekTabs = [
    { id: 'all', label: t('calendar.allWeeks') },
    { id: '1', label: t('calendar.week1') },
    { id: '2', label: t('calendar.week2') },
    { id: '3', label: t('calendar.week3') },
    { id: '4', label: t('calendar.week4') },
  ];

  return (
    <div className="container-x py-6 lg:py-8 space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-forest-200 bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 p-6 text-white shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200">
              <Calendar size={14} /> {t('calendar.badge')}
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t('calendar.title')}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-emerald-100/85">{t('calendar.subtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/customer" className="btn bg-white text-forest-950 hover:bg-cream-100">
              {t('nav.customerPortal')} <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>

      {/* Weekly Filter Bar (High-Contrast Large Touch Targets) */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {weekTabs.map((w) => {
            const active = weekFilter === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setWeekFilter(w.id);
                }}
                className={`min-h-touch rounded-button px-4 py-2.5 text-sm font-extrabold border transition flex items-center gap-2 ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-soft'
                    : 'bg-cream-50 text-forest-950 border-forest-200 hover:border-emerald-500'
                }`}
              >
                <span>{w.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    active ? 'bg-white/20 text-white' : 'bg-forest-100 text-forest-900'
                  }`}
                >
                  {weekCounts[w.id] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 border-t border-forest-100 pt-3">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`min-h-touch rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
              category === 'all'
                ? 'bg-forest-900 text-white border-forest-900'
                : 'bg-white text-forest-900 border-forest-200 hover:border-forest-400'
            }`}
          >
            {t('common.all')}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`min-h-touch rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                category === c.id
                  ? 'bg-forest-900 text-white border-forest-900'
                  : 'bg-white text-forest-900 border-forest-200 hover:border-forest-400'
              }`}
            >
              {c[lang] || c.en}
            </button>
          ))}
        </div>
      </div>

      {/* Harvest Cards Grid */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((sc) => (
          <article key={sc.id} className="card flex flex-col justify-between overflow-hidden">
            <div className="relative h-44 bg-forest-950/5">
              <SafeImage
                src={sc.latestUpdate?.photoUrl || cropImageFor(sc.cropKey)}
                alt={sc.title}
                rounded="rounded-none"
                className="h-full w-full"
              />
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-forest-950/85 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur">
                  Week {sc.weekBucket}
                </span>
                <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-forest-950 shadow-xs">
                  {t('calendar.daysLeft', { days: Math.max(0, sc.daysToHarvest) })}
                </span>
              </div>
              {sc.savingPerKg > 0 && (
                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs">
                  <TrendingDown size={12} /> Save ₹{sc.savingPerKg}/kg
                </span>
              )}
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-base font-extrabold text-forest-950 leading-snug">
                    {sc.title}
                  </h2>
                  <span className="shrink-0 text-base font-black text-emerald-800">₹{sc.pricePerKg}/kg</span>
                </div>

                <p className="text-xs text-forest-950/70 flex items-center gap-1.5 font-medium">
                  <Sprout size={13} className="text-emerald-700" />
                  <strong>{sc.farmName}</strong> · <MapPin size={12} /> {sc.village}
                </p>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-cream-50 p-2.5 border border-forest-100 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-forest-950/50 block">{t('calendar.harvestDate')}</span>
                    <span className="font-extrabold text-forest-950">{sc.expectedHarvestDate}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-forest-950/50 block">{t('calendar.availableYield')}</span>
                    <span className="font-extrabold text-emerald-800">
                      {sc.availableKg} / {sc.estimatedYieldKg} {t('common.kg')}
                    </span>
                  </div>
                </div>

                {/* Mid-Growth Photo Check-In Trust Signal */}
                {sc.latestUpdate ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between font-extrabold text-emerald-950">
                      <span className="inline-flex items-center gap-1">
                        <Camera size={13} className="text-emerald-700" /> {t('calendar.midGrowthVerified')}
                      </span>
                      <span>{sc.latestUpdate.ripenessPct}% ripe</span>
                    </div>
                    <p className="text-[11px] text-emerald-900/80 line-clamp-2">{sc.latestUpdate.note}</p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-xs flex items-center justify-between">
                    <span className="font-bold text-amber-950 inline-flex items-center gap-1">
                      <Clock size={13} /> {t('calendar.awaitingCheckIn')}
                    </span>
                    <Badge tone="amber">20/80 Escrow</Badge>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={sc.availableKg <= 0}
                onClick={() => openBooking(sc)}
                className="btn-primary w-full"
              >
                <Lock size={15} /> {t('calendar.preBookBtn')}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* 20/80 Pre-Booking Modal */}
      <Modal
        open={!!bookTarget}
        onClose={() => setBookTarget(null)}
        title={bookTarget ? `${t('calendar.preBookBtn')} — ${bookTarget.title}` : ''}
      >
        {bookTarget && split && (
          <form onSubmit={confirmPreBooking} className="space-y-4">
            <div className="rounded-2xl bg-cream-50 border border-forest-100 p-3.5 text-xs space-y-1">
              <p className="font-extrabold text-forest-950">
                {bookTarget.farmName} · Harvest {bookTarget.expectedHarvestDate}
              </p>
              <p className="text-forest-950/70">
                Locked Rate: <strong>₹{bookTarget.pricePerKg}/kg</strong> · Available:{' '}
                <strong>{bookTarget.availableKg} kg</strong>
              </p>
            </div>

            <div>
              <label className="label" htmlFor="prebook-qty">{t('calendar.reserveQty')}</label>
              <input
                id="prebook-qty"
                type="number"
                min={10}
                max={bookTarget.availableKg}
                required
                className="input text-base font-bold"
                value={qtyKg}
                onChange={(e) => setQtyKg(e.target.value)}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {[50, 100, 200].filter((n) => n <= bookTarget.availableKg).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQtyKg(n)}
                    className="btn-ghost btn-sm"
                  >
                    {n} {t('common.kg')}
                  </button>
                ))}
              </div>
            </div>

            {/* 20/80 Escrow State Breakdown */}
            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/60 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-extrabold text-emerald-950">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-emerald-700" /> {t('escrow.title')}
                </span>
                <span className="text-sm">{t('calendar.gross')}: ₹{split.grossAmount.toLocaleString('en-IN')}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="rounded-xl bg-white border border-emerald-200 p-2.5">
                  <span className="text-[10px] font-bold uppercase text-emerald-800 block">
                    {t('escrow.advance20')}
                  </span>
                  <span className="text-base font-black text-emerald-950">
                    ₹{split.advance20.toLocaleString('en-IN')}
                  </span>
                  <span className="block text-[10px] text-emerald-700 font-semibold">{t('calendar.heldNow')}</span>
                </div>
                <div className="rounded-xl bg-white border border-forest-200 p-2.5">
                  <span className="text-[10px] font-bold uppercase text-forest-950/60 block">
                    {t('escrow.final80')}
                  </span>
                  <span className="text-base font-black text-forest-950">
                    ₹{split.final80.toLocaleString('en-IN')}
                  </span>
                  <span className="block text-[10px] text-forest-950/60 font-semibold">{t('calendar.atGate')}</span>
                </div>
              </div>

              <div className="border-t border-emerald-200 pt-2 flex items-center justify-between text-[11px] text-emerald-950">
                <span>{t('escrow.feeNote')} (₹{split.platformFee})</span>
                <strong className="text-emerald-800">{t('escrow.farmerNet')}: ₹{split.farmerNetPayout}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBookTarget(null)} className="btn-ghost">
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn-primary">
                <BadgeCheck size={16} /> {t('calendar.lockAdvance')} (₹{split.advance20})
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
