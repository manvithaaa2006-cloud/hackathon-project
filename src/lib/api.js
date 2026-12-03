import { CROP_LIBRARY, cropMeta } from '../data/seed.js';

/**
 * Thin client for the FarmLink AI backend (server/index.js, proxied at /api).
 *
 * Every call has an offline fallback so the demo keeps working even if the
 * API process is not running — the UI clearly labels fallback data as sample.
 */

const TIMEOUT_MS = 16000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* Weather                                                            */
/* ------------------------------------------------------------------ */

function sampleWeatherClient(place = 'your area') {
  const codes = [2, 61, 3, 1, 2, 80, 1];
  const rain = [20, 70, 40, 15, 25, 55, 10];
  const today = new Date();
  const daily = codes.map((code, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    return {
      date: d.toISOString().slice(0, 10),
      code,
      max: 30 - (i % 2),
      min: 19 + (i % 2),
      rainChance: rain[i],
      codeText: code === 61 ? 'Rain' : code === 80 ? 'Rain showers' : code === 3 ? 'Overcast' : code === 1 ? 'Mainly clear' : 'Partly cloudy',
    };
  });
  return {
    live: false,
    place,
    current: {
      temperature: 28.4,
      humidity: 62,
      windSpeed: 9.5,
      precipitation: 0,
      code: 2,
      codeText: 'Partly cloudy',
      rainChanceToday: rain[0],
      rainChanceTomorrow: rain[1],
    },
    daily,
    advice: { sprayOk: true, tips: [] },
    source: 'Sample data (API offline)',
  };
}

export async function fetchWeather({ lat, lng, lang = 'en', place = '' } = {}) {
  const qs = new URLSearchParams();
  if (lat != null) qs.set('lat', lat);
  if (lng != null) qs.set('lng', lng);
  qs.set('lang', lang);
  if (place) qs.set('place', place);
  try {
    return await request(`/api/weather?${qs.toString()}`);
  } catch {
    return sampleWeatherClient(place || 'Karnataka');
  }
}

/* ------------------------------------------------------------------ */
/* Mandi                                                              */
/* ------------------------------------------------------------------ */

function sampleMandi(lang = 'en') {
  return {
    live: false,
    source: 'AGMARKNET (sample values — API offline)',
    note:
      lang === 'kn'
        ? 'ಇವು ಮಾದರಿ ಉಲ್ಲೇಖ ಬೆಲೆಗಳು. ಮಾರಾಟಕ್ಕೆ ಮೊದಲು ಸ್ಥಳೀಯ ಎಪಿಎಂಸಿ ಬೆಲೆ ಖಚಿತಪಡಿಸಿ.'
        : lang === 'hi'
          ? 'ये नमूना संदर्भ भाव हैं। बेचने से पहले स्थानीय APMC से पुष्टि करें।'
          : 'These are sample reference prices. Confirm with your local APMC before selling.',
    prices: CROP_LIBRARY.map((c) => ({
      key: c.key,
      name: c[lang === 'kn' ? 'kn' : lang === 'hi' ? 'hi' : 'en'],
      en: c.en,
      kn: c.kn,
      hi: c.hi,
      unit: c.unit,
      min: Math.round(c.mandi * 0.75),
      max: Math.round(c.mandi * 1.15),
      modal: c.mandi,
      market: 'Yeshwanthpur APMC, Bengaluru',
    })),
  };
}

export async function fetchMandi(lang = 'en') {
  try {
    return await request(`/api/mandi?lang=${lang}`);
  } catch {
    return sampleMandi(lang);
  }
}

/* ------------------------------------------------------------------ */
/* Schemes & guides                                                   */
/* ------------------------------------------------------------------ */

const FALLBACK_SCHEMES = {
  schemes: [
    {
      id: 'pm-kisan',
      name: { en: 'PM-KISAN', kn: 'ಪಿಎಂ-ಕಿಸಾನ್', hi: 'पीएम-किसान' },
      ministry: 'Ministry of Agriculture & Farmers Welfare',
      benefits: {
        en: '₹6,000 per year in three instalments of ₹2,000 directly to your bank account.',
        kn: 'ವರ್ಷಕ್ಕೆ ₹6,000, ತಲಾ ₹2,000 ರಂತೆ ಮೂರು ಕಂತುಗಳಲ್ಲಿ ನೇರ ಬ್ಯಾಂಕ್ ಜಮಾ.',
        hi: 'प्रति वर्ष ₹6,000, ₹2,000 की तीन किस्तों में सीधे बैंक खाते में।',
      },
      eligibility: {
        en: 'All landholding farmer families with cultivable land.',
        kn: 'ಸಾಗುವಳಿ ಭೂಮಿ ಹೊಂದಿರುವ ಎಲ್ಲಾ ರೈತ ಕುಟುಂಬಗಳಿಗೆ.',
        hi: 'खेती योग्य भूमि वाले सभी किसान परिवार।',
      },
      source: 'pmkisan.gov.in',
      link: 'https://pmkisan.gov.in/',
    },
  ],
};

export async function fetchSchemes(limit = 10) {
  try {
    return await request(`/api/schemes?limit=${limit}`);
  } catch {
    return FALLBACK_SCHEMES;
  }
}

/* ------------------------------------------------------------------ */
/* Assistant                                                          */
/* ------------------------------------------------------------------ */

const FALLBACK_COPY = {
  en: {
    fallback:
      'I could not reach my knowledge service right now. Please ask me about weather, government schemes, mandi prices or crop care, or contact your local Raitha Samparka Kendra.',
    mandi: (name, modal) =>
      `${name} reference mandi price is about ₹${modal} per kg (sample value). FarmLink listings are usually 10–25% below this — check the marketplace for nearby farmers.`,
    which: 'Which crop would you like the price for? For example, “What is the mandi price of tomato?”',
  },
  kn: {
    fallback:
      'ಸದ್ಯ ನನ್ನ ಮಾಹಿತಿ ಸೇವೆ ಸಿಗುತ್ತಿಲ್ಲ. ಹವಾಮಾನ, ಸರ್ಕಾರಿ ಯೋಜನೆ, ಮಂಡಿ ಬೆಲೆ ಅಥವಾ ಬೆಳೆ ಆರೈಕೆ ಬಗ್ಗೆ ಕೇಳಿ, ಅಥವಾ ಸ್ಥಳೀಯ ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರ ಸಂಪರ್ಕಿಸಿ.',
    mandi: (name, modal) =>
      `${name} ನ ಉಲ್ಲೇಖ ಮಂಡಿ ಬೆಲೆ ಪ್ರತಿ ಕೆ.ಜಿ ಸುಮಾರು ₹${modal} (ಮಾದರಿ ಮೌಲ್ಯ). ಫಾರ್ಮ್‌ಲಿಂಕ್‌ನಲ್ಲಿ ಸಾಮಾನ್ಯವಾಗಿ 10–25% ಕಡಿಮೆ — ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಹತ್ತಿರದ ರೈತರನ್ನು ನೋಡಿ.`,
    which: 'ಯಾವ ಬೆಳೆಯ ಬೆಲೆ ಬೇಕು? ಉದಾಹರಣೆಗೆ, “ಟೊಮೇಟೊ ಮಂಡಿ ಬೆಲೆ ಎಷ್ಟು?”',
  },
  hi: {
    fallback:
      'मेरी जानकारी सेवा अभी उपलब्ध नहीं है। मौसम, सरकारी योजना, मंडी भाव या फसल देखभाल के बारे में पूछें, या स्थानीय रैथा संपर्क केंद्र से संपर्क करें।',
    mandi: (name, modal) =>
      `${name} का संदर्भ मंडी भाव लगभग ₹${modal} प्रति किग्रा (नमूना मान)। फार्मलिंक पर आमतौर पर 10–25% कम — मार्केटप्लेस में पास के किसान देखें।`,
    which: 'किस फसल का भाव चाहिए? जैसे पूछें, “टमाटर का मंडी भाव क्या है?”',
  },
};

function clientFallbackAnswer(question, lang) {
  const copy = FALLBACK_COPY[lang] || FALLBACK_COPY.en;
  const q = question.toLowerCase();
  const cropName = (c) => c[lang === 'kn' ? 'kn' : lang === 'hi' ? 'hi' : 'en'];

  const hit = CROP_LIBRARY.find(
    (c) => q.includes(c.en.toLowerCase()) || q.includes(c.kn) || q.includes(c.hi) || q.includes(c.key)
  );
  if (hit) {
    return {
      answer: copy.mandi(cropName(hit), hit.mandi),
      intent: 'mandi',
      inScope: true,
      provider: 'local',
      live: false,
      sources: [{ label: `${cropName(hit)} Reference Data`, type: 'mandi' }],
      data: null,
    };
  }

  if (/weather|rain|temp|forecast|ಮಳೆ|ಹವಾಮಾನ|मौसम|बारिश/.test(q)) {
    const w = sampleWeatherClient('Karnataka');
    return {
      answer:
        lang === 'kn'
          ? `ಪ್ರಸ್ತುತ ಕರ್ನಾಟಕದ ಹವಾಮಾನ: ${w.current.temperature}°C, ಆರ್ದ್ರತೆ ${w.current.humidity}%, ಮಳೆಯ ಸಾಧ್ಯತೆ ${w.current.rainChanceToday}%. ಬೆಳಗ್ಗೆ ಅಥವಾ ಸಂಜೆ ಸಿಂಪಡಿಸಲು ಸೂಕ್ತ.`
          : lang === 'hi'
            ? `कर्नाटक का अनुमानित मौसम: ${w.current.temperature}°C, नमी ${w.current.humidity}%, बारिश की संभावना ${w.current.rainChanceToday}%। सुबह या शाम छिड़काव के लिए उपयुक्त।`
            : `Regional weather summary: ${w.current.temperature}°C, ${w.current.humidity}% humidity, and ${w.current.rainChanceToday}% chance of rain today. Early morning or evening is best for spraying.`,
      intent: 'weather',
      inScope: true,
      provider: 'local',
      live: false,
      sources: [{ label: 'FarmLink Regional Weather', type: 'weather' }],
      data: w,
    };
  }

  if (/scheme|yojana|kisan|subsidy|loan|insurance|ಯೋಜನೆ|ಸಬ್ಸಿಡಿ|ವಿಮೆ|योजना|सब्सिडी|बीमा/.test(q)) {
    const s = FALLBACK_SCHEMES.schemes[0];
    return {
      answer: `${s.name[lang] || s.name.en}: ${s.benefits[lang] || s.benefits.en} (${s.eligibility[lang] || s.eligibility.en})`,
      intent: 'scheme',
      inScope: true,
      provider: 'local',
      live: false,
      sources: [{ label: s.name[lang] || s.name.en, detail: s.source, link: s.link, type: 'scheme' }],
      data: null,
    };
  }

  if (/escrow|20\/80|otp|calendar|verify|officer|seal|qr|ಎಸ್ಕ್ರೋ|कैलेंडर|एस्क्रो/.test(q)) {
    return {
      answer:
        lang === 'kn'
          ? 'ಫಾರ್ಮ್‌ಲಿಂಕ್ 20/80 ಎಸ್ಕ್ರೋ ವ್ಯವಸ್ಥೆಯಲ್ಲಿ ಖರೀದಿದಾರರು 20% ಮುಂಗಡ ಇರಿಸಿ ಕೊಯ್ಲು ಬುಕ್ ಮಾಡುತ್ತಾರೆ. ಕ್ಷೇತ್ರ ಅಧಿಕಾರಿಗಳ QR ಸೀಲ್ ಮತ್ತು ಗ್ರಾಹಕರ 4-ಅಂಕಿಯ OTP ಪರಿಶೀಲನೆಯ ನಂತರ ಉಳಿದ 80% ರೈತರಿಗೆ (97.5% ನಿವ್ವಳ) ಬಿಡುಗಡೆಯಾಗುತ್ತದೆ.'
          : lang === 'hi'
            ? 'फार्मलिंक 20/80 एस्क्रो में खरीदार 20% एडवांस से फसल बुक करते हैं। फील्ड ऑफिसर की QR सील और ग्राहक के 4-अंकीय OTP सत्यापन के बाद शेष 80% किसान को (97.5% नेट) मिलता है।'
            : 'Under FarmLink 20/80 Escrow, buyers reserve harvests on the Harvest Calendar with 20% advance. After field officer verification, QR sealing, and 4-digit customer OTP confirmation, the remaining 80% releases to the farmer (97.5% net).',
      intent: 'guidance',
      inScope: true,
      provider: 'local',
      live: false,
      sources: [{ label: 'FarmLink 20/80 Escrow Protocol', type: 'guide' }],
      data: null,
    };
  }

  return {
    answer:
      lang === 'kn'
        ? `ನಿಮ್ಮ "${question}" ಪ್ರಶ್ನೆಗೆ ಸಹಾಯ ಮಾಡಲು: ಹವಾಮಾನ, ಎಪಿಎಂಸಿ ಮಂಡಿ ಬೆಲೆ (ಟೊಮೇಟೊ, ರಾಗಿ, ಮಾವು), ಪಿಎಂ-ಕಿಸಾನ್ ಯೋಜನೆ ಅಥವಾ ಫಾರ್ಮ್‌ಲಿಂಕ್ ಎಸ್ಕ್ರೋ ಬಗ್ಗೆ ಕೇಳಿ — ಅಥವಾ ಗೂಗಲ್ ಜೆಮಿನಿ (Gemini) ಕೀ ಸೇರಿಸಿ.`
        : lang === 'hi'
          ? `आपके "${question}" प्रश्न के लिए: आप मौसम, APMC मंडी भाव (टमाटर, रागी, आम), पीएम-किसान योजना या फार्मलिंक एस्क्रो के बारे में पूछ सकते हैं — या गूगल जेमिनी की जोड़ सकते हैं।`
          : `Here is quick guidance on "${question}": Ask me about live city weather, Karnataka APMC prices (tomato, onion, ragi, mango), PM-KISAN & state schemes, or FarmLink 20/80 escrow & verification — or connect a Google Gemini key for open-ended answers.`,
    intent: 'general',
    inScope: true,
    provider: 'local',
    live: false,
    sources: [],
    data: null,
  };
}

async function askGeminiDirectFromBrowser({ question, lang, history = [], geminiKey }) {
  if (!geminiKey) return null;
  const langName = { en: 'English', kn: 'Kannada', hi: 'Hindi' }[lang] || 'English';
  try {
    const contents = history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.text || '') }],
    }));
    contents.push({ role: 'user', parts: [{ text: question }] });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are FarmLink AI, a helpful agricultural and general assistant for Karnataka farmers and buyers. Reply clearly in ${langName} in under 120 words and answer every question directly.`,
            }],
          },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    if (!text) return null;
    return {
      answer: text,
      intent: 'gemini',
      inScope: true,
      provider: 'gemini',
      live: true,
      sources: [{ label: 'Google Gemini', type: 'web' }],
      data: null,
    };
  } catch {
    return null;
  }
}

export async function fetchAssistantHealth() {
  try {
    return await request('/api/health');
  } catch {
    return null;
  }
}

export async function askAssistant({ question, lang = 'en', location = {}, farmPrices = [], history = [], geminiKey = '' }) {
  try {
    return await request('/api/assistant', {
      method: 'POST',
      body: JSON.stringify({ question, lang, location, farmPrices, history, geminiKey }),
    });
  } catch {
    if (geminiKey?.trim()) {
      const direct = await askGeminiDirectFromBrowser({ question, lang, history, geminiKey: geminiKey.trim() });
      if (direct) return direct;
    }
    return clientFallbackAnswer(question, lang);
  }
}

/* ------------------------------------------------------------------ */
/* Voice listing parser                                               */
/* ------------------------------------------------------------------ */

function clientParseListing(text) {
  const lowered = String(text || '').toLowerCase();
  const crop = CROP_LIBRARY.find(
    (c) => lowered.includes(c.en.toLowerCase()) || lowered.includes(c.kn) || lowered.includes(c.hi)
  );
  const nums = (String(text).match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const quantityKg = nums.length ? nums[0] : null;
  const pricePerKg = nums.length > 1 ? nums[nums.length - 1] : null;
  return {
    cropKey: crop?.key || null,
    quantityKg,
    pricePerKg,
    matched: !!(crop || quantityKg || pricePerKg),
    rawText: text,
  };
}

export async function parseListing(text) {
  try {
    return await request('/api/parse-listing', { method: 'POST', body: JSON.stringify({ text }) });
  } catch {
    return clientParseListing(text);
  }
}

export { cropMeta };
