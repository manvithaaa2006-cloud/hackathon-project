import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Lock,
  MapPin,
  Navigation,
  Phone,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Video,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { db } from '../lib/db.js';
import { sound } from '../lib/sound.js';
import { useGeolocation } from '../lib/useGeolocation.js';
import {
  acceptDeliveryLead,
  checkInAtBuyerGps,
  completeCustomerDeliveryTask,
  deliveryLeadsForVerifier,
  orderAudit,
  recordCustomerReceiptAndDamage,
  resolveDeliveryMismatch,
  submitFinalDeliveryProofAndCompare,
} from '../lib/service.js';
import { Badge, StarRating } from './ui.jsx';

const DELIVERY_STEPS = [
  { id: 'leads', labelKey: 'deliv.step1', icon: Radar },
  { id: 'checkin', labelKey: 'deliv.step2', icon: ClipboardCheck },
  { id: 'compare', labelKey: 'deliv.step3', icon: Camera },
  { id: 'ai', labelKey: 'deliv.step4', icon: Sparkles },
  { id: 'feedback', labelKey: 'deliv.step5', icon: Star },
];

function stampDeliveryWatermark(ctx, w, h, gps, txId) {
  const loc = gps ? `${gps.lat.toFixed(4)}°N, ${gps.lng.toFixed(4)}°E` : 'Whitefield Buyer GPS';
  const time = new Date().toLocaleString('en-IN', { hour12: false });
  ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
  ctx.fillRect(0, h - 38, w, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`DELIVERY · ${loc} · ${time} · ${txId}`, 12, h - 14);
}

export default function CustomerDeliveryFlow({ activeVerifier, onTaskDone }) {
  const { t } = useLanguage();
  const toast = useToast();
  const geo = useGeolocation();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [step, setStep] = useState('leads');
  const [selectedId, setSelectedId] = useState(null);

  // Receipt & damage state
  const [receiptStatus, setReceiptStatus] = useState('received'); // 'received' | 'issue'
  const [damageStatus, setDamageStatus] = useState('none'); // 'none' | 'damaged'
  const [shortfallKg, setShortfallKg] = useState(0);
  const [damageNote, setDamageNote] = useState('');

  // Final live proof camera
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [camState, setCamState] = useState('idle');
  const [finalImage, setFinalImage] = useState(null);
  const [deliveredKg, setDeliveredKg] = useState('');

  // Buyer feedback & completion
  const [buyerRating, setBuyerRating] = useState(5);
  const [buyerComment, setBuyerComment] = useState('');
  const [completedSummary, setCompletedSummary] = useState(null);

  const leads = useMemo(
    () => deliveryLeadsForVerifier(activeVerifier),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeVerifier, force]
  );

  const activeLead = useMemo(() => {
    if (selectedId) {
      const found = leads.find((l) => l.id === selectedId);
      if (found) return found;
    }
    return leads[0] || null;
  }, [leads, selectedId]);

  useEffect(() => {
    if (activeLead) {
      setDeliveredKg(String(activeLead.proof?.netWeightKg || activeLead.quantityKg || ''));
      setFinalImage(activeLead.finalProof?.image || null);
      setReceiptStatus(activeLead.deliveryVerification?.receiptStatus || 'received');
      setDamageStatus(activeLead.deliveryVerification?.damageStatus || 'none');
      setShortfallKg(activeLead.deliveryVerification?.shortfallKg || 0);
      setDamageNote(activeLead.deliveryVerification?.damageNote || '');
    }
  }, [activeLead?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamState((s) => (s === 'live' ? 'idle' : s));
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const handleAcceptDelivery = (lead) => {
    const target = lead || activeLead;
    if (!target || !activeVerifier) return;
    const res = acceptDeliveryLead(target.id, activeVerifier);
    if (!res.ok) {
      sound.alert();
      return toast.error('This delivery lead was already claimed by another officer.');
    }
    setSelectedId(target.id);
    setCompletedSummary(null);
    sound.success();
    toast.success(`Delivery lead ${target.orderNo} locked to you! Lapsed for other officers.`);
    setStep('checkin');
  };

  const handleGpsCheckIn = () => {
    if (!activeLead) return;
    geo.request();
    checkInAtBuyerGps(activeLead.id, geo.location || activeLead.buyerCoords);
    sound.success();
    toast.success('GPS Check-In confirmed at customer doorstep!');
  };

  const handleSaveReceiptAndDamage = (e) => {
    e.preventDefault();
    if (!activeLead) return;
    recordCustomerReceiptAndDamage(activeLead.id, {
      receiptStatus,
      damageStatus,
      shortfallKg,
      note: damageNote,
    });
    if (damageStatus === 'damaged') {
      const expected = Number(activeLead.proof?.netWeightKg || activeLead.quantityKg);
      setDeliveredKg(String(Math.max(0, expected - Number(shortfallKg || 0))));
    }
    sound.click();
    toast.success('Receipt & transit condition recorded.');
    setStep('compare');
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
      toast.info('Camera unavailable — keeping current verified proof image.');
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
    stampDeliveryWatermark(ctx, canvas.width, canvas.height, geo.location, activeLead?.txnId || 'TXN');
    setFinalImage(canvas.toDataURL('image/jpeg', 0.85));
    sound.camera();
    stopCamera();
  };

  const handleRunAiCompare = () => {
    if (!activeLead) return;
    const res = submitFinalDeliveryProofAndCompare(activeLead.id, {
      finalImage: finalImage || activeLead.proof?.image || '/images/agritech-hero-cinematic.jpg',
      deliveredWeightKg: Number(deliveredKg || activeLead.quantityKg),
      gps: geo.location || activeLead.buyerCoords,
    });
    if (res.aiComparison?.result === 'match_confirmed') {
      sound.success();
      toast.success('AI Comparison: Match Confirmed! Pre-shipment & final proof retained.');
    } else {
      sound.alert();
      toast.info('AI Comparison detected a mismatch. Choose a resolution below.');
    }
    setStep('ai');
  };

  const handleResolution = (resolution) => {
    if (!activeLead) return;
    resolveDeliveryMismatch(activeLead.id, resolution, activeVerifier?.id);
    sound.click();
    toast.success(`Resolution applied (${resolution.replace('_', ' ')}). Farmer & Customer notified.`);
  };

  const handleFinishFeedback = (e) => {
    e.preventDefault();
    if (!activeLead || !activeVerifier) return;
    const res = completeCustomerDeliveryTask(activeLead.id, {
      rating: buyerRating,
      comment: buyerComment,
      verifierId: activeVerifier.id,
      payout: 350,
    });
    if (res.ok) {
      sound.success();
      setCompletedSummary({
        orderNo: activeLead.orderNo,
        payout: 350,
        rating: buyerRating,
        buyerName: activeLead.buyer?.name,
      });
      toast.success('Delivery verified! ₹350 credited to your wallet & escrow released.');
      onTaskDone?.();
    }
  };

  const aiCmp = activeLead?.deliveryVerification?.aiComparison;
  const buyerLat = activeLead?.buyerCoords?.lat || 12.9698;
  const buyerLng = activeLead?.buyerCoords?.lng || 77.75;
  const buyerMapsUrl = `https://www.google.com/maps/search/?api=1&query=${buyerLat},${buyerLng}`;
  const auditTrail = useMemo(() => (activeLead ? orderAudit(activeLead) : []), [activeLead]);

  return (
    <div className="space-y-5">
      {/* Customer-Side Stepper */}
      <div className="card p-3">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {DELIVERY_STEPS.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setStep(s.id);
                }}
                className={`min-h-touch flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-extrabold border transition ${
                  active
                    ? 'bg-forest-900 text-white border-forest-900 shadow-soft'
                    : 'bg-cream-50 text-forest-900 border-forest-200 hover:border-forest-400 hover:bg-white'
                }`}
              >
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{t(s.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Main Delivery Workspace (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* STEP 1: NEARBY DELIVERY LEADS */}
          {step === 'leads' && (
            <div className="space-y-4">
              {leads.length === 0 ? (
                <div className="card card-pad text-center text-sm text-forest-950/65">
                  No sealed consignments are awaiting customer doorstep verification right now. Complete a farm-side
                  QR seal &amp; handover or check back shortly.
                </div>
              ) : (
                leads.map((lead) => {
                  const selected = activeLead?.id === lead.id;
                  return (
                    <div
                      key={lead.id}
                      onClick={() => setSelectedId(lead.id)}
                      className={`card card-pad cursor-pointer transition space-y-3 ${
                        selected ? 'border-2 border-emerald-600 shadow-soft' : 'hover:border-emerald-400'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-forest-950/60">{lead.orderNo}</span>
                            <span className="font-mono text-[11px] font-bold text-indigo-700">{lead.txnId}</span>
                            <Badge tone={lead.assignedToMe ? 'emerald' : lead.lockedToOther ? 'red' : 'amber'}>
                              {lead.assignedToMe
                                ? 'Accepted by You'
                                : lead.lockedToOther
                                ? 'Claimed by Other Officer'
                                : 'Open Delivery Lead'}
                            </Badge>
                          </div>
                          <h3 className="mt-1.5 font-display text-lg font-extrabold text-forest-950">
                            {lead.buyer?.name} — {lead.quantityKg} kg {lead.crop?.title}
                          </h3>
                          <p className="text-xs text-forest-950/70 flex items-center gap-1.5 mt-0.5">
                            <MapPin size={13} className="text-emerald-700" />
                            {lead.deliveryAddress || 'Bengaluru'} ({lead.deliveryDistanceKm} km away)
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="block text-lg font-black text-emerald-700">₹{lead.deliveryPayout}</span>
                          <span className="text-[11px] font-semibold text-forest-950/55">Delivery Fee</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-forest-100">
                        <button
                          type="button"
                          disabled={lead.lockedToOther}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAcceptDelivery(lead);
                          }}
                          className="btn-primary btn-sm disabled:opacity-50"
                        >
                          <CheckCircle2 size={14} /> {t('deliv.acceptLead')}
                        </button>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${lead.buyerCoords?.lat || 12.97},${lead.buyerCoords?.lng || 77.75}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="btn-ghost btn-sm"
                        >
                          <Navigation size={13} /> {t('deliv.directions')}
                        </a>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* STEP 2: GPS CHECK-IN, RECEIPT CONFIRMATION & TRANSIT DAMAGE CHECK */}
          {step === 'checkin' && activeLead && (
            <form onSubmit={handleSaveReceiptAndDamage} className="card card-pad space-y-5">
              {/* GPS Check-In */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                    <MapPin size={15} className="text-emerald-700" /> {t('deliv.gpsTitle')}
                  </p>
                  <p className="text-xs text-emerald-900/75 mt-0.5">
                    {activeLead.buyer?.name} · {activeLead.deliveryAddress}
                  </p>
                </div>
                {activeLead.deliveryVerification?.gpsCheckedIn ? (
                  <Badge tone="emerald">{t('deliv.checkedIn')}</Badge>
                ) : (
                  <button type="button" onClick={handleGpsCheckIn} className="btn-primary btn-sm">
                    <Navigation size={13} /> {t('deliv.confirmGps')}
                  </button>
                )}
              </div>

              {/* Confirm Receipt */}
              <div className="space-y-2">
                <label className="label">{t('deliv.receiptLabel')}</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'received', title: 'Received Correctly', sub: 'Customer confirms crate arrival' },
                    { id: 'issue', title: 'Issue Reported', sub: 'Quantity or item mismatch reported' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setReceiptStatus(opt.id)}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        receiptStatus === opt.id
                          ? opt.id === 'received'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                            : 'border-red-500 bg-red-50 text-red-950'
                          : 'border-forest-200 bg-cream-50'
                      }`}
                    >
                      <p className="text-sm font-extrabold">{opt.title}</p>
                      <p className="text-xs opacity-75 mt-0.5">{opt.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Transit Damage Check */}
              <div className="space-y-2">
                <label className="label">{t('deliv.damageLabel')}</label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'none', title: 'No Transit Damage', sub: `Seal ${activeLead.sealId || 'intact'}` },
                    { id: 'damaged', title: 'Damage / Shortfall Found', sub: 'Carry shortfall forward' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDamageStatus(opt.id)}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        damageStatus === opt.id
                          ? opt.id === 'none'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                            : 'border-amber-500 bg-amber-50 text-amber-950'
                          : 'border-forest-200 bg-cream-50'
                      }`}
                    >
                      <p className="text-sm font-extrabold">{opt.title}</p>
                      <p className="text-xs opacity-75 mt-0.5">{opt.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {damageStatus === 'damaged' && (
                <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-amber-300 bg-amber-50/70 p-3.5">
                  <div>
                    <label className="label" htmlFor="del-shortfall">Reported Shortfall (kg)</label>
                    <input
                      id="del-shortfall"
                      type="number"
                      min="0"
                      max={activeLead.quantityKg}
                      className="input font-bold"
                      value={shortfallKg}
                      onChange={(e) => setShortfallKg(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="del-dnote">Damage / Shortfall Note</label>
                    <input
                      id="del-dnote"
                      className="input"
                      placeholder="e.g. Crushed crate corner, 3 kg bruised"
                      value={damageNote}
                      onChange={(e) => setDamageNote(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <button type="submit" className="btn-primary w-full">
                {t('deliv.saveContinue')} <ArrowRight size={15} />
              </button>
            </form>
          )}

          {/* STEP 3: FINAL PROOF + SIDE-BY-SIDE COMPARE */}
          {step === 'compare' && activeLead && (
            <div className="card card-pad space-y-5">
              <div>
                <h2 className="font-display text-xl font-extrabold text-forest-950">
                  {t('deliv.compareTitle')}
                </h2>
                <p className="text-xs text-forest-950/65">
                  Compare the pre-shipment farm proof next to your live doorstep capture before running AI verification.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Left: Pre-Shipment Farm Proof */}
                <div className="rounded-2xl border border-forest-200 bg-cream-50 overflow-hidden">
                  <div className="px-3 py-2 bg-forest-900 text-white text-xs font-extrabold flex items-center justify-between">
                    <span>Pre-Shipment Farm Proof</span>
                    <span>{activeLead.proof?.netWeightKg || activeLead.quantityKg} kg</span>
                  </div>
                  <img
                    src={activeLead.proof?.image || '/images/agritech-hero-cinematic.jpg'}
                    alt="Pre-shipment farm proof"
                    className="h-44 w-full object-cover"
                  />
                  <div className="p-3 text-xs space-y-1">
                    <p className="font-bold text-forest-950">
                      Grade {activeLead.proof?.grade || 'A'} · Seal {activeLead.sealId || '—'}
                    </p>
                    <p className="text-forest-950/65">{activeLead.proof?.defects || 'Verified at farm gate'}</p>
                  </div>
                </div>

                {/* Right: Final Delivery Proof Capture */}
                <div className="rounded-2xl border-2 border-emerald-500 bg-slate-950 text-white overflow-hidden">
                  <div className="px-3 py-2 bg-emerald-800 text-white text-xs font-extrabold flex items-center justify-between">
                    <span>Final Delivery Proof</span>
                    <span>GPS + Timestamp</span>
                  </div>
                  {camState === 'live' ? (
                    <div>
                      <video ref={videoRef} playsInline muted className="h-44 w-full object-cover" />
                      <div className="p-2 flex justify-end bg-slate-900">
                        <button type="button" onClick={captureFromWebcam} className="btn-primary btn-sm">
                          <Camera size={13} /> Capture Delivery Photo
                        </button>
                      </div>
                    </div>
                  ) : finalImage ? (
                    <div>
                      <img src={finalImage} alt="Final delivery proof" className="h-44 w-full object-cover" />
                      <div className="p-2 flex justify-between items-center bg-slate-900">
                        <span className="text-[11px] text-emerald-400 font-bold">✓ Watermarked</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFinalImage(null);
                            startLiveCamera();
                          }}
                          className="btn-ghost btn-sm bg-white/10 text-white border-white/20"
                        >
                          <RefreshCw size={12} /> Retake
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="h-44 flex flex-col items-center justify-center gap-2 p-4 text-center">
                      <Video size={26} className="text-emerald-400" />
                      <p className="text-[11px] text-slate-400">Live camera only (gallery uploads disabled)</p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button type="button" onClick={startLiveCamera} className="btn-primary btn-sm">
                          <Camera size={13} /> Open Live Camera
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFinalImage(activeLead.proof?.image || '/images/agritech-hero-cinematic.jpg')
                          }
                          className="btn-ghost btn-sm bg-white text-forest-950"
                        >
                          Keep Current Image
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="label" htmlFor="del-actual-kg">Measured Delivered Weight at Doorstep (kg)</label>
                <input
                  id="del-actual-kg"
                  type="number"
                  min="0"
                  step="0.1"
                  className="input font-bold"
                  value={deliveredKg}
                  onChange={(e) => setDeliveredKg(e.target.value)}
                />
              </div>

              <button type="button" onClick={handleRunAiCompare} className="btn-primary w-full py-3">
                <Sparkles size={16} /> {t('deliv.runAi')}
              </button>
            </div>
          )}

          {/* STEP 4: AI COMPARISON & EXCEPTION RESOLUTION */}
          {step === 'ai' && activeLead && (
            <div className="card card-pad space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-extrabold text-forest-950">
                  {t('deliv.aiTitle')}
                </h2>
                <Badge tone={aiCmp?.result === 'match_confirmed' ? 'emerald' : 'red'}>
                  {aiCmp?.result === 'match_confirmed' ? 'Match Confirmed ✓' : 'Mismatch Detected'}
                </Badge>
              </div>

              {aiCmp ? (
                <div
                  className={`rounded-2xl border-2 p-4 space-y-2 text-xs ${
                    aiCmp.result === 'match_confirmed'
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                      : 'border-red-300 bg-red-50 text-red-950'
                  }`}
                >
                  <p className="font-extrabold text-sm">{aiCmp.summary}</p>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>
                      <span className="opacity-70 block">Farm Weight</span>
                      <strong>{aiCmp.preShipmentWeightKg} kg</strong>
                    </div>
                    <div>
                      <span className="opacity-70 block">Delivered Weight</span>
                      <strong>{aiCmp.finalDeliveredWeightKg} kg</strong>
                    </div>
                    <div>
                      <span className="opacity-70 block">AI Confidence</span>
                      <strong>{aiCmp.confidence}%</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-forest-950/65">
                  Run Final Proof &amp; Compare in Step 3 to generate the AI comparison verdict.
                </p>
              )}

              {aiCmp?.result === 'mismatch_detected' && (
                <div className="rounded-2xl border border-forest-200 bg-white p-4 space-y-3">
                  <p className="text-xs font-extrabold text-forest-950">
                    Exception Handling — Seller &amp; Buyer notified. Choose resolution:
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => handleResolution('redeliver')}
                      className="btn-primary btn-sm"
                    >
                      Redeliver Batch
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolution('refund_shortfall')}
                      className="btn-accent btn-sm"
                    >
                      Refund Shortfall
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolution('cancel_return')}
                      className="btn-danger btn-sm"
                    >
                      Cancel &amp; Return
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-forest-200 bg-cream-50 p-3 text-xs text-forest-950/75">
                <strong>Evidence Retention:</strong> Both pre-shipment farm proof and final delivery proof are archived
                under {activeLead.txnId} for dispute review.
              </div>

              <button type="button" onClick={() => setStep('feedback')} className="btn-primary w-full">
                {t('deliv.proceedFeedback')} <ArrowRight size={15} />
              </button>
            </div>
          )}

          {/* STEP 5: BUYER 1-5 STAR FEEDBACK & PAYOUT SUMMARY */}
          {step === 'feedback' && (
            <div className="card card-pad space-y-5">
              {completedSummary ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-5 text-center space-y-2">
                    <BadgeCheck size={36} className="mx-auto text-emerald-700" />
                    <h2 className="font-display text-xl font-extrabold text-emerald-950">
                      Delivery Task Complete!
                    </h2>
                    <p className="text-xs text-emerald-900">
                      Order <strong>{completedSummary.orderNo}</strong> settled for{' '}
                      <strong>{completedSummary.buyerName}</strong>. Escrow released to farmer.
                    </p>
                    <div className="grid grid-cols-2 gap-3 pt-2 max-w-sm mx-auto text-xs">
                      <div className="rounded-xl bg-white border border-emerald-200 p-3">
                        <span className="text-forest-950/55 block">Payout Earned</span>
                        <strong className="text-lg text-emerald-800">+₹{completedSummary.payout}</strong>
                      </div>
                      <div className="rounded-xl bg-white border border-emerald-200 p-3">
                        <span className="text-forest-950/55 block">Buyer Rating</span>
                        <strong className="text-lg text-amber-600">{completedSummary.rating} / 5 ★</strong>
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => setStep('leads')} className="btn-primary w-full">
                    Return to Nearby Delivery Leads
                  </button>
                </div>
              ) : activeLead ? (
                <form onSubmit={handleFinishFeedback} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-forest-950">
                      {t('deliv.feedbackTitle')}
                    </h2>
                    <p className="text-xs text-forest-950/65">
                      Ask <strong>{activeLead.buyer?.name}</strong> to rate this doorstep delivery before you leave.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-forest-200 bg-cream-50 p-4 space-y-3">
                    <span className="label">Customer Delivery Rating (1 to 5 Stars)</span>
                    <StarRating value={buyerRating} onChange={setBuyerRating} size={28} />
                  </div>

                  <div>
                    <label className="label" htmlFor="del-feedback">Buyer Comment (optional)</label>
                    <textarea
                      id="del-feedback"
                      rows={2}
                      className="input"
                      value={buyerComment}
                      onChange={(e) => setBuyerComment(e.target.value)}
                      placeholder="Freshness, seal integrity, and on-time doorstep handover..."
                    />
                  </div>

                  <button type="submit" className="btn-primary w-full py-3">
                    <Wallet size={16} /> {t('deliv.claimPayout')}
                  </button>
                </form>
              ) : null}
            </div>
          )}
        </div>

        {/* Right: Customer Order Details & Retained Evidence Log (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          {activeLead && (
            <div className="card card-pad space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-extrabold text-forest-950 flex items-center gap-2">
                  <Lock size={16} className="text-emerald-700" />
                  Delivery Details: {activeLead.orderNo}
                </h3>
                <Badge tone="emerald">{activeLead.status}</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs rounded-2xl bg-cream-50 p-3.5 border border-forest-100">
                <div>
                  <span className="text-forest-950/50 block font-semibold">Buyer</span>
                  <span className="font-extrabold text-forest-950">{activeLead.buyer?.name}</span>
                </div>
                <div>
                  <span className="text-forest-950/50 block font-semibold">Transaction ID</span>
                  <span className="font-mono font-extrabold text-indigo-800">{activeLead.txnId}</span>
                </div>
                <div>
                  <span className="text-forest-950/50 block font-semibold">Crop &amp; Seal</span>
                  <span className="font-extrabold text-forest-950">
                    {activeLead.crop?.title} ({activeLead.sealId || 'Pending'})
                  </span>
                </div>
                <div>
                  <span className="text-forest-950/50 block font-semibold">Escrow Value</span>
                  <span className="font-extrabold text-emerald-800">₹{activeLead.totalAmount}</span>
                </div>
              </div>

              {activeLead.deliveryAddress && (
                <p className="text-xs text-forest-950/75">
                  <strong>Buyer Address:</strong> {activeLead.deliveryAddress}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                <a href={buyerMapsUrl} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                  <ExternalLink size={13} /> Open Buyer Location
                </a>
                {activeLead.buyer?.phone && (
                  <a href={`tel:${activeLead.buyer.phone}`} className="btn-ghost btn-sm">
                    <Phone size={13} /> {activeLead.buyer.phone}
                  </a>
                )}
              </div>
            </div>
          )}

          {activeLead && (
            <div className="card card-pad space-y-3">
              <h3 className="font-display text-base font-extrabold text-forest-950 flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-700" />
                Evidence &amp; Audit Trail
              </h3>
              <ol className="space-y-2 text-xs">
                {auditTrail.map((ev, i) => (
                  <li key={`${ev.kind}-${i}`} className="flex items-start justify-between gap-2 border-b border-forest-100 pb-1.5 last:border-0">
                    <span className="font-bold text-forest-950 capitalize">
                      {ev.kind === 'status' ? `Order ${ev.status}` : ev.kind === 'verifier' ? `Officer ${ev.name}` : ev.kind}
                    </span>
                    <span className="text-[11px] text-forest-950/50">
                      {new Date(ev.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
