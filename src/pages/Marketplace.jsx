import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Crosshair,
  Filter,
  Leaf,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES } from '../data/seed.js';
import { searchCrops, allFarmers } from '../lib/service.js';
import { haversineKm, resolveTownCoords, townSuggestions, DEFAULT_CENTER } from '../lib/geo.js';
import { useGeolocation } from '../lib/useGeolocation.js';
import CropCard from '../components/CropCard.jsx';
import MapView from '../components/MapView.jsx';
import { EmptyState, Pill } from '../components/ui.jsx';

export default function Marketplace() {
  const { t, lang } = useLanguage();
  const toast = useToast();
  const geo = useGeolocation();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('distance');
  const [maxPrice, setMaxPrice] = useState(200);
  const [maxDistance, setMaxDistance] = useState(60);
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [manualTown, setManualTown] = useState('');

  const origin = geo.location;

  const results = useMemo(
    () =>
      searchCrops({
        query,
        category,
        maxPrice: maxPrice >= 200 ? null : maxPrice,
        maxDistanceKm: origin ? maxDistance : null,
        origin,
        sort,
      }),
    [query, category, maxPrice, maxDistance, origin, sort]
  );

  const mapFarmers = useMemo(() => {
    const farmers = allFarmers(origin);
    const ids = new Set(results.map((r) => r.farmer?.id).filter(Boolean));
    return farmers.filter((f) => ids.has(f.id));
  }, [results, origin]);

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

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setMaxPrice(200);
    setMaxDistance(60);
    setSort('distance');
  };

  const activeFilters =
    (query ? 1 : 0) + (category !== 'all' ? 1 : 0) + (maxPrice < 200 ? 1 : 0) + (origin ? 1 : 0);

  return (
    <div className="container-x py-8 lg:py-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
            {t('market.title')}
          </h1>
          <p className="mt-1 text-sm text-forest-950/60">{t('market.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowMap((s) => !s)} className="btn-ghost btn-sm">
            <MapIcon size={15} /> {showMap ? t('common.close') : t('nav.map')}
          </button>
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className="btn-ghost btn-sm lg:hidden"
          >
            <Filter size={15} /> {t('market.filters')}
            {activeFilters > 0 && (
              <span className="ml-1 grid h-4 min-w-4 place-items-center rounded-full bg-forest-700 px-1 text-[10px] font-bold text-white">
                {activeFilters}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-forest-950/40" />
          <input
            className="input pl-10"
            placeholder={t('market.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('common.search')}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-forest-950/40 hover:text-forest-900"
              aria-label={t('common.close')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <select className="input w-auto min-w-[9rem]" value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t('market.sortBy')}>
            <option value="distance">{t('market.sortDistance')}</option>
            <option value="price_asc">{t('market.sortPriceAsc')}</option>
            <option value="price_desc">{t('market.sortPriceDesc')}</option>
            <option value="saving">{t('market.sortSaving')}</option>
            <option value="newest">{t('market.sortNewest')}</option>
          </select>
        </div>
      </div>

      {/* Category chips */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`chip border ${category === 'all' ? 'border-forest-600 bg-forest-700 text-white' : 'border-forest-200 bg-white text-forest-800'}`}
        >
          <Leaf size={12} /> {t('common.all')}
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`chip border ${
              category === c.id ? 'border-forest-600 bg-forest-700 text-white' : 'border-forest-200 bg-white text-forest-800'
            }`}
          >
            {c[lang] || c.en}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[17rem_1fr]">
        {/* Filters sidebar */}
        <aside className={`${showFilters ? 'block' : 'hidden'} lg:block`}>
          <div className="card card-pad sticky top-24 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wide text-forest-950/70">
                <SlidersHorizontal size={14} /> {t('market.filters')}
              </h2>
              {activeFilters > 0 && (
                <button type="button" onClick={clearFilters} className="text-xs font-semibold text-forest-700 hover:underline">
                  {t('market.clearFilters')}
                </button>
              )}
            </div>

            {/* Location */}
            <div>
              <span className="label">{t('common.distance')}</span>
              <button type="button" onClick={requestLocation} className="btn-ghost w-full">
                <Crosshair size={15} />
                {geo.status === 'loading' ? t('common.loading') : t('market.useMyLocation')}
              </button>
              <input
                className="input mt-2"
                placeholder="or type a town (e.g. Hoskote)"
                list="market-towns"
                value={manualTown}
                onChange={(e) => useManualTown(e.target.value)}
              />
              <datalist id="market-towns">
                {townSuggestions().map((town) => (
                  <option key={town} value={town} />
                ))}
              </datalist>
              {origin && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-forest-700">
                  <MapPin size={12} /> {t('market.locationOn')} ({origin.lat.toFixed(2)}, {origin.lng.toFixed(2)})
                  <button type="button" onClick={geo.clear} className="ml-auto text-forest-950/40 hover:text-forest-900">
                    <X size={12} />
                  </button>
                </p>
              )}
              {geo.status === 'denied' && (
                <p className="mt-2 text-xs text-amber-700">{t('market.locationDenied')}</p>
              )}
            </div>

            {/* Distance */}
            <div>
              <label className="label" htmlFor="distance">
                {t('market.within')}: {maxDistance} {t('common.km')}
              </label>
              <input
                id="distance"
                type="range"
                min={5}
                max={80}
                step={5}
                value={maxDistance}
                disabled={!origin}
                onChange={(e) => setMaxDistance(Number(e.target.value))}
                className="w-full accent-forest-600 disabled:opacity-40"
              />
            </div>

            {/* Price */}
            <div>
              <label className="label" htmlFor="price">
                {t('market.maxPrice')}: ₹{maxPrice}
                {maxPrice >= 200 ? '+' : ''}
              </label>
              <input
                id="price"
                type="range"
                min={5}
                max={200}
                step={5}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-forest-600"
              />
            </div>

            <div className="rounded-2xl bg-cream-100 p-3">
              <p className="text-xs text-forest-950/65">
                {results.length} {t('market.results')}
              </p>
              {origin && (
                <p className="mt-1 text-xs text-forest-950/50">
                  {t('market.within')} {maxDistance} {t('common.km')} of {t('map.you').toLowerCase()}
                </p>
              )}
            </div>
          </div>
        </aside>

        {/* Results */}
        <section>
          {showMap && mapFarmers.length > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-6">
              <MapView farmers={mapFarmers} center={center} userLocation={origin} height="h-[22rem]" />
            </motion.div>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-forest-950/70">
              {results.length} {t('market.results')}
            </p>
            {origin && (
              <Pill tone="cream">
                <MapPin size={11} /> {t('market.within')} {maxDistance} {t('common.km')}
              </Pill>
            )}
          </div>

          {results.length === 0 ? (
            <EmptyState
              icon={Search}
              title={t('market.noResults')}
              body={t('market.clearFilters')}
              action={
                <button type="button" onClick={clearFilters} className="btn-primary btn-sm">
                  {t('market.clearFilters')}
                </button>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((crop, i) => (
                <CropCard key={crop.id} crop={crop} index={i} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
