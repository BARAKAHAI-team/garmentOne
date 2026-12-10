'use client';

import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Smartphone, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { cn } from '@/lib/cn';

const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a valid 10-digit Indian mobile number.'),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name (at least 2 characters).'),
  email: z.string().trim().email('Enter a valid email address.'),
});

type PhoneFormValues = z.infer<typeof phoneSchema>;
type ProfileFormValues = z.infer<typeof profileSchema>;

const KNOWN_USERS_KEY = 'g1_mock_known_phones_v1';

function getStoredProfile(phone: string): { name: string; email: string } | null {
  try {
    const raw = window.localStorage.getItem(KNOWN_USERS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, { name: string; email: string }>;
    return map[phone] ?? null;
  } catch {
    return null;
  }
}

function saveStoredProfile(phone: string, profile: { name: string; email: string }): void {
  try {
    const raw = window.localStorage.getItem(KNOWN_USERS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, { name: string; email: string }>) : {};
    map[phone] = profile;
    window.localStorage.setItem(KNOWN_USERS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function GoogleLogoSvg() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function LoginModalContent() {
  const { completeLogin } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<'phone' | 'otp' | 'profile'>('phone');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [pendingSubmit, setPendingSubmit] = useState(false);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const phoneForm = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '' },
  });

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', email: '' },
  });

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const handleGoogleLogin = async () => {
    setPendingSubmit(true);
    await new Promise((r) => setTimeout(r, 250));
    setPendingSubmit(false);
    // TODO(integration): Wire Supabase Google OAuth signInWithOAuth.
    completeLogin({
      id: 'user-google-demo',
      name: 'Arjun Mehta',
      email: 'arjun@mehtaapparel.in',
      phone: '+91 98201 44510',
      provider: 'google',
    });
    showToast('Signed in as Arjun Mehta.');
  };

  const onSubmitPhone = async (values: PhoneFormValues) => {
    setPendingSubmit(true);
    await new Promise((r) => setTimeout(r, 220));
    setPendingSubmit(false);
    // TODO(integration): Trigger real SMS OTP via Supabase Auth / MSG91.
    setPhoneDigits(values.phone);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError(null);
    setStep('otp');
    setCountdown(30);
  };

  const handleOtpChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      setOtpError(null);
      return;
    }

    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((ch, idx) => {
        next[idx] = ch;
      });
      setOtpDigits(next);
      setOtpError(null);
      const focusIdx = Math.min(5, chars.length);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    setOtpError(null);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (!/^\d{6}$/.test(code)) {
      setOtpError('Enter the 6-digit verification code.');
      return;
    }
    setPendingSubmit(true);
    await new Promise((r) => setTimeout(r, 240));
    setPendingSubmit(false);

    // Mock accepts any 6 digits. Returning users skip profile setup.
    const existing = getStoredProfile(phoneDigits);
    if (existing) {
      completeLogin({
        id: `user-${phoneDigits}`,
        name: existing.name,
        email: existing.email,
        phone: `+91 ${phoneDigits}`,
        provider: 'phone',
      });
      showToast(`Signed in as ${existing.name}.`);
    } else {
      setStep('profile');
    }
  };

  const handleResend = () => {
    if (countdown > 0) return;
    setCountdown(30);
    setOtpError(null);
    showToast(`Verification code resent to +91 ${phoneDigits}.`);
  };

  const onSubmitProfile = async (values: ProfileFormValues) => {
    setPendingSubmit(true);
    await new Promise((r) => setTimeout(r, 200));
    setPendingSubmit(false);
    saveStoredProfile(phoneDigits, { name: values.name, email: values.email });
    completeLogin({
      id: `user-${phoneDigits}`,
      name: values.name,
      email: values.email,
      phone: `+91 ${phoneDigits}`,
      provider: 'phone',
    });
    showToast(`Welcome, ${values.name}.`);
  };

  const phoneError = phoneForm.formState.errors.phone?.message;

  return (
    <div className="px-6 py-6 sm:px-7">
      <AnimatePresence mode="wait">
        {step === 'phone' && (
          <motion.div
            key="step-phone"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            {/* Official Google Sign-in button */}
            <button
              type="button"
              disabled={pendingSubmit}
              onClick={handleGoogleLogin}
              className="group flex h-12 w-full items-center justify-between rounded-[6px] border border-input-border bg-white px-4 text-[14px] font-bold text-ink shadow-[var(--shadow-card)] transition-all duration-150 hover:border-ink hover:bg-cream hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="flex items-center gap-3">
                <GoogleLogoSvg />
                <span>Continue with Google</span>
              </span>
              <ArrowRight
                className="h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                or with mobile OTP
              </span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <form onSubmit={phoneForm.handleSubmit(onSubmitPhone)} noValidate className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-mobile-input" className="text-[13px] font-bold text-ink">
                  Mobile number
                </label>
                <div
                  className={cn(
                    'flex h-12 w-full items-center overflow-hidden rounded-[6px] border bg-white transition-all duration-150 focus-within:ring-2 focus-within:ring-gold/35',
                    phoneError
                      ? 'border-error'
                      : 'border-input-border focus-within:border-ink'
                  )}
                >
                  <span className="flex h-full items-center gap-1.5 border-r border-input-border bg-cream px-3.5 text-[13px] font-extrabold text-ink select-none">
                    <span className="text-[11px] font-bold text-muted">IN</span>
                    <span>+91</span>
                  </span>
                  <input
                    id="login-mobile-input"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="98201 44510"
                    aria-invalid={Boolean(phoneError)}
                    className="h-full w-full bg-transparent px-3.5 text-[15px] font-medium tracking-[0.02em] text-ink placeholder:text-muted/70 focus:outline-none"
                    {...phoneForm.register('phone')}
                  />
                </div>
                {phoneError && (
                  <p role="alert" className="text-[12px] font-medium text-error">
                    {phoneError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={pendingSubmit}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-[6px] bg-ink px-5 text-[14px] font-bold text-on-dark shadow-[var(--shadow-card)] transition-all duration-150 hover:bg-ink-soft hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <span>{pendingSubmit ? 'Sending code...' : 'Send verification code'}</span>
                <ArrowRight
                  className="h-4 w-4 text-gold transition-transform duration-150 group-hover:translate-x-0.5"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </button>
            </form>

            <div className="flex items-center justify-center gap-2 border-t border-line pt-4 text-[12px] text-muted">
              <Lock className="h-3.5 w-3.5 text-gold-text" strokeWidth={1.75} aria-hidden="true" />
              <span>Instant access to downloads, saved wishlist and order tracking</span>
            </div>
          </motion.div>
        )}

        {step === 'otp' && (
          <motion.form
            key="step-otp"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleVerifyOtp}
            noValidate
            className="space-y-5"
          >
            <div className="flex items-center justify-between rounded-[6px] border border-line bg-cream px-3.5 py-2.5 text-[13px]">
              <span className="flex items-center gap-2 font-medium text-ink">
                <Smartphone className="h-4 w-4 text-gold-text" strokeWidth={1.7} aria-hidden="true" />
                Code sent to <strong>+91 {phoneDigits}</strong>
              </span>
              <button
                type="button"
                onClick={() => setStep('phone')}
                className="text-[12px] font-bold text-gold-text hover:text-ink underline underline-offset-4 cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div>
              <label className="mb-2.5 block text-[13px] font-bold text-ink">
                Enter 6-digit verification code
              </label>
              <div className="grid grid-cols-6 gap-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      otpRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus={index === 0}
                    aria-label={`OTP digit ${index + 1}`}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                    className={cn(
                      'h-12 w-full rounded-[6px] border text-center text-[18px] font-black text-ink transition-all duration-150 focus:border-ink focus:ring-2 focus:ring-gold/40 focus:outline-none',
                      digit
                        ? 'border-ink bg-cream'
                        : 'border-input-border bg-white'
                    )}
                  />
                ))}
              </div>
              {otpError && (
                <p role="alert" className="mt-2 text-[12px] font-medium text-error">
                  {otpError}
                </p>
              )}
              <p className="mt-2 text-[12px] text-muted">
                Preview mode: enter any 6 digits to verify.
              </p>
            </div>

            <button
              type="submit"
              disabled={pendingSubmit}
              className="group flex h-12 w-full items-center justify-center gap-2 rounded-[6px] bg-ink px-5 text-[14px] font-bold text-on-dark shadow-[var(--shadow-card)] transition-all duration-150 hover:bg-ink-soft hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <ShieldCheck className="h-4 w-4 text-gold" strokeWidth={1.8} aria-hidden="true" />
              <span>{pendingSubmit ? 'Verifying...' : 'Verify & continue'}</span>
            </button>

            <div className="flex items-center justify-between border-t border-line pt-4 text-[13px]">
              <span className="text-muted">Did not receive the SMS?</span>
              {countdown > 0 ? (
                <span className="font-medium text-muted">Resend in {countdown}s</span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  className="font-bold text-gold-text hover:text-ink underline underline-offset-4 cursor-pointer"
                >
                  Resend code
                </button>
              )}
            </div>
          </motion.form>
        )}

        {step === 'profile' && (
          <motion.form
            key="step-profile"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={profileForm.handleSubmit(onSubmitProfile)}
            noValidate
            className="space-y-4"
          >
            <div className="flex items-center gap-2 rounded-[6px] border border-notice-border bg-gold-tint px-3.5 py-2.5 text-[13px] font-medium text-notice-text">
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Number verified. Add your name and email to finish setup.</span>
            </div>

            <Input
              label="Full name or studio name"
              placeholder="e.g. Arjun Mehta"
              error={profileForm.formState.errors.name?.message}
              {...profileForm.register('name')}
            />
            <Input
              label="Email address"
              type="email"
              placeholder="name@company.com"
              error={profileForm.formState.errors.email?.message}
              {...profileForm.register('email')}
            />

            <button
              type="submit"
              disabled={pendingSubmit}
              className="group flex h-12 w-full items-center justify-center gap-2 rounded-[6px] bg-ink px-5 text-[14px] font-bold text-on-dark shadow-[var(--shadow-card)] transition-all duration-150 hover:bg-ink-soft hover:-translate-y-[1px] active:scale-[0.99] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span>{pendingSubmit ? 'Creating profile...' : 'Complete sign in'}</span>
              <ArrowRight
                className="h-4 w-4 text-gold transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.85}
                aria-hidden="true"
              />
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

export function LoginModal() {
  const { loginOpen, closeLogin } = useAuth();

  return (
    <Dialog.Root
      open={loginOpen}
      onOpenChange={(open) => {
        if (!open) closeLogin();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay backdrop-blur-[3px] animate-g1-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[6px] border border-on-dark-line bg-white shadow-[var(--shadow-modal)] max-h-[92vh] overflow-y-auto animate-g1-panel-in focus:outline-none"
        >
          {/* Dark charcoal atelier modal header */}
          <div className="relative bg-ink bg-drafting-grid-dark px-6 pb-6 pt-6 text-on-dark sm:px-7">
            <Dialog.Close
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-[6px] border border-on-dark-line bg-ink-soft text-on-dark-muted transition-colors duration-150 hover:border-gold hover:text-on-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </Dialog.Close>

            <div className="pr-10">
              <p className="text-[11px] font-black tracking-[0.14em] text-on-dark">
                GARMENTS<span className="text-gold">ONE</span>
              </p>
              <Dialog.Title className="mt-2 text-[22px] font-black leading-[1.15] tracking-[-0.02em] text-on-dark">
                Sign in to your account
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-[13px] leading-relaxed text-on-dark-muted">
                Access pattern downloads, saved items, order tracking and custom job quotes.
              </Dialog.Description>
            </div>
          </div>

          {loginOpen ? <LoginModalContent /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
