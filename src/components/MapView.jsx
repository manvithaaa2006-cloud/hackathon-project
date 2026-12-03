import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { DEFAULT_CENTER } from '../lib/geo.js';
import { useLanguage } from '../context/LanguageContext.jsx';

function pinIcon({ color = '#1f8f44', label = '🌾', size = 34, ring = false }) {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:${size}px;height:${size}px">
        ${ring ? `<span style="position:absolute;inset:-6px;border-radius:9999px;border:3px solid ${color};opacity:.35"></span>` : ''}
        <span style="
          display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:9999px;
          background:${color};color:#fff;font-size:${Math.round(size * 0.45)}px;
          box-shadow:0 6px 16px -6px rgba(0,0,0,.5);border:2.5px solid #fff;">
          ${label}
        </span>
      </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function FitBounds({ points, active }) {
  const map = useMap();
  useEffect(() => {
    if (!active || !points.length) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 12, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [46, 46], maxZoom: 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points), active]);
  return null;
}

function ResizeFix() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 220);
    return () => clearTimeout(t);
  }, [map]);
  return null;
}

export default function MapView({
  farmers = [],
  center = DEFAULT_CENTER,
  zoom = 11,
  userLocation = null,
  showRadius = true,
  height = 'h-[28rem]',
  fitOnLoad = true,
}) {
  const { t } = useLanguage();

  const points = useMemo(
    () => farmers.filter((f) => typeof f.lat === 'number' && typeof f.lng === 'number'),
    [farmers]
  );

  const boundsPoints = useMemo(() => {
    const pts = points.map((f) => ({ lat: f.lat, lng: f.lng }));
    if (userLocation) pts.push(userLocation);
    return pts;
  }, [points, userLocation]);

  return (
    <div className={`relative w-full overflow-hidden rounded-3xl border border-forest-100 ${height}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom
        className="h-full w-full"
        style={{ background: '#e8f0e3' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <ResizeFix />
        <FitBounds points={boundsPoints} active={fitOnLoad} />

        {userLocation && (
          <>
            <Marker
              position={[userLocation.lat, userLocation.lng]}
              icon={pinIcon({ color: '#0f172a', label: '📍', size: 30, ring: true })}
            >
              <Popup>
                <span className="text-xs font-semibold">{t('map.you')}</span>
              </Popup>
            </Marker>
            <Circle
              center={[userLocation.lat, userLocation.lng]}
              radius={300}
              pathOptions={{ color: '#0f172a', fillColor: '#0f172a', fillOpacity: 0.08, weight: 1 }}
            />
          </>
        )}

        {points.map((farmer) => (
          <span key={farmer.id}>
            <Marker
              position={[farmer.lat, farmer.lng]}
              icon={pinIcon({ color: farmer.verified ? '#1f8f44' : '#a9713a', label: '🌾' })}
            >
              <Popup>
                <div className="min-w-[13rem]">
                  <p className="text-sm font-bold text-forest-950">{farmer.farmName}</p>
                  <p className="mt-0.5 text-xs text-forest-950/60">
                    {farmer.village}, {farmer.district}
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-forest-700">
                    {farmer.inStockCount}/{farmer.cropCount} {t('farmer.listings')}
                    {farmer.avgRating ? ` · ★ ${farmer.avgRating.toFixed(1)}` : ''}
                  </p>
                  <p className="mt-0.5 text-xs text-forest-950/60">
                    {t('farmer.deliveryRadius')}: {farmer.deliveryRadiusKm} {t('common.km')}
                  </p>
                  <Link
                    to={`/farmer/${farmer.id}`}
                    className="mt-2 inline-block rounded-lg bg-forest-700 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    {t('farmer.profileTitle')}
                  </Link>
                </div>
              </Popup>
            </Marker>
            {showRadius && (
              <Circle
                center={[farmer.lat, farmer.lng]}
                radius={farmer.deliveryRadiusKm * 1000}
                pathOptions={{
                  color: farmer.verified ? '#1f8f44' : '#a9713a',
                  fillColor: farmer.verified ? '#4cc44c' : '#c08850',
                  fillOpacity: 0.07,
                  weight: 1.2,
                }}
              />
            )}
          </span>
        ))}
      </MapContainer>
    </div>
  );
}
