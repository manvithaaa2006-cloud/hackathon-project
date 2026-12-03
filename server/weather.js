const WMO = {
  0: { en: 'Clear sky', kn: 'ಸ್ವಚ್ಛ ಆಕಾಶ', hi: 'साफ आसमान' },
  1: { en: 'Mainly clear', kn: 'ಬಹುತೇಕ ಸ್ವಚ್ಛ', hi: 'मुख्यतः साफ' },
  2: { en: 'Partly cloudy', kn: 'ಭಾಗಶಃ ಮೋಡ', hi: 'आंशिक बादल' },
  3: { en: 'Overcast', kn: 'ಮೋಡ ಕವಿದ', hi: 'घने बादल' },
  45: { en: 'Fog', kn: 'ಮಂಜು', hi: 'कोहरा' },
  48: { en: 'Rime fog', kn: 'ಮಂಜಿನ ಪದರ', hi: 'तुषार कोहरा' },
  51: { en: 'Light drizzle', kn: 'ಹಗುರ ತುಂತುರು', hi: 'हल्की बूंदाबांदी' },
  53: { en: 'Drizzle', kn: 'ತುಂತುರು ಮಳೆ', hi: 'बूंदाबांदी' },
  55: { en: 'Heavy drizzle', kn: 'ಭಾರೀ ತುಂತುರು', hi: 'तेज़ बूंदाबांदी' },
  61: { en: 'Light rain', kn: 'ಹಗುರ ಮಳೆ', hi: 'हल्की बारिश' },
  63: { en: 'Rain', kn: 'ಮಳೆ', hi: 'बारिश' },
  65: { en: 'Heavy rain', kn: 'ಭಾರೀ ಮಳೆ', hi: 'भारी बारिश' },
  71: { en: 'Light snow', kn: 'ಹಗುರ ಹಿಮ', hi: 'हल्की बर्फ' },
  80: { en: 'Rain showers', kn: 'ಮಳೆ ಸುರಿತ', hi: 'बारिश की बौछार' },
  81: { en: 'Moderate showers', kn: 'ಮಧ್ಯಮ ಮಳೆ ಸುರಿತ', hi: 'मध्यम बौछार' },
  82: { en: 'Violent showers', kn: 'ತೀವ್ರ ಮಳೆ ಸುರಿತ', hi: 'तेज़ बौछार' },
  95: { en: 'Thunderstorm', kn: 'ಗುಡುಗು ಸಹಿತ ಮಳೆ', hi: 'आंधी-तूफान' },
  96: { en: 'Thunderstorm with hail', kn: 'ಆಲಿಕಲ್ಲಿನೊಂದಿಗೆ ಗುಡುಗು', hi: 'ओलावृष्टि के साथ तूफान' },
  99: { en: 'Severe thunderstorm', kn: 'ತೀವ್ರ ಗುಡುಗು ಸಹಿತ ಮಳೆ', hi: 'भीषण तूफान' },
};

export const weatherText = (code, lang = 'en') =>
  (WMO[code] || { en: 'Mixed weather', kn: 'ಮಿಶ್ರ ಹವಾಮಾನ', hi: 'मिश्रित मौसम' })[lang] ||
  (WMO[code] || {}).en ||
  'Mixed weather';

const SAMPLE_DAYS = [
  { code: 2, max: 29, min: 19, p: 20 },
  { code: 61, max: 27, min: 19, p: 70 },
  { code: 3, max: 28, min: 20, p: 40 },
  { code: 1, max: 30, min: 20, p: 15 },
  { code: 2, max: 29, min: 19, p: 25 },
  { code: 80, max: 28, min: 20, p: 55 },
  { code: 1, max: 30, min: 21, p: 10 },
];

/** Clearly-labelled fallback so the dashboard still renders without network. */
export function sampleWeather(place = 'Karnataka') {
  const today = new Date();
  const daily = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const s = SAMPLE_DAYS[i] || SAMPLE_DAYS[0];
    return {
      date: d.toISOString().slice(0, 10),
      code: s.code,
      max: s.max,
      min: s.min,
      rainChance: s.p,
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
      rainChanceToday: daily[0].rainChance,
      rainChanceTomorrow: daily[1].rainChance,
    },
    daily,
    source: 'Sample data (Open-Meteo unreachable)',
  };
}

/**
 * Live weather from Open-Meteo (free, no API key required).
 * Falls back to clearly labelled sample data on any failure.
 */
export async function getWeather(lat, lng, place = 'your area', FORECAST_DAYS = 7) {
  if (lat == null || lng == null) return sampleWeather(place);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    `&timezone=Asia%2FKolkata&forecast_days=${FORECAST_DAYS}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const data = await res.json();
    const d = data.daily || {};
    const daily = (d.time || []).map((date, i) => ({
      date,
      code: d.weather_code?.[i] ?? 2,
      max: Math.round(d.temperature_2m_max?.[i] ?? 0),
      min: Math.round(d.temperature_2m_min?.[i] ?? 0),
      rainChance: d.precipitation_probability_max?.[i] ?? 0,
    }));
    return {
      live: true,
      place,
      current: {
        temperature: Math.round((data.current?.temperature_2m ?? 0) * 10) / 10,
        humidity: data.current?.relative_humidity_2m ?? 0,
        windSpeed: data.current?.wind_speed_10m ?? 0,
        precipitation: data.current?.precipitation ?? 0,
        code: data.current?.weather_code ?? 2,
        rainChanceToday: daily[0]?.rainChance ?? 0,
        rainChanceTomorrow: daily[1]?.rainChance ?? 0,
      },
      daily,
      source: 'Open-Meteo (live)',
    };
  } catch {
    return sampleWeather(place);
  }
}

/** Simple agronomy rules derived from the forecast. */
export function weatherAdvice(weather, lang = 'en') {
  const c = weather?.current;
  if (!c) return { sprayOk: true, tips: [] };

  const rainSoon = (c.rainChanceToday ?? 0) >= 50 || (c.rainChanceTomorrow ?? 0) >= 50;
  const windy = (c.windSpeed ?? 0) > 15;
  const humid = (c.humidity ?? 0) > 80;
  const hot = (c.temperature ?? 0) > 32;
  const sprayOk = !rainSoon && !windy;

  const tips = [];
  if (sprayOk) {
    tips.push({
      en: 'Conditions are suitable for spraying today. Spray in the early morning or late evening.',
      kn: 'ಇಂದು ಸಿಂಪಡಿಸಲು ಪರಿಸ್ಥಿತಿ ಸೂಕ್ತ. ಬೆಳಗ್ಗೆ ಅಥವಾ ಸಂಜೆ ಸಿಂಪಡಿಸಿ.',
      hi: 'आज छिड़काव के लिए स्थिति अनुकूल है। सुबह या शाम छिड़कें।',
      tone: 'ok',
    });
  } else {
    tips.push({
      en: rainSoon
        ? 'Rain is likely — avoid spraying as it will wash off. Good time to check drainage in the field.'
        : 'Wind is strong — spray drift will waste the pesticide. Wait for calmer weather.',
      kn: rainSoon
        ? 'ಮಳೆ ಸಾಧ್ಯತೆ ಇದೆ — ಸಿಂಪಡಿಸಬೇಡಿ, ಔಷಧ ತೊಳೆದುಹೋಗುತ್ತದೆ. ಜಮೀನಿನ ನೀರು ಹರಿವು ಪರೀಕ್ಷಿಸಿ.'
        : 'ಗಾಳಿ ಜೋರಾಗಿದೆ — ಸಿಂಪರಣೆ ವ್ಯರ್ಥವಾಗುತ್ತದೆ. ಶಾಂತ ಹವಾಮಾನಕ್ಕೆ ಕಾಯಿರಿ.',
      hi: rainSoon
        ? 'बारिश की संभावना है — छिड़काव न करें। खेत में जल निकासी जांचें।'
        : 'हवा तेज़ है — छिड़काव बर्बाद होगा। शांत मौसम का इंतज़ार करें।',
      tone: 'warn',
    });
  }
  if (humid) {
    tips.push({
      en: 'Humidity is high — fungal disease risk is up. Keep a protective fungicide ready and avoid evening watering.',
      kn: 'ಆರ್ದ್ರತೆ ಹೆಚ್ಚಿದೆ — ಶಿಲೀಂಧ್ರ ರೋಗದ ಅಪಾಯ. ರಕ್ಷಣಾತ್ಮಕ ಶಿಲೀಂಧ್ರನಾಶಕ ಸಿದ್ಧವಿರಿಸಿ, ಸಂಜೆ ನೀರು ಹಾಕಬೇಡಿ.',
      hi: 'नमी अधिक है — फंगस का खतरा बढ़ा। सुरक्षात्मक फंगिसाइड तैयार रखें।',
      tone: 'warn',
    });
  }
  if (hot) {
    tips.push({
      en: 'High temperature — irrigate in the early morning and mulch to reduce evaporation.',
      kn: 'ತಾಪಮಾನ ಹೆಚ್ಚು — ಬೆಳಗ್ಗೆ ನೀರು ಹಾಕಿ, ಮಲ್ಚಿಂಗ್ ಮಾಡಿ ಆವಿಯಾಗುವಿಕೆ ಕಡಿಮೆ ಮಾಡಿ.',
      hi: 'तापमान अधिक — सुबह सिंचाई करें और मल्चिंग से वाष्पीकरण कम करें।',
      tone: 'info',
    });
  }
  if (!rainSoon) {
    tips.push({
      en: 'No significant rain expected — plan irrigation for tomorrow morning.',
      kn: 'ಮಳೆ ನಿರೀಕ್ಷಿತವಿಲ್ಲ — ನಾಳೆ ಬೆಳಗ್ಗೆ ನೀರಾವರಿ ಯೋಜಿಸಿ.',
      hi: 'बारिश की संभावना नहीं — कल सुबह सिंचाई की योजना बनाएं।',
      tone: 'info',
    });
  }

  return { sprayOk, tips: tips.map((t) => ({ ...t, text: t[lang] || t.en })) };
}
