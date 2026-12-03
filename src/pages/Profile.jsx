import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  Download,
  KeyRound,
  Languages,
  LogOut,
  Mic,
  RotateCcw,
  Save,
  Sprout,
  User as UserIcon,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { db } from '../lib/db.js';

const VOICE_KEY = 'farmlink.voiceLang';

export default function Profile() {
  const { t, lang, setLang, languages } = useLanguage();
  const { user, role, farmerProfile, updateProfile, logout, changePassword } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    village: user?.village || farmerProfile?.village || '',
    district: user?.district || farmerProfile?.district || '',
    farmName: farmerProfile?.farmName || '',
    deliveryRadiusKm: farmerProfile?.deliveryRadiusKm || 25,
    story: farmerProfile?.story || '',
  });
  const [voiceLang, setVoiceLang] = useState(() => {
    try {
      return localStorage.getItem(VOICE_KEY) || lang;
    } catch {
      return lang;
    }
  });
  const [pw, setPw] = useState({ current: '', next: '' });

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = (e) => {
    e.preventDefault();
    const patch = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      village: form.village.trim(),
      district: form.district.trim(),
    };
    if (role === 'farmer') {
      patch.farmName = form.farmName.trim();
      patch.deliveryRadiusKm = Number(form.deliveryRadiusKm) || 25;
      patch.story = form.story.trim();
    }
    const res = updateProfile(patch);
    if (res.ok) toast.success(t('toast.profileSaved'));
    else toast.error('Something went wrong.');
  };

  const saveVoiceLang = (code) => {
    setVoiceLang(code);
    try {
      localStorage.setItem(VOICE_KEY, code);
    } catch {
      /* ignore */
    }
    toast.success(t('common.saved'));
  };

  const savePassword = (e) => {
    e.preventDefault();
    const res = changePassword(pw.current, pw.next);
    if (!res.ok) {
      toast.error(res.error === 'weakPassword' ? t('auth.weakPassword') : t('auth.invalid'));
      return;
    }
    toast.success(t('common.saved'));
    setPw({ current: '', next: '' });
  };

  const resetDemo = () => {
    db.reset();
    toast.success(t('toast.resetDone'));
  };

  const exportData = () => {
    const blob = new Blob([db.export()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'farmlink-data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogout = () => {
    logout();
    toast.info(t('profile.signedOut'));
    navigate('/');
  };

  return (
    <div className="container-x py-8 lg:py-10">
      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-3xl bg-gradient-to-br from-leaf-400 to-forest-700 font-display text-xl font-extrabold text-white">
          {user?.name?.slice(0, 1).toUpperCase() || 'F'}
        </span>
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-950">{t('profile.title')}</h1>
          <p className="mt-0.5 flex items-center gap-2 text-sm text-forest-950/60">
            {user?.email}
            <span className="chip bg-forest-100 text-forest-800">
              {role === 'farmer' ? <BadgeCheck size={11} /> : <UserIcon size={11} />}
              {role === 'farmer' ? t('common.farmerRole') : t('common.buyerRole')}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-2">
        {/* Account + farm details */}
        <motion.form
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={save}
          className="card card-pad space-y-4"
        >
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
            <UserIcon size={17} className="text-forest-600" /> {t('profile.account')}
          </h2>

          <div>
            <label className="label" htmlFor="name">{t('common.name')}</label>
            <input id="name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="phone">{t('common.phone')}</label>
              <input id="phone" className="input" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="village">{t('auth.village')}</label>
              <input id="village" className="input" value={form.village} onChange={(e) => set({ village: e.target.value })} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="district">{t('auth.district')}</label>
            <input id="district" className="input" value={form.district} onChange={(e) => set({ district: e.target.value })} />
          </div>

          {role === 'farmer' && (
            <>
              <div className="h-px bg-forest-100" />
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
                <Sprout size={17} className="text-forest-600" /> {t('profile.farmDetails')}
              </h2>
              <div>
                <label className="label" htmlFor="farmName">{t('auth.farmName')}</label>
                <input id="farmName" className="input" value={form.farmName} onChange={(e) => set({ farmName: e.target.value })} />
              </div>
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
              <div>
                <label className="label" htmlFor="story">{t('farmer.about')}</label>
                <textarea
                  id="story"
                  rows={3}
                  className="input resize-none"
                  value={form.story}
                  onChange={(e) => set({ story: e.target.value })}
                />
              </div>
            </>
          )}

          <button type="submit" className="btn-primary w-full">
            <Save size={16} /> {t('profile.saveChanges')}
          </button>
        </motion.form>

        <div className="space-y-6">
          {/* Preferences */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card card-pad">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
              <Languages size={17} className="text-forest-600" /> {t('profile.preferences')}
            </h2>

            <div className="mt-4">
              <span className="label">{t('profile.language')}</span>
              <div className="flex flex-wrap gap-2">
                {languages.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLang(l.code)}
                    className={`chip border transition ${
                      lang === l.code ? 'border-forest-600 bg-forest-700 text-white' : 'border-forest-200 bg-white text-forest-800'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <span className="label">
                <Mic size={11} className="mr-1 inline" /> {t('profile.voiceLanguage')}
              </span>
              <div className="flex flex-wrap gap-2">
                {languages.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => saveVoiceLang(l.code)}
                    className={`chip border transition ${
                      voiceLang === l.code ? 'border-leaf-500 bg-leaf-500 text-forest-950' : 'border-forest-200 bg-white text-forest-800'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Password */}
          <motion.form
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={savePassword}
            className="card card-pad space-y-4"
          >
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
              <KeyRound size={17} className="text-forest-600" /> {t('common.password')}
            </h2>
            <div>
              <label className="label" htmlFor="cur">{t('common.password')}</label>
              <input
                id="cur"
                type="password"
                className="input"
                value={pw.current}
                onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))}
              />
            </div>
            <div>
              <label className="label" htmlFor="next">{t('profile.saveChanges')}</label>
              <input
                id="next"
                type="password"
                className="input"
                value={pw.next}
                onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))}
              />
            </div>
            <button type="submit" className="btn-ghost w-full">
              <Save size={16} /> {t('common.save')}
            </button>
          </motion.form>

          {/* Demo data */}
          <div className="card card-pad">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
              <RotateCcw size={17} className="text-amber-500" /> {t('profile.dangerZone')}
            </h2>
            <p className="mt-2 text-xs text-forest-950/55">{t('profile.resetHint')}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={resetDemo} className="btn-ghost btn-sm">
                <RotateCcw size={14} /> {t('profile.resetDemo')}
              </button>
              <button type="button" onClick={exportData} className="btn-ghost btn-sm">
                <Download size={14} /> {t('profile.exportData')}
              </button>
              <button type="button" onClick={handleLogout} className="btn-danger btn-sm ml-auto">
                <LogOut size={14} /> {t('nav.logout')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
