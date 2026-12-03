import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  GraduationCap,
  Lock,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Truck,
  UserCheck,
  Video,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DEMO_CREDENTIALS } from '../data/seed.js';
import { db } from '../lib/db.js';
import { sound } from '../lib/sound.js';
import { useGeolocation } from '../lib/useGeolocation.js';
import {
  acceptVerificationLead,
  availableLeadsForVerifier,
  certifyVerifierCategory,
  completeChainOfCustodyHandover,
  flagVerificationException,
  orderAudit,
  submitLiveProofValidation,
  toggleVerifierActive,
  updateInspectionChecklist,
} from '../lib/service.js';
import { Badge, StatCard } from '../components/ui.jsx';
import CustomerDeliveryFlow from '../components/CustomerDeliveryFlow.jsx';
import OfficerAuthModal from '../components/OfficerAuthModal.jsx';
import FeedbackSection from '../components/FeedbackSection.jsx';

const TABS = [
  { id: 'leads', labelKey: 'empPortal.tabLeads', icon: Radar },
  { id: 'inspection', labelKey: 'empPortal.tabInspect', icon: ClipboardCheck },
  { id: 'proof', labelKey: 'empPortal.tabProof', icon: Camera },
  { id: 'custody', labelKey: 'empPortal.tabCustody', icon: Truck },
  { id: 'exception', labelKey: 'empPortal.tabException', icon: AlertTriangle },
  { id: 'wallet', labelKey: 'empPortal.tabWallet', icon: Wallet },
];

function stampWatermark(ctx, w, h, gps, txId) {
  const loc = gps ? `${gps.lat.toFixed(4)}°N, ${gps.lng.toFixed(4)}°E` : 'Bengaluru Rural GPS';
  const time = new Date().toLocaleString('en-IN', { hour12: false });
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, h - 38, w, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${loc}  ·  ${time}  ·  ${txId}`, 12, h - 14);
}

export default function EmployeePortal() {
  const { user, role, verifierProfile, login } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const geo = useGeolocation();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [showIntro, setShowIntro] = useState(true);
  const [side, setSide] = useState('customer'); // 'farm' | 'customer'
  const [authModal, setAuthModal] = useState({ open: false, mode: 'register' });
  const [tab, setTab] = useState('leads');
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  // Interactive inspection checklist state
  const [physicalOk, setPhysicalOk] = useState(true);
  const [measuredKg, setMeasuredKg] = useState('');
  const [grade, setGrade] = useState('A');
  const [defectNote, setDefectNote] = useState('');

  // Live camera proof state
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [camState, setCamState] = useState('idle'); // idle | live | denied
  const [capturedImage, setCapturedImage] = useState(null);

  // Exception & handover state
  const [rejReason, setRejReason] = useState('Excessive Spoilage / Bruising (> 15%)');
  const [rejNote, setRejNote] = useState('');
  const [qrTagInput, setQrTagInput] = useState('#SEAL-8891-A');
  const [driverName, setDriverName] = useState('Suresh Kumar');
  const [vehicleNo, setVehicleNo] = useState('KA-01-AG-4821');
  const [withdrawnAmount, setWithdrawnAmount] = useState(0);

  const activeVerifier = useMemo(() => {
    if (verifierProfile) return verifierProfile;
    return db.list('verifiers')[0] || null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifierProfile, force]);

  const leads = useMemo(
    () => availableLeadsForVerifier(activeVerifier),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeVerifier, force]
  );

  const activeLead = useMemo(() => {
    if (selectedOrderId) {
      const found = leads.find((l) => l.id === selectedOrderId);
      if (found) return found;
    }
    return leads[0] || null;
  }, [leads, selectedOrderId]);

  useEffect(() => {
    if (activeLead) {
      setMeasuredKg(String(activeLead.proof?.netWeightKg || activeLead.quantityKg || ''));
      setGrade(activeLead.proof?.grade || 'A');
      setCapturedImage(activeLead.proof?.image || null);
      if (activeLead.sealId) setQrTagInput(activeLead.sealId);
    }
  }, [activeLead?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamState((s) => (s === 'live' ? 'idle' : s));
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const isOnline = activeVerifier?.active !== false;
  const isProduceCertified = (activeVerifier?.certifiedCategories || []).includes('vegetables');
  const auditTrail = useMemo(() => (activeLead ? orderAudit(activeLead) : []), [activeLead]);

  const switchToOfficer = () => {
    const creds = DEMO_CREDENTIALS.employee;
    const res = login(creds.email, creds.password);
    if (res.ok) {
      sound.success();
      toast.success(`Signed in as ${res.user.name} (Field Officer)`);
    }
  };

  const handleToggleOnline = () => {
    if (!activeVerifier) return;
    toggleVerifierActive(activeVerifier.id);
    sound.click();
    toast.info(isOnline ? 'Availability set to Offline' : 'Availability set to Active');
  };

  const handleAcceptLead = (order) => {
    const target = order || activeLead;
    if (!target || !activeVerifier) return;
    setSelectedOrderId(target.id);
    acceptVerificationLead(target.id, activeVerifier);
    geo.request();
    sound.success();
    toast.success(`Visit accepted for ${target.orderNo}. Check in at ${target.farmer?.farmName}.`);
    setTab('inspection');
  };

  const handleSaveInspection = (e) => {
    e.preventDefault();
    if (!activeLead) return;
    updateInspectionChecklist(activeLead.id, {
      physicalOk,
      weightKg: Number(measuredKg || activeLead.quantityKg),
      ripeness: `Grade ${grade}`,
      defectNote: defectNote.trim(),
    });
    sound.success();
    toast.success('On-site inspection checklist saved.');
    setTab('proof');
  };

  const startLiveCamera = async () => {
    geo.request();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('denied');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamState('live');
    } catch {
      setCamState('denied');
      toast.info('Camera permission unavailable — you can keep the current verified image.');
    }
  };

  const captureFromWebcam = () => {
    const v = videoRef.current;
    if (!v) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 960;
    canvas.height = v.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    stampWatermark(ctx, canvas.width, canvas.height, geo.location, activeLead?.txnId || 'TXN');
    setCapturedImage(canvas.toDataURL('image/jpeg', 0.85));
    sound.camera();
    stopCamera();
  };

  const handleSubmitLiveProof = () => {
    if (!activeLead) return;
    submitLiveProofValidation(activeLead.id, {
      netWeightKg: Number(measuredKg || activeLead.quantityKg),
      grade,
      defects: defectNote,
      image: capturedImage || '/images/agritech-hero-cinematic.jpg',
      gps: geo.location || {
        lat: activeLead.farmer?.lat || 13.2437,
        lng: activeLead.farmer?.lng || 77.7135,
      },
    });
    sound.success();
    toast.success(`Live proof verified for ${activeLead.orderNo}. Ready for QR sealing & handover.`);
    setTab('custody');
  };

  const handleFlagException = (e) => {
    e.preventDefault();
    if (!activeLead) return;
    const fullReason = rejNote.trim() ? `${rejReason}: ${rejNote.trim()}` : rejReason;
    flagVerificationException(activeLead.id, fullReason);
    sound.alert();
    toast.info(`Quality exception reported on ${activeLead.orderNo}. Farmer & Customer notified.`);
  };

  const handleCompleteHandover = (e) => {
    e.preventDefault();
    if (!activeLead || !activeVerifier) return;
    const payout = activeVerifier.payoutPerLead || 450;
    completeChainOfCustodyHandover(activeLead.id, {
      qrTag: qrTagInput.trim() || '#SEAL-8891-A',
      driverName: driverName.trim() || 'Assigned Driver',
      vehicleNo: vehicleNo.trim() || 'KA-01-AG-4821',
      verifierId: activeVerifier.id,
      payout,
    });
    sound.success();
    toast.success(`Handover confirmed! ₹${payout} credited to your wallet.`);
    setTab('wallet');
  };

  const handleWithdraw = () => {
    const bal = activeVerifier?.walletBalance || 0;
    if (bal <= 0 || !activeVerifier) return;
    db.update('verifiers', activeVerifier.id, { walletBalance: 0 });
    setWithdrawnAmount((w) => w + bal);
    sound.success();
    toast.success(`₹${bal.toLocaleString('en-IN')} payout sent to ${activeVerifier.upi || 'your UPI ID'}.`);
  };

  const farmLat = activeLead?.farmer?.lat || 13.2437;
  const farmLng = activeLead?.farmer?.lng || 77.7135;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${farmLat},${farmLng}`;

  if (showIntro) {
    return (
      <div className="container-x py-6 lg:py-10">
        <div className="relative overflow-hidden rounded-4xl border border-forest-200 bg-slate-950 shadow-2xl">
          <video
            src="/videos/employee-bg.mp4"
            autoPlay
            muted
            playsInline
            onEnded={() => setShowIntro(false)}
            onError={() => setShowIntro(false)}
            className="aspect-video max-h-[78vh] w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/35" />

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 sm:p-8 text-white">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/25 border border-emerald-400/40 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-200 backdrop-blur">
                <UserCheck size={13} /> {t('portal.employee')}
              </span>
              <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                {t('empPortal.introTitle')}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-200/85">
                {t('empPortal.introSub')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowIntro(false)}
              className="btn-primary px-5 py-2.5 text-sm font-extrabold shadow-lg"
            >
              {t('empPortal.introSkip')} <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-x py-6 lg:py-8 space-y-6">
      {/* Role Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <Link
            to="/farmer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-cream-50 px-3 py-1.5 text-forest-800 hover:bg-forest-50 transition"
          >
            <Sprout size={14} /> {t('portal.farmer')}
          </Link>
          <Link
            to="/employee"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-white shadow-xs"
          >
            <UserCheck size={14} /> {t('portal.fieldOfficer')}
          </Link>
          <Link
            to="/customer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-cream-50 px-3 py-1.5 text-forest-800 hover:bg-forest-50 transition"
          >
            <ShoppingBasket size={14} /> {t('portal.customer')}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAuthModal({ open: true, mode: 'register' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-50 transition"
          >
            {t('empPortal.newSignup')}
          </button>
          <button
            type="button"
            onClick={() => setAuthModal({ open: true, mode: 'login' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-forest-200 bg-cream-50 px-3 py-1.5 text-xs font-extrabold text-forest-900 hover:bg-forest-50 transition"
          >
            {t('empPortal.phoneLogin')}
          </button>
          {role !== 'employee' ? (
            <button
              type="button"
              onClick={switchToOfficer}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
            >
              <BadgeCheck size={14} /> {t('portal.switchTo', { name: activeVerifier?.name || 'Manjunath R' })}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-100 border border-emerald-300 px-3 py-1.5 text-xs font-extrabold text-emerald-900">
              <BadgeCheck size={14} /> {t('portal.signedInAs', { name: user?.name || activeVerifier?.name || '' })}
            </span>
          )}
        </div>
      </div>

      {/* Officer Header */}
      <div className="rounded-3xl border border-forest-200 bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-800 p-6 text-white shadow-soft">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-100">
              <UserCheck size={13} /> {t('empPortal.roleBadge')}
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {activeVerifier?.name || 'Manjunath R'} — {activeVerifier?.town || 'Devanahalli'} Zone
            </h1>
            <p className="mt-1 text-sm text-emerald-100/85">
              {activeVerifier?.district || 'Bengaluru Rural'} · ★ {activeVerifier?.rating ?? 4.8} Rating · UPI:{' '}
              <span className="font-mono">{activeVerifier?.upi || 'verifier@okaxis'}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowIntro(true)}
              className="btn bg-white/15 border border-white/25 text-white hover:bg-white/25"
            >
              <Video size={16} /> {t('empPortal.replayIntro')}
            </button>
            <button
              type="button"
              onClick={handleToggleOnline}
              className={`btn font-extrabold ${
                isOnline
                  ? 'bg-white text-emerald-900 hover:bg-emerald-50'
                  : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isOnline ? 'bg-emerald-600 animate-pulse' : 'bg-slate-500'
                }`}
              />
              {isOnline ? t('empPortal.onDuty') : t('empPortal.offDuty')}
            </button>
            <button
              type="button"
              onClick={() => {
                geo.request();
                sound.alert();
                toast.error('Emergency SOS sent to FarmLink Safety Team with your live GPS location.');
              }}
              className="btn bg-red-600 text-white hover:bg-red-700"
            >
              <ShieldAlert size={16} /> {t('empPortal.sos')}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Wallet}
          label={t('empPortal.balance')}
          value={`₹${(activeVerifier?.walletBalance ?? 0).toLocaleString('en-IN')}`}
          hint="₹450 / ₹350"
          tone="forest"
        />
        <StatCard
          icon={CheckCircle2}
          label={t('empPortal.completedChecks')}
          value={activeVerifier?.checks ?? 128}
          hint={`${activeVerifier?.tasksThisWeek ?? 8}`}
          tone="leaf"
        />
        <StatCard
          icon={Radar}
          label={t('empPortal.activeVisits')}
          value={leads.length}
          hint={t('empPortal.tabLeads')}
          tone="amber"
        />
        <StatCard
          icon={GraduationCap}
          label={t('empPortal.certifiedCats')}
          value={(activeVerifier?.certifiedCategories || ['grains']).length}
          hint={isProduceCertified ? 'Grains & Fresh Produce' : 'Grains certified'}
          tone="forest"
        />
      </div>

      {/* Farm-Side vs Customer-Side Verification Mode Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            sound.click();
            setSide('farm');
          }}
          className={`rounded-2xl border-2 p-4 text-left transition flex items-center justify-between gap-3 ${
            side === 'farm'
              ? 'border-emerald-600 bg-emerald-50 shadow-soft'
              : 'border-forest-200 bg-white hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 place-items-center rounded-xl ${
                side === 'farm' ? 'bg-emerald-700 text-white' : 'bg-forest-100 text-forest-800'
              }`}
            >
              <Sprout size={20} />
            </span>
            <div>
              <p className="font-display text-sm font-extrabold text-forest-950">{t('empPortal.farmSideTitle')}</p>
              <p className="text-xs text-forest-950/65">{t('empPortal.farmSideSub')}</p>
            </div>
          </div>
          <Badge tone={side === 'farm' ? 'emerald' : 'slate'}>Pickup</Badge>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.click();
            setSide('customer');
          }}
          className={`rounded-2xl border-2 p-4 text-left transition flex items-center justify-between gap-3 ${
            side === 'customer'
              ? 'border-emerald-600 bg-emerald-50 shadow-soft'
              : 'border-forest-200 bg-white hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`grid h-10 w-10 place-items-center rounded-xl ${
                side === 'customer' ? 'bg-emerald-700 text-white' : 'bg-forest-100 text-forest-800'
              }`}
            >
              <ShoppingBasket size={20} />
            </span>
            <div>
              <p className="font-display text-sm font-extrabold text-forest-950">{t('empPortal.custSideTitle')}</p>
              <p className="text-xs text-forest-950/65">{t('empPortal.custSideSub')}</p>
            </div>
          </div>
          <Badge tone={side === 'customer' ? 'emerald' : 'slate'}>Doorstep</Badge>
        </button>
      </div>

      {side === 'customer' ? (
        <CustomerDeliveryFlow activeVerifier={activeVerifier} onTaskDone={() => force((n) => n + 1)} />
      ) : (
        <>
          {/* Task Tabs */}
      <div className="card p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setTab(item.id);
                }}
                className={`min-h-touch flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold border transition ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-soft'
                    : 'bg-cream-50 text-forest-900 border-forest-200 hover:border-emerald-400 hover:bg-white'
                }`}
              >
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Operational Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Active Field Workflow (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. NEARBY FARM VISITS */}
          {tab === 'leads' && (
            <div className="space-y-4">
              {leads.length === 0 ? (
                <div className="card card-pad text-center text-sm text-forest-950/65">
                  No pending farm inspections right now. When a farmer accepts an order, it appears here automatically.
                </div>
              ) : (
                leads.map((lead) => {
                  const selected = activeLead?.id === lead.id;
                  return (
                    <div
                      key={lead.id}
                      onClick={() => setSelectedOrderId(lead.id)}
                      className={`card card-pad cursor-pointer transition space-y-3 ${
                        selected ? 'border-2 border-emerald-600 shadow-soft' : 'hover:border-emerald-400'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-forest-950/60">{lead.orderNo}</span>
                            <Badge tone={lead.assignedToMe ? 'emerald' : 'amber'}>
                              {lead.assignedToMe ? 'Assigned to You' : 'Available Nearby'}
                            </Badge>
                            <Badge tone="slate">{lead.status}</Badge>
                          </div>
                          <h3 className="mt-1.5 font-display text-lg font-extrabold text-forest-950">
                            {lead.quantityKg} kg {lead.crop?.title}
                          </h3>
                          <p className="text-xs text-forest-950/65 flex items-center gap-1.5 mt-0.5">
                            <MapPin size={13} className="text-emerald-700" />
                            <strong>{lead.farmer?.farmName}</strong> · {lead.farmer?.village} ({lead.distanceKm} km away)
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="block text-lg font-black text-emerald-700">₹450</span>
                          <span className="text-[11px] font-semibold text-forest-950/55">Verification Fee</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-forest-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAcceptLead(lead);
                          }}
                          className="btn-primary btn-sm"
                        >
                          <CheckCircle2 size={14} /> Start Farm Inspection
                        </button>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${lead.farmer?.lat || 13.24},${lead.farmer?.lng || 77.71}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="btn-ghost btn-sm"
                        >
                          <Navigation size={13} /> Directions
                        </a>
                        {lead.farmer?.phone && (
                          <a
                            href={`tel:${lead.farmer.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="btn-ghost btn-sm"
                          >
                            <Phone size={13} /> Call Farmer
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 2. ON-SITE FARM INSPECTION CHECKLIST */}
          {tab === 'inspection' && activeLead && (
            <form onSubmit={handleSaveInspection} className="card card-pad space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-forest-950">
                    On-Site Inspection: {activeLead.crop?.title}
                  </h2>
                  <p className="text-xs text-forest-950/65">
                    Order {activeLead.orderNo} · Listed Quantity: <strong>{activeLead.quantityKg} kg</strong> ·{' '}
                    {activeLead.farmer?.farmName}
                  </p>
                </div>
                <Badge tone="emerald">GPS Active</Badge>
              </div>

              <label className="flex items-start gap-3 rounded-2xl border border-forest-200 bg-cream-50 p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={physicalOk}
                  onChange={(e) => setPhysicalOk(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-emerald-700"
                />
                <div className="text-xs">
                  <p className="font-extrabold text-sm text-forest-950">Physical Crop &amp; Farm Identity Checked</p>
                  <p className="text-forest-950/65 mt-0.5">
                    Confirmed harvest batch matches {activeLead.farmer?.farmName} and buyer specification.
                  </p>
                </div>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="emp-weight">Measured Net Weight (kg)</label>
                  <input
                    id="emp-weight"
                    type="number"
                    min="1"
                    step="0.1"
                    required
                    className="input font-bold"
                    value={measuredKg}
                    onChange={(e) => setMeasuredKg(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="emp-grade">Freshness &amp; Quality Grade</label>
                  <select
                    id="emp-grade"
                    className="input font-bold"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                  >
                    <option value="A">Grade A — Export / Fresh Optimal</option>
                    <option value="B">Grade B — Standard Market Quality</option>
                    <option value="C">Grade C — Below Grade (Flag Review)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="emp-defects">Packaging &amp; Defect Observations</label>
                <textarea
                  id="emp-defects"
                  rows={2}
                  className="input"
                  value={defectNote}
                  onChange={(e) => setDefectNote(e.target.value)}
                  placeholder="Note crate sealing, moisture, or any surface bruising..."
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button type="button" onClick={() => setTab('exception')} className="btn-danger btn-sm">
                  <AlertTriangle size={14} /> Flag Quality Rejection
                </button>
                <button type="submit" className="btn-primary">
                  Save &amp; Capture Live Proof <ArrowRight size={15} />
                </button>
              </div>
            </form>
          )}

          {/* 3. LIVE CAMERA PROOF CAPTURE */}
          {tab === 'proof' && activeLead && (
            <div className="card card-pad space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-forest-950">
                    Farm-Gate Live Proof Capture
                  </h2>
                  <p className="text-xs text-forest-950/65">
                    Captures a GPS &amp; timestamp-watermarked inspection photo for {activeLead.orderNo} ({activeLead.txnId}).
                  </p>
                </div>
                <Badge tone="emerald">
                  {geo.location ? `${geo.location.lat.toFixed(3)}°N, ${geo.location.lng.toFixed(3)}°E` : 'GPS Ready'}
                </Badge>
              </div>

              <div className="overflow-hidden rounded-2xl border border-forest-200 bg-slate-950 text-white">
                {camState === 'live' ? (
                  <div className="relative">
                    <video ref={videoRef} playsInline muted className="h-64 w-full object-cover" />
                    <div className="p-3 bg-slate-900 flex justify-between items-center">
                      <span className="text-xs text-emerald-400 font-bold">● Live Camera Active</span>
                      <button type="button" onClick={captureFromWebcam} className="btn-primary btn-sm">
                        <Camera size={14} /> Take Watermarked Photo
                      </button>
                    </div>
                  </div>
                ) : capturedImage ? (
                  <div className="relative">
                    <img src={capturedImage} alt="Captured proof" className="h-64 w-full object-cover" />
                    <div className="p-3 bg-slate-900 flex flex-wrap justify-between items-center gap-2">
                      <span className="text-xs text-emerald-400 font-bold">
                        ✓ Proof Photo Ready ({measuredKg || activeLead.quantityKg} kg · Grade {grade})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCapturedImage(null);
                          startLiveCamera();
                        }}
                        className="btn-ghost btn-sm bg-white/10 text-white border-white/20"
                      >
                        <RefreshCw size={13} /> Retake Photo
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <Video size={32} className="text-emerald-400" />
                    <p className="text-sm font-bold">Capture live farm produce &amp; weighing scale photo</p>
                    <p className="text-[11px] text-slate-400">
                      Gallery uploads disabled for officers — live camera only (or keep current verified image)
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={startLiveCamera} className="btn-primary btn-sm">
                        <Camera size={14} /> Open Live Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => setCapturedImage('/images/agritech-hero-cinematic.jpg')}
                        className="btn-ghost btn-sm bg-white text-forest-950"
                      >
                        Keep Current Image
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" onClick={() => setTab('exception')} className="btn-ghost text-red-600">
                  Report Rejection Instead
                </button>
                <button type="button" onClick={handleSubmitLiveProof} className="btn-primary">
                  <BadgeCheck size={16} /> Verify Proof &amp; Proceed to Seal
                </button>
              </div>
            </div>
          )}

          {/* 4. QR SEAL & DRIVER HANDOVER */}
          {tab === 'custody' && activeLead && (
            <form onSubmit={handleCompleteHandover} className="card card-pad space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-forest-950">
                    Tamper-Evident QR Seal &amp; Transport Handover
                  </h2>
                  <p className="text-xs text-forest-950/65">
                    Lock crates with a seal ID and record the transport driver taking custody of {activeLead.orderNo}.
                  </p>
                </div>
                <Badge tone="emerald">Ready for Dispatch</Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="emp-seal">Tamper-Evident QR Seal ID</label>
                  <div className="flex gap-2">
                    <input
                      id="emp-seal"
                      required
                      className="input font-mono font-bold"
                      value={qrTagInput}
                      onChange={(e) => setQrTagInput(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQrTagInput(`#SEAL-${Math.floor(1000 + Math.random() * 9000)}-A`)
                      }
                      className="btn-ghost btn-sm shrink-0"
                    >
                      <QrCode size={14} /> New
                    </button>
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="emp-driver">Transport Driver Name</label>
                  <input
                    id="emp-driver"
                    required
                    className="input"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="emp-vehicle">Vehicle Registration</label>
                  <input
                    id="emp-vehicle"
                    required
                    className="input font-mono"
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                  />
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-950">Customer Delivery OTP:</span>
                  <span className="font-mono text-lg font-black tracking-widest text-emerald-800">
                    {activeLead.handoverOtp || 'Generated on Seal'}
                  </span>
                </div>
              </div>

              <button type="submit" className="btn-primary w-full py-3">
                <Truck size={16} /> Confirm Seal &amp; Driver Handover (+₹450 Payout)
              </button>
            </form>
          )}

          {/* 5. REPORT ISSUE / EXCEPTION */}
          {tab === 'exception' && activeLead && (
            <form onSubmit={handleFlagException} className="card card-pad space-y-4">
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <h2 className="font-display text-lg font-extrabold text-red-950">
                  Flag Quality / Quantity Issue — {activeLead.orderNo}
                </h2>
                <p className="text-xs text-red-900/80 mt-0.5">
                  Holds customer escrow safely and prompts the farmer to fix, replace, or refund.
                </p>
              </div>

              <div className="space-y-2">
                {[
                  'Excessive Spoilage / Bruising (> 15%)',
                  'Weight Shortfall Mismatch',
                  'Wrong Crop Variety / Unripe Batch',
                ].map((reason) => (
                  <label
                    key={reason}
                    className="flex items-center gap-3 rounded-xl border border-forest-200 bg-cream-50 p-3 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="real-rej-reason"
                      checked={rejReason === reason}
                      onChange={() => setRejReason(reason)}
                      className="accent-red-600"
                    />
                    <span className="text-sm font-bold text-forest-950">{reason}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="label" htmlFor="emp-rej-note">Additional Notes</label>
                <textarea
                  id="emp-rej-note"
                  rows={2}
                  className="input"
                  value={rejNote}
                  onChange={(e) => setRejNote(e.target.value)}
                  placeholder="Describe exact weight measured or visible spoilage..."
                />
              </div>

              <button type="submit" className="btn-danger w-full">
                Submit Rejection &amp; Notify Farmer + Customer
              </button>
            </form>
          )}

          {/* 6. EARNINGS & CERTIFICATIONS */}
          {tab === 'wallet' && (
            <div className="space-y-4">
              <div className="card card-pad space-y-4">
                <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-800 p-5 text-white flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                      Withdrawable Payout Balance
                    </p>
                    <p className="mt-1 text-3xl font-black">
                      ₹{(activeVerifier?.walletBalance ?? 0).toLocaleString('en-IN')}.00
                    </p>
                    {withdrawnAmount > 0 && (
                      <p className="text-xs text-emerald-100 mt-1">
                        Recently transferred: ₹{withdrawnAmount.toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={(activeVerifier?.walletBalance ?? 0) <= 0}
                    onClick={handleWithdraw}
                    className="btn bg-white text-emerald-900 font-extrabold hover:bg-emerald-50 disabled:opacity-50"
                  >
                    Withdraw to UPI ({activeVerifier?.upi || 'verifier@okaxis'})
                  </button>
                </div>

                <div>
                  <h3 className="font-display text-sm font-extrabold text-forest-950 mb-2">
                    Crop Inspection Certifications
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-forest-200 bg-cream-50 p-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-forest-950">🌾 Grains &amp; Cereals</span>
                      <Badge tone="emerald">Certified ✓</Badge>
                    </div>
                    <div className="rounded-xl border border-forest-200 bg-cream-50 p-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-forest-950">🍅 Fresh Produce &amp; Vegetables</span>
                      {isProduceCertified ? (
                        <Badge tone="emerald">Certified ✓</Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (activeVerifier) certifyVerifierCategory(activeVerifier.id, 'vegetables');
                            sound.success();
                            toast.success('Fresh Produce & Vegetables certification unlocked!');
                          }}
                          className="btn-primary btn-sm"
                        >
                          Certify Now
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Real Farm Assignment & Live Audit Trail (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {activeLead && (
            <div className="card card-pad space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-forest-950 flex items-center gap-2">
                  <Lock size={16} className="text-emerald-700" />
                  Assignment: {activeLead.orderNo}
                </h3>
                <Badge tone="emerald">{activeLead.status}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs rounded-2xl bg-cream-50 p-3.5 border border-forest-100">
                <div>
                  <span className="text-forest-950/50 block font-semibold">Crop &amp; Quantity</span>
                  <span className="font-extrabold text-forest-950">
                    {activeLead.crop?.title} ({activeLead.quantityKg} kg)
                  </span>
                </div>
                <div>
                  <span className="text-forest-950/50 block font-semibold">Order Value</span>
                  <span className="font-extrabold text-emerald-800">₹{activeLead.totalAmount}</span>
                </div>
                <div>
                  <span className="text-forest-950/50 block font-semibold">Farm &amp; Grower</span>
                  <span className="font-extrabold text-forest-950">{activeLead.farmer?.farmName}</span>
                </div>
                <div>
                  <span className="text-forest-950/50 block font-semibold">Customer</span>
                  <span className="font-extrabold text-forest-950">{activeLead.buyer?.name}</span>
                </div>
              </div>

              {activeLead.deliveryAddress && (
                <p className="text-xs text-forest-950/70">
                  <strong>Delivery Destination:</strong> {activeLead.deliveryAddress}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                  <ExternalLink size={13} /> Open Farm in Google Maps
                </a>
                {activeLead.farmer?.phone && (
                  <a href={`tel:${activeLead.farmer.phone}`} className="btn-ghost btn-sm">
                    <Phone size={13} /> {activeLead.farmer.phone}
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Live Order Audit Trail */}
          {activeLead && (
            <div className="card card-pad space-y-3">
              <h3 className="font-display text-base font-extrabold text-forest-950 flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-700" />
                Live Verification Log ({activeLead.txnId})
              </h3>
              <ol className="space-y-2.5 text-xs">
                {auditTrail.map((ev, i) => (
                  <li key={`${ev.kind}-${i}`} className="flex items-start justify-between gap-2 border-b border-forest-100 pb-2 last:border-0">
                    <div>
                      <p className="font-bold text-forest-950 capitalize">
                        {ev.kind === 'status' ? `Order ${ev.status}` : ev.kind === 'verifier' ? `Officer ${ev.name} (${ev.status})` : ev.kind}
                      </p>
                      {ev.sealId && <p className="font-mono text-[11px] text-emerald-700">{ev.sealId}</p>}
                    </div>
                    <span className="text-[11px] text-forest-950/50 shrink-0">
                      {new Date(ev.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
        </>
      )}

      <OfficerAuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal((m) => ({ ...m, open: false }))}
        onSuccess={() => {
          setSide('customer');
          force((n) => n + 1);
        }}
      />

      <FeedbackSection
        defaultRole="employee"
        defaultName={activeVerifier?.name || ''}
        title={t('empPortal.feedbackTitle')}
        subtitle={t('empPortal.feedbackSub')}
      />
    </div>
  );
}
