import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPreBookingRecord } from './escrow.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function addDaysIso(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function defaultServerState() {
  const standingCrops = [
    {
      id: 'sc-1',
      farmerId: 'f-1',
      farmerUserId: 'u-farmer-1',
      farmName: 'Gowda Green Farms',
      cropKey: 'tomato',
      title: 'Heirloom Farm Tomatoes (Standing Lot)',
      category: 'vegetables',
      estimatedYieldKg: 600,
      reservedKg: 120,
      pricePerKg: 24,
      mandiPricePerKg: 32,
      expectedHarvestDate: addDaysIso(5),
      village: 'Devanahalli',
      district: 'Bengaluru Rural',
      status: 'ready_for_harvest',
    },
    {
      id: 'sc-2',
      farmerId: 'f-1',
      farmerUserId: 'u-farmer-1',
      farmName: 'Gowda Green Farms',
      cropKey: 'beans',
      title: 'Tender Green Beans (Week 1 Harvest)',
      category: 'vegetables',
      estimatedYieldKg: 320,
      reservedKg: 0,
      pricePerKg: 37,
      mandiPricePerKg: 45,
      expectedHarvestDate: addDaysIso(6),
      village: 'Devanahalli',
      district: 'Bengaluru Rural',
      status: 'ready_for_harvest',
    },
    {
      id: 'sc-3',
      farmerId: 'f-2',
      farmerUserId: 'u-farmer-2',
      farmName: 'Lakshmi Organics',
      cropKey: 'carrot',
      title: 'Organic Sweet Carrots (Week 2 Lot)',
      category: 'vegetables',
      estimatedYieldKg: 450,
      reservedKg: 80,
      pricePerKg: 29,
      mandiPricePerKg: 35,
      expectedHarvestDate: addDaysIso(11),
      village: 'Hoskote',
      district: 'Bengaluru Rural',
      status: 'growing',
    },
    {
      id: 'sc-4',
      farmerId: 'f-5',
      farmerUserId: 'u-farmer-5',
      farmName: 'Shetty Coconut Grove',
      cropKey: 'coconut',
      title: 'Tender Coconuts (Week 2 Batch)',
      category: 'fruits',
      estimatedYieldKg: 700,
      reservedKg: 0,
      pricePerKg: 25,
      mandiPricePerKg: 32,
      expectedHarvestDate: addDaysIso(13),
      village: 'Nelamangala',
      district: 'Bengaluru Rural',
      status: 'growing',
    },
    {
      id: 'sc-5',
      farmerId: 'f-3',
      farmerUserId: 'u-farmer-3',
      farmName: 'Patil Millet Collective',
      cropKey: 'ragi',
      title: 'Finger Millet / Ragi (Week 3 Lot)',
      category: 'grains',
      estimatedYieldKg: 1200,
      reservedKg: 0,
      pricePerKg: 32,
      mandiPricePerKg: 38,
      expectedHarvestDate: addDaysIso(18),
      village: 'Doddaballapur',
      district: 'Bengaluru Rural',
      status: 'growing',
    },
    {
      id: 'sc-6',
      farmerId: 'f-4',
      farmerUserId: 'u-farmer-4',
      farmName: 'Savitha Fresh Produce',
      cropKey: 'mango',
      title: 'Alphonso Orchard Harvest (Week 4 Lot)',
      category: 'fruits',
      estimatedYieldKg: 800,
      reservedKg: 0,
      pricePerKg: 76,
      mandiPricePerKg: 90,
      expectedHarvestDate: addDaysIso(25),
      village: 'Anekal',
      district: 'Bengaluru Urban',
      status: 'growing',
    },
  ];

  const pb1 = createPreBookingRecord({
    id: 'pb-1',
    bookingNo: 'PB-2001',
    standingCrop: standingCrops[0],
    buyerId: 'u-buyer-1',
    quantityKg: 120,
    otp: '4821',
  });

  return {
    standingCrops,
    preBookings: [pb1.preBooking],
    escrowMilestones: [...pb1.milestones],
    growthUpdates: [
      {
        id: 'gu-1',
        standingCropId: 'sc-3',
        farmerId: 'f-2',
        photoUrl: '/images/agritech-hero-cinematic.jpg',
        ripenessPct: 82,
        healthStatus: 'healthy',
        note: 'Uniform carrot foliage and deep orange root growth confirmed ahead of harvest.',
        daysToHarvest: 11,
        isSevenDayCheck: false,
        createdAt: new Date().toISOString(),
      },
    ],
    platformState: null,
  };
}

export function loadStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(STORE_PATH)) {
      const initial = defaultServerState();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...defaultServerState(), ...parsed };
  } catch {
    return defaultServerState();
  }
}

export function saveStore(store) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('[FarmLink Store] Failed to persist store:', err?.message);
  }
}
