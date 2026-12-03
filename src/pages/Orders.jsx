import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Copy,
  KeyRound,
  Lock,
  MapPin,
  Package,
  Route,
  ShieldCheck,
  ShoppingBasket,
  Star,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { db } from '../lib/db.js';
import {
  ORDER_STATUS,
  ordersForBuyer,
  ordersForFarmer,
  orderAudit,
  respondToOrder,
  sealOrder,
  confirmHandover,
  raiseDispute,
  resolveDispute,
  addReview,
} from '../lib/service.js';
import { OTP_LENGTH } from '../lib/otp.js';
import { sound } from '../lib/sound.js';
import { cropImageFor } from '../data/seed.js';
import { SafeImage, StarRating, StatusBadge, Badge, Modal, EmptyState } from '../components/ui.jsx';
import OtpInput from '../components/OtpInput.jsx';
import ProofCapture from '../components/ProofCapture.jsx';

const TABS = [
  { id: 'all', label: 'orders.tabsAll' },
  { id: ORDER_STATUS.REQUESTED, label: 'orders.tabsPending' },
  { id: ORDER_STATUS.ACCEPTED, label: 'orders.tabsAccepted' },
  { id: ORDER_STATUS.SEALED, label: 'orders.tabsSealed' },
  { id: ORDER_STATUS.DELIVERED, label: 'orders.tabsCompleted' },
  { id: ORDER_STATUS.DISPUTED, label: 'orders.tabsDisputed' },
  { id: ORDER_STATUS.DECLINED, label: 'orders.tabsDeclined' },
];

function Timeline({ order }) {
  const { t } = useLanguage();
  const steps = [
    { status: ORDER_STATUS.REQUESTED, label: t('status.requested') },
    { status: ORDER_STATUS.ACCEPTED, label: t('status.accepted') },
    { status: ORDER_STATUS.SEALED, label: t('status.sealed') },
    { status: ORDER_STATUS.DELIVERED, label: t('status.delivered') },
  ];
  const halted = order.status === ORDER_STATUS.DECLINED || order.status === ORDER_STATUS.DISPUTED;
  const reached = (status) => order.timeline?.some((e) => e.status === status);

  return (
    <ol className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2">
      {steps.map((s, i) => {
        const done = reached(s.status);
        const active = order.status === s.status;
        return (
          <li key={s.status} className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                done ? 'bg-forest-100 text-forest-800' : 'bg-forest-950/5 text-forest-950/40'
              } ${active ? 'ring-2 ring-forest-400' : ''}`}
            >
              {i + 1}. {s.label}
            </span>
            {i < steps.length - 1 && <span className="h-px w-4 bg-forest-200" />}
          </li>
        );
      })}
      {halted && (
        <li className="ml-1">
          <StatusBadge status={order.status} label={t(`status.${order.status}`)} />
        </li>
      )}
    </ol>
  );
}

function CustodyBlock({ order, isFarmer, onHandover, onDispute, onResolve }) {
  const { t } = useLanguage();
  const [otp, setOtp] = useState('');
  const escrow = order.escrow?.status;

  const escrowBadge =
    escrow === 'released' ? (
      <Badge tone="emerald" icon={BadgeCheck}>
        {t('orders.escrowReleased')}
      </Badge>
    ) : escrow === 'refunded' ? (
      <Badge tone="slate" icon={XCircle}>
        {t('orders.resolveCancel')}
      </Badge>
    ) : (
      <Badge tone="amber" icon={Lock}>
        {t('orders.escrowHeld')}
      </Badge>
    );

  return (
    <div className="mt-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
          <ShieldCheck size={13} /> {t('orders.sealTitle')}
        </span>
        {escrowBadge}
      </div>

      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{t('orders.sealId')}</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-indigo-900">{order.sealId || '—'}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">
            {t('orders.weightTolerance')}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-forest-950">±0.20%</p>
        </div>
      </div>

      {/* AI-validated live proof captured at the farm gate. */}
      {order.proof && (
        <div className="mt-3 rounded-xl border border-brand-100 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-forest-950/55">
              {t('orders.liveProof')}
            </span>
            {order.proof.ai?.status === 'passed' && (
              <Badge tone="emerald" icon={BadgeCheck}>{t('orders.aiPassed')}</Badge>
            )}
          </div>
          <div className="mt-2 flex items-start gap-3">
            {order.proof.image && (
              <img
                src={order.proof.image}
                alt={t('orders.liveProof')}
                className="h-16 w-24 shrink-0 rounded-lg border border-forest-100 object-cover"
              />
            )}
            <div className="min-w-0 text-xs text-forest-950/65">
              <p>
                <span className="font-semibold text-forest-950">{order.proof.netWeightKg}</span> {t('common.kg')}
                {' · '}
                {t('orders.gradeLabel')} {order.proof.grade}
              </p>
              {order.proof.defects && <p className="mt-0.5 italic">“{order.proof.defects}”</p>}
              {order.proof.image && (
                <a
                  href={order.proof.image}
                  download={`${order.orderNo}-proof.jpg`}
                  className="mt-1 inline-block font-semibold text-brand-700 hover:underline"
                >
                  {t('orders.viewProof')}
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Farmer: reveal the handover OTP the buyer must enter. */}
      {isFarmer && order.status === ORDER_STATUS.SEALED && (
        <div className="mt-3 rounded-xl border border-dashed border-indigo-300 bg-white p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">
            {t('orders.handoverOtp')}
          </p>
          <p className="mt-1 font-mono text-2xl font-extrabold tracking-[0.3em] text-indigo-700">{order.handoverOtp}</p>
          <p className="mt-1 text-xs text-forest-950/55">{t('orders.shareOtp')}</p>
        </div>
      )}

      {/* Buyer: submit the handover OTP to release escrow. */}
      {!isFarmer && order.status === ORDER_STATUS.SEALED && (
        <div className="mt-3">
          <p className="mb-2 text-xs text-forest-950/60">{t('orders.enterHandoverOtp')}</p>
          <OtpInput value={otp} onChange={setOtp} onComplete={(code) => onHandover(order, code)} />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={otp.length < OTP_LENGTH}
              onClick={() => onHandover(order, otp)}
              className="btn-primary btn-sm disabled:opacity-50"
            >
              <KeyRound size={14} /> {t('orders.releaseEscrow')}
            </button>
            <button type="button" onClick={() => onDispute(order)} className="btn-ghost btn-sm text-red-600">
              <AlertTriangle size={14} /> {t('orders.raiseDispute')}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-forest-950/45">{t('orders.awaitingHandover')}</p>
        </div>
      )}

      {/* Buyer: report a problem after delivery (before review). */}
      {!isFarmer && order.status === ORDER_STATUS.DELIVERED && !order.reviewed && (
        <button type="button" onClick={() => onDispute(order)} className="btn-ghost btn-sm mt-3 text-red-600">
          <AlertTriangle size={14} /> {t('orders.raiseDispute')}
        </button>
      )}

      {order.status === ORDER_STATUS.DISPUTED && (
        <div className="mt-3 rounded-xl bg-red-50 p-3">
          <p className="text-xs font-semibold text-red-700">{t('orders.disputeOpen')}</p>
          {order.disputeReason && <p className="mt-1 text-xs italic text-red-700/80">“{order.disputeReason}”</p>}
        </div>
      )}

      {/* Farmer: resolve a dispute. */}
      {isFarmer && order.status === ORDER_STATUS.DISPUTED && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => onResolve(order, 'reinspect')} className="btn-primary btn-sm">
            <ShieldCheck size={14} /> {t('orders.resolveReinspect')}
          </button>
          <button type="button" onClick={() => onResolve(order, 'replace')} className="btn-ghost btn-sm">
            {t('orders.resolveReplace')}
          </button>
          <button type="button" onClick={() => onResolve(order, 'cancel')} className="btn-danger btn-sm">
            {t('orders.resolveCancel')}
          </button>
        </div>
      )}
    </div>
  );
}

const VERIFIER_TONE = {
  assigned: { tone: 'amber', icon: MapPin, label: 'orders.verifierPending' },
  in_progress: { tone: 'amber', icon: UserCheck, label: 'orders.verifierPending' },
  verified: { tone: 'emerald', icon: BadgeCheck, label: 'orders.verifierPassed' },
  failed: { tone: 'red', icon: AlertTriangle, label: 'orders.verifierPending' },
};

/** AI-assigned on-site verification by the nearest field agent. */
function FieldVerificationBlock({ order }) {
  const { t } = useLanguage();
  const v = order.verification;
  if (!v) return null;
  const meta = VERIFIER_TONE[v.status] || VERIFIER_TONE.assigned;

  return (
    <div className="mt-3 rounded-2xl border border-amber-100 bg-amber-50/50 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
          <UserCheck size={13} /> {t('orders.fieldVerification')}
        </span>
        <Badge tone={meta.tone} icon={meta.icon}>
          {t(meta.label)}
        </Badge>
      </div>
      <div className="mt-2.5 flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-700">
          <UserCheck size={16} />
        </span>
        <div className="min-w-0 text-xs text-forest-950/65">
          <p className="text-sm font-semibold text-forest-950">
            {t('orders.verifierAssigned', { name: v.name, km: v.distanceKm })}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-forest-950/50">
            <MapPin size={11} /> {v.town}
            {v.rating ? ` · ★ ${v.rating}` : ''}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Transaction-ID tracking panel with a unified, expandable audit trail. */
function TrackingBlock({ order }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const audit = orderAudit(order);

  if (!order.txnId) return null;

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(order.txnId);
      setCopied(true);
      sound.click();
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };

  const iconFor = (kind) => {
    if (kind === 'verifier') return <UserCheck size={13} />;
    if (kind === 'proof') return <ShieldCheck size={13} />;
    if (kind === 'seal') return <Lock size={13} />;
    if (kind === 'payment') return <BadgeCheck size={13} />;
    if (kind === 'refund') return <XCircle size={13} />;
    return <Package size={13} />;
  };

  const labelFor = (e) => {
    if (e.kind === 'verifier') return t('orders.auditVerifier', { name: e.name });
    if (e.kind === 'proof') return t('orders.auditProof');
    if (e.kind === 'seal') return t('orders.auditSeal', { id: e.sealId || '' });
    if (e.kind === 'payment') return t('orders.auditPayment');
    if (e.kind === 'refund') return t('orders.auditRefund');
    return t(`status.${e.status}`);
  };

  return (
    <div className="mt-3 rounded-2xl border border-forest-100 bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{t('orders.txnId')}</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-forest-900">{order.txnId}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={copy} className="btn-ghost btn-sm">
            {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
            {copied ? t('orders.copied') : t('orders.copy')}
          </button>
          <button type="button" onClick={() => setOpen((v) => !v)} className="btn-ghost btn-sm">
            <Route size={13} /> {open ? t('orders.hideTracking') : t('orders.trackTransaction')}
          </button>
        </div>
      </div>

      {open && (
        <ol className="mt-3 space-y-2.5 border-t border-forest-100 pt-3">
          {audit.map((e, i) => (
            <li key={`${e.kind}-${i}`} className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-700">
                {iconFor(e.kind)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-forest-950">{labelFor(e)}</span>
                {e.kind === 'verifier' && e.distanceKm != null && (
                  <span className="block text-[11px] text-forest-950/45">
                    {t('orders.auditVerifierNote', { km: e.distanceKm })}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-[11px] text-forest-950/40">
                {new Date(e.at).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function OrderCard({ order, isFarmer, onDecline, onReview, onSeal, onHandover, onDispute, onResolve }) {
  const { t } = useLanguage();
  const date = new Date(order.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const hasCustody = Boolean(order.sealId || order.escrow);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card card-pad"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <SafeImage
            src={cropImageFor(order.crop?.cropKey)}
            alt={order.crop?.title}
            rounded="rounded-2xl"
            fallbackSeed={3}
            className="h-14 w-14 shrink-0"
          />
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-bold text-forest-950">
              <span className="text-forest-950/50">{order.orderNo}</span>
              {order.crop?.title}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-forest-950/55">
              <span>{t('orders.placedOn')} {date}</span>
              <span className="text-forest-950/30">•</span>
              <span className="inline-flex items-center gap-1">
                {isFarmer ? order.buyer?.name : order.farmer?.farmName}
                {isFarmer && order.buyer && (
                  <span
                    title={order.buyer.verified ? t('orders.verifiedBuyer') : t('orders.unverifiedBuyer')}
                    className="inline-flex"
                  >
                    {order.buyer.verified ? (
                      <BadgeCheck size={13} className="text-emerald-600" />
                    ) : (
                      <AlertTriangle size={13} className="text-amber-500" />
                    )}
                  </span>
                )}
              </span>
            </p>
          </div>
        </div>
        <StatusBadge status={order.status} label={t(`status.${order.status}`)} />
      </div>

      <div className="mt-4 grid gap-3 rounded-2xl bg-cream-100 p-3.5 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{t('common.quantity')}</p>
          <p className="mt-0.5 text-sm font-bold text-forest-950">
            {order.quantityKg} {t('common.kg')}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{t('common.price')}</p>
          <p className="mt-0.5 text-sm font-bold text-forest-950">
            ₹{order.pricePerKg}
            {t('common.perKg')}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{t('cropDetails.total')}</p>
          <p className="mt-0.5 text-sm font-extrabold text-forest-800">₹{order.totalAmount}</p>
        </div>
      </div>

      {(order.deliveryAddress || order.note) && (
        <div className="mt-3 space-y-1 text-xs text-forest-950/60">
          {order.deliveryAddress && (
            <p className="flex items-start gap-1.5">
              <MapPin size={12} className="mt-0.5 shrink-0" /> {order.deliveryAddress}
            </p>
          )}
          {order.note && <p className="italic">“{order.note}”</p>}
        </div>
      )}

      {hasCustody && (
        <CustodyBlock
          order={order}
          isFarmer={isFarmer}
          onHandover={onHandover}
          onDispute={onDispute}
          onResolve={onResolve}
        />
      )}

      {order.verification && <FieldVerificationBlock order={order} />}
      <TrackingBlock order={order} />

      <Timeline order={order} />

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isFarmer && order.status === ORDER_STATUS.REQUESTED && (
          <>
            <button type="button" onClick={() => respond(order.id, 'accept')} className="btn-primary btn-sm">
              <CheckCircle2 size={14} /> {t('orders.accept')}
            </button>
            <button type="button" onClick={() => onDecline(order)} className="btn-ghost btn-sm text-red-600">
              <XCircle size={14} /> {t('orders.decline')}
            </button>
          </>
        )}
        {isFarmer && order.status === ORDER_STATUS.ACCEPTED && (
          <button type="button" onClick={() => onSeal(order)} className="btn-primary btn-sm">
            <Truck size={14} /> {t('orders.captureProof')}
          </button>
        )}
        {!isFarmer && order.status === ORDER_STATUS.DELIVERED && !order.reviewed && (
          <button type="button" onClick={() => onReview(order)} className="btn-accent btn-sm">
            <Star size={14} /> {t('orders.leaveReview')}
          </button>
        )}
        {!isFarmer && order.reviewed && order.review && (
          <span className="inline-flex items-center gap-2 rounded-xl bg-forest-50 px-3 py-1.5">
            <StarRating value={order.review.rating} size={13} />
            <span className="text-xs font-semibold text-forest-800">{t('orders.reviewDone')}</span>
          </span>
        )}
        <Link to={`/crop/${order.crop?.id}`} className="btn-ghost btn-sm ml-auto">
          {t('orders.viewCrop')}
        </Link>
      </div>
    </motion.article>
  );
}

export default function Orders() {
  const { t } = useLanguage();
  const { user, role, farmerProfile } = useAuth();
  const toast = useToast();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [tab, setTab] = useState('all');
  const [declineTarget, setDeclineTarget] = useState(null);
  const [declineReason, setDeclineReason] = useState('');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [sealTarget, setSealTarget] = useState(null);
  const [proofTarget, setProofTarget] = useState(null);
  const [disputeTarget, setDisputeTarget] = useState(null);
  const [disputeReason, setDisputeReason] = useState('');

  const isFarmer = role === 'farmer';

  const orders = useMemo(() => {
    if (isFarmer && farmerProfile) return ordersForFarmer(farmerProfile.id);
    if (user) return ordersForBuyer(user.id);
    return [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFarmer, farmerProfile, user, tab]);

  const counts = useMemo(() => {
    const base = { all: orders.length };
    TABS.slice(1).forEach((tb) => {
      base[tb.id] = orders.filter((o) => o.status === tb.id).length;
    });
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  const visible = tab === 'all' ? orders : orders.filter((o) => o.status === tab);

  const respond = (orderId, action) => {
    const res = respondToOrder(orderId, action);
    if (!res.ok) return toast.error('Something went wrong.');
    if (action === 'accept') toast.success(t('toast.orderAccepted'));
    else toast.success(t('toast.orderDeclined'));
    force((n) => n + 1);
  };

  const sealWithProof = (proof) => {
    if (!proofTarget) return;
    const res = sealOrder(proofTarget.id, proof);
    if (!res.ok) {
      sound.alert();
      return toast.error('Something went wrong.');
    }
    sound.success();
    toast.success(t('toast.orderSealed'));
    setProofTarget(null);
    setSealTarget(res.order);
    force((n) => n + 1);
  };

  const handover = (order, code) => {
    const res = confirmHandover(order.id, code);
    if (!res.ok) {
      if (res.error === 'OTP_INVALID') sound.alert();
      return toast.error(res.error === 'OTP_INVALID' ? t('auth.otpInvalid') : 'Something went wrong.');
    }
    sound.success();
    toast.success(t('toast.orderReleased'));
    force((n) => n + 1);
  };

  const resolve = (order, action) => {
    const res = resolveDispute(order.id, action);
    if (!res.ok) return toast.error('Something went wrong.');
    if (action === 'cancel') sound.alert();
    else sound.success();
    toast.success(t('toast.disputeResolved'));
    force((n) => n + 1);
  };

  const submitDecline = () => {
    if (!declineTarget) return;
    const res = respondToOrder(declineTarget.id, 'decline', { reason: declineReason.trim() });
    if (res.ok) toast.success(t('toast.orderDeclined'));
    setDeclineTarget(null);
    setDeclineReason('');
    force((n) => n + 1);
  };

  const submitDispute = () => {
    if (!disputeTarget) return;
    const res = raiseDispute(disputeTarget.id, disputeReason.trim());
    if (res.ok) {
      sound.alert();
      toast.success(t('toast.disputeRaised'));
    }
    setDisputeTarget(null);
    setDisputeReason('');
    force((n) => n + 1);
  };

  const submitReview = () => {
    if (!reviewTarget) return;
    addReview({ order: reviewTarget, rating: reviewRating, comment: reviewComment });
    toast.success(t('orders.reviewDone'));
    setReviewTarget(null);
    setReviewComment('');
    setReviewRating(5);
    force((n) => n + 1);
  };

  return (
    <div className="container-x py-8 lg:py-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
            {t('orders.title')}
          </h1>
          <p className="mt-1 text-sm text-forest-950/60">{t('orders.subtitle')}</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-xl bg-forest-50 px-3 py-1.5 text-xs font-semibold text-forest-800 sm:inline-flex">
          {isFarmer ? <BadgeCheck size={13} /> : <ShoppingBasket size={13} />}
          {isFarmer ? t('common.farmerRole') : t('common.buyerRole')}
        </span>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`chip border transition ${
              tab === tb.id
                ? 'border-forest-600 bg-forest-700 text-white'
                : 'border-forest-200 bg-white text-forest-800 hover:border-forest-400'
            }`}
          >
            {t(tb.label)}
            {counts[tb.id] > 0 && (
              <span
                className={`ml-1 rounded-full px-1.5 text-[10px] font-bold ${
                  tab === tb.id ? 'bg-white/25 text-white' : 'bg-forest-100 text-forest-800'
                }`}
              >
                {counts[tb.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {visible.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={isFarmer ? t('dash.noOrders') : t('dash.noBuyerOrders')}
            body={t('orders.subtitle')}
            action={
              <Link to="/marketplace" className="btn-primary btn-sm">
                <Package size={15} /> {t('nav.marketplace')}
              </Link>
            }
          />
        ) : (
          visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              isFarmer={isFarmer}
              onSeal={(o) => setProofTarget(o)}
              onHandover={handover}
              onDispute={(o) => {
                setDisputeTarget(o);
                setDisputeReason('');
              }}
              onResolve={resolve}
              onDecline={(o) => {
                setDeclineTarget(o);
                setDeclineReason('');
              }}
              onReview={(o) => {
                setReviewTarget(o);
                setReviewRating(5);
                setReviewComment('');
              }}
            />
          ))
        )}
      </div>

      {/* Live proof & AI validation gate (farmer) */}
      <ProofCapture
        open={!!proofTarget}
        order={proofTarget}
        onClose={() => setProofTarget(null)}
        onConfirm={sealWithProof}
      />

      {/* Seal confirmation modal */}
      <Modal open={!!sealTarget} onClose={() => setSealTarget(null)} title={t('orders.sealConfirmTitle')}>
        <div className="rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/60 p-4 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{t('orders.sealId')}</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-indigo-800">{sealTarget?.sealId}</p>
          <div className="my-3 border-t border-dashed border-indigo-200" />
          <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">
            {t('orders.handoverOtp')}
          </p>
          <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.35em] text-forest-900">
            {sealTarget?.handoverOtp}
          </p>
        </div>
        <p className="mt-3 text-xs text-forest-950/60">{t('orders.shareOtp')}</p>
        <div className="mt-5 flex justify-end">
          <button type="button" onClick={() => setSealTarget(null)} className="btn-primary">
            {t('common.close')}
          </button>
        </div>
      </Modal>

      {/* Dispute modal */}
      <Modal open={!!disputeTarget} onClose={() => setDisputeTarget(null)} title={t('orders.disputeTitle')}>
        <p className="text-sm text-forest-950/70">
          {disputeTarget?.crop?.title} · {disputeTarget?.orderNo}
        </p>
        <label className="label mt-4" htmlFor="dispute">
          {t('orders.disputeReason')}
        </label>
        <textarea
          id="dispute"
          rows={3}
          className="input resize-none"
          value={disputeReason}
          onChange={(e) => setDisputeReason(e.target.value)}
          placeholder={t('orders.disputeHint')}
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setDisputeTarget(null)} className="btn-ghost">
            {t('common.cancel')}
          </button>
          <button type="button" onClick={submitDispute} className="btn-danger">
            <AlertTriangle size={15} /> {t('orders.raiseDispute')}
          </button>
        </div>
      </Modal>

      {/* Decline modal */}
      <Modal open={!!declineTarget} onClose={() => setDeclineTarget(null)} title={t('orders.decline')}>
        <p className="text-sm text-forest-950/70">
          {declineTarget?.crop?.title} · {declineTarget?.orderNo}
        </p>
        <label className="label mt-4" htmlFor="reason">
          {t('orders.declineReason')} <span className="text-forest-950/40">({t('common.optional')})</span>
        </label>
        <textarea
          id="reason"
          rows={3}
          className="input resize-none"
          value={declineReason}
          onChange={(e) => setDeclineReason(e.target.value)}
          placeholder="Current harvest already reserved…"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setDeclineTarget(null)} className="btn-ghost">
            {t('common.cancel')}
          </button>
          <button type="button" onClick={submitDecline} className="btn-danger">
            <XCircle size={15} /> {t('orders.decline')}
          </button>
        </div>
      </Modal>

      {/* Review modal */}
      <Modal open={!!reviewTarget} onClose={() => setReviewTarget(null)} title={t('orders.rateFarmer')}>
        <p className="text-sm text-forest-950/70">
          {reviewTarget?.farmer?.farmName} · {reviewTarget?.crop?.title}
        </p>
        <div className="mt-4">
          <span className="label">{t('orders.yourRating')}</span>
          <StarRating value={reviewRating} onChange={setReviewRating} size={30} showValue />
        </div>
        <label className="label mt-4" htmlFor="review">
          {t('orders.yourReview')} <span className="text-forest-950/40">({t('common.optional')})</span>
        </label>
        <textarea
          id="review"
          rows={3}
          className="input resize-none"
          value={reviewComment}
          onChange={(e) => setReviewComment(e.target.value)}
          placeholder={t('orders.reviewComment')}
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setReviewTarget(null)} className="btn-ghost">
            {t('common.cancel')}
          </button>
          <button type="button" onClick={submitReview} className="btn-primary">
            <Star size={15} /> {t('orders.submitReview')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
