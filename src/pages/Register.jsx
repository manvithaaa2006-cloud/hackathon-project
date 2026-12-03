import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, BadgeCheck, Send, ShoppingBasket, Sprout, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { townSuggestions } from '../lib/geo.js';
import { sound } from '../lib/sound.js';
import { formatPhone, isValidPhone, sanitizePhone, verifyOtp } from '../lib/otp.js';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import OtpInput from '../components/OtpInput.jsx';

export default function Register() {
  const { register } = useAuth();
  const { t, lang } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState('farmer');
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    village: '',
    district: 'Bengaluru Rural',
    farmName: '',
    deliveryRadiusKm: 25,
    upi: '',
  });

  // Phone verification step (Step 2 of the reference sign-up flow)
  const [otpStage, setOtpStage] = useState('idle'); // 'idle' | 'sent'
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);

  const set = (patch) => {
    if ('phone' in patch) {
      setOtpStage('idle');
      setOtpVerified(false);
      setOtp('');
    }
    setForm((f) => ({ ...f, ...patch }));
  };

  const sendOtp = () => {
    setError('');
    if (!isValidPhone(form.phone)) {
      sound.alert();
      setError(t('auth.phoneInvalid'));
      return;
    }
    sound.scan();
    setOtp('');
    setOtpStage('sent');
    toast.success(t('auth.otpSent', { phone: formatPhone(form.phone) }));
  };

  const confirmOtp = (code = otp) => {
    setError('');
    if (!verifyOtp(code)) {
      sound.alert();
      setError(t('auth.otpInvalid'));
      return;
    }
    setOtpVerified(true);
    sound.success();
    toast.success(t('auth.phoneVerified'));
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) {
      sound.alert();
      setError(t('auth.weakPassword'));
      return;
    }
    if (!isValidPhone(form.phone)) {
      sound.alert();
      setError(t('auth.phoneInvalid'));
      return;
    }
    if (!otpVerified) {
      sound.alert();
      setError(t('auth.verifyPhone'));
      return;
    }
    const res = register({
      ...form,
      phone: `+91 ${formatPhone(form.phone)}`,
      role,
      language: lang,
    });
    if (!res.ok) {
      sound.alert();
      setError(res.error === 'exists' ? t('auth.exists') : t('auth.weakPassword'));
      return;
    }
    sound.success();
    toast.success(t('toast.registerSuccess'));
    const nextPath = role === 'farmer' ? '/farmer' : role === 'employee' ? '/employee' : '/customer';
    navigate(nextPath, { replace: true });
  };

  const towns = townSuggestions();

  return (
    <div className="container-x py-12 lg:py-16">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl">
        <div className="card card-pad">
          <h1 className="font-display text-2xl font-extrabold text-forest-950">{t('auth.registerTitle')}</h1>
          <p className="mt-1.5 text-sm text-forest-950/60">{t('auth.registerSubtitle')}</p>

          {/* Role toggle */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { key: 'farmer', label: t('common.farmerRole'), icon: Sprout, hint: t('landing.ctaSecondary') },
              { key: 'employee', label: t('common.employeeRole'), icon: UserCheck, hint: 'Field Verifier & Live Proof' },
              { key: 'buyer', label: t('common.buyerRole'), icon: ShoppingBasket, hint: t('market.subtitle') },
            ].map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => {
                  sound.click();
                  setRole(r.key);
                }}
                aria-pressed={role === r.key}
                className={`rounded-2xl border p-4 text-left transition ${
                  role === r.key
                    ? 'border-brand-500 bg-brand-50 shadow-soft'
                    : 'border-forest-200 bg-white hover:border-brand-300'
                }`}
              >
                <span
                  className={`grid h-9 w-9 place-items-center rounded-xl ${
                    role === r.key ? 'bg-brand-600 text-white' : 'bg-forest-100 text-forest-700'
                  }`}
                >
                  <r.icon size={17} />
                </span>
                <span className="mt-2.5 block font-display text-sm font-bold text-forest-950">{r.label}</span>
                <span className="mt-0.5 block text-xs text-forest-950/55">{r.hint}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="name">{t('common.name')}</label>
                <input
                  id="name"
                  required
                  className="input"
                  placeholder="Ramesh Gowda"
                  value={form.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="email">{t('common.email')}</label>
                <input
                  id="email"
                  type="email"
                  required
                  className="input"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => set({ email: e.target.value })}
                />
              </div>
            </div>

            {/* Phone + OTP verification */}
            <div className="rounded-2xl border border-forest-100 bg-cream-50 p-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[12rem] flex-1">
                  <label className="label" htmlFor="phone">{t('auth.phoneNumber')}</label>
                  <div className="flex items-center gap-2">
                    <span className="grid min-h-touch place-items-center rounded-button border border-forest-200 bg-white px-3 text-sm font-bold text-forest-800">
                      +91
                    </span>
                    <input
                      id="phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      className="input"
                      placeholder="98860 11223"
                      value={formatPhone(form.phone)}
                      onChange={(e) => set({ phone: sanitizePhone(e.target.value) })}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={otpVerified}
                  className="btn-ghost"
                >
                  <Send size={15} /> {t('auth.sendOtp')}
                </button>
              </div>

              {otpVerified ? (
                <p className="mt-3 inline-flex items-center gap-1.5 badge-emerald">
                  <BadgeCheck size={13} /> {t('auth.phoneVerified')}
                </p>
              ) : otpStage === 'sent' ? (
                <div className="mt-4">
                  <p className="text-xs text-forest-950/60">
                    {t('auth.otpSubtitle', { phone: formatPhone(form.phone) })}
                  </p>
                  <div className="mt-3">
                    <OtpInput value={otp} onChange={setOtp} onComplete={confirmOtp} autoFocus />
                  </div>
                  <button type="button" onClick={() => confirmOtp()} disabled={otp.length < 4} className="btn-primary btn-sm mt-3">
                    {t('auth.verifyOtp')}
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-xs text-forest-950/50">{t('auth.verifyPhone')}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="password">{t('common.password')}</label>
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  className="input"
                  placeholder="min. 6 characters"
                  value={form.password}
                  onChange={(e) => set({ password: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="village">{t('auth.village')}</label>
                <input
                  id="village"
                  required
                  list="towns"
                  className="input"
                  placeholder="Devanahalli"
                  value={form.village}
                  onChange={(e) => set({ village: e.target.value })}
                />
                <datalist id="towns">
                  {towns.map((town) => (
                    <option key={town} value={town} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="district">{t('auth.district')}</label>
                <input
                  id="district"
                  className="input"
                  value={form.district}
                  onChange={(e) => set({ district: e.target.value })}
                />
              </div>
              {role === 'farmer' && (
                <div>
                  <label className="label" htmlFor="radius">{t('auth.deliveryRadius')}</label>
                  <input
                    id="radius"
                    type="number"
                    min={1}
                    max={200}
                    className="input"
                    value={form.deliveryRadiusKm}
                    onChange={(e) => set({ deliveryRadiusKm: e.target.value })}
                  />
                </div>
              )}
            </div>

            {role === 'farmer' && (
              <div className="rounded-2xl border border-forest-100 bg-cream-50 p-4">
                <label className="label" htmlFor="farmName">{t('auth.farmName')}</label>
                <input
                  id="farmName"
                  className="input"
                  placeholder="Gowda Green Farms"
                  value={form.farmName}
                  onChange={(e) => set({ farmName: e.target.value })}
                />
              </div>
            )}

            {role === 'employee' && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                <label className="label" htmlFor="upi">Payout UPI ID (Instant Per-Lead Payouts)</label>
                <input
                  id="upi"
                  className="input"
                  placeholder="verifier@okaxis"
                  value={form.upi}
                  onChange={(e) => set({ upi: e.target.value })}
                />
              </div>
            )}

            <div>
              <span className="label">{t('profile.language')}</span>
              <LanguageSwitcher />
              <p className="mt-1.5 text-xs text-forest-950/50">{t('assistant.subtitle')}</p>
            </div>

            {error && (
              <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                <AlertCircle size={15} /> {error}
              </p>
            )}

            <button type="submit" className="btn-primary w-full">
              <UserPlus size={16} /> {t('auth.registerTitle')}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-forest-950/60">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-forest-700 hover:underline">
              {t('nav.login')}
            </Link>
          </p>

          <div className="mt-4 text-center">
            <Link to="/marketplace" className="inline-flex items-center gap-1 text-sm font-semibold text-forest-700 hover:underline">
              {t('common.back')} {t('nav.marketplace')} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
