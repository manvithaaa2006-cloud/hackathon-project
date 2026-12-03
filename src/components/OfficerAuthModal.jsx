import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Camera,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  GraduationCap,
  Loader2,
  Phone,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { CATEGORIES } from '../data/seed.js';
import { sanitizePhone, verifyOtp } from '../lib/otp.js';
import { sound } from '../lib/sound.js';
import OtpInput from './OtpInput.jsx';
import { Badge, Modal } from './ui.jsx';

export default function OfficerAuthModal({ open, initialMode = 'register', onClose, onSuccess }) {
  const { register, loginByPhone, findUserByPhone } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState(initialMode); // 'register' | 'login'
  const [step, setStep] = useState(1);

  // Step 1: Details / Phone
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState('');

  // Step 2: OTP
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  // Step 3: Govt ID & Selfie
  const [idUploaded, setIdUploaded] = useState(false);
  const [selfieTaken, setSelfieTaken] = useState(false);
  const [idBusy, setIdBusy] = useState(false);
  const [idVerified, setIdVerified] = useState(false);

  // Step 4: Background Check
  const [bgBusy, setBgBusy] = useState(false);
  const [bgCleared, setBgCleared] = useState(false);

  // Step 5: Payout Details
  const [payoutType, setPayoutType] = useState('upi'); // 'upi' | 'bank'
  const [payoutValue, setPayoutValue] = useState('');

  // Step 6: Category Training
  const [selectedCats, setSelectedCats] = useState([]);
  const [trainBusy, setTrainBusy] = useState(false);
  const [trainDone, setTrainDone] = useState(false);

  // Step 7: Approval & Activation
  const [approveBusy, setApproveBusy] = useState(false);
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setStep(1);
    setOtp('');
    setOtpError('');
    setIdUploaded(false);
    setSelfieTaken(false);
    setIdVerified(false);
    setBgCleared(false);
    setPayoutValue('');
    setSelectedCats([]);
    setTrainDone(false);
    setActivated(false);
  }, [open, initialMode]);

  const digits = sanitizePhone(phone);
  const step1RegValid = fullName.trim().length > 0 && digits.length === 10 && zone.trim().length > 0;
  const step1LoginValid = digits.length === 10;

  const sendOtp = () => {
    sound.scan();
    setOtp('');
    setOtpError('');
    toast.success(`4-digit OTP sent to +91 ${digits}`);
    setStep(2);
  };

  const handleVerifyOtp = () => {
    if (!verifyOtp(otp)) {
      sound.alert();
      setOtpError('Invalid OTP. Enter 4 digits or use demo code 1234.');
      return;
    }
    sound.success();
    if (mode === 'login') {
      const targetPhone = findUserByPhone(digits) ? digits : '9008011223';
      const res = loginByPhone(targetPhone);
      if (res.ok) {
        toast.success(`Welcome back, ${res.user.name}!`);
        onSuccess?.();
        onClose();
      } else {
        setOtpError('No account found for this phone number.');
      }
      return;
    }
    setStep(3);
  };

  const runIdentityCheck = () => {
    setIdBusy(true);
    setTimeout(() => {
      setIdBusy(false);
      setIdVerified(true);
      sound.success();
    }, 1500);
  };

  const runBgCheck = () => {
    setBgBusy(true);
    setTimeout(() => {
      setBgBusy(false);
      setBgCleared(true);
      sound.success();
    }, 1500);
  };

  const toggleCat = (id) => {
    setSelectedCats((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const runTraining = () => {
    setTrainBusy(true);
    setTimeout(() => {
      setTrainBusy(false);
      setTrainDone(true);
      sound.success();
    }, 1600);
  };

  const submitForApproval = () => {
    setApproveBusy(true);
    setTimeout(() => {
      setApproveBusy(false);
      setActivated(true);
      sound.success();
    }, 1500);
  };

  const finishOnboarding = () => {
    const emailSlug = fullName.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'officer';
    const res = register({
      role: 'employee',
      name: fullName.trim() || 'Field Officer',
      email: `${emailSlug}.${Date.now().toString(36).slice(-4)}@farmlink.ai`,
      password: 'officer123',
      phone: `+91 ${digits}`,
      village: zone.trim(),
      district: 'Bengaluru Rural',
      upi: payoutType === 'upi' ? payoutValue.trim() : `${emailSlug}@bank`,
      certifiedCategories: selectedCats,
    });
    if (res.ok) {
      toast.success('Officer account active! Nearby delivery leads unlocked.');
    }
    onSuccess?.();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'register' ? 'Field Officer Registration (7 Steps)' : 'Returning Officer Login (2 Steps)'}
    >
      <div className="space-y-4">
        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-button bg-forest-100/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setStep(1);
            }}
            className={`rounded-[9px] px-3 py-2 text-xs font-extrabold transition ${
              mode === 'register' ? 'bg-white text-forest-950 shadow-soft' : 'text-forest-950/60'
            }`}
          >
            New Officer (7 Steps)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setStep(1);
            }}
            className={`rounded-[9px] px-3 py-2 text-xs font-extrabold transition ${
              mode === 'login' ? 'bg-white text-forest-950 shadow-soft' : 'text-forest-950/60'
            }`}
          >
            Returning Officer (2 Steps)
          </button>
        </div>

        {/* Step Indicator */}
        {mode === 'register' && (
          <div className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <div
                key={n}
                className={`h-1.5 rounded-full ${
                  n < step ? 'bg-emerald-600' : n === step ? 'bg-amber-500' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        )}

        {/* STEP 1: DETAILS / PHONE */}
        {step === 1 && (
          <div className="space-y-3">
            <h3 className="font-display text-base font-extrabold text-forest-950">
              {mode === 'register' ? 'Step 1: Your Details' : 'Step 1: Enter Your Phone'}
            </h3>
            {mode === 'register' && (
              <>
                <div>
                  <label className="label" htmlFor="off-name">Full Name</label>
                  <input
                    id="off-name"
                    className="input"
                    placeholder="e.g. Kiran Gowda"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="off-zone">Delivery Zone / Coverage Area</label>
                  <input
                    id="off-zone"
                    className="input"
                    placeholder="e.g. Whitefield & Devanahalli"
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                  />
                </div>
              </>
            )}
            <div>
              <label className="label" htmlFor="off-phone">10-Digit Mobile Number</label>
              <div className="flex items-center gap-2">
                <span className="grid min-h-touch place-items-center rounded-button border border-forest-200 bg-forest-50 px-3 text-sm font-bold text-forest-800">
                  +91
                </span>
                <input
                  id="off-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  className="input"
                  placeholder="9008011223"
                  value={digits}
                  onChange={(e) => setPhone(sanitizePhone(e.target.value))}
                />
              </div>
              <p className="mt-1 text-[11px] text-forest-950/55">
                {digits.length}/10 digits entered {mode === 'login' ? '· Try 9008011223' : ''}
              </p>
            </div>
            <button
              type="button"
              disabled={mode === 'register' ? !step1RegValid : !step1LoginValid}
              onClick={sendOtp}
              className="btn-primary w-full disabled:bg-slate-300 disabled:text-slate-600"
            >
              <Smartphone size={16} /> Send OTP
            </button>
          </div>
        )}

        {/* STEP 2: VERIFY PHONE OTP */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-extrabold text-forest-950">Step 2: Verify Phone</h3>
              <p className="text-xs text-forest-950/65 mt-0.5">
                Enter the 4-digit OTP for +91 {digits} (prototype mode — no real SMS is sent).
              </p>
            </div>
            <OtpInput value={otp} onChange={setOtp} autoFocus />
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setOtp('1234');
                  setOtpError('');
                }}
                className="text-xs font-extrabold text-emerald-700 hover:underline"
              >
                Use demo code 1234
              </button>
              <button type="button" onClick={() => setStep(1)} className="text-xs font-semibold text-forest-950/60">
                Change phone
              </button>
            </div>
            {otpError && <p className="text-xs font-bold text-red-600">{otpError}</p>}
            <button
              type="button"
              disabled={otp.length < 4}
              onClick={handleVerifyOtp}
              className="btn-primary w-full"
            >
              {mode === 'login' ? 'Log In' : 'Continue'}
            </button>
          </div>
        )}

        {/* STEP 3: VERIFY IDENTITY (GOVT ID + SELFIE) */}
        {step === 3 && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-extrabold text-forest-950">
              Step 3: Verify Identity (Government ID)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setIdUploaded(true);
                }}
                className={`rounded-2xl border p-4 text-center text-xs font-extrabold transition ${
                  idUploaded ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-forest-200 bg-cream-50'
                }`}
              >
                <Upload size={20} className="mx-auto mb-1.5" />
                {idUploaded ? 'Govt ID Uploaded ✓' : 'Upload ID (Aadhaar)'}
              </button>
              <button
                type="button"
                disabled={!idUploaded}
                onClick={() => {
                  sound.camera();
                  setSelfieTaken(true);
                }}
                className={`rounded-2xl border p-4 text-center text-xs font-extrabold transition disabled:opacity-40 ${
                  selfieTaken ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-forest-200 bg-cream-50'
                }`}
              >
                <Camera size={20} className="mx-auto mb-1.5" />
                {selfieTaken ? 'Selfie Captured ✓' : 'Take Selfie'}
              </button>
            </div>

            {idBusy && (
              <p className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-800">
                <Loader2 size={14} className="animate-spin" /> Matching selfie to ID…
              </p>
            )}
            {idVerified && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs">
                <span className="font-extrabold text-emerald-900">Identity verified</span>
                <Badge tone="emerald">AI CHECK PASSED</Badge>
              </div>
            )}

            {!idVerified ? (
              <button
                type="button"
                disabled={!idUploaded || !selfieTaken || idBusy}
                onClick={runIdentityCheck}
                className="btn-primary w-full"
              >
                Verify Identity
              </button>
            ) : (
              <button type="button" onClick={() => setStep(4)} className="btn-primary w-full">
                Continue to Screening
              </button>
            )}
          </div>
        )}

        {/* STEP 4: BACKGROUND CHECK */}
        {step === 4 && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-extrabold text-forest-950">Step 4: Background Screening</h3>
            <p className="text-xs text-forest-950/65">
              Instant verification screening required prior to farm and customer doorstep visits.
            </p>
            {bgBusy && (
              <p className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-800">
                <Loader2 size={14} className="animate-spin" /> Running background check…
              </p>
            )}
            {bgCleared && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs">
                <span className="font-extrabold text-emerald-900">Cleared</span>
                <Badge tone="emerald">COMPANY APPROVED</Badge>
              </div>
            )}
            {!bgCleared ? (
              <button type="button" disabled={bgBusy} onClick={runBgCheck} className="btn-primary w-full">
                <ShieldCheck size={16} /> Start Check
              </button>
            ) : (
              <button type="button" onClick={() => setStep(5)} className="btn-primary w-full">
                Continue to Payout Details
              </button>
            )}
          </div>
        )}

        {/* STEP 5: PAYOUT DETAILS */}
        {step === 5 && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-extrabold text-forest-950">Step 5: Get Paid</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayoutType('upi')}
                className={`rounded-xl border p-3 text-xs font-extrabold flex items-center justify-center gap-2 ${
                  payoutType === 'upi' ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-forest-200'
                }`}
              >
                <CreditCard size={15} /> UPI ID
              </button>
              <button
                type="button"
                onClick={() => setPayoutType('bank')}
                className={`rounded-xl border p-3 text-xs font-extrabold flex items-center justify-center gap-2 ${
                  payoutType === 'bank' ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-forest-200'
                }`}
              >
                <Building2 size={15} /> Bank Account
              </button>
            </div>
            <div>
              <label className="label" htmlFor="off-payout">
                {payoutType === 'upi' ? 'Enter UPI ID' : 'Enter Bank Account Number'}
              </label>
              <input
                id="off-payout"
                className="input"
                placeholder={payoutType === 'upi' ? 'kiran@okaxis' : '123456789012'}
                value={payoutValue}
                onChange={(e) => setPayoutValue(e.target.value)}
              />
            </div>
            <button
              type="button"
              disabled={payoutValue.trim().length <= 3}
              onClick={() => {
                sound.click();
                setStep(6);
              }}
              className="btn-primary w-full"
            >
              Save &amp; Continue
            </button>
          </div>
        )}

        {/* STEP 6: COMPLETE TRAINING */}
        {step === 6 && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-extrabold text-forest-950">Step 6: Complete Training</h3>
            <p className="text-xs text-forest-950/65">
              Select one or more product categories to certify in for farm &amp; doorstep delivery inspection:
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => {
                const picked = selectedCats.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCat(c.id)}
                    className={`rounded-full px-3.5 py-2 text-xs font-extrabold border transition ${
                      picked
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-cream-50 text-forest-950 border-forest-200'
                    }`}
                  >
                    {picked ? '✓ ' : ''}
                    {c.en}
                  </button>
                );
              })}
            </div>

            {trainBusy && (
              <div className="space-y-1">
                <p className="text-xs font-bold text-emerald-800">Running category inspection module…</p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                  <div className="h-full w-3/4 animate-pulse rounded-full bg-emerald-600" />
                </div>
              </div>
            )}
            {trainDone && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-300 px-3 py-2 text-xs">
                <span className="font-extrabold text-emerald-900">
                  Training complete ({selectedCats.join(', ')})
                </span>
                <Badge tone="emerald">CATEGORIES UNLOCKED</Badge>
              </div>
            )}

            {!trainDone ? (
              <button
                type="button"
                disabled={selectedCats.length === 0 || trainBusy}
                onClick={runTraining}
                className="btn-primary w-full"
              >
                <GraduationCap size={16} /> Start Training
              </button>
            ) : (
              <button type="button" onClick={() => setStep(7)} className="btn-primary w-full">
                Continue to Activation
              </button>
            )}
          </div>
        )}

        {/* STEP 7: APPROVAL & ACTIVATION */}
        {step === 7 && (
          <div className="space-y-4">
            <h3 className="font-display text-base font-extrabold text-forest-950">Step 7: Activation</h3>
            {approveBusy && (
              <p className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-800 py-3">
                <Loader2 size={15} className="animate-spin" /> Submitting for approval…
              </p>
            )}
            {activated ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-extrabold text-emerald-950">Account Active ✓</span>
                    <Badge tone="emerald">APPROVED</Badge>
                  </div>
                  <p className="text-emerald-900">• Identity verified (Govt ID + Selfie)</p>
                  <p className="text-emerald-900">• Payout linked ({payoutType.toUpperCase()}: {payoutValue})</p>
                  <p className="text-emerald-900">• Categories certified: {selectedCats.join(', ')}</p>
                </div>
                <button type="button" onClick={finishOnboarding} className="btn-primary w-full">
                  Go to Dashboard
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={approveBusy}
                onClick={submitForApproval}
                className="btn-primary w-full"
              >
                <FileCheck2 size={16} /> Submit for Approval
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
