import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, ArrowLeft, LogIn, Smartphone, Sprout, UserCheck, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DEMO_CREDENTIALS } from '../data/seed.js';
import { img } from '../lib/images.js';
import { sound } from '../lib/sound.js';
import { formatPhone, isValidPhone, sanitizePhone, verifyOtp } from '../lib/otp.js';
import { SafeImage } from '../components/ui.jsx';
import OtpInput from '../components/OtpInput.jsx';

export default function Login() {
  const { login, loginByPhone, findUserByPhone } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('email');
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Phone + OTP flow
  const [phone, setPhone] = useState('');
  const [otpStep, setOtpStep] = useState('phone'); // 'phone' | 'otp'
  const [otp, setOtp] = useState('');

  const go = (user) => {
    const from = location.state?.from;
    if (from) navigate(from, { replace: true });
    else if (user.role === 'farmer') navigate('/farmer', { replace: true });
    else if (user.role === 'employee') navigate('/employee', { replace: true });
    else navigate('/customer', { replace: true });
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = login(form.email, form.password);
    setBusy(false);
    if (!res.ok) {
      sound.alert();
      setError(t('auth.invalid'));
      return;
    }
    sound.success();
    toast.success(t('toast.loginSuccess'));
    go(res.user);
  };

  const useDemo = (kind) => {
    const creds = DEMO_CREDENTIALS[kind];
    setForm(creds);
    const res = login(creds.email, creds.password);
    if (res.ok) {
      sound.success();
      toast.success(t('toast.loginSuccess'));
      go(res.user);
    }
  };

  const switchMode = (next) => {
    sound.click();
    setMode(next);
    setError('');
    setOtpStep('phone');
    setOtp('');
  };

  const sendOtp = (e) => {
    e?.preventDefault();
    setError('');
    if (!isValidPhone(phone)) {
      sound.alert();
      setError(t('auth.phoneInvalid'));
      return;
    }
    if (!findUserByPhone(phone)) {
      sound.alert();
      setError(t('auth.phoneNotRegistered'));
      return;
    }
    sound.scan();
    setOtp('');
    setOtpStep('otp');
    toast.success(t('auth.otpSent', { phone: formatPhone(phone) }));
  };

  const verifyAndLogin = (code = otp) => {
    setError('');
    if (!verifyOtp(code)) {
      sound.alert();
      setError(t('auth.otpInvalid'));
      return;
    }
    const res = loginByPhone(phone);
    if (!res.ok) {
      sound.alert();
      setError(t('auth.phoneNotRegistered'));
      return;
    }
    sound.success();
    toast.success(t('toast.loginSuccess'));
    go(res.user);
  };

  return (
    <div className="container-x grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-16">
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="order-2 lg:order-1">
        <div className="card card-pad mx-auto max-w-md">
          <h1 className="font-display text-2xl font-extrabold text-forest-950">{t('auth.loginTitle')}</h1>
          <p className="mt-1.5 text-sm text-forest-950/60">{t('auth.loginSubtitle')}</p>

          {/* Auth method toggle */}
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-button bg-forest-100/70 p-1">
            {[
              { id: 'email', label: t('auth.emailTab') },
              { id: 'phone', label: t('auth.phoneTab') },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => switchMode(m.id)}
                className={`rounded-[9px] px-3 py-2 text-xs font-bold transition ${
                  mode === m.id ? 'bg-white text-forest-900 shadow-soft' : 'text-forest-950/60 hover:text-forest-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'email' ? (
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div>
                <label className="label" htmlFor="email">{t('common.email')}</label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="label" htmlFor="password">{t('common.password')}</label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              {error && (
                <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  <AlertCircle size={15} /> {error}
                </p>
              )}

              <button type="submit" disabled={busy} className="btn-primary w-full">
                <LogIn size={16} /> {t('nav.login')}
              </button>
            </form>
          ) : otpStep === 'phone' ? (
            <form onSubmit={sendOtp} className="mt-5 space-y-4">
              <div>
                <label className="label" htmlFor="phone">{t('auth.phoneNumber')}</label>
                <div className="flex items-center gap-2">
                  <span className="grid min-h-touch place-items-center rounded-button border border-forest-200 bg-forest-50 px-3 text-sm font-bold text-forest-800">
                    +91
                  </span>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    className="input"
                    placeholder="98860 11223"
                    value={formatPhone(phone)}
                    onChange={(e) => setPhone(sanitizePhone(e.target.value))}
                  />
                </div>
              </div>

              {error && (
                <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  <AlertCircle size={15} /> {error}
                </p>
              )}

              <button type="submit" className="btn-primary w-full">
                <Smartphone size={16} /> {t('auth.sendOtp')}
              </button>

              <p className="text-center text-xs text-forest-950/50">
                {t('auth.demoAccounts')}: {DEMO_CREDENTIALS.farmer.email} · {formatPhone('9886011223')}
              </p>
            </form>
          ) : (
            <div className="mt-5 space-y-4">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    setOtpStep('phone');
                    setOtp('');
                    setError('');
                  }}
                  className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-forest-700 hover:underline"
                >
                  <ArrowLeft size={13} /> {t('auth.changeNumber')}
                </button>
                <p className="font-display text-sm font-bold text-forest-950">{t('auth.otpTitle')}</p>
                <p className="mt-1 text-xs text-forest-950/60">
                  {t('auth.otpSubtitle', { phone: formatPhone(phone) })}
                </p>
              </div>

              <OtpInput value={otp} onChange={setOtp} onComplete={verifyAndLogin} autoFocus />

              {error && (
                <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  <AlertCircle size={15} /> {error}
                </p>
              )}

              <button
                type="button"
                onClick={() => verifyAndLogin()}
                disabled={otp.length < 4}
                className="btn-primary w-full"
              >
                <LogIn size={16} /> {t('auth.verifyOtp')}
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.scan();
                  toast.success(t('auth.otpSent', { phone: formatPhone(phone) }));
                }}
                className="w-full text-center text-xs font-semibold text-forest-700 hover:underline"
              >
                {t('auth.resend')}
              </button>
            </div>
          )}

          {mode === 'email' && (
            <>
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-forest-100" />
                <span className="text-xs font-semibold uppercase tracking-wide text-forest-950/40">
                  {t('auth.demoAccounts')}
                </span>
                <span className="h-px flex-1 bg-forest-100" />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button type="button" onClick={() => useDemo('farmer')} className="btn-ghost btn-sm">
                  <Sprout size={14} /> {t('auth.useDemoFarmer')}
                </button>
                <button type="button" onClick={() => useDemo('employee')} className="btn-ghost btn-sm">
                  <UserCheck size={14} /> {t('auth.useDemoEmployee')}
                </button>
                <button type="button" onClick={() => useDemo('buyer')} className="btn-ghost btn-sm">
                  <UserRound size={14} /> {t('auth.useDemoBuyer')}
                </button>
              </div>
            </>
          )}

          <p className="mt-5 text-center text-sm text-forest-950/60">
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="font-semibold text-forest-700 hover:underline">
              {t('nav.register')}
            </Link>
          </p>
        </div>
      </motion.div>

      <div className="order-1 hidden lg:order-2 lg:block">
        <div className="relative overflow-hidden rounded-4xl border border-forest-100 shadow-soft">
          <SafeImage
            src={img(
              'Indian farmer and a buyer shaking hands over crates of fresh vegetables at a farm, warm natural light, documentary photograph',
              'portrait_4_3'
            )}
            alt="Farm to buyer"
            rounded="rounded-4xl"
            className="h-[30rem] w-full"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/90 to-transparent p-7">
            <h2 className="font-display text-2xl font-extrabold text-white">{t('landing.heroTitleAccent')}</h2>
            <p className="mt-2 text-sm text-cream-100/80">{t('landing.ctaBandBody')}</p>
            <Link to="/marketplace" className="btn bg-white/95 btn-sm mt-4 text-forest-900">
              {t('nav.marketplace')} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
