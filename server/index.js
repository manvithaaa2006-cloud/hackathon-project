import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

import { getWeather, weatherText, weatherAdvice, sampleWeather } from './weather.js';
import { detectIntent, detectCrop, allMandi, allSchemes, allGuides, mandiFor } from './rag.js';
import { buildAnswer, polishWithLLM } from './answers.js';
import { geocodeAndWeather, lookupWebKnowledge } from './webKnowledge.js';
import { MANDI_META } from './data/knowledge.js';
import {
  createPreBookingRecord,
  daysUntilHarvest,
  fundFinal80Milestone,
  harvestWeekBucket,
  isSevenDayReminderDue,
  refundEscrowState,
  releaseEscrowWithOtp,
} from './escrow.js';
import { loadStore, saveStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8787;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

const KEY_INFO = {
  AI_API_KEY: process.env.AI_API_KEY || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  AI_BASE_URL: process.env.AI_BASE_URL || 'https://api.openai.com/v1',
  AI_MODEL: process.env.AI_MODEL || 'gpt-4o-mini',
  AI_PROVIDER: process.env.AI_PROVIDER || 'gemini',
};

/* ------------------------------------------------------------------ */
/* Health & config                                                     */
/* ------------------------------------------------------------------ */

app.get('/api/health', (_req, res) => {
  const hasGemini = !!(KEY_INFO.GEMINI_API_KEY || KEY_INFO.AI_API_KEY?.startsWith('AIza'));
  res.json({
    ok: true,
    service: 'FarmLink AI API',
    aiEnabled: !!(hasGemini || KEY_INFO.AI_API_KEY),
    aiProvider: hasGemini ? 'gemini' : KEY_INFO.AI_API_KEY ? KEY_INFO.AI_PROVIDER : 'web+rag',
    webSearchEnabled: true,
    weatherProvider: 'open-meteo',
    time: new Date().toISOString(),
  });
});

/* ------------------------------------------------------------------ */
/* Weather                                                             */
/* ------------------------------------------------------------------ */

app.get('/api/weather', async (req, res) => {
  const lat = req.query.lat ? Number(req.query.lat) : null;
  const lng = req.query.lng ? Number(req.query.lng) : null;
  const lang = ['en', 'kn', 'hi'].includes(req.query.lang) ? req.query.lang : 'en';
  const place = req.query.place || 'your area';

  const weather = await getWeather(lat, lng, place);
  const advice = weatherAdvice(weather, lang);

  res.json({
    ...weather,
    daily: weather.daily.map((d) => ({ ...d, codeText: weatherText(d.code, lang) })),
    current: { ...weather.current, codeText: weatherText(weather.current.code, lang) },
    advice,
  });
});

/* ------------------------------------------------------------------ */
/* Mandi prices                                                        */
/* ------------------------------------------------------------------ */

app.get('/api/mandi', (req, res) => {
  const lang = ['en', 'kn', 'hi'].includes(req.query.lang) ? req.query.lang : 'en';
  res.json({
    live: false,
    source: MANDI_META.source,
    note: MANDI_META.note[lang] || MANDI_META.note.en,
    prices: allMandi().map((p) => ({
      ...p,
      name: { en: p.en, kn: p.kn, hi: p.hi }[lang] || p.en,
    })),
  });
});

/* ------------------------------------------------------------------ */
/* Government schemes & guides                                         */
/* ------------------------------------------------------------------ */

app.get('/api/schemes', (req, res) => {
  const limit = Number(req.query.limit) || 10;
  res.json({
    schemes: allSchemes()
      .slice(0, limit)
      .map((s) => ({
        id: s.id,
        name: s.name,
        ministry: s.ministry,
        eligibility: s.eligibility,
        benefits: s.benefits,
        documents: s.documents,
        source: s.source,
        link: s.link,
      })),
  });
});

app.get('/api/guides', (_req, res) => {
  res.json({
    guides: allGuides().map((g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      content: g.content,
      source: g.source,
    })),
  });
});

/* ------------------------------------------------------------------ */
/* Voice crop-listing parser                                           */
/* ------------------------------------------------------------------ */

const KN_DIGITS = { '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4', '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9' };
const HI_DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };

function normalizeDigits(text = '') {
  return text
    .split('')
    .map((ch) => KN_DIGITS[ch] ?? HI_DIGITS[ch] ?? ch)
    .join('');
}

const WEIGHT_RE = /(kg|kgs|kilo|kilos|kilogram|kilograms|ಕೆ\.?\s?ಜಿ|ಕಿಲೋ|किग्रा|किलो)/i;
const MONEY_RE = /(rs|rs\.|inr|rupee|rupees|price|rate|ರೂ|ರೂಪಾಯಿ|रुपये|रुपए|₹)/i;

export function parseListingText(rawText = '') {
  const text = normalizeDigits(String(rawText));
  const lower = text.toLowerCase();

  const cropKey = detectCrop(text);

  // Numbers with a little context so we can tell quantity from price.
  const numbers = [];
  const re = /\d+(?:\.\d+)?/g;
  let match;
  while ((match = re.exec(lower)) !== null) {
    const value = Number(match[0]);
    const before = lower.slice(Math.max(0, match.index - 14), match.index);
    const after = lower.slice(match.index + match[0].length, match.index + match[0].length + 14);
    numbers.push({
      value,
      before,
      after,
      afterWeight: WEIGHT_RE.test(after),
      afterMoney: MONEY_RE.test(after),
      beforeWeight: WEIGHT_RE.test(before),
      beforeMoney: MONEY_RE.test(before),
    });
  }

  let quantityKg = null;
  let pricePerKg = null;

  const weightIdx = numbers.findIndex((n) => n.afterWeight || n.beforeWeight);
  const moneyIdx = numbers.findIndex((n) => n.afterMoney || n.beforeMoney);

  if (weightIdx >= 0) quantityKg = numbers[weightIdx].value;
  if (moneyIdx >= 0) pricePerKg = numbers[moneyIdx].value;

  // Fill in whichever value is still missing from the remaining numbers.
  const used = new Set([weightIdx, moneyIdx].filter((i) => i >= 0));
  const leftovers = numbers.map((n, i) => ({ ...n, i })).filter((n) => !used.has(n.i));

  if (quantityKg == null && leftovers.length) {
    // Quantity is the smaller, non-currency-looking number.
    const pick = leftovers.filter((n) => !n.afterMoney).sort((a, b) => a.value - b.value)[0] || leftovers[0];
    quantityKg = pick.value;
    used.add(pick.i);
  }
  if (pricePerKg == null) {
    const rest = numbers.filter((n, i) => !used.has(i) && n !== null);
    if (rest.length) pricePerKg = rest[rest.length - 1].value;
  }

  // Sanity: if quantity looks like a price and no unit word was said, swap.
  if (quantityKg != null && pricePerKg == null) {
    pricePerKg = quantityKg;
    quantityKg = null;
  }

  return {
    cropKey,
    quantityKg: quantityKg != null && quantityKg > 0 ? quantityKg : null,
    pricePerKg: pricePerKg != null && pricePerKg > 0 ? pricePerKg : null,
    matched: !!(cropKey || quantityKg || pricePerKg),
    rawText: String(rawText),
  };
}

app.post('/api/parse-listing', (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ error: 'text is required' });
  res.json(parseListingText(text));
});

app.post('/api/parse-order', (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ error: 'text is required' });
  res.json(parseListingText(text));
});

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

app.post('/api/assistant', async (req, res) => {
  const { question = '', lang = 'en', location = {}, farmPrices = [], history = [], geminiKey = '' } = req.body || {};

  if (!question.trim()) {
    return res.status(400).json({ error: 'question is required' });
  }

  const safeLang = ['en', 'kn', 'hi'].includes(lang) ? lang : 'en';
  const { intent, confidence } = detectIntent(question);
  let place = location.place || location.district || location.village || 'Bengaluru Rural';

  let weather = null;
  if (intent === 'weather') {
    const gw = await geocodeAndWeather(question, location, safeLang);
    weather = gw.weather;
    place = gw.place || place;
  }

  const built = buildAnswer({
    question,
    lang: safeLang,
    intent,
    weather,
    place,
    farmPrices,
  });

  let answer = built.answer;
  let sources = built.sources || [];
  let provider = 'rules';
  let live = built.intent === 'weather' ? !!weather?.live : false;

  const runtimeKeys = geminiKey?.trim()
    ? { ...KEY_INFO, GEMINI_API_KEY: geminiKey.trim(), AI_PROVIDER: 'gemini' }
    : KEY_INFO;

  // 1) Try Google Gemini / OpenAI if configured via .env or Assistant UI
  const llm = await polishWithLLM({
    question,
    lang: safeLang,
    baseAnswer: built.answer,
    matched: !!built.matched,
    sources,
    history,
    keys: runtimeKeys,
  });

  if (llm) {
    answer = llm.text;
    provider = llm.provider;
    live = true;
    if (llm.webSources?.length) {
      sources = [...sources, ...llm.webSources];
    }
  } else if (!built.matched) {
    // 2) No LLM key configured -> query live Wikipedia & DuckDuckGo knowledge directly
    const webHit = await lookupWebKnowledge(question, safeLang);
    if (webHit?.answer) {
      answer = webHit.answer;
      sources = [...sources, ...(webHit.sources || [])];
      provider = webHit.provider || 'web';
      live = true;
    }
  }

  res.json({
    answer,
    intent: built.intent || intent,
    confidence,
    inScope: true,
    provider,
    live,
    sources,
    data: weather
      ? { current: weather.current, daily: weather.daily, live: weather.live, source: weather.source }
      : null,
    historyEcho: Array.isArray(history) ? history.length : 0,
  });
});

/** Sample weather for the dashboard when the browser has no coordinates. */
app.get('/api/weather/sample', (_req, res) => res.json(sampleWeather('Karnataka')));

/* ------------------------------------------------------------------ */
/* Persistent Store, 20/80 Escrow & Smart Harvest Calendar API         */
/* ------------------------------------------------------------------ */

const store = loadStore();

app.get('/api/state', (_req, res) => {
  res.json({ platformState: store.platformState });
});

app.put('/api/state', (req, res) => {
  const { platformState } = req.body || {};
  if (!platformState || typeof platformState !== 'object') {
    return res.status(400).json({ error: 'invalid_state' });
  }
  store.platformState = platformState;
  saveStore(store);
  res.json({ ok: true, savedAt: new Date().toISOString() });
});

app.get('/api/schema', (_req, res) => {
  try {
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    res.json({ tables: ['users', 'standing_crops', 'pre_bookings', 'escrow_milestones', 'growth_updates'], sql });
  } catch (err) {
    res.status(500).json({ error: 'schema_read_failed', message: String(err) });
  }
});

app.get('/api/standing-crops', (req, res) => {
  const week = req.query.week ? Number(req.query.week) : null;
  const rows = store.standingCrops
    .map((sc) => ({
      ...sc,
      availableKg: Math.max(0, sc.estimatedYieldKg - sc.reservedKg),
      daysToHarvest: daysUntilHarvest(sc.expectedHarvestDate),
      weekBucket: harvestWeekBucket(sc.expectedHarvestDate),
      growthUpdates: store.growthUpdates.filter((g) => g.standingCropId === sc.id),
      sevenDayReminderDue: isSevenDayReminderDue(sc, store.growthUpdates),
    }))
    .filter((sc) => (!week || Number.isNaN(week) ? true : sc.weekBucket === week));
  res.json({ standingCrops: rows });
});

app.post('/api/standing-crops', (req, res) => {
  const body = req.body || {};
  if (!body.title || !body.expectedHarvestDate || !body.pricePerKg || !body.estimatedYieldKg) {
    return res.status(400).json({ error: 'missing_required_fields' });
  }
  const created = {
    id: `sc-${Date.now().toString(36)}`,
    farmerId: body.farmerId || 'f-1',
    farmerUserId: body.farmerUserId || 'u-farmer-1',
    farmName: body.farmName || 'Gowda Green Farms',
    cropKey: body.cropKey || 'tomato',
    title: String(body.title).trim(),
    category: body.category || 'vegetables',
    estimatedYieldKg: Number(body.estimatedYieldKg),
    reservedKg: 0,
    pricePerKg: Number(body.pricePerKg),
    mandiPricePerKg: body.mandiPricePerKg ? Number(body.mandiPricePerKg) : null,
    expectedHarvestDate: String(body.expectedHarvestDate).slice(0, 10),
    village: body.village || 'Devanahalli',
    district: body.district || 'Bengaluru Rural',
    status: 'growing',
  };
  store.standingCrops.push(created);
  saveStore(store);
  res.status(201).json({ standingCrop: created });
});

app.get('/api/prebookings', (req, res) => {
  const { buyerId, farmerId } = req.query;
  const rows = store.preBookings
    .filter((pb) => (!buyerId || pb.buyerId === buyerId) && (!farmerId || pb.farmerId === farmerId))
    .map((pb) => ({
      ...pb,
      standingCrop: store.standingCrops.find((sc) => sc.id === pb.standingCropId) || null,
      milestones: store.escrowMilestones.filter((m) => m.preBookingId === pb.id),
      growthUpdates: store.growthUpdates.filter((g) => g.standingCropId === pb.standingCropId),
    }));
  res.json({ preBookings: rows });
});

app.post('/api/prebookings', (req, res) => {
  const { standingCropId, buyerId = 'u-buyer-1', quantityKg } = req.body || {};
  const sc = store.standingCrops.find((c) => c.id === standingCropId);
  if (!sc) return res.status(404).json({ error: 'STANDING_CROP_NOT_FOUND' });
  const qty = Number(quantityKg);
  const avail = Math.max(0, sc.estimatedYieldKg - sc.reservedKg);
  if (!qty || qty <= 0 || qty > avail) return res.status(400).json({ error: 'INSUFFICIENT_YIELD' });

  const id = `pb-${Date.now().toString(36)}`;
  const bookingNo = `PB-${2000 + store.preBookings.length + 1}`;
  const { preBooking, milestones } = createPreBookingRecord({
    id,
    bookingNo,
    standingCrop: sc,
    buyerId,
    quantityKg: qty,
  });
  sc.reservedKg += qty;
  store.preBookings.push(preBooking);
  store.escrowMilestones.push(...milestones);
  saveStore(store);
  res.status(201).json({ preBooking, milestones });
});

app.post('/api/prebookings/:id/fund-final', (req, res) => {
  const idx = store.preBookings.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'BOOKING_NOT_FOUND' });
  const pb = store.preBookings[idx];
  const ms = store.escrowMilestones.filter((m) => m.preBookingId === pb.id);
  const result = fundFinal80Milestone(pb, ms);
  if (!result.ok) return res.status(400).json({ error: result.error });
  store.preBookings[idx] = result.preBooking;
  store.escrowMilestones = store.escrowMilestones
    .filter((m) => m.preBookingId !== pb.id)
    .concat(result.milestones);
  saveStore(store);
  res.json({ preBooking: result.preBooking, milestones: result.milestones });
});

app.post('/api/prebookings/:id/release-otp', (req, res) => {
  const idx = store.preBookings.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'BOOKING_NOT_FOUND' });
  const pb = store.preBookings[idx];
  const ms = store.escrowMilestones.filter((m) => m.preBookingId === pb.id);
  const result = releaseEscrowWithOtp(pb, ms, req.body?.otp);
  if (!result.ok) return res.status(400).json({ error: result.error });
  store.preBookings[idx] = result.preBooking;
  store.escrowMilestones = store.escrowMilestones
    .filter((m) => m.preBookingId !== pb.id)
    .concat(result.milestones);
  saveStore(store);
  res.json({ preBooking: result.preBooking, milestones: result.milestones, split: result.split });
});

app.post('/api/prebookings/:id/refund', (req, res) => {
  const idx = store.preBookings.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'BOOKING_NOT_FOUND' });
  const pb = store.preBookings[idx];
  const ms = store.escrowMilestones.filter((m) => m.preBookingId === pb.id);
  const result = refundEscrowState(pb, ms);
  if (!result.ok) return res.status(400).json({ error: result.error });
  store.preBookings[idx] = result.preBooking;
  store.escrowMilestones = store.escrowMilestones
    .filter((m) => m.preBookingId !== pb.id)
    .concat(result.milestones);
  saveStore(store);
  res.json({ preBooking: result.preBooking, milestones: result.milestones });
});

app.get('/api/growth-updates', (req, res) => {
  const { standingCropId } = req.query;
  const rows = standingCropId
    ? store.growthUpdates.filter((g) => g.standingCropId === standingCropId)
    : store.growthUpdates;
  res.json({ growthUpdates: rows });
});

app.post('/api/growth-updates', (req, res) => {
  const { standingCropId, farmerId = 'f-1', photoUrl, ripenessPct = 80, note = '' } = req.body || {};
  const sc = store.standingCrops.find((c) => c.id === standingCropId);
  if (!sc) return res.status(404).json({ error: 'STANDING_CROP_NOT_FOUND' });
  const days = daysUntilHarvest(sc.expectedHarvestDate);
  const update = {
    id: `gu-${Date.now().toString(36)}`,
    standingCropId,
    farmerId,
    photoUrl: photoUrl || '/images/agritech-hero-cinematic.jpg',
    ripenessPct: Number(ripenessPct),
    healthStatus: 'healthy',
    note: String(note || 'Crop ripening on schedule for harvest.'),
    daysToHarvest: days,
    isSevenDayCheck: days <= 7,
    createdAt: new Date().toISOString(),
  };
  store.growthUpdates.push(update);
  saveStore(store);
  res.status(201).json({ growthUpdate: update });
});

app.get('/api/reminders/pre-harvest', (req, res) => {
  const { farmerId } = req.query;
  const due = store.standingCrops
    .filter((sc) => (!farmerId || sc.farmerId === farmerId) && isSevenDayReminderDue(sc, store.growthUpdates))
    .map((sc) => ({
      standingCropId: sc.id,
      title: sc.title,
      expectedHarvestDate: sc.expectedHarvestDate,
      daysToHarvest: daysUntilHarvest(sc.expectedHarvestDate),
      message: '7-day pre-harvest reminder: upload a mid-growth ripening photo for pre-booking buyers.',
    }));
  res.json({ reminders: due });
});

/* ------------------------------------------------------------------ */
/* Serve the built frontend in production                              */
/* ------------------------------------------------------------------ */

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error('[FarmLink AI API] error:', err);
  res.status(500).json({ error: 'internal_error', message: String(err?.message || err) });
});

app.listen(PORT, () => {
  console.log(`\n  FarmLink AI API running on http://localhost:${PORT}`);
  console.log(`  AI provider: ${KEY_INFO.AI_API_KEY ? KEY_INFO.AI_MODEL : 'disabled (rule-based + RAG fallback)'}`);
  console.log(`  Weather: Open-Meteo (no key required)\n`);
});
