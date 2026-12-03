import { useLanguage } from '../context/LanguageContext.jsx';

export default function LanguageSwitcher({ compact = false }) {
  const { lang, setLang, languages } = useLanguage();

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-forest-200 bg-white/80 p-0.5 ${
        compact ? '' : 'w-full'
      }`}
      role="group"
      aria-label="Language"
    >
      {languages.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          className={`rounded-[10px] px-2.5 py-1.5 text-xs font-bold transition ${
            lang === l.code ? 'bg-forest-700 text-white shadow-soft' : 'text-forest-900/65 hover:bg-forest-50'
          }`}
          title={l.label}
          aria-pressed={lang === l.code}
        >
          {compact ? l.short : l.label}
        </button>
      ))}
    </div>
  );
}
