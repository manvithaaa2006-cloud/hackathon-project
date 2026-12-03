import { useEffect, useRef } from 'react';
import { Zap } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { sound } from '../lib/sound.js';
import { DEMO_OTP, OTP_LENGTH } from '../lib/otp.js';

/**
 * 4-digit OTP entry with the reference interaction behaviours:
 *  - typing a digit auto-advances focus to the next box
 *  - backspace on an empty box steps focus back to the previous box
 *  - paste distributes all digits across the boxes
 *  - "⚡ Use demo code 1234" fills every box in one tap
 */
export default function OtpInput({
  value = '',
  onChange,
  onComplete,
  length = OTP_LENGTH,
  autoFocus = false,
  disabled = false,
  showDemo = true,
}) {
  const { t } = useLanguage();
  const refs = useRef([]);
  const digits = value.split('').slice(0, length);
  while (digits.length < length) digits.push('');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const commit = (next) => {
    const joined = next.join('').slice(0, length);
    onChange?.(joined);
    if (joined.length === length) onComplete?.(joined);
  };

  const focusBox = (i) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const handleChange = (i, raw) => {
    const char = raw.replace(/\D/g, '').slice(-1);
    if (!char) return;
    const next = [...digits];
    next[i] = char;
    commit(next);
    sound.click();
    if (i < length - 1) focusBox(i + 1);
  };

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace') {
      // Backspace-to-correct: clear current, or step back if already empty.
      const next = [...digits];
      if (next[i]) {
        next[i] = '';
        commit(next);
      } else if (i > 0) {
        next[i - 1] = '';
        commit(next);
        focusBox(i - 1);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(i - 1);
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(i + 1);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    const next = pasted.split('');
    commit(next);
    focusBox(next.length - 1);
  };

  const useDemo = () => {
    if (disabled) return;
    sound.click();
    const next = DEMO_OTP.split('').slice(0, length);
    commit(next);
    focusBox(length - 1);
  };

  const filled = digits.every((d) => d !== '');

  return (
    <div>
      <div className="flex items-center gap-2.5" onPaste={handlePaste}>
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={digit}
            disabled={disabled}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`OTP digit ${i + 1}`}
            maxLength={1}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onFocus={(e) => e.target.select()}
            className={`h-14 w-12 rounded-button border-2 bg-white text-center text-xl font-extrabold text-forest-950
                        transition focus:outline-none focus:ring-4 sm:h-16 sm:w-14 ${
                          digit
                            ? 'border-brand-500 bg-brand-50 ring-brand-500/15'
                            : 'border-forest-200 focus:border-brand-500 focus:ring-brand-500/15'
                        } ${disabled ? 'opacity-60' : ''}`}
          />
        ))}
        {filled && (
          <span className="ml-1 grid h-8 w-8 place-items-center rounded-full bg-brand-100 text-brand-700">✓</span>
        )}
      </div>

      {showDemo && (
        <button
          type="button"
          onClick={useDemo}
          disabled={disabled}
          className="mt-3 inline-flex min-h-0 items-center gap-1.5 rounded-full border border-dashed border-brand-400
                     bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100
                     disabled:opacity-50"
        >
          <Zap size={13} /> {t('auth.otpDemo')}
        </button>
      )}
    </div>
  );
}
