import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Crosshair, Leaf, MapPin, Truck, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { allFarmers } from '../lib/service.js';
import { DEFAULT_CENTER, resolveTownCoords, townSuggestions, formatKm } from '../lib/geo.js';
import { useGeolocation } from '../lib/useGeolocation.js';
import MapView from '../components/MapView.jsx';
import FarmerCard from '../components/FarmerCard.jsx';
import { Pill } from '../components/ui.jsx';

export default function FarmerMap() {
  const { t } = useLanguage();
  const toast = useToast();
  const geo = useGeolocation();
  const [manualTown, setManualTown] = useState('');

  const origin = geo.location;
  const farmers = useMemo(() => allFarmers(origin), [origin]);
  const center = origin || DEFAULT_CENTER;

  const requestLocation = async () => {
    const coords = await geo.request();
    if (coords) toast.success(t('market.locationOn'));
    else toast.info(t('market.locationDenied'));
  };

  const useManualTown = (town) => {
    setManualTown(town);
    if (!town) return;
    geo.setManually(resolveTownCoords(town, ''));
    toast.success(`${t('market.locationOn')}: ${town}`);
  };

  const sorted = useMemo(
    () => [...farmers].sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9)),
    [farmers]
  );

  return (
    <div className="container-x py-8 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
            {t('map.title')}
          </h1>
          <p className="mt-1 text-sm text-forest-950/60">{t('map.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={requestLocation} className="btn-primary btn-sm">
            <Crosshair size={15} />
            {geo.status === 'loading' ? t('common.loading') : t('market.useMyLocation')}
          </button>
          <input
            className="input w-auto min-w-[11rem]"
            placeholder="Hoskote"
            list="map-towns"
            value={manualTown}
            onChange={(e) => useManualTown(e.target.value)}
            aria-label={t('map.setLocation')}
          />
          <datalist id="map-towns">
            {townSuggestions().map((town) => (
              <option key={town} value={town} />
            ))}
          </datalist>
        </div>
      </div>

      {origin && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-forest-700">
          <MapPin size={12} /> {t('map.you')} ({origin.lat.toFixed(2)}, {origin.lng.toFixed(2)})
          <button type="button" onClick={geo.clear} className="ml-1 text-forest-950/40 hover:text-forest-900" aria-label={t('common.close')}>
            <X size={12} />
          </button>
        </p>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_19rem]">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <MapView
            farmers={farmers}
            center={center}
            userLocation={origin}
            height="h-[60vh] min-h-[26rem]"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Pill tone="forest">
              <Leaf size={11} /> {farmers.length} {t('map.farmerCount')}
            </Pill>
            <span className="inline-flex items-center gap-1.5 text-xs text-forest-950/60">
              <span className="h-2.5 w-2.5 rounded-full bg-leaf-500" /> {t('farmer.verified')}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-forest-950/60">
              <span className="h-2.5 w-2.5 rounded-full bg-earth-400" /> {t('farmer.profileTitle')}
            </span>
            <span className="hidden items-center gap-1.5 text-xs text-forest-950/60 sm:inline-flex">
              <Truck size={12} /> {t('map.subtitle')}
            </span>
          </div>
          <p className="mt-2 text-xs text-forest-950/50">{t('map.hint')}</p>
        </motion.div>

        <aside className="order-first lg:order-none">
          <div className="lg:max-h-[70vh] lg:overflow-y-auto lg:pr-1">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {sorted.map((farmer, i) => (
                <FarmerCard key={farmer.id} farmer={farmer} index={i} compact />
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
