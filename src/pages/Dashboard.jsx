import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  Lightbulb,
  Mic,
  Package,
  Pencil,
  Plus,
  Scale,
  Sprout,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { db } from '../lib/db.js';
import {
  ORDER_STATUS,
  ordersForFarmer,
  cropsForFarmer,
  farmerStats,
  respondToOrder,
} from '../lib/service.js';
import { cropMeta, cropImageFor } from '../data/seed.js';
import { createRecognizer, isRecognitionSupported } from '../lib/speech.js';
import { speechCode } from '../lib/i18n.js';
import { parseListing } from '../lib/api.js';
import { StatCard, SafeImage, Modal, EmptyState, StatusBadge, Spinner } from '../components/ui.jsx';

const EMPTY_FORM = {
  id: null,
  cropKey: 'tomato',
  title: '',
  quantityKg: 50,
  pricePerKg: 25,
  harvestDate: '',
  description: '',
  available: true,
};

function CropForm({ open, onClose, initial, onSaved }) {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const [form, setForm] = useState(initial || EMPTY_FORM);
  const [listening, setListening] = useState(false);
  const [filling, setFilling] = useState(false);
  const recognizerRef = useRef(null);

  useEffect(() => {
    setForm(initial || EMPTY_FORM);
  }, [initial, open]);

  const meta = cropMeta(form.cropKey);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const pickCrop = (key) => {
    const m = cropMeta(key);
    set({ cropKey: key, title: m ? m.en : '', pricePerKg: m ? Math.max(1, m.mandi - 8) : form.pricePerKg });
  };

  const startVoice = () => {
    if (!isRecognitionSupported()) return toast.error(t('assistant.notSupported'));
    setFilling(true);
    setListening(true);
    const rec = createRecognizer({
      lang: speechCode(lang),
      interim: false,
      onResult: async (text, isInterim) => {
        if (isInterim) return;
        const parsed = await parseListing(text);
        setFilling(false);
        if (parsed && (parsed.cropKey || parsed.quantityKg || parsed.pricePerKg)) {
          const m = parsed.cropKey ? cropMeta(parsed.cropKey) : null;
          set({
            cropKey: parsed.cropKey || form.cropKey,
            title: m ? m.en : form.title,
            quantityKg: parsed.quantityKg || form.quantityKg,
            pricePerKg: parsed.pricePerKg || form.pricePerKg,
          });
          toast.success(t('assistant.parsedOk'));
        } else {
          toast.info(t('assistant.parsedFail'));
        }
      },
      onError: () => {
        setFilling(false);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    recognizerRef.current = rec;
    rec.start();
  };

  const stopVoice = () => {
    recognizerRef.current?.stop();
    setListening(false);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      cropKey: form.cropKey,
      title: form.title.trim(),
      quantityKg: Number(form.quantityKg) || 0,
      pricePerKg: Number(form.pricePerKg) || 0,
      mandiPricePerKg: meta?.mandi ?? null,
      harvestDate: form.harvestDate || '',
      description: form.description.trim(),
      available: !!form.available,
    };
    if (form.id) {
      db.update('crops', form.id, payload);
      toast.success(t('toast.cropUpdated'));
    } else {
      db.add('crops', {
        ...payload,
        reservedKg: 0,
        farmerId: form.farmerId,
        createdAt: new Date().toISOString(),
      });
      toast.success(t('toast.cropAdded'));
    }
    onSaved();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={form.id ? t('crop.editTitle') : t('crop.addTitle')}>
      <div className="mb-4 flex items-center gap-3 rounded-2xl bg-cream-100 p-3">
        <SafeImage
          src={cropImageFor(form.cropKey)}
          alt={form.title}
          rounded="rounded-xl"
          fallbackSeed={1}
          className="h-14 w-14 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-forest-950">{form.title || meta?.en}</p>
          {meta && (
            <p className="text-xs text-forest-950/55">
              {t('crop.mandiHint')}: ₹{meta.mandi}
              {t('common.perKg')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={listening ? stopVoice : startVoice}
          disabled={filling && !listening}
          className={`btn-sm ${listening ? 'btn-accent' : 'btn-ghost'} shrink-0`}
          title={t('crop.voiceHint')}
        >
          {filling && !listening ? <Spinner size={14} /> : <Mic size={14} />}
          {listening ? t('assistant.listening') : t('crop.voiceFill')}
        </button>
      </div>
      <p className="mb-3 text-xs text-forest-950/50">{t('crop.voiceHint')}</p>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="cropKey">{t('crop.selectCrop')}</label>
          <select id="cropKey" className="input" value={form.cropKey} onChange={(e) => pickCrop(e.target.value)}>
            {cropOptions(lang).map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="title">{t('dash.cropTitle')}</label>
          <input
            id="title"
            className="input"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder={meta?.en}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="qty">{t('crop.quantityKg')}</label>
            <input
              id="qty"
              type="number"
              min={0}
              className="input"
              value={form.quantityKg}
              onChange={(e) => set({ quantityKg: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="price">{t('crop.pricePerKg')}</label>
            <input
              id="price"
              type="number"
              min={0}
              className="input"
              value={form.pricePerKg}
              onChange={(e) => set({ pricePerKg: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="harvest">{t('dash.harvestDate')}</label>
          <input
            id="harvest"
            type="date"
            className="input"
            value={form.harvestDate}
            onChange={(e) => set({ harvestDate: e.target.value })}
          />
        </div>

        <div>
          <label className="label" htmlFor="desc">{t('dash.description')}</label>
          <textarea
            id="desc"
            rows={3}
            className="input resize-none"
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="Hand-picked, fresh, sold by weight…"
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-forest-950">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-forest-300 text-forest-700 focus:ring-forest-500"
            checked={form.available}
            onChange={(e) => set({ available: e.target.checked })}
          />
          {t('dash.markAvailable')}
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-ghost">
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary">
            {form.id ? t('common.save') : t('dash.addCrop')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function cropOptions(lang) {
  // Import-free helper resolved lazily via cropMeta at call sites; keeps this
  // component self-contained while still localizing the option labels.
  return CROP_KEYS.map((key) => {
    const m = cropMeta(key);
    const label = m ? m[lang] || m.en : key;
    return { key, label: `${label} (₹${m?.mandi ?? '—'}/kg)` };
  });
}

const CROP_KEYS = [
  'tomato', 'potato', 'onion', 'carrot', 'beans', 'chilli', 'brinjal', 'banana', 'mango', 'papaya',
  'grapes', 'coconut', 'ragi', 'paddy', 'maize', 'groundnut', 'turmeric', 'ginger', 'coriander', 'marigold',
];

export default function Dashboard() {
  const { t, lang } = useLanguage();
  const { user, farmerProfile } = useAuth();
  const toast = useToast();

  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const farmerId = farmerProfile?.id;
  const stats = useMemo(() => (farmerId ? farmerStats(farmerId) : null), [farmerId, force]); // eslint-disable-line react-hooks/exhaustive-deps
  const crops = useMemo(() => (farmerId ? cropsForFarmer(farmerId) : []), [farmerId, force]); // eslint-disable-line react-hooks/exhaustive-deps
  const orders = useMemo(() => (farmerId ? ordersForFarmer(farmerId) : []), [farmerId, force]); // eslint-disable-line react-hooks/exhaustive-deps
  const incoming = useMemo(
    () => orders.filter((o) => o.status === ORDER_STATUS.REQUESTED || o.status === ORDER_STATUS.ACCEPTED).slice(0, 5),
    [orders]
  );

  if (!farmerProfile) {
    return (
      <div className="container-x py-16">
        <EmptyState
          icon={Sprout}
          title={t('dash.overview')}
          body={t('auth.registerSubtitle')}
          action={
            <Link to="/marketplace" className="btn-primary btn-sm">
              {t('nav.marketplace')}
            </Link>
          }
        />
      </div>
    );
  }

  const maxSeries = Math.max(1, ...(stats?.series || []).map((s) => s.total));

  const openAdd = () => {
    setEditing({ ...EMPTY_FORM, farmerId });
    setFormOpen(true);
  };
  const openEdit = (crop) => {
    setEditing({
      id: crop.id,
      farmerId,
      cropKey: crop.cropKey,
      title: crop.title,
      quantityKg: crop.quantityKg,
      pricePerKg: crop.pricePerKg,
      harvestDate: crop.harvestDate || '',
      description: crop.description || '',
      available: crop.available !== false,
    });
    setFormOpen(true);
  };

  const removeCrop = (crop) => {
    db.remove('crops', crop.id);
    toast.success(t('toast.cropDeleted'));
    force((n) => n + 1);
  };

  const toggleAvailable = (crop) => {
    db.update('crops', crop.id, { available: crop.available === false });
    toast.success(t('toast.cropUpdated'));
    force((n) => n + 1);
  };

  const act = (orderId, action) => {
    respondToOrder(orderId, action);
    toast.success(action === 'accept' ? t('toast.orderAccepted') : t('toast.orderDeclined'));
    force((n) => n + 1);
  };

  return (
    <div className="container-x py-8 lg:py-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-forest-600">
            {t('dash.greeting')}, {user?.name?.split(' ')[0]} 👋
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
            {farmerProfile.farmName}
          </h1>
          <p className="mt-1 text-sm text-forest-950/60">
            {farmerProfile.village}, {farmerProfile.district} · {t('farmer.deliveryRadius')} {farmerProfile.deliveryRadiusKm} {t('common.km')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/assistant" className="btn-ghost">
            <Bot size={16} /> {t('dash.openAssistant')}
          </Link>
          <button type="button" onClick={openAdd} className="btn-primary">
            <Plus size={16} /> {t('dash.addCrop')}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Sprout} label={t('dash.totalCrops')} value={stats.cropCount} tone="leaf" />
        <StatCard icon={Package} label={t('dash.availableStock')} value={`${stats.inStockKg} ${t('common.kg')}`} tone="forest" />
        <StatCard icon={Clock} label={t('dash.pendingOrders')} value={stats.pending} tone="amber" />
        <StatCard icon={CheckCircle2} label={t('dash.acceptedOrders')} value={stats.accepted} tone="blue" />
        <StatCard icon={Truck} label={t('dash.completedOrders')} value={stats.completed} tone="forest" />
        <StatCard icon={Wallet} label={t('dash.totalSales')} value={`₹${Math.round(stats.totalSales).toLocaleString('en-IN')}`} tone="leaf" />
        <StatCard
          icon={TrendingUp}
          label={t('dash.extraIncome')}
          value={`₹${Math.round(stats.extraVsMandi).toLocaleString('en-IN')}`}
          tone="amber"
          hint={t('dash.youEarn')}
        />
        <StatCard icon={Scale} label={t('dash.avgOrderValue')} value={`₹${Math.round(stats.avgOrderValue).toLocaleString('en-IN')}`} tone="earth" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        {/* Sales chart */}
        <div className="card card-pad">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
              <BarChart3 size={17} className="text-forest-600" /> {t('dash.last7days')}
            </h2>
            <span className="text-xs font-semibold text-forest-950/50">
              ₹{Math.round(stats.totalSales).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="mt-6 flex h-44 items-end gap-2">
            {stats.series.map((day) => {
              const pct = (day.total / maxSeries) * 100;
              return (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(pct, day.total > 0 ? 8 : 3)}%` }}
                    transition={{ duration: 0.5 }}
                    className={`w-full rounded-t-lg ${
                      day.total > 0 ? 'bg-gradient-to-t from-forest-700 to-leaf-500' : 'bg-forest-100'
                    }`}
                    title={`₹${day.total}`}
                  />
                  <span className="text-[10px] font-medium text-forest-950/50">
                    {new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short' })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Impact + tips */}
        <div className="space-y-6">
          <div className="card card-pad bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100">
            <p className="text-xs font-semibold uppercase tracking-wide text-cream-100/70">{t('dash.extraIncome')}</p>
            <p className="mt-1 font-display text-3xl font-extrabold">₹{Math.round(stats.extraVsMandi).toLocaleString('en-IN')}</p>
            <p className="mt-2 text-xs text-cream-100/75">{t('landing.f6Body')}</p>
          </div>
          <div className="card card-pad">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
              <Lightbulb size={17} className="text-amber-500" /> {t('dash.quickTip')}
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-forest-950/70">
              <li className="flex gap-2"><span className="text-leaf-600">•</span> {t('landing.f1Body')}</li>
              <li className="flex gap-2"><span className="text-leaf-600">•</span> {t('landing.f4Body')}</li>
              <li className="flex gap-2"><span className="text-leaf-600">•</span> {t('assistant.voiceListingHint')}</li>
            </ul>
            <Link to="/assistant" className="btn-ghost btn-sm mt-4 w-full">
              <Bot size={15} /> {t('dash.openAssistant')}
            </Link>
          </div>
        </div>
      </div>

      {/* My crops */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-forest-950">
            {t('dash.myCrops')} <span className="text-forest-950/40">({crops.length})</span>
          </h2>
          <button type="button" onClick={openAdd} className="btn-ghost btn-sm">
            <Plus size={14} /> {t('dash.addCrop')}
          </button>
        </div>
        {crops.length === 0 ? (
          <EmptyState icon={Sprout} title={t('dash.noCrops')} action={<button type="button" onClick={openAdd} className="btn-primary btn-sm">{t('dash.addCrop')}</button>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {crops.map((crop) => {
              const saved = crop.savingPerKg;
              return (
                <motion.div key={crop.id} layout className="card overflow-hidden">
                  <div className="flex gap-3 p-3">
                    <SafeImage
                      src={cropImageFor(crop.cropKey)}
                      alt={crop.title}
                      rounded="rounded-2xl"
                      fallbackSeed={2}
                      className="h-20 w-20 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate font-display text-sm font-bold text-forest-950">{crop.title}</p>
                        {!crop.inStock && <span className="chip bg-red-100 text-red-700 shrink-0">{t('common.outOfStock')}</span>}
                      </div>
                      <p className="mt-1 font-display text-lg font-extrabold text-forest-800">
                        ₹{crop.pricePerKg}
                        <span className="text-xs font-semibold text-forest-950/50">{t('common.perKg')}</span>
                      </p>
                      {saved > 0 && (
                        <p className="flex items-center gap-1 text-[11px] font-semibold text-forest-700">
                          <TrendingDown size={11} /> ₹{saved} {t('weather.saving')} vs {t('dash.mandiPrice')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 px-3 text-xs text-forest-950/60">
                    <span className="inline-flex items-center gap-1">
                      <Package size={11} /> {t('dash.stock')}: {crop.availableKg} {t('common.kg')}
                    </span>
                    {crop.reservedKg > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} /> {t('dash.reserved')}: {crop.reservedKg}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 border-t border-forest-100 p-3">
                    <button type="button" onClick={() => openEdit(crop)} className="btn-ghost btn-sm flex-1">
                      <Pencil size={13} /> {t('common.edit')}
                    </button>
                    <button type="button" onClick={() => toggleAvailable(crop)} className="btn-ghost btn-sm">
                      {crop.available === false ? t('dash.markAvailable') : t('common.outOfStock')}
                    </button>
                    <button type="button" onClick={() => removeCrop(crop)} className="btn-ghost btn-sm text-red-600" aria-label={t('common.delete')}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Incoming orders */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-forest-950">{t('dash.incomingOrders')}</h2>
          <Link to="/orders" className="text-sm font-semibold text-forest-700 hover:underline">
            {t('common.viewAll')}
          </Link>
        </div>
        {incoming.length === 0 ? (
          <EmptyState icon={Clock} title={t('dash.noOrders')} />
        ) : (
          <div className="space-y-3">
            {incoming.map((order) => (
              <div key={order.id} className="card flex flex-wrap items-center gap-4 card-pad">
                <SafeImage
                  src={cropImageFor(order.crop?.cropKey)}
                  alt={order.crop?.title}
                  rounded="rounded-xl"
                  fallbackSeed={5}
                  className="h-12 w-12 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-forest-950">
                    <span className="text-forest-950/50">{order.orderNo}</span> · {order.crop?.title}
                  </p>
                  <p className="text-xs text-forest-950/55">
                    {order.buyer?.name} · {order.quantityKg} {t('common.kg')} · ₹{order.totalAmount}
                    {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ''}
                  </p>
                </div>
                <StatusBadge status={order.status} label={t(`status.${order.status}`)} />
                {order.status === ORDER_STATUS.REQUESTED && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => act(order.id, 'accept')} className="btn-primary btn-sm">
                      <CheckCircle2 size={13} /> {t('orders.accept')}
                    </button>
                    <button type="button" onClick={() => act(order.id, 'decline')} className="btn-ghost btn-sm text-red-600">
                      <XCircle size={13} />
                    </button>
                  </div>
                )}
                {order.status === ORDER_STATUS.ACCEPTED && (
                  <Link to="/orders" className="btn-primary btn-sm">
                    <Truck size={13} /> {t('orders.captureProof')}
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <CropForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing}
        onSaved={() => force((n) => n + 1)}
      />
    </div>
  );
}
