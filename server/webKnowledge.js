import { getWeather, weatherText } from './weather.js';

const TIMEOUT_MS = 4800;

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FarmLinkAI/1.0 (+https://localhost)',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extract a place/city from a weather question and fetch live Open-Meteo weather.
 * Examples: "weather in Mysuru", "rain in Hubballi tomorrow", "Mandya weather".
 */
export async function geocodeAndWeather(question = '', fallbackLocation = {}, lang = 'en') {
  const m =
    question.match(/(?:weather|rain|forecast|temperature|temp|climate)\s+(?:in|at|for|near|of)\s+([a-zA-Z\u0C80-\u0CFF\u0900-\u097F\s]{2,32})/i) ||
    question.match(/\bin\s+([A-Z][a-zA-Z]{2,24})\b/);

  let targetPlace = m ? m[1].replace(/\b(today|tomorrow|now|please|currently)\b/gi, '').trim() : '';

  if (targetPlace && targetPlace.length >= 2) {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(targetPlace)}&count=1&language=en&format=json`;
    const geo = await fetchJson(geoUrl);
    const hit = geo?.results?.[0];
    if (hit && hit.latitude != null && hit.longitude != null) {
      const label = [hit.name, hit.admin1].filter(Boolean).join(', ');
      const weather = await getWeather(hit.latitude, hit.longitude, label);
      if (weather?.daily) {
        weather.daily = weather.daily.map((d) => ({ ...d, codeText: weatherText(d.code, lang) }));
      }
      return { weather, place: label };
    }
  }

  const place = fallbackLocation.place || fallbackLocation.district || fallbackLocation.village || 'Bengaluru Rural';
  const lat = fallbackLocation.lat ?? 13.2437;
  const lng = fallbackLocation.lng ?? 77.7135;
  const weather = await getWeather(lat, lng, place);
  if (weather?.daily) {
    weather.daily = weather.daily.map((d) => ({ ...d, codeText: weatherText(d.code, lang) }));
  }
  return { weather, place };
}

/**
 * Clean conversational search query from common question prefixes so Wikipedia / DuckDuckGo
 * match the underlying subject accurately.
 */
function cleanSearchQuery(question = '') {
  return String(question)
    .replace(/[?!.]+$/g, '')
    .replace(
      /^(what is|what are|who is|who was|tell me about|explain|define|how to|how does|how do|why is|why do|when did|where is|give me info on|about)\s+/i,
      ''
    )
    .trim();
}

async function queryWikipedia(query, wikiLang = 'en') {
  const clean = cleanSearchQuery(query) || query.trim();
  if (!clean) return null;
  const url =
    `https://${wikiLang}.wikipedia.org/w/api.php?action=query&generator=search` +
    `&gsrsearch=${encodeURIComponent(clean)}&gsrlimit=2&prop=extracts|info` +
    `&exintro=1&explaintext=1&exsentences=4&inprop=url&format=json&origin=*`;

  const data = await fetchJson(url);
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  if (!pages.length) return null;

  pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  const best = pages.find((p) => (p.extract || '').trim().length > 40) || pages[0];
  const extract = (best?.extract || '').trim();
  if (!extract) return null;

  return {
    title: best.title,
    text: extract,
    url: best.fullurl || `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(best.title)}`,
    sourceLabel: `Wikipedia (${wikiLang.toUpperCase()})`,
  };
}

async function queryDuckDuckGo(query) {
  const clean = cleanSearchQuery(query) || query.trim();
  if (!clean) return null;
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`;
  const data = await fetchJson(url);
  if (!data) return null;

  const text = (data.AbstractText || data.Answer || data.Definition || '').trim();
  if (!text) return null;

  return {
    title: data.Heading || clean,
    text,
    url: data.AbstractURL || data.DefinitionURL || `https://duckduckgo.com/?q=${encodeURIComponent(clean)}`,
    sourceLabel: data.AbstractSource ? `Web · ${data.AbstractSource}` : 'Web Instant Answer',
  };
}

/**
 * Live zero-key web knowledge lookup combining DuckDuckGo Instant Answer and Wikipedia
 * (native language edition first, then English Wikipedia fallback).
 */
export async function lookupWebKnowledge(question, lang = 'en') {
  const [ddg, wikiLocal, wikiEn] = await Promise.all([
    queryDuckDuckGo(question),
    lang !== 'en' ? queryWikipedia(question, lang) : Promise.resolve(null),
    queryWikipedia(question, 'en'),
  ]);

  const wiki = wikiLocal || wikiEn;
  const primary = ddg?.text?.length >= 60 ? ddg : wiki || ddg;
  if (!primary) return null;

  const sources = [];
  if (primary.url) {
    sources.push({
      label: primary.title || primary.sourceLabel,
      detail: primary.sourceLabel,
      link: primary.url,
      type: 'web',
    });
  }
  if (ddg && wiki && primary !== ddg && ddg.url) {
    sources.push({
      label: ddg.title || ddg.sourceLabel,
      detail: ddg.sourceLabel,
      link: ddg.url,
      type: 'web',
    });
  }

  return {
    answer: primary.text,
    sources,
    provider: 'web',
    live: true,
  };
}
