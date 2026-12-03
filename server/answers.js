import { mandiFor, retrieve, detectCrop } from './rag.js';
import { weatherAdvice } from './weather.js';

const L = (obj, lang = 'en') => (obj ? obj[lang] || obj.en : '');

const SPRAY_RE = /spray|spraying|ಸಿಂಪಡಿಸ|ಸಿಂಪರಣೆ|छिड़क|स्प्रे/i;
const TOMORROW_RE = /tomorrow|next day|ನಾಳೆ|कल/i;
const GREETING_RE = /^(hi|hello|hey|namaste|namaskara|vanakkam|good\s*(morning|afternoon|evening)|who are you|what can you do|help me|ಹಲೋ|ನಮಸ್ಕಾರ|ನಮಸ್ತೆ|नमस्ते|नमस्कार|हैलो)\b/i;

/* ------------------------------------------------------------------ */
/* Copy blocks                                                         */
/* ------------------------------------------------------------------ */

const T = {
  greeting: {
    en: 'Namaskara! I am the FarmLink AI Assistant. Ask me anything — live weather in your city, mandi prices, government schemes, crop pests & farming tips, 20/80 escrow & verification, or general knowledge questions.',
    kn: 'ನಮಸ್ಕಾರ! ನಾನು ಫಾರ್ಮ್‌ಲಿಂಕ್ AI ಸಹಾಯಕ. ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ — ಹವಾಮಾನ, ಮಂಡಿ ಬೆಲೆ, ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು, ಬೆಳೆ ಆರೈಕೆ, 20/80 ಎಸ್ಕ್ರೋ/ಪರಿಶೀಲನೆ ಅಥವಾ ಇತರ ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸುತ್ತೇನೆ.',
    hi: 'नमस्कार! मैं फार्मलिंक AI सहायक हूँ। आप कोई भी प्रश्न पूछ सकते हैं — मौसम, मंडी भाव, सरकारी योजनाएं, फसल देखभाल, 20/80 एस्क्रो/सत्यापन या कोई भी सामान्य जानकारी।',
  },
  weatherIntro: {
    en: (p, c) =>
      `Right now in ${p}: ${c.temperature}°C, ${c.humidity}% humidity and wind at ${c.windSpeed} km/h.`,
    kn: (p, c) =>
      `ಈಗ ${p} ನಲ್ಲಿ: ${c.temperature}°C, ಆರ್ದ್ರತೆ ${c.humidity}%, ಗಾಳಿ ಗಂಟೆಗೆ ${c.windSpeed} ಕಿ.ಮೀ.`,
    hi: (p, c) =>
      `अभी ${p} में: ${c.temperature}°C, नमी ${c.humidity}% और हवा ${c.windSpeed} किमी/घंटा।`,
  },
  rainToday: {
    en: (p) => `Today's chance of rain is ${p}%.`,
    kn: (p) => `ಇಂದು ಮಳೆಯ ಸಾಧ್ಯತೆ ${p}%.`,
    hi: (p) => `आज बारिश की संभावना ${p}% है।`,
  },
  rainTomorrow: {
    en: (n) => `Tomorrow looks ${n.code}, ${n.min}–${n.max}°C, with a ${n.rainChance}% chance of rain.`,
    kn: (n) => `ನಾಳೆ ${n.code}, ${n.min}–${n.max}°C, ಮಳೆಯ ಸಾಧ್ಯತೆ ${n.rainChance}%.`,
    hi: (n) => `कल मौसम ${n.code}, ${n.min}–${n.max}°C, बारिश की संभावना ${n.rainChance}%।`,
  },
  weatherSampleNote: {
    en: 'Note: live weather forecast used regional estimate.',
    kn: 'ಸೂಚನೆ: ಪ್ರಾದೇಶಿಕ ಹವಾಮಾನ ಅಂದಾಜು ತೋರಿಸಲಾಗಿದೆ.',
    hi: 'नोट: क्षेत्रीय मौसम अनुमान दिखाया गया है।',
  },
  mandiLine: {
    en: (c, m) => `The mandi reference price for ${c} at ${m.market} is ₹${m.min}–₹${m.max} per ${m.unit} (modal ₹${m.modal}).`,
    kn: (c, m) => `${m.market} ನಲ್ಲಿ ${c} ನ ಮಂಡಿ ಉಲ್ಲೇಖ ಬೆಲೆ ಪ್ರತಿ ${m.unit} ಗೆ ₹${m.min}–₹${m.max} (ಸಾಮಾನ್ಯ ದರ ₹${m.modal}).`,
    hi: (c, m) => `${m.market} में ${c} का मंडी संदर्भ भाव ₹${m.min}–₹${m.max} प्रति ${m.unit} (सामान्य ₹${m.modal}) है।`,
  },
  mandiFarmBetter: {
    en: (n, price, saving) =>
      `On FarmLink AI, ${n} farmer${n > 1 ? 's' : ''} are selling it from ₹${price}/kg — about ₹${saving} per kg better than the mandi modal price, with no middleman.`,
    kn: (n, price, saving) =>
      `ಫಾರ್ಮ್‌ಲಿಂಕ್ AI ನಲ್ಲಿ ${n} ರೈತರು ₹${price}/ಕೆ.ಜಿ ನಿಂದ ಮಾರಾಟ ಮಾಡುತ್ತಿದ್ದಾರೆ — ಮಂಡಿ ದರಕ್ಕಿಂತ ಪ್ರತಿ ಕೆ.ಜಿ ಸುಮಾರು ₹${saving} ಉಳಿತಾಯ, ಮಧ್ಯವರ್ತಿ ಇಲ್ಲದೆ.`,
    hi: (n, price, saving) =>
      `फार्मलिंक AI पर ${n} किसान ₹${price}/किग्रा से बेच रहे हैं — मंडी भाव से लगभग ₹${saving} प्रति किग्रा बेहतर, बिना बिचौलिए।`,
  },
  mandiNoFarm: {
    en: 'Check the Marketplace to compare live farmer offers against this APMC rate.',
    kn: 'ಈ ಎಪಿಎಂಸಿ ದರದೊಂದಿಗೆ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿನ ನೇರ ರೈತ ಬೆಲೆಗಳನ್ನು ಹೋಲಿಸಬಹುದು.',
    hi: 'इस APMC भाव से मार्केटप्लेस में सीधे किसान ऑफ़र की तुलना करें।',
  },
  mandiWhichCrop: {
    en: 'Popular Karnataka APMC modal rates right now: Tomato ₹32/kg, Onion ₹28/kg, Potato ₹26/kg, Ragi ₹38/kg, Mango ₹90/kg, Paddy ₹23/kg. Ask with a crop name for exact FarmLink savings!',
    kn: 'ಕರ್ನಾಟಕ ಎಪಿಎಂಸಿ ಪ್ರಮುಖ ದರಗಳು: ಟೊಮೇಟೊ ₹32/ಕೆ.ಜಿ, ಈರುಳ್ಳಿ ₹28/ಕೆ.ಜಿ, ಆಲೂಗಡ್ಡೆ ₹26/ಕೆ.ಜಿ, ರಾಗಿ ₹38/ಕೆ.ಜಿ, ಮಾವು ₹90/ಕೆ.ಜಿ. ನಿಖರ ಉಳಿತಾಯಕ್ಕೆ ಬೆಳೆ ಹೆಸರಿನೊಂದಿಗೆ ಕೇಳಿ!',
    hi: 'कर्नाटक APMC प्रमुख भाव: टमाटर ₹32/किग्रा, प्याज ₹28/किग्रा, आलू ₹26/किग्रा, रागी ₹38/किग्रा, आम ₹90/किग्रा। सटीक बचत जानने के लिए फसल का नाम पूछें!',
  },
  schemeOverview: {
    en: 'Key farmer schemes available in Karnataka: PM-KISAN (₹6,000/year DBT), PMFBY Crop Insurance (1.5%–2% premium), Kisan Credit Card (up to ₹3L at 4% interest), Karnataka Raitha Siri (₹10,000/ha millet incentive), Krishi Bhagya (drip/farm pond subsidy), and Soil Health Card.',
    kn: 'ಕರ್ನಾಟಕದ ಪ್ರಮುಖ ರೈತ ಯೋಜನೆಗಳು: ಪಿಎಂ-ಕಿಸಾನ್ (ವರ್ಷಕ್ಕೆ ₹6,000), ಫಸಲ್ ಬೀಮಾ ಬೆಳೆ ವಿಮೆ (1.5–2% ಪ್ರೀಮಿಯಂ), ಕಿಸಾನ್ ಕ್ರೆಡಿಟ್ ಕಾರ್ಡ್ (₹3 ಲಕ್ಷದವರೆಗೆ 4% ಬಡ್ಡಿ), ರೈತ ಸಿರಿ (₹10,000/ಹೆಕ್ಟೇರ್ ಸಿರಿಧಾನ್ಯ ಪ್ರೋತ್ಸಾಹ), ಕೃಷಿ ಭಾಗ್ಯ ಮತ್ತು ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಕಾರ್ಡ್.',
    hi: 'कर्नाटक के किसानों की मुख्य योजनाएं: पीएम-किसान (₹6,000/वर्ष), फसल बीमा (1.5–2% प्रीमियम), किसान क्रेडिट कार्ड (4% ब्याज पर ₹3 लाख तक ऋण), रैथा सिरी (मिलेट पर ₹10,000/हेक्टेयर), कृषि भाग्य और मृदा स्वास्थ्य कार्ड।',
  },
  helpfulDefault: {
    en: (q) =>
      `Regarding "${q}": For crop care, weather sprays, APMC mandi comparisons, Karnataka government schemes (PM-KISAN, PMFBY, Raitha Siri, KCC), or FarmLink 20/80 escrow & field verification, ask with specific keywords — or connect a Google Gemini key for detailed open-ended answers.`,
    kn: (q) =>
      `"${q}" ಕುರಿತು: ಬೆಳೆ ಆರೈಕೆ, ಹವಾಮಾನ, ಎಪಿಎಂಸಿ ಮಂಡಿ ದರಗಳು, ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು (ಪಿಎಂ-ಕಿಸಾನ್, ರೈತ ಸಿರಿ, ಕೆಸಿಸಿ), ಅಥವಾ ಫಾರ್ಮ್‌ಲಿಂಕ್ 20/80 ಎಸ್ಕ್ರೋ ಬಗ್ಗೆ ನಿರ್ದಿಷ್ಟವಾಗಿ ಕೇಳಿ — ಅಥವಾ ವಿವರವಾದ ಉತ್ತರಗಳಿಗಾಗಿ ಗೂಗಲ್ ಜೆಮಿನಿ (Gemini) ಕೀ ಸಂಪರ್ಕಿಸಿ.`,
    hi: (q) =>
      `"${q}" के बारे में: फसल देखभाल, मौसम, APMC मंडी भाव, सरकारी योजनाएं (पीएम-किसान, रैथा सिरी, केसीसी), या फार्मलिंक 20/80 एस्क्रो के बारे में पूछें — या विस्तृत उत्तर के लिए गूगल जेमिनी (Gemini) की जोड़ें।`,
  },
};

/* ------------------------------------------------------------------ */
/* Answer builders                                                     */
/* ------------------------------------------------------------------ */

function weatherAnswer({ question, lang, weather, place }) {
  const c = weather.current;
  const parts = [L(T.weatherIntro, lang)(place, c)];
  const daily = weather.daily || [];
  const wantsTomorrow = TOMORROW_RE.test(question);
  const wantsSpray = SPRAY_RE.test(question);

  if (wantsTomorrow && daily[1]) {
    parts.push(
      L(T.rainTomorrow, lang)({
        code: daily[1].codeText || daily[1].code,
        min: daily[1].min,
        max: daily[1].max,
        rainChance: daily[1].rainChance,
      })
    );
  } else {
    parts.push(L(T.rainToday, lang)(c.rainChanceToday));
    if (daily[1]) {
      parts.push(
        L(T.rainTomorrow, lang)({
          code: daily[1].codeText || daily[1].code,
          min: daily[1].min,
          max: daily[1].max,
          rainChance: daily[1].rainChance,
        })
      );
    }
  }

  const advice = weatherAdvice(weather, lang);
  if (wantsSpray) parts.push(advice.tips[0]?.text || '');
  else advice.tips.slice(0, 2).forEach((tip) => parts.push(tip.text));

  if (!weather.live) parts.push(L(T.weatherSampleNote, lang));

  return {
    answer: parts.filter(Boolean).join(' '),
    sources: [{ label: weather.source, type: 'weather' }],
    intent: 'weather',
    matched: true,
  };
}

function mandiAnswer({ question, lang, farmPrices = [] }) {
  const cropKey = detectCrop(question);
  if (!cropKey) {
    return { answer: L(T.mandiWhichCrop, lang), sources: [{ label: 'APMC Karnataka', type: 'mandi' }], intent: 'mandi', matched: true };
  }
  const m = mandiFor(cropKey);
  if (!m) {
    return { answer: L(T.mandiWhichCrop, lang), sources: [], intent: 'mandi', matched: false };
  }

  const cropName = L({ en: m.en, kn: m.kn, hi: m.hi }, lang);
  const parts = [L(T.mandiLine, lang)(cropName, m)];

  const listings = farmPrices.filter((p) => p.cropKey === cropKey);
  if (listings.length) {
    const lowest = Math.min(...listings.map((l) => l.pricePerKg));
    const saving = Math.max(0, Math.round((m.modal - lowest) * 10) / 10);
    parts.push(L(T.mandiFarmBetter, lang)(listings.length, lowest, saving));
  } else {
    parts.push(L(T.mandiNoFarm, lang));
  }

  return {
    answer: parts.join(' '),
    sources: [{ label: m.market, type: 'mandi' }],
    intent: 'mandi',
    matched: true,
  };
}

function schemeAnswer({ question, lang }) {
  const docs = retrieve(question, { type: 'scheme', topK: 2 });
  if (!docs.length) {
    return {
      answer: L(T.schemeOverview, lang),
      sources: [{ label: 'Karnataka & Central Schemes', type: 'scheme' }],
      intent: 'scheme',
      matched: true,
    };
  }
  const blocks = docs.map((d) => {
    const s = d.item;
    const name = L(s.name, lang);
    const eligibility = L(s.eligibility, lang);
    const benefits = L(s.benefits, lang);
    const docsNeeded = s.documents.join(', ');
    const labels = {
      en: { elig: 'Eligibility', ben: 'Benefits', docs: 'Documents needed' },
      kn: { elig: 'ಅರ್ಹತೆ', ben: 'ಪ್ರಯೋಜನಗಳು', docs: 'ಬೇಕಾದ ದಾಖಲೆಗಳು' },
      hi: { elig: 'पात्रता', ben: 'लाभ', docs: 'आवश्यक दस्तावेज़' },
    }[lang] || { elig: 'Eligibility', ben: 'Benefits', docs: 'Documents needed' };

    return `${name}\n• ${labels.elig}: ${eligibility}\n• ${labels.ben}: ${benefits}\n• ${labels.docs}: ${docsNeeded}`;
  });

  return {
    answer: blocks.join('\n\n'),
    sources: docs.map((d) => ({
      label: L(d.item.name, lang),
      detail: d.item.source,
      link: d.item.link,
      type: 'scheme',
    })),
    intent: 'scheme',
    matched: true,
  };
}

function guidanceAnswer({ question, lang }) {
  const cropKey = detectCrop(question);
  const docs = retrieve(question, { cropKey, topK: 2 });
  if (!docs.length) {
    if (cropKey) {
      return mandiAnswer({ question, lang });
    }
    return { answer: '', sources: [], intent: 'guidance', matched: false };
  }
  const parts = docs.map((d) => {
    const title = L(d.item.title, lang);
    const body = L(d.item.content, lang);
    return `${title}\n${body}`;
  });
  return {
    answer: parts.join('\n\n'),
    sources: docs.map((d) => ({
      label: L(d.item.title, lang),
      detail: d.item.source,
      type: 'guide',
    })),
    intent: 'guidance',
    matched: true,
  };
}

/* ------------------------------------------------------------------ */
/* Public entry                                                        */
/* ------------------------------------------------------------------ */

export function buildAnswer({
  question,
  lang = 'en',
  intent,
  weather,
  place = 'your area',
  farmPrices = [],
}) {
  if (GREETING_RE.test(question.trim())) {
    return { answer: L(T.greeting, lang), sources: [], intent: 'greeting', matched: true };
  }
  if (intent === 'weather') return weatherAnswer({ question, lang, weather, place });
  if (intent === 'mandi') return mandiAnswer({ question, lang, farmPrices });
  if (intent === 'scheme') return schemeAnswer({ question, lang });
  if (intent === 'guidance') return guidanceAnswer({ question, lang });

  // Try semantic/token overlap before handing off to web / LLM
  const cropKey = detectCrop(question);
  const docs = retrieve(question, { cropKey, topK: 2 });
  if (docs.length && docs[0].score >= 3) {
    const first = docs[0];
    if (first.type === 'scheme') return schemeAnswer({ question, lang });
    return guidanceAnswer({ question, lang });
  }

  return {
    answer: L(T.helpfulDefault, lang)(question),
    sources: [],
    intent: 'general',
    matched: false,
  };
}

/* ------------------------------------------------------------------ */
/* Google Gemini & OpenAI-compatible Live AI Engine                    */
/* ------------------------------------------------------------------ */

function resolveLLMConfig(keys = {}) {
  const geminiKey =
    keys.GEMINI_API_KEY ||
    keys.GOOGLE_API_KEY ||
    (keys.AI_API_KEY?.startsWith('AIza') ? keys.AI_API_KEY : '') ||
    '';

  const openaiKey = keys.AI_API_KEY && !keys.AI_API_KEY.startsWith('AIza') ? keys.AI_API_KEY : '';
  const useGemini = !!geminiKey || keys.AI_PROVIDER === 'gemini';

  return {
    useGemini,
    geminiKey,
    geminiModel: keys.GEMINI_MODEL || (keys.AI_PROVIDER === 'gemini' ? keys.AI_MODEL : '') || 'gemini-2.5-flash',
    openaiKey,
    openaiBaseUrl: keys.AI_BASE_URL || 'https://api.openai.com/v1',
    openaiModel: keys.AI_MODEL || 'gpt-4o-mini',
    aiProvider: keys.AI_PROVIDER || (useGemini ? 'gemini' : 'openai'),
  };
}

async function callGemini({ question, system, history = [], apiKey, model, enableSearch = true }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [];
  if (Array.isArray(history)) {
    history.slice(-6).forEach((m) => {
      if (!m?.text) return;
      contents.push({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.text) }],
      });
    });
  }
  contents.push({ role: 'user', parts: [{ text: question }] });

  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 512,
    },
  };
  if (enableSearch) {
    body.tools = [{ google_search: {} }];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, status: res.status };
    }
    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const text = (candidate?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();
    if (!text) return { ok: false, status: 500 };

    const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
    const webSources = groundingChunks
      .map((ch) => ch?.web)
      .filter((w) => w?.uri)
      .slice(0, 3)
      .map((w) => ({
        label: w.title || 'Google Search',
        detail: 'Google Search',
        link: w.uri,
        type: 'web',
      }));

    return { ok: true, text, webSources };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0 };
  }
}

/**
 * Ask Google Gemini (preferred when configured) or OpenAI-compatible API.
 * Answers ANY user question relevantly in the requested language without throwing errors.
 */
export async function polishWithLLM({
  question,
  lang,
  baseAnswer,
  matched = false,
  sources = [],
  history = [],
  keys = {},
}) {
  const cfg = resolveLLMConfig(keys);
  if (!cfg.geminiKey && !cfg.openaiKey) return null;

  const langName = { en: 'English', kn: 'Kannada', hi: 'Hindi' }[lang] || 'English';
  const context = sources.map((s) => `- ${s.label}${s.detail ? ` (${s.detail})` : ''}`).join('\n');

  const system =
    'You are FarmLink AI, a helpful, accurate assistant for farmers, field verification officers, and food buyers in Karnataka, India. ' +
    `Always reply in ${langName}. ` +
    'Answer the user’s exact question directly, clearly, and practically in under 120 words. ' +
    'If local FarmLink/APMC/weather context is provided below and relevant, weave those exact figures into your answer. ' +
    'Never refuse or say a question is outside your scope — give a direct, helpful answer for any agricultural, marketplace, weather, scheme, or general question.';

  const userPrompt = matched && baseAnswer
    ? `User Question: ${question}\n\nVerified Local FarmLink/Weather Context:\n${baseAnswer}\n${context ? `Sources:\n${context}` : ''}`
    : `User Question: ${question}`;

  if (cfg.useGemini && cfg.geminiKey) {
    // 1) Try preferred Gemini model with Google Search grounding
    let out = await callGemini({
      question: userPrompt,
      system,
      history,
      apiKey: cfg.geminiKey,
      model: cfg.geminiModel,
      enableSearch: true,
    });
    // 2) Retry without search tool if key tier / model rejected grounding
    if (!out.ok) {
      out = await callGemini({
        question: userPrompt,
        system,
        history,
        apiKey: cfg.geminiKey,
        model: cfg.geminiModel,
        enableSearch: false,
      });
    }
    // 3) Fallback model if 2.5-flash unavailable on this key
    if (!out.ok && cfg.geminiModel !== 'gemini-2.0-flash') {
      out = await callGemini({
        question: userPrompt,
        system,
        history,
        apiKey: cfg.geminiKey,
        model: 'gemini-2.0-flash',
        enableSearch: false,
      });
    }
    if (out.ok) {
      return {
        text: out.text,
        provider: 'gemini',
        live: true,
        webSources: out.webSources || [],
      };
    }
  }

  if (cfg.openaiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(`${cfg.openaiBaseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.openaiKey}`,
        },
        body: JSON.stringify({
          model: cfg.openaiModel,
          temperature: 0.35,
          max_tokens: 400,
          messages: [
            { role: 'system', content: system },
            ...history.slice(-6).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.text || '') })),
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) return { text, provider: cfg.aiProvider || 'llm', live: true, webSources: [] };
      }
    } catch {
      /* silent fallback */
    }
  }

  return null;
}
