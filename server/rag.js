import { FARMING_GUIDES, GOVERNMENT_SCHEMES, MANDI_PRICES } from './data/knowledge.js';

/* ------------------------------------------------------------------ */
/* Text helpers                                                       */
/* ------------------------------------------------------------------ */

export function normalize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s.]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'be', 'to', 'of', 'for', 'in', 'on', 'at', 'and', 'or',
  'what', 'when', 'how', 'why', 'which', 'can', 'should', 'do', 'does', 'i', 'my', 'me', 'you',
  'please', 'tell', 'about', 'give', 'there', 'it', 'this', 'that', 'with', 'from', 'will',
]);

export function tokens(text) {
  return normalize(text)
    .split(' ')
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

function toDoc(item, type) {
  const haystack = [
    ...Object.values(item.title || {}),
    ...Object.values(item.name || {}),
    ...Object.values(item.content || {}),
    ...Object.values(item.benefits || {}),
    ...Object.values(item.eligibility || {}),
    item.category || '',
    ...(item.crops || []),
    ...(item.tags || []),
  ]
    .join(' ')
    .toLowerCase();
  return { item, type, haystack };
}

/* ------------------------------------------------------------------ */
/* Intent detection (English + Kannada + Hindi keywords)              */
/* ------------------------------------------------------------------ */

const WEATHER_WORDS = [
  'rain', 'rains', 'raining', 'rainy', 'weather', 'temperature', 'temp', 'humidity', 'wind',
  'forecast', 'climate', 'hot', 'cold', 'sunny', 'cloud', 'storm', 'spray',
  'mausam', 'barish', 'barsat', 'garmi', 'thand',
  'मौसम', 'बारिश', 'बरसात', 'तापमान', 'गर्मी', 'ठंड', 'हवा', 'नमी',
  'ಮಳೆ', 'ಹವಾಮಾನ', 'ತಾಪಮಾನ', 'ಬಿಸಿಲು', 'ಗಾಳಿ', 'ಮೋಡ', 'ಸಿಂಪರಣೆ', 'ಸಿಂಪಡಿಸ',
];

const MANDI_WORDS = [
  'price', 'prices', 'rate', 'rates', 'mandi', 'market', 'cost', 'selling', 'sell', 'apmc',
  'bel', 'bhav', 'daam', 'kimat',
  'भाव', 'मंडी', 'कीमत', 'दाम', 'रेट', 'बाजार',
  'ಬೆಲೆ', 'ಮಂಡಿ', 'ದರ', 'ಮಾರುಕಟ್ಟೆ', 'ಸಗಟು',
];

const SCHEME_WORDS = [
  'scheme', 'schemes', 'yojana', 'yojna', 'subsidy', 'government', 'govt', 'sarkari', 'loan',
  'credit', 'pension', 'insurance', 'benefit', 'apply', 'eligibility', 'kcc',
  'योजना', 'सरकारी', 'सब्सिडी', 'ऋण', 'लोन', 'पेंशन', 'बीमा', 'सहायता',
  'ಯೋಜನೆ', 'ಸರ್ಕಾರಿ', 'ಸಬ್ಸಿಡಿ', 'ಸಾಲ', 'ಪಿಂಚಣಿ', 'ವಿಮೆ', 'ಸಹಾಯ', 'ಅನುದಾನ',
];

const GUIDANCE_WORDS = [
  'pest', 'disease', 'insect', 'bug', 'worm', 'fertilizer', 'fertiliser', 'manure', 'seed',
  'grow', 'growing', 'cultivation', 'cultivate', 'irrigation', 'water', 'harvest', 'soil',
  'yield', 'plant', 'crop', 'crops', 'care', 'control', 'organic', 'neem', 'storage', 'grading',
  'escrow', 'otp', 'calendar', 'verify', 'verification', 'officer', 'seal', 'qr', 'farmlink', 'portal',
  'khad', 'beej', 'pani', 'fasal', 'keet', 'rog',
  'कीट', 'रोग', 'खाद', 'बीज', 'पानी', 'फसल', 'सिंचाई', 'मिट्टी', 'उपज', 'देखभाल', 'एस्क्रो',
  'ಕೀಟ', 'ರೋಗ', 'ಗೊಬ್ಬರ', 'ಬೀಜ', 'ನೀರು', 'ಬೆಳೆ', 'ನೀರಾವರಿ', 'ಮಣ್ಣು', 'ಇಳುವರಿ', 'ಆರೈಕೆ', 'ಕೊಯ್ಲು', 'ಎಸ್ಕ್ರೋ',
];

function hits(text, words) {
  return words.filter((w) => text.includes(w)).length;
}

export function detectIntent(question) {
  const q = normalize(question);
  const scores = {
    weather: hits(q, WEATHER_WORDS),
    mandi: hits(q, MANDI_WORDS),
    scheme: hits(q, SCHEME_WORDS),
    guidance: hits(q, GUIDANCE_WORDS),
  };

  // "spray" alone is ambiguous: only treat as weather when conditions are asked.
  if (scores.weather === 1 && /spray|ಸಿಂಪಡಿಸ|स्प्रे|छिड़क/.test(q)) {
    const w = hits(q, ['rain', 'wind', 'weather', 'मौसम', 'मಳೆ', 'ಮಳೆ', 'हवा', 'गಾಳಿ']);
    if (w === 0) scores.weather = 0;
  }

  const order = ['weather', 'mandi', 'scheme', 'guidance'];
  let best = 'unknown';
  let bestScore = 0;
  order.forEach((k) => {
    if (scores[k] > bestScore) {
      bestScore = scores[k];
      best = k;
    }
  });

  return { intent: best, scores, confidence: bestScore };
}

/* ------------------------------------------------------------------ */
/* Crop detection                                                     */
/* ------------------------------------------------------------------ */

const CROP_ALIASES = [
  { key: 'tomato', words: ['tomato', 'tomatoes', 'टमाटर', 'ಟೊಮೇಟೊ'] },
  { key: 'potato', words: ['potato', 'potatoes', 'आलू', 'ಆಲೂಗಡ್ಡೆ'] },
  { key: 'onion', words: ['onion', 'onions', 'प्याज', 'ಈರುಳ್ಳಿ'] },
  { key: 'carrot', words: ['carrot', 'गाजर', 'ಕ್ಯಾರೆಟ್'] },
  { key: 'beans', words: ['beans', 'सेम', 'ಹುರುಳಿಕಾಯಿ'] },
  { key: 'chilli', words: ['chilli', 'chili', 'मिर्च', 'ಮೆಣಸು'] },
  { key: 'brinjal', words: ['brinjal', 'eggplant', 'बैंगन', 'ಬದನೆ'] },
  { key: 'banana', words: ['banana', 'केला', 'ಬಾಳೆ'] },
  { key: 'mango', words: ['mango', 'mangoes', 'आम', 'ಮಾವು'] },
  { key: 'papaya', words: ['papaya', 'पपीता', 'ಪಪ್ಪಾಯಿ'] },
  { key: 'grapes', words: ['grape', 'grapes', 'अंगूर', 'ದ್ರಾಕ್ಷಿ'] },
  { key: 'coconut', words: ['coconut', 'नारियल', 'ತೆಂಗಿನ'] },
  { key: 'ragi', words: ['ragi', 'millet', 'रागी', 'ರಾಗಿ', 'ಸಿರಿಧಾನ್ಯ'] },
  { key: 'paddy', words: ['paddy', 'rice', 'धान', 'चावल', 'ಭತ್ತ', 'ಅಕ್ಕಿ'] },
  { key: 'maize', words: ['maize', 'corn', 'मक्का', 'ಮೆಕ್ಕೆಜೋಳ'] },
  { key: 'groundnut', words: ['groundnut', 'peanut', 'मूंगफली', 'ಶೇಂಗಾ'] },
  { key: 'turmeric', words: ['turmeric', 'हल्दी', 'ಅರಿಶಿನ'] },
  { key: 'ginger', words: ['ginger', 'अदरक', 'ಶುಂಠಿ'] },
  { key: 'coriander', words: ['coriander', 'धनिया', 'ಕೊತ್ತಂಬರಿ'] },
  { key: 'marigold', words: ['marigold', 'गेंदा', 'ಚೆಂಡುಹೂವು'] },
];

export function detectCrop(question) {
  const q = normalize(question);
  for (const crop of CROP_ALIASES) {
    if (crop.words.some((w) => q.includes(normalize(w)))) return crop.key;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Retrieval                                                          */
/* ------------------------------------------------------------------ */

const DOCS = [
  ...FARMING_GUIDES.map((g) => toDoc(g, 'guide')),
  ...GOVERNMENT_SCHEMES.map((s) => toDoc(s, 'scheme')),
];

/**
 * Simple TF-style keyword retrieval with crop/category boosting.
 * Deterministic and offline — good enough for a curated knowledge base.
 */
export function retrieve(question, { type = null, cropKey = null, topK = 3 } = {}) {
  const qTokens = tokens(question);
  if (!qTokens.length) return [];
  const qSet = new Set(qTokens);

  const scored = DOCS.filter((d) => !type || d.type === type).map((doc) => {
    let score = 0;
    const words = doc.haystack.split(' ');
    const wordSet = new Set(words);
    qTokens.forEach((t) => {
      if (wordSet.has(t)) score += 2;
      else if (words.some((w) => w.startsWith(t) && t.length > 3)) score += 1;
    });
    if (cropKey && (doc.item.crops || []).includes(cropKey)) score += 4;
    if (doc.type === 'scheme' && (doc.item.tags || []).some((t) => qSet.has(t))) score += 2;
    return { ...doc, score };
  });

  return scored
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export function mandiFor(cropKey) {
  return MANDI_PRICES.find((m) => m.key === cropKey) || null;
}

export function allMandi() {
  return MANDI_PRICES;
}

export function allSchemes() {
  return GOVERNMENT_SCHEMES;
}

export function allGuides() {
  return FARMING_GUIDES;
}
