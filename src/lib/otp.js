// Phone + OTP helpers for the demo authentication flow.
// In a real deployment the OTP is generated server-side and sent over SMS;
// here the "active session code" is always the demo code so reviewers can
// exercise the flow end-to-end without an SMS gateway.

export const OTP_LENGTH = 4;
export const DEMO_OTP = '1234';

/** Keep only digits, tolerating country code / spaces, and cap at 10 digits. */
export function sanitizePhone(value = '') {
  const digits = String(value).replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Indian mobile numbers: 10 digits starting 6-9. */
export function isValidPhone(value = '') {
  return /^[6-9]\d{9}$/.test(sanitizePhone(value));
}

/** Human-readable grouping, e.g. 98860 11223. */
export function formatPhone(value = '') {
  const d = sanitizePhone(value);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

export function verifyOtp(code = '') {
  return String(code) === DEMO_OTP;
}

export function generateOtp() {
  return String(Math.floor(1000 + Math.random() * 9000));
}
