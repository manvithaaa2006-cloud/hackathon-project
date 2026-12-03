import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, Camera, CheckCircle2, Loader2, MapPin, RefreshCw, ShieldCheck, Sparkles, Video, XCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useGeolocation } from '../lib/useGeolocation.js';
import { sound } from '../lib/sound.js';
import { Modal } from './ui.jsx';

const TOLERANCE = 0.002; // ±0.20%
const GRADES = ['A', 'B', 'C'];

function stampWatermark(ctx, w, h, gps) {
  const line = gps ? `${gps.lat}, ${gps.lng}` : 'GPS unavailable';
  const time = new Date().toLocaleString('en-IN', { hour12: false });
  ctx.fillStyle = 'rgba(15,23,42,0.62)';
  ctx.fillRect(0, h - 30, w, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${line}  ·  ${time}`, 10, h - 10);
}

export default function ProofCapture({ open, order, onClose, onConfirm }) {
  const { t } = useLanguage();
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const { location, request } = useGeolocation();
  const [camState, setCamState] = useState('idle'); // idle | starting | live | denied | unsupported
  const [shot, setShot] = useState(null);
  const [method, setMethod] = useState('live'); // 'live' | 'demo'
  const [weight, setWeight] = useState('');
  const [grade, setGrade] = useState('A');
  const [defects, setDefects] = useState('');
  const [validating, setValidating] = useState(false);
  const [result, setResult] = useState(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamState((s) => (s === 'live' ? 'idle' : s));
  }, []);

  // Reset every time the modal opens for a new order.
  useEffect(() => {
    if (!open) return undefined;
    setShot(null);
    setResult(null);
    setValidating(false);
    setGrade('A');
    setDefects('');
    setCamState('idle');
    setWeight(order?.quantityKg != null ? String(order.quantityKg) : '');
    request();
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order?.id]);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('unsupported');
      return;
    }
    setCamState('starting');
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
    }
  };

  const finalize = (canvas, how) => {
    sound.camera();
    setShot(canvas.toDataURL('image/jpeg', 0.82));
    setMethod(how);
    setResult(null);
    stopCamera();
  };

  const capture = () => {
    const v = videoRef.current;
    if (!v) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 960;
    canvas.height = v.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    stampWatermark(ctx, canvas.width, canvas.height, location);
    finalize(canvas, 'live');
  };

  // Offline / no-camera fallback so the demo always completes.
  const demoCapture = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 960, 540);
    g.addColorStop(0, '#065f46');
    g.addColorStop(1, '#10b981');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('LIVE PROOF · DEMO', 480, 250);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(order?.crop?.title || '', 480, 292);
    ctx.textAlign = 'left';
    stampWatermark(ctx, canvas.width, canvas.height, location);
    finalize(canvas, 'demo');
  };

  const net = Number(weight);
  const toleranceKg = (order?.quantityKg || 0) * TOLERANCE;
  const weightOk = Number.isFinite(net) && Math.abs(net - (order?.quantityKg || 0)) <= toleranceKg + 1e-9;

  const runAi = () => {
    setValidating(true);
    setResult(null);
    sound.scan();
    setTimeout(() => {
      const checks = [
        { key: 'proof.check1', ok: Boolean(shot) },
        { key: 'proof.check2', ok: Boolean(location) },
        { key: 'proof.check3', ok: weightOk },
        { key: 'proof.check4', ok: Boolean(grade) },
      ];
      const passed = checks.every((c) => c.ok);
      setResult({ passed, checks, at: new Date().toISOString() });
      setValidating(false);
      if (passed) sound.success();
      else sound.alert();
    }, 950);
  };

  const confirm = () => {
    if (!result?.passed) return;
    onConfirm({
      image: shot,
      method,
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
      capturedAt: new Date().toISOString(),
      netWeightKg: net,
      expectedKg: order?.quantityKg ?? null,
      tolerancePct: 0.2,
      grade,
      defects: defects.trim(),
      ai: { status: 'passed', validatedAt: result.at },
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={t('orders.proofTitle')} maxWidth="max-w-xl">
      <p className="text-sm text-forest-950/70">
        {order?.crop?.title} · {order?.orderNo} · {order?.quantityKg} {t('common.kg')}
      </p>

      {/* Trust chips */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="badge bg-amber-100 text-amber-800">
          <Video size={12} /> {t('proof.liveBadge')}
        </span>
        <span className={`badge ${location ? 'bg-brand-100 text-brand-800' : 'bg-ink/10 text-ink'}`}>
          <MapPin size={12} /> {location ? t('proof.gpsTag') : t('proof.noGps')}
        </span>
      </div>

      {/* Camera / capture surface */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-forest-100 bg-forest-950">
        {shot ? (
          <img src={shot} alt="live proof" className="aspect-video w-full object-cover" />
        ) : (
          <div className="relative aspect-video w-full">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${camState === 'live' ? '' : 'opacity-0'}`}
            />
            {camState !== 'live' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white/80">
                <Camera size={34} />
                <p className="px-6 text-sm">{t('proof.photoPrompt')}</p>
                {camState === 'denied' && <p className="px-6 text-xs text-amber-300">{t('proof.cameraDenied')}</p>}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!shot && camState !== 'live' && (
          <button type="button" onClick={startCamera} disabled={camState === 'starting'} className="btn-primary btn-sm">
            <Camera size={14} /> {t('proof.start')}
          </button>
        )}
        {!shot && camState === 'live' && (
          <button type="button" onClick={capture} className="btn-primary btn-sm">
            <Camera size={14} /> {t('proof.capture')}
          </button>
        )}
        {!shot && <button type="button" onClick={demoCapture} className="btn-ghost btn-sm">{t('proof.demo')}</button>}
        {shot && (
          <button
            type="button"
            onClick={() => {
              setShot(null);
              setResult(null);
            }}
            className="btn-ghost btn-sm"
          >
            <RefreshCw size={14} /> {t('proof.retake')}
          </button>
        )}
      </div>

      {/* Weigh & count + quality checklist */}
      <div className="mt-4 rounded-2xl border border-forest-100 bg-cream-100 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-forest-950/55">{t('proof.weighCount')}</p>
        <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="net-weight">{t('proof.netWeight')}</label>
            <input
              id="net-weight"
              type="number"
              min="0"
              step="0.1"
              className="input"
              value={weight}
              onChange={(e) => {
                setWeight(e.target.value);
                setResult(null);
              }}
            />
            <span className={`badge mt-2 ${weightOk ? 'bg-brand-100 text-brand-800' : 'bg-danger/15 text-danger-600'}`}>
              {weightOk ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
              {weightOk ? t('proof.weightOk') : t('proof.weightOff')}
            </span>
          </div>
          <div>
            <span className="label">{t('proof.grade')}</span>
            <div className="flex gap-2">
              {GRADES.map((gr) => (
                <button
                  key={gr}
                  type="button"
                  onClick={() => {
                    setGrade(gr);
                    setResult(null);
                  }}
                  className={`min-h-touch flex-1 rounded-button border text-sm font-bold transition ${
                    grade === gr
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-forest-200 bg-white text-forest-800 hover:border-brand-400'
                  }`}
                >
                  {gr}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="label mt-3" htmlFor="defects">{t('proof.defects')}</label>
        <textarea
          id="defects"
          rows={2}
          className="input resize-none"
          value={defects}
          onChange={(e) => setDefects(e.target.value)}
          placeholder={t('proof.defectsHint')}
        />
      </div>

      {/* AI validation */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={runAi} disabled={!shot || validating} className="btn-primary btn-sm disabled:opacity-50">
          {validating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {validating ? t('proof.validating') : t('proof.runAi')}
        </button>
        {result?.passed && (
          <span className="badge bg-brand-100 text-brand-800">
            <BadgeCheck size={12} /> {t('proof.passed')}
          </span>
        )}
        {result && !result.passed && (
          <span className="badge bg-danger/15 text-danger-600">
            <XCircle size={12} /> {t('proof.failed')}
          </span>
        )}
      </div>

      {result && (
        <ul className="mt-3 space-y-1.5">
          {result.checks.map((c) => (
            <li key={c.key} className="flex items-center gap-2 text-xs">
              {c.ok ? (
                <CheckCircle2 size={14} className="text-brand-600" />
              ) : (
                <XCircle size={14} className="text-danger" />
              )}
              <span className={c.ok ? 'text-forest-950/70' : 'font-semibold text-danger-600'}>{t(c.key)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-forest-950/50">
          <ShieldCheck size={13} /> {t('orders.weightTolerance')}
        </span>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">{t('common.cancel')}</button>
          <button type="button" onClick={confirm} disabled={!result?.passed} className="btn-primary disabled:opacity-50">
            <Sparkles size={15} /> {t('proof.confirm')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
