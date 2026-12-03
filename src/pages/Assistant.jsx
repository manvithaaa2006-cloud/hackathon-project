import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Mic,
  Send,
  Sparkles,
  Sprout,
  Square,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { allCrops, conversationFor, appendMessage, clearConversation } from '../lib/service.js';
import { cropMeta } from '../data/seed.js';
import { askAssistant, fetchAssistantHealth, parseListing } from '../lib/api.js';
import {
  createRecognizer,
  isRecognitionSupported,
  isSynthesisSupported,
  speak,
  stopSpeaking,
} from '../lib/speech.js';
import { speechCode } from '../lib/i18n.js';
import { Spinner } from '../components/ui.jsx';

const VOICE_KEY = 'farmlink.voiceLang';
const GEMINI_KEY_STORAGE = 'farmlink.geminiKey';

export default function Assistant() {
  const { t, lang, languages } = useLanguage();
  const { user, role, farmerProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [voiceLang, setVoiceLang] = useState(() => {
    try {
      return localStorage.getItem(VOICE_KEY) || lang;
    } catch {
      return lang;
    }
  });
  const [geminiKey, setGeminiKey] = useState(() => {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [geminiDraft, setGeminiDraft] = useState('');
  const [serverAiInfo, setServerAiInfo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [listingResult, setListingResult] = useState(null);
  const [listingListening, setListingListening] = useState(false);

  const recognizerRef = useRef(null);
  const listingRef = useRef(null);
  const scrollRef = useRef(null);
  const supported = isRecognitionSupported();

  const crops = useMemo(() => allCrops(), []);

  useEffect(() => {
    fetchAssistantHealth().then((info) => {
      if (info) setServerAiInfo(info);
    });
  }, []);

  const saveGeminiKey = (e) => {
    e.preventDefault();
    const trimmed = geminiDraft.trim();
    setGeminiKey(trimmed);
    setGeminiDraft('');
    try {
      if (trimmed) localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
      else localStorage.removeItem(GEMINI_KEY_STORAGE);
    } catch {
      /* ignore */
    }
    toast.success(trimmed ? 'Google Gemini connected for AI answers.' : 'Gemini key cleared.');
  };

  // Load persisted conversation for signed-in users.
  useEffect(() => {
    if (!user) return;
    const convo = conversationFor(user.id);
    setMessages(convo.messages || []);
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinking]);

  useEffect(() => () => stopSpeaking(), []);

  const changeVoiceLang = (code) => {
    setVoiceLang(code);
    try {
      localStorage.setItem(VOICE_KEY, code);
    } catch {
      /* ignore */
    }
  };

  const persist = (msg) => {
    if (user) appendMessage(user.id, msg);
  };

  const send = async (rawText) => {
    const question = (rawText ?? input).trim();
    if (!question || thinking) return;
    setInput('');
    setInterim('');

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: question, at: new Date().toISOString() };
    setMessages((m) => [...m, userMsg]);
    persist(userMsg);
    setThinking(true);

    const location = farmerProfile
      ? { lat: farmerProfile.lat, lng: farmerProfile.lng, village: farmerProfile.village, district: farmerProfile.district, place: farmerProfile.village }
      : {};

    const res = await askAssistant({
      question,
      lang: voiceLang,
      location,
      farmPrices: crops.map((c) => ({ cropKey: c.cropKey, pricePerKg: c.pricePerKg })),
      history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
      geminiKey,
    });

    const assistantMsg = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: res.answer,
      at: new Date().toISOString(),
      meta: {
        intent: res.intent,
        inScope: true,
        sources: res.sources || [],
        live: res.live,
        provider: res.provider,
      },
    };
    setMessages((m) => [...m, assistantMsg]);
    persist(assistantMsg);
    setThinking(false);

    if (autoSpeak) play(assistantMsg.text);
  };

  const play = (text) => {
    if (!isSynthesisSupported()) return;
    setSpeaking(true);
    speak(text, speechCode(voiceLang), { onEnd: () => setSpeaking(false) });
  };

  const stopPlayback = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  const toggleListening = () => {
    if (!supported) return toast.error(t('assistant.notSupported'));
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = createRecognizer({
      lang: speechCode(voiceLang),
      interim: true,
      onStart: () => setListening(true),
      onResult: (text, isInterim) => {
        if (isInterim) {
          setInterim(text);
          return;
        }
        setInterim('');
        setListening(false);
        if (text.trim()) send(text.trim());
      },
      onError: () => {
        setListening(false);
        setInterim('');
      },
      onEnd: () => setListening(false),
    });
    recognizerRef.current = rec;
    rec.start();
  };

  const toggleListingVoice = () => {
    if (!supported) return toast.error(t('assistant.notSupported'));
    if (listingListening) {
      listingRef.current?.stop();
      setListingListening(false);
      return;
    }
    const rec = createRecognizer({
      lang: speechCode(voiceLang),
      interim: false,
      onStart: () => setListingListening(true),
      onResult: async (text, isInterim) => {
        if (isInterim) return;
        setListingListening(false);
        const parsed = await parseListing(text);
        if (parsed && (parsed.cropKey || parsed.quantityKg || parsed.pricePerKg)) {
          setListingResult(parsed);
          toast.success(t('assistant.parsedOk'));
        } else {
          toast.info(t('assistant.parsedFail'));
        }
      },
      onError: () => setListingListening(false),
      onEnd: () => setListingListening(false),
    });
    listingRef.current = rec;
    rec.start();
  };

  const clearChat = () => {
    setMessages([]);
    if (user) clearConversation(user.id);
    stopPlayback();
  };

  const suggestions = [t('assistant.s1'), t('assistant.s2'), t('assistant.s3'), t('assistant.s4')];

  const parsedMeta = listingResult?.cropKey ? cropMeta(listingResult.cropKey) : null;

  return (
    <div className="container-x py-8 lg:py-10">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-leaf-500 to-forest-800 text-white">
              <Bot size={20} />
            </span>
            {t('assistant.title')}
          </h1>
          <p className="mt-1.5 text-sm text-forest-950/60">{t('assistant.subtitle')}</p>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">
            Kannada · Hindi · English Voice Assistant
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {languages.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => changeVoiceLang(l.code)}
              className={`chip border transition ${
                voiceLang === l.code ? 'border-forest-600 bg-forest-700 text-white' : 'border-forest-200 bg-white text-forest-800'
              }`}
            >
              {l.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => (autoSpeak ? setAutoSpeak(false) : setAutoSpeak(true))}
            className="btn-ghost btn-sm"
            title={t('assistant.speakAnswers')}
          >
            {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="hidden sm:inline">{t('assistant.speakAnswers')}</span>
          </button>
          <button type="button" onClick={clearChat} className="btn-ghost btn-sm">
            <Trash2 size={15} /> <span className="hidden sm:inline">{t('assistant.clear')}</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        {/* Chat column */}
        <div className="card flex h-[62vh] min-h-[30rem] flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 && (
              <AssistantBubble text={t('assistant.welcome')} onSpeak={() => play(t('assistant.welcome'))} />
            )}
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                onSpeak={play}
                speaking={speaking}
                onStop={stopPlayback}
              />
            ))}
            <AnimatePresence>
              {thinking && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-sm text-forest-950/60">
                  <span className="grid h-8 w-8 place-items-center rounded-2xl bg-forest-100 text-forest-700">
                    <Bot size={16} />
                  </span>
                  <Spinner size={15} /> {t('assistant.processing')}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Suggestions */}
          <div className="border-t border-forest-100 bg-cream-50 px-4 pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-forest-950/45">
              {t('assistant.suggestions')}
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="chip border border-forest-200 bg-white text-forest-800 hover:border-forest-400"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Composer */}
          <div className="border-t border-forest-100 p-4">
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={toggleListening}
                className={`relative grid h-16 w-16 place-items-center rounded-full text-white shadow-soft transition ${
                  listening ? 'bg-red-500' : 'bg-gradient-to-br from-leaf-500 to-forest-800 hover:scale-105'
                }`}
                aria-label={listening ? t('assistant.listening') : t('assistant.tapToSpeak')}
              >
                {listening && <span className="absolute inset-0 animate-pulseRing rounded-full bg-red-400/50" aria-hidden="true" />}
                {listening ? <Square size={22} className="relative" /> : <Mic size={26} className="relative" />}
              </button>

              {listening ? (
                <div className="flex items-center gap-3">
                  <span className="flex h-8 items-end gap-1">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <motion.span
                        key={i}
                        animate={{ scaleY: [0.4, 1, 0.4] }}
                        transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12, ease: 'easeInOut' }}
                        className="h-8 w-1.5 origin-center rounded-full bg-forest-500"
                      />
                    ))}
                  </span>
                  <p className="text-sm font-semibold text-red-600">{t('assistant.listening')}</p>
                </div>
              ) : (
                <p className="text-xs font-medium text-forest-950/50">
                  {supported ? t('assistant.tapToSpeak') : t('assistant.notSupported')}
                </p>
              )}

              {interim && <p className="text-center text-sm italic text-forest-950/60">“{interim}”</p>}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex w-full items-center gap-2"
              >
                <input
                  className="input"
                  placeholder={t('assistant.askPlaceholder')}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  aria-label={t('assistant.typeInstead')}
                />
                <button type="submit" disabled={!input.trim() || thinking} className="btn-primary shrink-0" aria-label={t('assistant.send')}>
                  <Send size={17} />
                </button>
              </form>
              <p className="text-[11px] text-forest-950/45">{t('assistant.typeInstead')}</p>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Voice crop listing */}
          <div className="card card-pad">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-forest-950">
              <Sprout size={17} className="text-forest-600" /> {t('assistant.voiceListing')}
            </h2>
            <p className="mt-1.5 text-xs text-forest-950/55">{t('assistant.voiceListingHint')}</p>

            <button
              type="button"
              onClick={toggleListingVoice}
              className={`btn mt-4 w-full ${listingListening ? 'btn-accent' : 'btn-ghost'}`}
            >
              <Mic size={15} /> {listingListening ? t('assistant.listening') : t('crop.voiceFill')}
            </button>

            {listingResult && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-cream-100 p-3.5">
                <div className="flex items-center justify-between">
                  <p className="font-display text-sm font-bold text-forest-950">
                    {parsedMeta ? parsedMeta[voiceLang] || parsedMeta.en : '—'}
                  </p>
                  <Sparkles size={15} className="text-leaf-600" />
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-forest-950/50">{t('common.quantity')}</p>
                    <p className="font-bold text-forest-950">{listingResult.quantityKg ?? '—'} {t('common.kg')}</p>
                  </div>
                  <div className="rounded-xl bg-white p-2">
                    <p className="text-forest-950/50">{t('common.price')}</p>
                    <p className="font-bold text-forest-950">₹{listingResult.pricePerKg ?? '—'}</p>
                  </div>
                </div>
                {role === 'farmer' ? (
                  <button type="button" onClick={() => navigate('/dashboard')} className="btn-primary btn-sm mt-3 w-full">
                    {t('dash.addCrop')}
                  </button>
                ) : (
                  <p className="mt-3 text-[11px] text-forest-950/50">{t('assistant.parsedOk')}</p>
                )}
              </motion.div>
            )}
          </div>

          {/* Capabilities */}
          <div className="card card-pad">
            <h2 className="font-display text-base font-bold text-forest-950">{t('assistant.suggestions')}</h2>
            <ul className="mt-3 space-y-2 text-sm text-forest-950/70">
              {[t('weather.title'), t('weather.schemes'), t('weather.mandi'), t('dash.quickTip')].map((c) => (
                <li key={c} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf-500" /> {c}
                </li>
              ))}
            </ul>
            {role !== 'farmer' && (
              <button type="button" onClick={() => navigate('/weather')} className="btn-ghost btn-sm mt-4 w-full">
                {t('nav.weather')}
              </button>
            )}
          </div>

          {/* Google Gemini / Live Web Connection */}
          <div className="card card-pad space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-forest-950">
                <Sparkles size={15} className="text-emerald-700" /> Google Gemini &amp; Web AI
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                <CheckCircle2 size={10} />{' '}
                {geminiKey || serverAiInfo?.aiProvider === 'gemini' ? 'Gemini Active' : 'Web + Farm AI'}
              </span>
            </div>
            <p className="text-[11px] text-forest-950/60">
              Live Web Knowledge &amp; Farm AI work automatically for any question. Optional: add a Google Gemini API key for Google Search–grounded answers.
            </p>
            {geminiKey ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                <span className="font-semibold text-emerald-900 truncate">Gemini key connected (AIza•••)</span>
                <button
                  type="button"
                  onClick={() => {
                    setGeminiKey('');
                    try {
                      localStorage.removeItem(GEMINI_KEY_STORAGE);
                    } catch {
                      /* ignore */
                    }
                  }}
                  className="text-[11px] font-bold text-red-700 hover:underline shrink-0"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <form onSubmit={saveGeminiKey} className="flex items-center gap-1.5">
                <input
                  type="password"
                  value={geminiDraft}
                  onChange={(e) => setGeminiDraft(e.target.value)}
                  placeholder="Gemini API key (optional)"
                  className="input py-1.5 text-xs"
                />
                <button type="submit" disabled={!geminiDraft.trim()} className="btn-primary btn-sm shrink-0">
                  <KeyRound size={12} /> Save
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Message rendering                                                   */
/* ------------------------------------------------------------------ */

function AssistantBubble({ text, onSpeak, meta, speaking, onStop }) {
  const { t } = useLanguage();
  const sources = meta?.sources || [];
  const providerTag =
    meta?.provider === 'gemini'
      ? 'Google Gemini'
      : meta?.provider === 'web'
        ? 'Live Web Knowledge'
        : null;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-2xl bg-forest-100 text-forest-700">
        <Bot size={16} />
      </span>
      <div className="max-w-[85%] space-y-2">
        <div className="rounded-2xl rounded-tl-md border border-forest-100 bg-white p-3.5 text-sm leading-relaxed text-forest-950 whitespace-pre-line">
          {text}
        </div>

        {(meta?.live || providerTag) && (
          <p className="text-[11px] font-semibold text-forest-600 flex items-center gap-2">
            {meta?.live && <span>● {t('common.liveData')}</span>}
            {providerTag && <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] text-emerald-800">{providerTag}</span>}
          </p>
        )}

        {sources.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/40">
              {t('common.sources')}:
            </span>
            {sources.map((s, i) =>
              s.link ? (
                <a
                  key={i}
                  href={s.link}
                  target="_blank"
                  rel="noreferrer"
                  className="chip border border-forest-200 bg-white text-forest-800 hover:border-forest-400"
                >
                  <ExternalLink size={11} /> {s.label}
                </a>
              ) : (
                <span key={i} className="chip border border-forest-200 bg-white text-forest-800">
                  {s.label}
                  {s.detail ? ` · ${s.detail}` : ''}
                </span>
              )
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button type="button" onClick={speaking ? onStop : onSpeak} className="btn-ghost btn-sm">
            {speaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
            {speaking ? t('assistant.stop') : t('assistant.speaking').replace('…', '')}
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function MessageBubble({ message, onSpeak, speaking, onStop }) {
  const { t } = useLanguage();

  if (message.role === 'user') {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
        <div className="flex max-w-[85%] items-start gap-2.5">
          <div className="rounded-2xl rounded-tr-md bg-forest-700 p-3.5 text-sm leading-relaxed text-white">
            {message.text}
          </div>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-2xl bg-forest-800 text-white">
            <User size={16} />
          </span>
        </div>
      </motion.div>
    );
  }

  return (
    <AssistantBubble
      text={message.text}
      meta={message.meta}
      speaking={speaking}
      onStop={onStop}
      onSpeak={() => onSpeak(message.text)}
    />
  );
}
