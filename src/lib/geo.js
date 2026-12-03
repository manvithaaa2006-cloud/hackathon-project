// Geographic helpers shared across marketplace search + map.

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a, b) {
  if (!a || !b) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatKm(km) {
  if (km == null) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export const DEFAULT_CENTER = { lat: 12.9716, lng: 77.5946 }; // Bengaluru, Karnataka

// Small offline gazetteer of Karnataka towns so a newly registered farmer
// lands at a sensible spot on the map without a geocoding API.
const TOWN_COORDS = {
  devanahalli: { lat: 13.2437, lng: 77.7135 },
  hoskote: { lat: 13.0707, lng: 77.798 },
  doddaballapur: { lat: 13.2945, lng: 77.537 },
  anekal: { lat: 12.71, lng: 77.696 },
  nelamangala: { lat: 13.0996, lng: 77.3935 },
  kanakapura: { lat: 12.546, lng: 77.418 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mysuru: { lat: 12.2958, lng: 76.6394 },
  mysore: { lat: 12.2958, lng: 76.6394 },
  mandya: { lat: 12.5223, lng: 76.8951 },
  tumakuru: { lat: 13.3379, lng: 77.1173 },
  tumkur: { lat: 13.3379, lng: 77.1173 },
  hassan: { lat: 13.0072, lng: 76.0962 },
  belagavi: { lat: 15.8497, lng: 74.4977 },
  hubballi: { lat: 15.3647, lng: 75.124 },
  kolar: { lat: 13.1357, lng: 78.1325 },
  ramanagara: { lat: 12.7111, lng: 77.2818 },
  chikkaballapur: { lat: 13.4355, lng: 77.7315 },
  raichur: { lat: 16.2076, lng: 77.3463 },
  shivamogga: { lat: 13.9299, lng: 75.5681 },
  mangaluru: { lat: 12.9141, lng: 74.856 },
};

export function resolveTownCoords(village, district) {
  const key = `${village || ''}`.trim().toLowerCase();
  if (TOWN_COORDS[key]) return { ...TOWN_COORDS[key] };
  const dkey = `${district || ''}`.trim().toLowerCase();
  if (TOWN_COORDS[dkey]) {
    const base = TOWN_COORDS[dkey];
    return { lat: base.lat + 0.05, lng: base.lng + 0.05 };
  }
  // Deterministic small offset so different villages don't overlap exactly.
  const seed = (village || 'karnataka').split('').reduce((s, c) => s + c.charCodeAt(0), 0);
  return {
    lat: DEFAULT_CENTER.lat + ((seed % 9) - 4) * 0.04,
    lng: DEFAULT_CENTER.lng + ((seed % 7) - 3) * 0.04,
  };
}

export function townSuggestions() {
  return Object.keys(TOWN_COORDS)
    .filter((k) => !['bangalore', 'mysore', 'tumkur'].includes(k))
    .map((k) => k.charAt(0).toUpperCase() + k.slice(1));
}

export function isInDeliveryRadius(farmer, buyer, km) {
  if (!farmer) return false;
  const d = km != null ? km : haversineKm(farmer, buyer);
  if (d == null) return true;
  return d <= (farmer.deliveryRadiusKm ?? 25);
}
