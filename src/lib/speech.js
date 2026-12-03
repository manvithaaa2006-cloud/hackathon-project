/**
 * Web Speech API helpers (speech-to-text and text-to-speech).
 *
 * Uses the browser's built-in engine — no keys, no cost. Chrome/Edge support
 * kn-IN, hi-IN and en-IN. When unsupported the UI falls back to typed input.
 */

const SpeechRecognitionImpl =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : undefined;

export const isRecognitionSupported = () => !!SpeechRecognitionImpl;
export const isSynthesisSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Create a one-shot recognizer.
 * @returns {{start: Function, stop: Function, abort: Function}}
 */
export function createRecognizer({ lang = 'kn-IN', onResult, onError, onEnd, onStart, interim = true } = {}) {
  if (!SpeechRecognitionImpl) {
    return {
      supported: false,
      start: () => onError?.(new Error('unsupported')),
      stop: () => {},
      abort: () => {},
    };
  }

  const recognition = new SpeechRecognitionImpl();
  recognition.lang = lang;
  recognition.continuous = false;
  recognition.interimResults = interim;
  recognition.maxAlternatives = 1;

  let finalText = '';

  recognition.onstart = () => onStart?.();

  recognition.onresult = (event) => {
    let interimText = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interimText += result[0].transcript;
    }
    onResult?.(interimText ? finalText + interimText : finalText, !!interimText);
  };

  recognition.onerror = (event) => {
    onError?.(new Error(event.error || 'speech_error'), event.error);
  };

  recognition.onend = () => onEnd?.(finalText);

  return {
    supported: true,
    start: () => {
      finalText = '';
      try {
        recognition.start();
      } catch {
        /* already started */
      }
    },
    stop: () => {
      try {
        recognition.stop();
      } catch {
        /* ignore */
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        /* ignore */
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Text to speech                                                      */
/* ------------------------------------------------------------------ */

let cachedVoices = [];

export function loadVoices() {
  if (!isSynthesisSupported()) return [];
  cachedVoices = window.speechSynthesis.getVoices() || [];
  return cachedVoices;
}

export function hasVoiceFor(langCode) {
  const voices = cachedVoices.length ? cachedVoices : loadVoices();
  const base = String(langCode).split('-')[0].toLowerCase();
  return voices.some((v) => v.lang?.toLowerCase().startsWith(base));
}

export function speak(text, langCode = 'en-IN', { onEnd, onStart, rate = 0.95, pitch = 1 } = {}) {
  if (!isSynthesisSupported() || !text) {
    onEnd?.();
    return { supported: false, cancel: () => {} };
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(String(text));
  utterance.lang = langCode;
  utterance.rate = rate;
  utterance.pitch = pitch;
  utterance.volume = 1;

  const voices = cachedVoices.length ? cachedVoices : loadVoices();
  const base = String(langCode).split('-')[0].toLowerCase();
  const best =
    voices.find((v) => v.lang?.toLowerCase() === String(langCode).toLowerCase()) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(base));
  if (best) utterance.voice = best;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);

  return {
    supported: true,
    cancel: () => window.speechSynthesis.cancel(),
  };
}

export function stopSpeaking() {
  if (isSynthesisSupported()) window.speechSynthesis.cancel();
}

if (isSynthesisSupported()) {
  // Voices load asynchronously in most browsers.
  loadVoices();
  window.speechSynthesis.onvoiceschanged = () => loadVoices();
}
