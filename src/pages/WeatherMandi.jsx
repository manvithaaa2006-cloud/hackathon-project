import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CloudRain,
  Crosshair,
  Droplets,
  ExternalLink,
  IndianRupee,
  Leaf,
  Lightbulb,
  MapPin,
  Sprout,
  Sun,
  TrendingDown,
  Wind,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { allCrops } from '../lib/service.js';
import { DEFAULT_CENTER, resolveTownCoords, townSuggestions } from '../lib/geo.js';
import { useGeolocation } from '../lib/useGeolocation.js';
import { fetchWeather, fetchMandi, fetchSchemes } from '../lib/api.js';
import { Pill, Spinner, EmptyState } from '../components/ui.jsx';

const pick = (obj, lang, fallback = '') => (obj ? obj[lang] || obj.en || fallback : fallback);

export default function WeatherMandi() {
  const { t, lang } = useLanguage();
  const { role, farmerProfile } = useAuth();
  const toast = useToast();
  const geo = useGeolocation();

  const [weather, setWeather] = useState(null);
  const [mandi, setMandi] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [manualTown, setManualTown] = useState('');

  const origin = geo.location;
  const farmerCoords =
    role === 'farmer' && farmerProfile ? { lat: farmerProfile.lat, lng: farmerProfile.lng } : null;
  const coords = origin || farmerCoords || DEFAULT_CENTER;
  const place =
    origin || manualTown
      ? manualTown || t('map.you')
      : farmerProfile?.village || 'Bengaluru';

  const crops = useMemo(() => allCrops(), []);

  // Lowest FarmLink price per crop for the mandi comparison.
  const farmPrices = useMemo(() => {
    const map = {};
    crops.forEach((c) => {
      if (!c.inStock) return;
      if (!map[c.cropKey] || c.pricePerKg < map[c.cropKey]) map[c.cropKey] = c.pricePerKg;
    });
    return map;
  }, [crops]);

  useEffect(() => {
    let alive = true;
    setLoadingWeather(true);
    fetchWeather({ lat: coords.lat, lng: coords.lng, lang, place }).then((w) => {
      if (alive) {
        setWeather(w);
        setLoadingWeather(false);
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords.lat, coords.lng, lang, place]);

  useEffect(() => {
    let alive = true;
    fetchMandi(lang).then((m) => alive && setMandi(m));
    fetchSchemes(8).then((s) => alive && setSchemes(s.schemes || []));
    return () => {
      alive = false;
    };
  }, [lang]);

  const requestLocation = async () => {
    const c = await geo.request();
    if (c) toast.success(t('market.locationOn'));
    else toast.info(t('market.locationDenied'));
  };

  const useManualTown = (town) => {
    setManualTown(town);
    if (town) geo.setManually(resolveTownCoords(town, ''));
  };

  const advice = weather?.advice || { sprayOk: true, tips: [] };

  return (
    <div className="container-x py-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
            {t('weather.title')}
          </h1>
          <p className="mt-1 text-sm text-forest-950/60">{t('weather.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={requestLocation} className="btn-primary btn-sm">
            <Crosshair size={15} /> {t('market.useMyLocation')}
          </button>
          <input
            className="input w-auto min-w-[10rem]"
            placeholder="Hoskote"
            list="weather-towns"
            value={manualTown}
            onChange={(e) => useManualTown(e.target.value)}
            aria-label={t('map.setLocation')}
          />
          <datalist id="weather-towns">
            {townSuggestions().map((town) => (
              <option key={town} value={town} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Pill tone="forest">
          <MapPin size={11} /> {place}
        </Pill>
        {weather && (
          <Pill tone={weather.live ? 'forest' : 'amber'}>
            {weather.live ? t('common.liveData') : t('common.demoData')} · {weather.source}
          </Pill>
        )}
        {origin && (
          <button type="button" onClick={geo.clear} className="btn-ghost btn-sm">
            <X size={13} /> {t('common.close')}
          </button>
        )}
      </div>

      {/* Current weather */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="card card-pad relative overflow-hidden bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100">
          {loadingWeather || !weather ? (
            <div className="flex h-40 items-center justify-center">
              <Spinner size={26} className="text-cream-100" />
            </div>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-cream-100/70">{t('weather.now')}</p>
              <div className="mt-1 flex items-end gap-3">
                <p className="font-display text-5xl font-extrabold leading-none">
                  {Math.round(weather.current.temperature)}°
                </p>
                <p className="pb-1 text-lg font-semibold text-cream-100/90">{weather.current.codeText}</p>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white/10 p-3">
                  <Droplets size={16} className="text-cream-100/80" />
                  <p className="mt-1.5 text-[11px] uppercase tracking-wide text-cream-100/60">{t('weather.humidity')}</p>
                  <p className="text-base font-bold">{weather.current.humidity}%</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <CloudRain size={16} className="text-cream-100/80" />
                  <p className="mt-1.5 text-[11px] uppercase tracking-wide text-cream-100/60">{t('weather.rain')}</p>
                  <p className="text-base font-bold">{weather.current.rainChanceToday}%</p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <Wind size={16} className="text-cream-100/80" />
                  <p className="mt-1.5 text-[11px] uppercase tracking-wide text-cream-100/60">{t('weather.wind')}</p>
                  <p className="text-base font-bold">{Math.round(weather.current.windSpeed)} km/h</p>
                </div>
              </div>
              <div className={`mt-4 flex items-start gap-2 rounded-2xl p-3 text-xs font-medium ${advice.sprayOk ? 'bg-leaf-400/20 text-cream-100' : 'bg-amber-400/20 text-cream-100'}`}>
                <Sprout size={14} className="mt-0.5 shrink-0" />
                {advice.sprayOk ? t('weather.sprayOk') : t('weather.sprayNo')}
              </div>
            </>
          )}
        </div>

        {/* Forecast */}
        <div className="card card-pad">
          <h2 className="font-display text-base font-bold text-forest-950">{t('weather.forecast')}</h2>
          <div className="mt-4 space-y-1.5">
            {(weather?.daily || []).map((d, i) => (
              <div key={d.date} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-cream-100">
                <span className="w-12 text-xs font-bold text-forest-950/70">
                  {i === 0 ? t('weather.today') : new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short' })}
                </span>
                <Sun size={15} className="text-amber-500" />
                <span className="flex-1 truncate text-xs text-forest-950/65">{d.codeText}</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                  <CloudRain size={12} /> {d.rainChance}%
                </span>
                <span className="w-16 text-right text-xs font-bold text-forest-950">
                  {d.min}°–{d.max}°
                </span>
              </div>
            ))}
            {!weather && <p className="py-6 text-center text-sm text-forest-950/50">{t('common.loading')}</p>}
          </div>
        </div>
      </div>

      {/* Farming tips */}
      {advice.tips?.length > 0 && (
        <div className="mt-6 card card-pad">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
            <Lightbulb size={17} className="text-amber-500" /> {t('weather.tips')}
          </h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {advice.tips.map((tip, i) => (
              <li key={i} className="flex gap-2 rounded-2xl bg-cream-100 p-3 text-sm text-forest-950/75">
                <Leaf size={15} className="mt-0.5 shrink-0 text-forest-600" />
                {tip.text || pick(tip, lang)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Mandi prices */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-forest-950">
            <IndianRupee size={18} className="text-forest-600" /> {t('weather.mandi')}
          </h2>
          {mandi && (
            <Pill tone={mandi.live ? 'forest' : 'amber'}>
              {mandi.live ? t('common.liveData') : t('common.demoData')}
            </Pill>
          )}
        </div>
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[1.4fr_1fr_1fr_1fr] gap-3 border-b border-forest-100 bg-cream-50 px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-forest-950/50 sm:grid">
            <span>{t('dash.cropName')}</span>
            <span className="text-right">{t('common.price')} (min–max)</span>
            <span className="text-right">{t('weather.yourPrice')}</span>
            <span className="text-right">{t('weather.saving')}</span>
          </div>
          <div className="divide-y divide-forest-100">
            {(mandi?.prices || []).map((p) => {
              const farm = farmPrices[p.key];
              const saving = farm != null ? Math.max(0, p.modal - farm) : 0;
              return (
                <div key={p.key} className="grid grid-cols-2 gap-2 px-5 py-3 sm:grid-cols-[1.4fr_1fr_1fr_1fr] sm:items-center sm:gap-3">
                  <span className="text-sm font-semibold text-forest-950">{p.name}</span>
                  <span className="text-right text-sm text-forest-950/70">
                    ₹{p.min}–₹{p.max}
                    <span className="text-forest-950/40"> /{p.unit}</span>
                  </span>
                  <span className="text-right text-sm font-bold text-forest-800">
                    {farm != null ? `₹${farm}` : '—'}
                  </span>
                  <span className="text-right">
                    {saving > 0 ? (
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-forest-700">
                        <TrendingDown size={12} /> ₹{saving}
                      </span>
                    ) : (
                      <span className="text-xs text-forest-950/40">—</span>
                    )}
                  </span>
                </div>
              );
            })}
            {!mandi && <p className="py-6 text-center text-sm text-forest-950/50">{t('common.loading')}</p>}
          </div>
          <p className="border-t border-forest-100 bg-cream-50 px-5 py-3 text-xs text-forest-950/55">
            {mandi?.note || t('weather.mandiNote')}
          </p>
        </div>
      </section>

      {/* Government schemes */}
      <section className="mt-8">
        <h2 className="mb-4 font-display text-lg font-extrabold text-forest-950">{t('weather.schemes')}</h2>
        {schemes.length === 0 ? (
          <EmptyState icon={Leaf} title={t('common.loading')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {schemes.map((s, i) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(i * 0.03, 0.2) }}
                className="card card-pad flex flex-col"
              >
                <h3 className="font-display text-base font-bold text-forest-950">{pick(s.name, lang)}</h3>
                <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">{s.ministry}</p>
                <p className="mt-3 text-sm text-forest-950/75">{pick(s.benefits, lang)}</p>
                <p className="mt-2 text-xs text-forest-950/55">
                  <span className="font-semibold">{t('weather.schemes')}: </span>
                  {pick(s.eligibility, lang)}
                </p>
                <div className="mt-4 flex items-center gap-2 pt-1">
                  {s.link && (
                    <a href={s.link} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                      <ExternalLink size={13} /> {s.source}
                    </a>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
