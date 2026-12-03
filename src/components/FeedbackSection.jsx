import { useEffect, useMemo, useState } from 'react';
import { MessageSquarePlus, Send, Star } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { db } from '../lib/db.js';
import { sound } from '../lib/sound.js';
import { addFeedback, listFeedback } from '../lib/service.js';
import { Badge, StarRating } from './ui.jsx';

const TOPIC_KEYS = [
  { id: 'Field Verification', key: 'feedback.topicVerification' },
  { id: '20/80 Escrow & Payout', key: 'feedback.topicEscrow' },
  { id: 'Harvest Calendar', key: 'feedback.topicCalendar' },
  { id: 'Crop Quality', key: 'feedback.topicQuality' },
  { id: 'App Experience', key: 'feedback.topicApp' },
];

export default function FeedbackSection({
  defaultRole = 'customer',
  defaultName = '',
  title,
  subtitle,
}) {
  const { t } = useLanguage();
  const toast = useToast();
  const [, force] = useState(0);
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  const [roleFilter, setRoleFilter] = useState('all');
  const [roleInput, setRoleInput] = useState(defaultRole);
  const [nameInput, setNameInput] = useState(defaultName);
  const [topic, setTopic] = useState(TOPIC_KEYS[0].id);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    setRoleInput(defaultRole);
  }, [defaultRole]);

  useEffect(() => {
    if (defaultName) setNameInput(defaultName);
  }, [defaultName]);

  const roleLabels = {
    farmer: { label: t('common.farmerRole'), tone: 'emerald' },
    employee: { label: t('portal.fieldOfficer'), tone: 'blue' },
    customer: { label: t('common.buyerRole'), tone: 'amber' },
  };

  const allItems = useMemo(
    () => listFeedback({ role: 'all' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [force]
  );

  const visible = useMemo(() => {
    if (roleFilter === 'all') return allItems;
    return allItems.filter((f) => f.role === roleFilter);
  }, [allItems, roleFilter]);

  const avgRating = allItems.length
    ? (allItems.reduce((s, f) => s + (f.rating || 5), 0) / allItems.length).toFixed(1)
    : '5.0';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      sound.alert();
      return toast.error(t('common.required'));
    }
    const res = addFeedback({
      role: roleInput,
      userName: nameInput.trim() || roleLabels[roleInput]?.label || 'User',
      topic,
      rating,
      comment,
    });
    if (res.ok) {
      sound.success();
      toast.success(t('common.saved'));
      setComment('');
      setRating(5);
    }
  };

  return (
    <section className="card card-pad space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-forest-950 flex items-center gap-2">
            <MessageSquarePlus size={19} className="text-emerald-700" />
            {title || t('feedback.shareTitle')}
          </h2>
          <p className="text-xs text-forest-950/65 mt-0.5">{subtitle || t('feedback.shareSub')}</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-extrabold text-amber-950">
          <Star size={14} className="fill-amber-400 text-amber-500" />
          <span>{avgRating} / 5</span>
          <span className="text-amber-900/65 font-semibold">
            ({t('feedback.responses', { count: allItems.length })})
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-5 rounded-2xl border border-forest-200 bg-cream-50/70 p-4 space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {Object.entries(roleLabels).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleInput(key)}
                className={`rounded-xl px-2 py-2 text-xs font-extrabold border transition ${
                  roleInput === key
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-forest-900 border-forest-200'
                }`}
              >
                {meta.label}
              </button>
            ))}
          </div>

          <div>
            <label className="label" htmlFor={`fb-name-${defaultRole}`}>{t('feedback.yourName')}</label>
            <input
              id={`fb-name-${defaultRole}`}
              className="input"
              placeholder="Ramesh Gowda"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor={`fb-topic-${defaultRole}`}>{t('feedback.topic')}</label>
            <select
              id={`fb-topic-${defaultRole}`}
              className="input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              {TOPIC_KEYS.map((tk) => (
                <option key={tk.id} value={tk.id}>
                  {t(tk.key)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="label">{t('feedback.rating')}</span>
            <StarRating value={rating} onChange={setRating} size={22} />
          </div>

          <div>
            <label className="label" htmlFor={`fb-comment-${defaultRole}`}>{t('feedback.commentLabel')}</label>
            <textarea
              id={`fb-comment-${defaultRole}`}
              rows={3}
              required
              className="input"
              placeholder={t('feedback.commentPlaceholder')}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-primary w-full">
            <Send size={15} /> {t('feedback.submit')}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: t('feedback.all') },
              { id: 'farmer', label: t('common.farmerRole') },
              { id: 'employee', label: t('portal.fieldOfficer') },
              { id: 'customer', label: t('common.buyerRole') },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold border transition ${
                  roleFilter === f.id
                    ? 'bg-forest-900 text-white border-forest-900'
                    : 'bg-white text-forest-900 border-forest-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {visible.map((item) => {
              const rMeta = roleLabels[item.role] || roleLabels.customer;
              const topicMeta = TOPIC_KEYS.find((tk) => tk.id === item.topic);
              return (
                <div key={item.id} className="rounded-2xl border border-forest-100 bg-white p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-forest-950">{item.userName}</span>
                      <Badge tone={rMeta.tone}>{rMeta.label}</Badge>
                      <span className="text-[11px] font-semibold text-forest-950/55">
                        {topicMeta ? t(topicMeta.key) : item.topic}
                      </span>
                    </div>
                    <StarRating value={item.rating} size={13} />
                  </div>
                  <p className="text-xs text-forest-950/75 leading-relaxed">{item.comment}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
