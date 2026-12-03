import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Bot,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  CloudSun,
  KeyRound,
  Lock,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Trash2,
  TrendingUp,
  Truck,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CROP_LIBRARY, DEMO_CREDENTIALS, cropImageFor, cropMeta } from '../data/seed.js';
import { db } from '../lib/db.js';
import { sound } from '../lib/sound.js';
import {
  ORDER_STATUS,
  addGrowthUpdate,
  createStandingCrop,
  cropsForFarmer,
  farmerStats,
  ordersForFarmer,
  preBookingsForFarmer,
  preHarvestRemindersForFarmer,
  resolveDispute,
  respondToOrder,
  reviewsForFarmer,
  sealOrder,
  standingCropsList,
} from '../lib/service.js';
import ProofCapture from '../components/ProofCapture.jsx';
import FeedbackSection from '../components/FeedbackSection.jsx';
import { Badge, Modal, SafeImage, StarRating, StatCard, StatusBadge } from '../components/ui.jsx';

const EMPTY_CROP = {
  id: null,
  cropKey: 'tomato',
  title: 'Farm Fresh Tomato',
  quantityKg: 100,
  pricePerKg: 24,
  harvestDate: '',
  description: '',
  image: '',
  available: true,
};

export default function FarmerPortal() {
  const { t } = useLanguage();
  const { user, role, farmerProfile, login } = useAuth();
  const toast = useToast();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [proofTarget, setProofTarget] = useState(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropForm, setCropForm] = useState(EMPTY_CROP);
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [checkInPhoto, setCheckInPhoto] = useState('/images/agritech-hero-cinematic.jpg');
  const [checkInRipeness, setCheckInRipeness] = useState(85);
  const [checkInNote, setCheckInNote] = useState('');
  const [standingModalOpen, setStandingModalOpen] = useState(false);
  const [standingForm, setStandingForm] = useState({
    cropKey: 'tomato',
    title: 'Upcoming Farm Tomato Lot',
    estimatedYieldKg: 400,
    pricePerKg: 24,
    expectedHarvestDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
  });

  const activeFarmer = useMemo(() => {
    if (farmerProfile) return farmerProfile;
    return db.list('farmers')[0] || null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmerProfile, force]);

  const farmerId = activeFarmer?.id;
  const stats = useMemo(
    () => (farmerId ? farmerStats(farmerId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );
  const crops = useMemo(
    () => (farmerId ? cropsForFarmer(farmerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );
  const orders = useMemo(
    () => (farmerId ? ordersForFarmer(farmerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );
  const standingCrops = useMemo(
    () => (farmerId ? standingCropsList({ farmerId }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );
  const reminders = useMemo(
    () => (farmerId ? preHarvestRemindersForFarmer(farmerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );
  const preBookings = useMemo(
    () => (farmerId ? preBookingsForFarmer(farmerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );
  const farmReviews = useMemo(
    () => (farmerId ? reviewsForFarmer(farmerId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [farmerId, force]
  );

  const signInDemoFarmer = () => {
    const creds = DEMO_CREDENTIALS.farmer;
    const res = login(creds.email, creds.password);
    if (res.ok) {
      sound.success();
      toast.success(`Signed in as Farmer (${res.user.name})`);
    }
  };

  const handleOrderAction = (orderId, action) => {
    const res = respondToOrder(orderId, action);
    if (!res.ok) return toast.error('Could not update order.');
    if (action === 'accept') {
      sound.success();
      toast.success('Order accepted! Nearest Employee Field Verifier assigned.');
    } else {
      sound.click();
      toast.info('Order declined and reserved stock released.');
    }
  };

  const handleSealWithProof = (proof) => {
    if (!proofTarget) return;
    const res = sealOrder(proofTarget.id, proof);
    if (!res.ok) return toast.error('Could not seal order.');
    sound.success();
    toast.success(`Consignment sealed (${res.order.sealId}). Share Handover OTP with buyer.`);
    setProofTarget(null);
  };

  const handleResolveDispute = (orderId, action) => {
    const res = resolveDispute(orderId, action);
    if (!res.ok) return toast.error('Could not resolve dispute.');
    if (action === 'cancel') sound.alert();
    else sound.success();
    toast.success(
      action === 'cancel'
        ? 'Order cancelled & customer refunded from escrow.'
        : 'Resolution confirmed! Consignment re-sealed for handover.'
    );
  };

  const openAddCrop = () => {
    setCropForm(EMPTY_CROP);
    setCropModalOpen(true);
  };

  const openEditCrop = (crop) => {
    setCropForm({
      id: crop.id,
      cropKey: crop.cropKey,
      title: crop.title,
      quantityKg: crop.quantityKg,
      pricePerKg: crop.pricePerKg,
      harvestDate: crop.harvestDate || '',
      description: crop.description || '',
      image: crop.image || '',
      available: crop.available !== false,
    });
    setCropModalOpen(true);
  };

  const handleCropImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropForm((f) => ({ ...f, image: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  const saveCrop = (e) => {
    e.preventDefault();
    if (!farmerId || !cropForm.title.trim()) return;
    const meta = cropMeta(cropForm.cropKey);
    const payload = {
      cropKey: cropForm.cropKey,
      title: cropForm.title.trim(),
      quantityKg: Number(cropForm.quantityKg) || 0,
      pricePerKg: Number(cropForm.pricePerKg) || 0,
      mandiPricePerKg: meta?.mandi ?? null,
      harvestDate: cropForm.harvestDate || '',
      description: cropForm.description.trim(),
      ...(cropForm.image ? { image: cropForm.image } : {}),
      available: !!cropForm.available,
    };
    if (cropForm.id) {
      db.update('crops', cropForm.id, payload);
      toast.success(t('toast.cropUpdated'));
    } else {
      db.add('crops', {
        ...payload,
        reservedKg: 0,
        farmerId,
        createdAt: new Date().toISOString(),
      });
      toast.success(t('toast.cropAdded'));
    }
    sound.success();
    setCropModalOpen(false);
  };

  const toggleCropAvail = (crop) => {
    db.update('crops', crop.id, { available: crop.available === false });
    sound.click();
    toast.success(t('toast.cropUpdated'));
  };

  const deleteCrop = (crop) => {
    db.remove('crops', crop.id);
    sound.click();
    toast.success(t('toast.cropDeleted'));
  };

  const handlePhotoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCheckInPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submitCheckIn = (e) => {
    e.preventDefault();
    if (!checkInTarget) return;
    addGrowthUpdate({
      standingCropId: checkInTarget.id,
      farmerId,
      photoUrl: checkInPhoto,
      ripenessPct: Number(checkInRipeness),
      note: checkInNote,
    });
    sound.success();
    toast.success(t('checkin.published'));
    setCheckInTarget(null);
    setCheckInNote('');
  };

  const saveStandingCrop = (e) => {
    e.preventDefault();
    if (!farmerId) return;
    createStandingCrop({ ...standingForm, farmerId });
    sound.success();
    toast.success('Standing crop published to Smart Harvest Calendar!');
    setStandingModalOpen(false);
  };

  return (
    <div className="container-x py-6 lg:py-8 space-y-6">
      {/* Role Portal Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="text-forest-950/55 uppercase tracking-wider mr-1">{t('portal.label')}</span>
          <Link
            to="/farmer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-white shadow-xs"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-cream-50 px-3 py-1.5 text-forest-800 hover:bg-forest-50 transition"
          >
            <ShoppingBasket size={14} /> {t('portal.customer')}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {role !== 'farmer' ? (
            <button
              type="button"
              onClick={signInDemoFarmer}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
            >
              <BadgeCheck size={14} /> {t('portal.switchTo', { name: activeFarmer?.name || 'Ramesh Gowda' })}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 border border-emerald-300 px-3 py-1.5 text-xs font-extrabold text-emerald-900">
              <BadgeCheck size={14} /> {t('portal.signedInAs', { name: user?.name || activeFarmer?.name || '' })}
            </span>
          )}
        </div>
      </div>

      {/* Farmer Hero Header */}
      <div className="relative overflow-hidden rounded-3xl border border-white/25 bg-forest-950/75 p-6 sm:p-8 text-white shadow-soft backdrop-blur-md">
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                <Sprout size={13} /> {t('farmerPortal.badge')}
              </span>
              {activeFarmer?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                  <BadgeCheck size={12} /> {t('farmerPortal.verifiedFarm')}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {activeFarmer?.farmName || 'Farmer Workspace'}
            </h1>
            <p className="mt-1 text-sm text-emerald-100/85">
              Grower: <strong className="text-white">{activeFarmer?.name}</strong> · {activeFarmer?.village},{' '}
              {activeFarmer?.district} · Delivery Radius {activeFarmer?.deliveryRadiusKm || 25} km
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/assistant"
              className="btn bg-white/15 border border-white/25 text-white hover:bg-white/25"
            >
              <Bot size={16} /> {t('nav.assistant')}
            </Link>
            <Link
              to="/weather"
              className="btn bg-white/15 border border-white/25 text-white hover:bg-white/25"
            >
              <CloudSun size={16} /> {t('nav.weather')}
            </Link>
            <button type="button" onClick={openAddCrop} className="btn bg-white text-forest-900 hover:bg-cream-100">
              <Plus size={16} /> {t('farmerPortal.addListing')}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Sprout} label={t('dash.totalCrops')} value={stats.cropCount} tone="forest" />
          <StatCard
            icon={Package}
            label={t('dash.availableStock')}
            value={`${stats.inStockKg} kg`}
            tone="leaf"
          />
          <StatCard
            icon={Wallet}
            label={t('dash.totalSales')}
            value={`₹${stats.totalSales.toLocaleString('en-IN')}`}
            hint={`${stats.completed} completed orders`}
            tone="amber"
          />
          <StatCard
            icon={TrendingUp}
            label={t('dash.extraIncome')}
            value={`₹${Math.round(stats.extraVsMandi).toLocaleString('en-IN')}`}
            hint="Saved by bypassing middlemen"
            tone="forest"
          />
        </div>
      )}

      {/* Automated 7-Day Pre-Harvest Photo Check-In Reminders */}
      {reminders.length > 0 && (
        <div className="rounded-3xl border-2 border-amber-400 bg-amber-50 p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500 text-slate-950">
                <Camera size={20} />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-amber-950">
                  {t('checkin.reminderTitle')} ({reminders.length})
                </h2>
                <p className="text-xs text-amber-900/80">{t('checkin.reminderBody')}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {reminders.map((sc) => (
              <div
                key={sc.id}
                className="rounded-2xl border border-amber-300 bg-white p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-extrabold text-forest-950">{sc.title}</p>
                  <p className="text-xs text-forest-950/65 inline-flex items-center gap-1 mt-0.5">
                    <Clock size={12} className="text-amber-600" />
                    Harvest in <strong>{sc.daysToHarvest} days</strong> ({sc.expectedHarvestDate}) ·{' '}
                    {sc.reservedKg} kg pre-booked
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCheckInTarget(sc);
                    setCheckInRipeness(85);
                    setCheckInNote('');
                  }}
                  className="btn-accent btn-sm font-extrabold"
                >
                  <Camera size={14} /> {t('checkin.uploadBtn')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Standing Crops & 20/80 Pre-Bookings */}
      <div className="card card-pad space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-forest-950 flex items-center gap-2">
              <Calendar size={18} className="text-emerald-700" />
              {t('farmerPortal.preBookingsTitle')}
            </h2>
            <p className="text-xs text-forest-950/60">
              {t('farmerPortal.preBookingsSub')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/harvest-calendar" className="btn-ghost btn-sm">
              <Calendar size={14} /> {t('nav.harvestCalendar')}
            </Link>
            <button type="button" onClick={() => setStandingModalOpen(true)} className="btn-primary btn-sm">
              <Plus size={14} /> {t('farmerPortal.addUpcoming')}
            </button>
          </div>
        </div>

        {preBookings.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {preBookings.map((pb) => {
              const m20 = pb.milestones.find((m) => m.milestoneType === 'advance_20');
              const m80 = pb.milestones.find((m) => m.milestoneType === 'final_80');
              return (
                <div key={pb.id} className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-forest-950">
                        {pb.bookingNo} · {pb.standingCrop?.title}
                      </p>
                      <p className="text-xs text-forest-950/65">
                        Buyer: <strong>{pb.buyer?.name}</strong> · {pb.quantityKg} kg · Harvest {pb.expectedHarvestAt}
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

                  <div className="grid grid-cols-3 gap-2 text-xs bg-white rounded-xl p-2.5 border border-emerald-100">
                    <div>
                      <span className="text-[10px] font-bold text-forest-950/50 block">20% Advance</span>
                      <strong className="text-emerald-800">₹{m20?.amount} ({m20?.status})</strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-forest-950/50 block">80% Final</span>
                      <strong className="text-forest-950">₹{m80?.amount} ({m80?.status})</strong>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-forest-950/50 block">Net (after 2.5% fee)</span>
                      <strong className="text-emerald-800">₹{pb.farmerNetPayout}</strong>
                    </div>
                  </div>

                  {pb.escrowState !== 'released' && (
                    <div className="flex items-center justify-between rounded-xl bg-white border border-dashed border-indigo-300 px-3 py-2 text-xs">
                      <span className="font-bold text-indigo-950">Farm-Gate Release OTP (Share at handover):</span>
                      <span className="font-mono text-base font-black tracking-widest text-indigo-700">
                        {pb.farmGateOtp}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {standingCrops.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-1">
            {standingCrops.map((sc) => (
              <div key={sc.id} className="rounded-2xl border border-forest-100 bg-cream-50 p-3.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-extrabold text-forest-950">{sc.title}</p>
                  <Badge tone={sc.latestUpdate ? 'emerald' : 'amber'}>
                    {sc.latestUpdate ? `${sc.latestUpdate.ripenessPct}% Ripe` : `${sc.daysToHarvest}d left`}
                  </Badge>
                </div>
                <p className="text-forest-950/65">
                  Reserved: <strong>{sc.reservedKg}</strong> / {sc.estimatedYieldKg} kg · ₹{sc.pricePerKg}/kg
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCheckInTarget(sc);
                    setCheckInRipeness(sc.latestUpdate?.ripenessPct || 85);
                    setCheckInNote(sc.latestUpdate?.note || '');
                  }}
                  className="btn-ghost btn-sm w-full"
                >
                  <Camera size={13} /> {sc.latestUpdate ? 'Update Growth Photo' : t('checkin.uploadBtn')}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Workspace Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Orders, Employee Verification & Handover (7 cols) */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-white/90 px-4 py-2.5 shadow-xs backdrop-blur">
            <h2 className="font-display text-lg font-extrabold text-forest-950">
              {t('farmerPortal.incomingTitle')} ({orders.length})
            </h2>
            <Link to="/orders" className="text-xs font-bold text-emerald-700 hover:underline">
              {t('farmerPortal.fullOrders')} →
            </Link>
          </div>

          {orders.length === 0 ? (
            <div className="card card-pad text-center text-sm text-forest-950/60">
              No orders for this farm yet. Publish crops on the right to receive buyer requests.
            </div>
          ) : (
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
                          Customer: <strong>{order.buyer?.name}</strong> · {order.quantityKg} kg ·{' '}
                          <strong className="text-emerald-800">₹{order.totalAmount}</strong>
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={order.status} label={t(`status.${order.status}`)} />
                  </div>

                  {/* Employee Field Verification Block */}
                  {order.verification && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-amber-900 flex items-center gap-1.5">
                          <UserCheck size={14} /> Assigned Field Employee: {order.verification.name}
                        </span>
                        <Badge
                          tone={
                            order.verification.status === 'verified'
                              ? 'emerald'
                              : order.verification.status === 'failed'
                              ? 'red'
                              : 'amber'
                          }
                        >
                          {order.verification.status}
                        </Badge>
                      </div>
                      <p className="text-amber-950/75">
                        {order.verification.town} · {order.verification.distanceKm} km from farm
                        {order.verification.note ? ` · Note: "${order.verification.note}"` : ''}
                      </p>
                    </div>
                  )}

                  {/* Handover OTP & Seal Info */}
                  {order.status === ORDER_STATUS.SEALED && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs">
                        <p className="font-bold text-indigo-900 flex items-center gap-1">
                          <Lock size={13} /> Sealed: <span className="font-mono">{order.sealId}</span>
                        </p>
                        <p className="text-indigo-900/70 mt-0.5">
                          Escrow ₹{order.totalAmount} held safely until customer enters OTP.
                        </p>
                      </div>
                      <div className="rounded-xl bg-white border border-indigo-200 px-3 py-1.5 text-center">
                        <span className="block text-[9px] font-bold uppercase text-indigo-900/60">Handover OTP</span>
                        <span className="font-mono text-lg font-extrabold tracking-widest text-indigo-700">
                          {order.handoverOtp}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Exception Resolution Matrix when Disputed */}
                  {order.status === ORDER_STATUS.DISPUTED && (
                    <div className="rounded-xl border-2 border-red-200 bg-red-50 p-3 space-y-2">
                      <p className="text-xs font-extrabold text-red-900 flex items-center gap-1.5">
                        <AlertTriangle size={14} /> Exception Flagged: {order.disputeReason || 'Quality check failed'}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveDispute(order.id, 'reinspect')}
                          className="btn-primary btn-sm"
                        >
                          <ShieldCheck size={13} /> Option A: Fix &amp; Re-inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveDispute(order.id, 'replace')}
                          className="btn-ghost btn-sm"
                        >
                          Option B: Replace Crop
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveDispute(order.id, 'cancel')}
                          className="btn-danger btn-sm"
                        >
                          Option C: Cancel &amp; Refund
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {order.status === ORDER_STATUS.REQUESTED && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(order.id, 'accept')}
                          className="btn-primary btn-sm"
                        >
                          <CheckCircle2 size={14} /> Accept &amp; Dispatch Verifier
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(order.id, 'decline')}
                          className="btn-ghost btn-sm text-red-600"
                        >
                          <XCircle size={14} /> Decline
                        </button>
                      </>
                    )}
                    {order.status === ORDER_STATUS.ACCEPTED && (
                      <>
                        <button
                          type="button"
                          onClick={() => setProofTarget(order)}
                          className="btn-primary btn-sm"
                        >
                          <Truck size={14} /> Capture Live Proof &amp; Seal
                        </button>
                        <Link to="/employee" className="btn-ghost btn-sm">
                          <UserCheck size={14} /> Open in Employee Verifier
                        </Link>
                      </>
                    )}
                    {order.status === ORDER_STATUS.DELIVERED && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <BadgeCheck size={14} /> Delivered &amp; Payment Released
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right: Crop Inventory Management (5 cols) */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-white/90 px-4 py-2.5 shadow-xs backdrop-blur">
            <h2 className="font-display text-lg font-extrabold text-forest-950">
              {t('farmerPortal.myListings')} ({crops.length})
            </h2>
            <button type="button" onClick={openAddCrop} className="btn-primary btn-sm">
              <Plus size={14} /> {t('farmerPortal.addCrop')}
            </button>
          </div>

          <div className="space-y-3">
            {crops.map((crop) => (
              <div key={crop.id} className="card p-4 space-y-2.5">
                <div className="flex items-start gap-3">
                  <SafeImage
                    src={crop.image || cropImageFor(crop.cropKey)}
                    alt={crop.title}
                    rounded="rounded-xl"
                    className="h-14 w-14 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold text-forest-950 truncate">{crop.title}</h3>
                      <Badge tone={crop.inStock ? 'emerald' : 'slate'}>
                        {crop.inStock ? 'Available' : 'Paused'}
                      </Badge>
                    </div>
                    <p className="text-xs text-forest-950/65 mt-0.5">
                      <strong className="text-emerald-800">₹{crop.pricePerKg}/kg</strong>
                      {crop.mandiPricePerKg && (
                        <span className="ml-1.5 text-forest-950/45 line-through">Mandi ₹{crop.mandiPricePerKg}</span>
                      )}
                      {' · '}
                      {crop.availableKg} kg left
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-forest-100">
                  <button type="button" onClick={() => openEditCrop(crop)} className="btn-ghost btn-sm">
                    Edit
                  </button>
                  <button type="button" onClick={() => toggleCropAvail(crop)} className="btn-ghost btn-sm">
                    {crop.available !== false ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCrop(crop)}
                    className="btn-ghost btn-sm text-red-600 ml-auto"
                    aria-label="Delete crop"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Customer Reviews for Farm */}
      {farmReviews.length > 0 && (
        <section className="card card-pad space-y-3">
          <h2 className="font-display text-lg font-extrabold text-forest-950">
            {t('farmerPortal.customerFeedback')} ({farmReviews.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {farmReviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl border border-forest-100 bg-cream-50 p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-forest-950">{rev.buyer?.name || 'Customer'}</span>
                  <StarRating value={rev.rating} size={13} />
                </div>
                <p className="text-xs text-forest-950/75">{rev.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Share Farmer Feedback */}
      <FeedbackSection
        defaultRole="farmer"
        defaultName={activeFarmer?.name || ''}
        title={t('farmerPortal.feedbackTitle')}
        subtitle={t('farmerPortal.feedbackSub')}
      />

      {/* Live Proof Capture Modal */}
      <ProofCapture
        open={!!proofTarget}
        order={proofTarget}
        onClose={() => setProofTarget(null)}
        onConfirm={handleSealWithProof}
      />

      {/* Add / Edit Crop Modal */}
      <Modal
        open={cropModalOpen}
        onClose={() => setCropModalOpen(false)}
        title={cropForm.id ? 'Edit Crop Listing' : 'Add New Crop Listing'}
      >
        <form onSubmit={saveCrop} className="space-y-4">
          <div>
            <label className="label" htmlFor="farmer-crop-key">Crop Type</label>
            <select
              id="farmer-crop-key"
              className="input"
              value={cropForm.cropKey}
              onChange={(e) => {
                const m = cropMeta(e.target.value);
                setCropForm((f) => ({
                  ...f,
                  cropKey: e.target.value,
                  title: m ? m.en : f.title,
                  pricePerKg: m ? Math.max(1, m.mandi - 6) : f.pricePerKg,
                }));
              }}
            >
              {CROP_LIBRARY.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.en} (Mandi ₹{c.mandi}/{c.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="farmer-crop-title">Listing Title</label>
            <input
              id="farmer-crop-title"
              required
              className="input"
              value={cropForm.title}
              onChange={(e) => setCropForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="farmer-crop-qty">Quantity (kg)</label>
              <input
                id="farmer-crop-qty"
                type="number"
                min="1"
                required
                className="input"
                value={cropForm.quantityKg}
                onChange={(e) => setCropForm((f) => ({ ...f, quantityKg: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="farmer-crop-price">Your Price (₹/kg)</label>
              <input
                id="farmer-crop-price"
                type="number"
                min="1"
                required
                className="input"
                value={cropForm.pricePerKg}
                onChange={(e) => setCropForm((f) => ({ ...f, pricePerKg: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="farmer-crop-desc">Description</label>
            <textarea
              id="farmer-crop-desc"
              rows={2}
              className="input"
              value={cropForm.description}
              onChange={(e) => setCropForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Harvest freshness, grade, packing..."
            />
          </div>
          <div className="rounded-2xl border border-forest-100 bg-cream-50 p-3 space-y-2">
            <label className="label mb-0" htmlFor="farmer-crop-photo">
              Real Crop Photo (Farmer Upload — keeps current image if unchanged)
            </label>
            <div className="flex items-center gap-3">
              <SafeImage
                src={cropForm.image || cropImageFor(cropForm.cropKey)}
                alt={cropForm.title}
                rounded="rounded-xl"
                className="h-14 w-14 shrink-0"
              />
              <input
                id="farmer-crop-photo"
                type="file"
                accept="image/*"
                onChange={handleCropImageFile}
                className="block w-full text-xs text-forest-950 file:mr-3 file:rounded-button file:border-0 file:bg-emerald-700 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-emerald-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCropModalOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {cropForm.id ? 'Save Changes' : 'Publish Crop'}
            </button>
          </div>
        </form>
      </Modal>

      {/* 7-Day Mid-Growth Photo Check-In Modal */}
      <Modal
        open={!!checkInTarget}
        onClose={() => setCheckInTarget(null)}
        title={checkInTarget ? `${t('checkin.uploadBtn')} — ${checkInTarget.title}` : ''}
      >
        {checkInTarget && (
          <form onSubmit={submitCheckIn} className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-forest-100 bg-forest-50">
              <img src={checkInPhoto} alt="Mid-growth preview" className="h-44 w-full object-cover" />
            </div>
            <div>
              <label className="label" htmlFor="checkin-file">Upload Field Photo (or use snapshot above)</label>
              <input
                id="checkin-file"
                type="file"
                accept="image/*"
                onChange={handlePhotoFile}
                className="block w-full text-xs text-forest-950 file:mr-3 file:rounded-button file:border-0 file:bg-emerald-700 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-emerald-800"
              />
            </div>
            <div>
              <label className="label" htmlFor="checkin-ripe">
                Crop Ripeness / Readiness: <strong>{checkInRipeness}%</strong>
              </label>
              <input
                id="checkin-ripe"
                type="range"
                min={50}
                max={100}
                value={checkInRipeness}
                onChange={(e) => setCheckInRipeness(e.target.value)}
                className="w-full accent-emerald-700"
              />
            </div>
            <div>
              <label className="label" htmlFor="checkin-note">Ripening &amp; Harvest Note for Buyers</label>
              <textarea
                id="checkin-note"
                rows={2}
                className="input"
                value={checkInNote}
                onChange={(e) => setCheckInNote(e.target.value)}
                placeholder="e.g. Fruit color turning deep red, harvest confirmed for scheduled date."
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCheckInTarget(null)} className="btn-ghost">
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn-primary">
                <Camera size={15} /> {t('checkin.uploadBtn')}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Upcoming Standing Crop Modal */}
      <Modal
        open={standingModalOpen}
        onClose={() => setStandingModalOpen(false)}
        title="Publish Upcoming Harvest to Smart Calendar"
      >
        <form onSubmit={saveStandingCrop} className="space-y-4">
          <div>
            <label className="label" htmlFor="sc-crop">Crop</label>
            <select
              id="sc-crop"
              className="input"
              value={standingForm.cropKey}
              onChange={(e) => {
                const m = cropMeta(e.target.value);
                setStandingForm((f) => ({
                  ...f,
                  cropKey: e.target.value,
                  title: m ? `${m.en} (Upcoming Lot)` : f.title,
                  pricePerKg: m ? Math.max(1, m.mandi - 6) : f.pricePerKg,
                }));
              }}
            >
              {CROP_LIBRARY.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.en} (Mandi ₹{c.mandi}/{c.unit})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sc-title">Harvest Batch Title</label>
            <input
              id="sc-title"
              required
              className="input"
              value={standingForm.title}
              onChange={(e) => setStandingForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="sc-yield">Estimated Yield (kg)</label>
              <input
                id="sc-yield"
                type="number"
                min={20}
                required
                className="input"
                value={standingForm.estimatedYieldKg}
                onChange={(e) => setStandingForm((f) => ({ ...f, estimatedYieldKg: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="sc-price">Locked Price (₹/kg)</label>
              <input
                id="sc-price"
                type="number"
                min={1}
                required
                className="input"
                value={standingForm.pricePerKg}
                onChange={(e) => setStandingForm((f) => ({ ...f, pricePerKg: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="sc-date">Expected Harvest Date (Next 30 Days)</label>
            <input
              id="sc-date"
              type="date"
              required
              className="input"
              value={standingForm.expectedHarvestDate}
              onChange={(e) => setStandingForm((f) => ({ ...f, expectedHarvestDate: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStandingModalOpen(false)} className="btn-ghost">
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn-primary">
              Publish to Harvest Calendar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
