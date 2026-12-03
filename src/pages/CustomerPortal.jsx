import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Calendar,
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Star,
  Store,
  TrendingDown,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DEMO_CREDENTIALS, cropImageFor } from '../data/seed.js';
import { db } from '../lib/db.js';
import { OTP_LENGTH } from '../lib/otp.js';
import { sound } from '../lib/sound.js';
import {
  ORDER_STATUS,
  addReview,
  allCrops,
  confirmHandover,
  customerStats,
  fundFinalEscrow,
  ordersForBuyer,
  preBookingsForBuyer,
  raiseDispute,
  releasePreBookingWithOtp,
} from '../lib/service.js';
import OtpInput from '../components/OtpInput.jsx';
import FeedbackSection from '../components/FeedbackSection.jsx';
import { Badge, Modal, SafeImage, StarRating, StatCard, StatusBadge } from '../components/ui.jsx';

export default function CustomerPortal() {
  const { t } = useLanguage();
  const { user, role, login } = useAuth();
  const toast = useToast();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [otpMap, setOtpMap] = useState({});
  const [preBookOtpMap, setPreBookOtpMap] = useState({});
  const [disputeTarget, setDisputeTarget] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const activeBuyer = useMemo(() => {
    if (user && role === 'buyer') return user;
    return db.list('users', (u) => u.role === 'buyer')[0] || null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, role, force]);

  const buyerId = activeBuyer?.id;
  const stats = useMemo(
    () => (buyerId ? customerStats(buyerId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [buyerId, force]
  );
  const orders = useMemo(
    () => (buyerId ? ordersForBuyer(buyerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [buyerId, force]
  );
  const preBookings = useMemo(
    () => (buyerId ? preBookingsForBuyer(buyerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [buyerId, force]
  );
  const featuredCrops = useMemo(
    () => allCrops().filter((c) => c.inStock).slice(0, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [force]
  );

  const signInDemoCustomer = () => {
    const creds = DEMO_CREDENTIALS.buyer;
    const res = login(creds.email, creds.password);
    if (res.ok) {
      sound.success();
      toast.success(`Signed in as Customer (${res.user.name})`);
    }
  };

  const handleHandover = (order, code) => {
    const res = confirmHandover(order.id, code);
    if (!res.ok) {
      sound.alert();
      return toast.error(res.error === 'OTP_INVALID' ? t('auth.otpInvalid') : 'Could not verify handover.');
    }
    sound.success();
    toast.success('Handover confirmed! Escrow payment released to farmer.');
    setOtpMap((m) => ({ ...m, [order.id]: '' }));
  };

  const submitDispute = () => {
    if (!disputeTarget) return;
    const res = raiseDispute(disputeTarget.id, disputeReason.trim());
    if (res.ok) {
      sound.alert();
      toast.info('Dispute flagged! Escrow remains held while farmer resolves.');
    }
    setDisputeTarget(null);
    setDisputeReason('');
  };

  const submitReview = () => {
    if (!reviewTarget) return;
    addReview({ order: reviewTarget, rating: reviewRating, comment: reviewComment });
    sound.success();
    toast.success('Thank you! Your verified review has been published.');
    setReviewTarget(null);
    setReviewComment('');
    setReviewRating(5);
  };

  const handleFundFinal80 = (pbId) => {
    const res = fundFinalEscrow(pbId);
    if (!res.ok) return toast.error('Could not fund final 80% milestone.');
    sound.success();
    toast.success('80% Final Escrow funded! Enter farm-gate OTP at harvest pickup to release.');
  };

  const handleReleasePreBookingOtp = (pb, code) => {
    const res = releasePreBookingWithOtp(pb.id, code);
    if (!res.ok) {
      sound.alert();
      return toast.error(res.error === 'OTP_INVALID' ? t('auth.otpInvalid') : 'Could not release escrow.');
    }
    sound.success();
    toast.success(
      `OTP Verified! ₹${res.split.farmerNetPayout} released to farmer (after 2.5% platform fee of ₹${res.split.platformFee}).`
    );
    setPreBookOtpMap((m) => ({ ...m, [pb.id]: '' }));
  };

  return (
    <div className="container-x py-6 lg:py-8 space-y-6">
      {/* Role Portal Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="text-forest-950/55 uppercase tracking-wider mr-1">{t('portal.label')}</span>
          <Link
            to="/farmer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-cream-50 px-3 py-1.5 text-forest-800 hover:bg-forest-50 transition"
          >
            <Sprout size={14} /> {t('portal.farmer')}
          </Link>
          <Link
            to="/employee"
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-cream-50 px-3 py-1.5 text-forest-800 hover:bg-forest-50 transition"
          >
            <UserCheck size={14} /> {t('portal.employee')}
          </Link>
          <Link
            to="/customer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-white shadow-xs"
          >
            <ShoppingBasket size={14} /> {t('portal.customer')}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role !== 'buyer' ? (
            <button
              type="button"
              onClick={signInDemoCustomer}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
            >
              <BadgeCheck size={14} /> {t('portal.switchTo', { name: activeBuyer?.name || 'Priya Sharma' })}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 border border-emerald-300 px-3 py-1.5 text-xs font-extrabold text-emerald-900">
              <BadgeCheck size={14} /> {t('portal.signedInAs', { name: user?.name || activeBuyer?.name || '' })}
            </span>
          )}
        </div>
      </div>

      {/* Customer Hero Header */}
      <div className="rounded-3xl border border-forest-200 bg-gradient-to-br from-slate-900 via-forest-950 to-emerald-900 p-6 text-white shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                <ShoppingBasket size={13} /> {t('customerPortal.badge')}
              </span>
              {activeBuyer?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                  <ShieldCheck size={12} /> {t('customerPortal.escrowBuyer')}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t('customerPortal.welcome', { name: activeBuyer?.name || 'Customer' })}
            </h1>
            <p className="mt-1 text-sm text-emerald-100/80">
              {t('customerPortal.sub')}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link to="/harvest-calendar" className="btn bg-emerald-500 text-slate-950 font-extrabold hover:bg-emerald-400">
              <Calendar size={16} /> {t('nav.harvestCalendar')}
            </Link>
            <Link to="/map" className="btn bg-white/15 border border-white/25 text-white hover:bg-white/25">
              <MapPin size={16} /> {t('customerPortal.nearbyMap')}
            </Link>
            <Link to="/marketplace" className="btn bg-white text-forest-950 hover:bg-cream-100">
              <Store size={16} /> {t('customerPortal.browseAll')}
            </Link>
          </div>
        </div>
      </div>

      {/* Customer KPI Cards */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={Package}
            label={t('customerPortal.activeOrders')}
            value={stats.activeCount}
            hint={`${stats.totalOrders}`}
            tone="forest"
          />
          <StatCard
            icon={Lock}
            label={t('customerPortal.escrowProtected')}
            value={`₹${stats.escrowHeld.toLocaleString('en-IN')}`}
            hint={t('escrow.stateAdvance')}
            tone="amber"
          />
          <StatCard
            icon={TrendingDown}
            label={t('customerPortal.savedMandi')}
            value={`₹${Math.round(stats.totalSaved).toLocaleString('en-IN')}`}
            hint={t('landing.badgeNoMiddlemen')}
            tone="leaf"
          />
          <StatCard
            icon={CheckCircle2}
            label={t('customerPortal.deliveredOrders')}
            value={stats.completedCount}
            hint={`₹${stats.totalSpent.toLocaleString('en-IN')}`}
            tone="forest"
          />
        </div>
      )}

      {/* 20/80 Escrow Pre-Bookings & Mid-Growth Check-Ins */}
      <section className="card card-pad space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-forest-950 flex items-center gap-2">
              <Calendar size={18} className="text-emerald-700" />
              {t('customerPortal.preBookingsTitle')} ({preBookings.length})
            </h2>
            <p className="text-xs text-forest-950/60">
              {t('customerPortal.preBookingsSub')}
            </p>
          </div>
          <Link to="/harvest-calendar" className="btn-primary btn-sm">
            <Calendar size={14} /> {t('nav.harvestCalendar')}
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {preBookings.map((pb) => {
            const m20 = pb.milestones.find((m) => m.milestoneType === 'advance_20');
            const m80 = pb.milestones.find((m) => m.milestoneType === 'final_80');
            const latestUpdate = pb.standingCrop?.latestUpdate;
            return (
              <div key={pb.id} className="rounded-2xl border border-forest-200 bg-cream-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-forest-950">
                      <span className="text-forest-950/50 mr-1.5">{pb.bookingNo}</span>
                      {pb.standingCrop?.title}
                    </p>
                    <p className="text-xs text-forest-950/65">
                      Farm: <strong>{pb.farmer?.farmName}</strong> · {pb.quantityKg} kg · Harvest{' '}
                      <strong>{pb.expectedHarvestAt}</strong>
                    </p>
                  </div>
                  <Badge tone={pb.escrowState === 'released' ? 'emerald' : 'amber'}>
                    {pb.escrowState === 'released'
                      ? t('escrow.stateReleased')
                      : pb.escrowState === 'final_funded'
                      ? t('escrow.stateFunded')
                      : t('escrow.stateAdvance')}
                  </Badge>
                </div>

                {/* Mid-growth check-in photo */}
                {latestUpdate ? (
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-2.5 text-xs">
                    <img
                      src={latestUpdate.photoUrl}
                      alt="Crop ripening update"
                      className="h-14 w-20 rounded-lg object-cover shrink-0 border border-emerald-100"
                    />
                    <div className="min-w-0">
                      <p className="font-extrabold text-emerald-900 flex items-center gap-1">
                        <Camera size={12} /> Mid-Growth Update ({latestUpdate.ripenessPct}% ripe)
                      </p>
                      <p className="text-forest-950/70 line-clamp-2 mt-0.5">{latestUpdate.note}</p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                    7-day pre-harvest ripening photo reminder active for farmer.
                  </div>
                )}

                {/* 20/80 Milestones */}
                <div className="grid grid-cols-3 gap-2 text-xs bg-white rounded-xl p-2.5 border border-forest-100">
                  <div>
                    <span className="text-[10px] font-bold text-forest-950/50 block">20% Advance</span>
                    <strong className="text-emerald-800">₹{m20?.amount} ({m20?.status})</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-forest-950/50 block">80% Final</span>
                    <strong className="text-forest-950">₹{m80?.amount} ({m80?.status})</strong>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-forest-950/50 block">Net to Farmer</span>
                    <strong className="text-emerald-800">₹{pb.farmerNetPayout}</strong>
                  </div>
                </div>

                {/* State machine actions */}
                {pb.escrowState === 'advance_held' && (
                  <button
                    type="button"
                    onClick={() => handleFundFinal80(pb.id)}
                    className="btn-ghost btn-sm w-full font-extrabold border-emerald-400 text-emerald-900"
                  >
                    <Lock size={13} /> {t('escrow.fundFinal')} (₹{m80?.amount})
                  </button>
                )}

                {pb.escrowState !== 'released' && (
                  <div className="rounded-xl border border-indigo-200 bg-white p-3 space-y-2">
                    <p className="text-xs font-bold text-indigo-950">
                      Farm-Gate Pickup OTP (Releases ₹{pb.farmerNetPayout} to farmer · ₹{pb.platformFeeAmount} 2.5% fee):
                    </p>
                    <OtpInput
                      value={preBookOtpMap[pb.id] || ''}
                      onChange={(val) => setPreBookOtpMap((m) => ({ ...m, [pb.id]: val }))}
                      onComplete={(code) => handleReleasePreBookingOtp(pb, code)}
                    />
                    <button
                      type="button"
                      disabled={(preBookOtpMap[pb.id] || '').length < OTP_LENGTH}
                      onClick={() => handleReleasePreBookingOtp(pb, preBookOtpMap[pb.id] || '')}
                      className="btn-primary btn-sm w-full disabled:opacity-50"
                    >
                      <KeyRound size={13} /> {t('escrow.releaseOtp')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Customer Order Verification & Handover Feed (7 Cols) */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-forest-950">
              {t('customerPortal.ordersTitle')} ({orders.length})
            </h2>
            <Link to="/orders" className="text-xs font-bold text-emerald-700 hover:underline">
              {t('customerPortal.fullAudit')} →
            </Link>
          </div>

          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order.id} className="card card-pad space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={cropImageFor(order.crop?.cropKey)}
                      alt={order.crop?.title}
                      rounded="rounded-2xl"
                      className="h-12 w-12 shrink-0"
                    />
                    <div>
                      <p className="text-sm font-extrabold text-forest-950">
                        <span className="text-forest-950/45 mr-1.5">{order.orderNo}</span>
                        {order.crop?.title}
                      </p>
                      <p className="text-xs text-forest-950/60">
                        Farm: <strong>{order.farmer?.farmName}</strong> · {order.quantityKg} kg ·{' '}
                        <strong className="text-emerald-800">₹{order.totalAmount}</strong>
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={order.status} label={t(`status.${order.status}`)} />
                </div>

                {/* Employee Verification & AI Live Proof */}
                {order.verification && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                        <UserCheck size={14} /> Farm Officer: {order.verification.name}
                      </span>
                      <Badge tone={order.verification.status === 'verified' ? 'emerald' : 'amber'}>
                        {order.verification.status === 'verified' ? 'AI Verified ✓' : order.verification.status}
                      </Badge>
                    </div>
                    {order.proof && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-emerald-900">
                        <span className="font-semibold">
                          ⚖️ Net Weight: <strong>{order.proof.netWeightKg} kg</strong>
                        </span>
                        <span className="font-semibold">
                          🌿 Grade: <strong>{order.proof.grade}</strong>
                        </span>
                        {order.proof.ai?.status === 'passed' && (
                          <span className="font-bold text-emerald-700">🤖 Farm Proof Passed</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Customer-Side Delivery Verification & Side-by-Side Proof Archive */}
                {order.deliveryVerification && (
                  <div className="rounded-xl border border-indigo-200 bg-white p-3 text-xs space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                        <UserCheck size={14} className="text-indigo-700" />
                        Doorstep Delivery Officer: {order.deliveryVerification.name}
                      </span>
                      {order.deliveryVerification.aiComparison ? (
                        <Badge
                          tone={
                            order.deliveryVerification.aiComparison.result === 'match_confirmed'
                              ? 'emerald'
                              : 'red'
                          }
                        >
                          {order.deliveryVerification.aiComparison.result === 'match_confirmed'
                            ? 'AI Match Confirmed ✓'
                            : 'Mismatch Flagged'}
                        </Badge>
                      ) : (
                        <Badge tone="amber">{order.deliveryVerification.status}</Badge>
                      )}
                    </div>

                    {(order.proof?.image || order.finalProof?.image) && (
                      <div className="grid grid-cols-2 gap-2">
                        {order.proof?.image && (
                          <div className="rounded-lg overflow-hidden border border-forest-100">
                            <img
                              src={order.proof.image}
                              alt="Farm pre-shipment proof"
                              className="h-20 w-full object-cover"
                            />
                            <p className="px-2 py-1 text-[10px] font-bold bg-cream-50 text-forest-900">
                              Farm Proof ({order.proof.netWeightKg} kg)
                            </p>
                          </div>
                        )}
                        {order.finalProof?.image && (
                          <div className="rounded-lg overflow-hidden border border-emerald-200">
                            <img
                              src={order.finalProof.image}
                              alt="Final doorstep delivery proof"
                              className="h-20 w-full object-cover"
                            />
                            <p className="px-2 py-1 text-[10px] font-bold bg-emerald-50 text-emerald-900">
                              Delivery Proof ({order.finalProof.deliveredWeightKg} kg)
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {order.deliveryVerification.aiComparison && (
                      <p className="text-[11px] text-forest-950/75">
                        {order.deliveryVerification.aiComparison.summary}
                      </p>
                    )}
                  </div>
                )}

                {/* Sealed Consignment & Handover OTP Entry */}
                {order.status === ORDER_STATUS.SEALED && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-indigo-900 flex items-center gap-1.5">
                        <ShieldCheck size={14} /> Tamper-Evident Seal:{' '}
                        <span className="font-mono">{order.sealId}</span>
                      </span>
                      <Badge tone="amber" icon={Lock}>
                        Escrow Held (₹{order.totalAmount})
                      </Badge>
                    </div>
                    <p className="text-xs text-forest-950/70">
                      Inspect the QR seal upon delivery and enter the 4-digit Handover OTP from the farmer/driver to
                      release escrow:
                    </p>
                    <OtpInput
                      value={otpMap[order.id] || ''}
                      onChange={(val) => setOtpMap((m) => ({ ...m, [order.id]: val }))}
                      onComplete={(code) => handleHandover(order, code)}
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={(otpMap[order.id] || '').length < OTP_LENGTH}
                        onClick={() => handleHandover(order, otpMap[order.id] || '')}
                        className="btn-primary btn-sm disabled:opacity-50"
                      >
                        <KeyRound size={13} /> Confirm Delivery &amp; Release Escrow
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisputeTarget(order)}
                        className="btn-ghost btn-sm text-red-600"
                      >
                        <AlertTriangle size={13} /> Report Issue
                      </button>
                    </div>
                  </div>
                )}

                {/* Disputed Status */}
                {order.status === ORDER_STATUS.DISPUTED && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    <strong>Dispute Open:</strong> {order.disputeReason || 'Flagged during verification'}. Your escrow
                    payment of ₹{order.totalAmount} is safely frozen.
                  </div>
                )}

                {/* Delivered Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {order.status === ORDER_STATUS.DELIVERED && !order.reviewed && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(order)}
                      className="btn-accent btn-sm"
                    >
                      <Star size={13} /> Rate Farmer
                    </button>
                  )}
                  {order.reviewed && order.review && (
                    <span className="inline-flex items-center gap-2 rounded-xl bg-forest-50 px-3 py-1 text-xs font-bold text-forest-800">
                      <StarRating value={order.review.rating} size={13} /> Reviewed
                    </span>
                  )}
                  <Link to={`/crop/${order.crop?.id}`} className="btn-ghost btn-sm ml-auto">
                    View Crop <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Fresh Verified Crops Quick Shop (5 Cols) */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-forest-950">
              {t('customerPortal.freshNear')}
            </h2>
            <Link to="/marketplace" className="text-xs font-bold text-emerald-700 hover:underline">
              {t('customerPortal.seeAll')} →
            </Link>
          </div>

          <div className="grid gap-3">
            {featuredCrops.map((crop) => (
              <Link
                key={crop.id}
                to={`/crop/${crop.id}`}
                className="card p-3.5 flex items-center gap-3 transition hover:-translate-y-0.5 hover:shadow-soft"
              >
                <SafeImage
                  src={crop.image || cropImageFor(crop.cropKey)}
                  alt={crop.title}
                  rounded="rounded-xl"
                  className="h-14 w-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold text-forest-950 truncate">{crop.title}</h3>
                    <span className="text-sm font-extrabold text-emerald-700">₹{crop.pricePerKg}/kg</span>
                  </div>
                  <p className="text-xs text-forest-950/60 truncate">
                    {crop.farmer?.farmName} · {crop.farmer?.village}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    {crop.savingPerKg > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                        Save ₹{crop.savingPerKg}/kg vs Mandi
                      </span>
                    )}
                    <span className="text-forest-950/50">{crop.availableKg} kg ready</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Share Customer Feedback */}
      <FeedbackSection
        defaultRole="customer"
        defaultName={activeBuyer?.name || ''}
        title={t('customerPortal.feedbackTitle')}
        subtitle={t('customerPortal.feedbackSub')}
      />

      {/* Dispute Modal */}
      <Modal
        open={!!disputeTarget}
        onClose={() => setDisputeTarget(null)}
        title="Report Delivery / Quality Issue"
      >
        <div className="space-y-4">
          <p className="text-xs text-forest-950/70">
            Describe the weight shortfall or quality issue for order <strong>{disputeTarget?.orderNo}</strong>. Escrow
            remains held until resolved.
          </p>
          <textarea
            rows={3}
            className="input"
            value={disputeReason}
            onChange={(e) => setDisputeReason(e.target.value)}
            placeholder="e.g. Crate seal damaged or weight 2 kg lower than verified proof..."
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDisputeTarget(null)} className="btn-ghost">
              Cancel
            </button>
            <button type="button" onClick={submitDispute} className="btn-danger">
              Submit Dispute
            </button>
          </div>
        </div>
      </Modal>

      {/* Review Modal */}
      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)} title="Rate Your Farm Order">
        <div className="space-y-4">
          <div>
            <p className="label">Your Rating</p>
            <StarRating value={reviewRating} onChange={setReviewRating} size={24} />
          </div>
          <div>
            <label className="label" htmlFor="cust-review-note">Review Comment (optional)</label>
            <textarea
              id="cust-review-note"
              rows={3}
              className="input"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="How was the freshness and verified handover?"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewTarget(null)} className="btn-ghost">
              Cancel
            </button>
            <button type="button" onClick={submitReview} className="btn-primary">
              Publish Review
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
