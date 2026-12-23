'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { LogoMark } from '@/components/layout/Logo';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ADMIN_EMAILS, isAdminEmail, isAdminPhone } from '@/lib/admin';
import { publicEnv } from '@/lib/env';
import { cn } from '@/lib/cn';

const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a valid 10-digit mobile number.'),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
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

function generateDevOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function LoginModalContent() {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const { completeLogin, closeLogin } = useAuth();
  const { showToast } = useToast();

  const isEcommerceSection =
    pathname.startsWith('/shop') ||
    pathname.startsWith('/bag') ||
    pathname.startsWith('/checkout');

  const [showMobileOtp, setShowMobileOtp] = useState(isEcommerceSection);

  const [step, setStep] = useState<'phone' | 'otp' | 'profile'>('phone');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [devOtpCode, setDevOtpCode] = useState<string>('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);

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
    setGoogleError(null);
    setPendingSubmit(true);

    if (isSupabaseConfigured()) {
      try {
        const supabase = createClient();
        const returnTo = `${window.location.pathname}${window.location.search}`;
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(returnTo)}`,
          },
        });
        if (error) {
          setGoogleError(error.message || 'Could not start Google sign-in.');
          setPendingSubmit(false);
        }
      } catch {
        setGoogleError('Google sign-in is unavailable right now.');
        setPendingSubmit(false);
      }
      return;
    }

    await new Promise((r) => setTimeout(r, 250));
    setPendingSubmit(false);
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
    setDevOtpCode(publicEnv.devOtpMode ? generateDevOtp() : '');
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
      setOtpError('Enter the 6-digit code.');
      return;
    }
    if (publicEnv.devOtpMode && devOtpCode && code !== devOtpCode) {
      setOtpError('Incorrect OTP. Enter the dev code displayed above.');
      return;
    }
    setPendingSubmit(true);
    await new Promise((r) => setTimeout(r, 240));
    setPendingSubmit(false);

    const existing = getStoredProfile(phoneDigits);
    const phoneAdmin = isAdminPhone(phoneDigits);
    if (existing) {
      const cleanEmail =
        phoneAdmin &&
        existing.name === 'Admin' &&
        ADMIN_EMAILS.includes(existing.email.trim().toLowerCase())
          ? ''
          : existing.email;
      if (cleanEmail !== existing.email) {
        saveStoredProfile(phoneDigits, { name: existing.name, email: '' });
      }
      const admin = isAdminEmail(cleanEmail) || phoneAdmin;
      completeLogin({
        id: `user-${phoneDigits}`,
        name: existing.name,
        email: cleanEmail,
        phone: `+91 ${phoneDigits}`,
        provider: 'phone',
        role: admin ? 'admin' : 'user',
      });
      showToast(`Signed in as ${existing.name}.`);
      if (admin) {
        router.push('/admin');
      }
    } else if (phoneAdmin) {
      saveStoredProfile(phoneDigits, { name: 'Admin', email: '' });
      completeLogin({
        id: `user-${phoneDigits}`,
        name: 'Admin',
        email: '',
        phone: `+91 ${phoneDigits}`,
        provider: 'phone',
        role: 'admin',
      });
      showToast('Signed in as Admin.');
      router.push('/admin');
    } else {
      setStep('profile');
    }
  };

  const handleResend = () => {
    if (countdown > 0) return;
    if (publicEnv.devOtpMode) {
      setDevOtpCode(generateDevOtp());
      setOtpDigits(['', '', '', '', '', '']);
    }
    setCountdown(30);
    setOtpError(null);
    showToast(`Code resent to +91 ${phoneDigits}.`);
  };

  const onSubmitProfile = async (values: ProfileFormValues) => {
    setPendingSubmit(true);
    await new Promise((r) => setTimeout(r, 200));
    setPendingSubmit(false);
    saveStoredProfile(phoneDigits, { name: values.name, email: values.email });
    const admin = isAdminEmail(values.email) || isAdminPhone(phoneDigits);
    completeLogin({
      id: `user-${phoneDigits}`,
      name: values.name,
      email: values.email,
      phone: `+91 ${phoneDigits}`,
      provider: 'phone',
      role: admin ? 'admin' : 'user',
    });
    showToast(`Welcome, ${values.name}.`);
    if (admin) {
      router.push('/admin');
    }
  };

  const phoneError = phoneForm.formState.errors.phone?.message;

  return (
    <div className="px-6 py-6 sm:px-7">
      {step === 'phone' && (
        <div className="animate-g1-fade-in space-y-5">
          <button
            type="button"
            disabled={pendingSubmit}
            onClick={handleGoogleLogin}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-[10px] border border-line bg-paper px-4 text-[15px] font-semibold text-ink transition-colors duration-150 hover:border-ink hover:bg-cream disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <GoogleLogoSvg />
            <span>{pendingSubmit ? 'Redirecting to Google...' : 'Continue with Google'}</span>
          </button>
          {googleError && (
            <p role="alert" className="text-[13px] font-medium text-error">
              {googleError}
            </p>
          )}

          {!isEcommerceSection && !showMobileOtp ? (
            <div className="space-y-3 text-center">
              <p className="text-[13px] leading-[1.55] text-muted">
                Sign in with your Gmail account for patterns, fabric calculator, custom jobs, and journal. No OTP verification required.
              </p>
              <button
                type="button"
                onClick={() => setShowMobileOtp(true)}
                className="text-[13px] font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
              >
                Use mobile OTP instead (for store orders)
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-line" />
                <span className="text-[13px] text-muted">or</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              <form onSubmit={phoneForm.handleSubmit(onSubmitPhone)} noValidate className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="login-mobile-input" className="text-[14px] font-medium text-ink">
                    Mobile number
                  </label>
                  <div
                    className={cn(
                      'flex h-12 w-full items-center overflow-hidden rounded-[6px] border bg-paper transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
                      phoneError ? 'border-error' : 'border-line focus-within:border-ink'
                    )}
                  >
                    <span className="flex h-full items-center border-r border-line bg-cream px-3.5 text-[14px] font-medium text-ink tabular-nums select-none">
                      +91
                    </span>
                    <input
                      id="login-mobile-input"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="10-digit number"
                      aria-invalid={Boolean(phoneError)}
                      className="h-full w-full bg-transparent px-3.5 text-[16px] text-ink tabular-nums placeholder:text-muted focus:outline-none"
                      {...phoneForm.register('phone')}
                    />
                  </div>
                  {phoneError && (
                    <p role="alert" className="text-[13px] font-medium text-error">
                      {phoneError}
                    </p>
                  )}

                  <div className="mt-1.5 flex items-start gap-2.5 rounded-[6px] border border-line bg-cream px-3 py-2.5 text-[12px] leading-[1.55] text-muted">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-gold-text"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <p>
                      Your mobile number is collected only for account verification and order-related communication. We will not use your number for unnecessary calls, promotional messages, or spam. Your personal information remains confidential and is protected in accordance with our{' '}
                      <Link
                        href="/privacy"
                        onClick={() => closeLogin()}
                        className="font-semibold text-gold-text underline underline-offset-2 hover:text-ink"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={pendingSubmit}
                  className="flex h-12 w-full items-center justify-center rounded-[10px] bg-gold px-5 text-[15px] font-semibold text-ink transition-colors duration-150 hover:bg-gold-hover disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                  {pendingSubmit ? 'Sending...' : 'Send OTP'}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {step === 'otp' && (
        <form
          onSubmit={handleVerifyOtp}
          noValidate
          className="animate-g1-fade-in space-y-5"
        >
          <div className="flex items-center justify-between text-[14px]">
            <span className="text-ink tabular-nums">
              Code sent to <strong>+91 {phoneDigits}</strong>
            </span>
            <button
              type="button"
              onClick={() => setStep('phone')}
              className="text-[14px] font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              Change
            </button>
          </div>

          {publicEnv.devOtpMode && devOtpCode && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-[6px] border border-notice-border bg-notice-bg px-3.5 py-2.5 text-[13px] text-notice-text"
            >
              <div>
                <span className="font-medium">Dev mode OTP: </span>
                <strong className="font-bold tracking-[0.14em] text-ink tabular-nums">
                  {devOtpCode}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOtpDigits(devOtpCode.split(''));
                  setOtpError(null);
                }}
                className="shrink-0 rounded-[4px] border border-ink/30 bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink transition-colors hover:bg-cream cursor-pointer"
              >
                Fill code
              </button>
            </div>
          )}

          <div>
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
                    'h-12 w-full rounded-[6px] border-[1.5px] text-center text-[18px] font-semibold text-ink tabular-nums transition-colors duration-150 focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-gold',
                    digit ? 'border-ink bg-cream-warm' : 'border-ink/45 bg-paper'
                  )}
                />
              ))}
            </div>
            {otpError && (
              <p role="alert" className="mt-2 text-[13px] font-medium text-error">
                {otpError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={pendingSubmit}
            className="flex h-12 w-full items-center justify-center rounded-[10px] bg-gold px-5 text-[15px] font-semibold text-ink transition-colors duration-150 hover:bg-gold-hover disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {pendingSubmit ? 'Verifying...' : 'Verify'}
          </button>

          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted">
              {publicEnv.devOtpMode
                ? 'Dev OTP mode active'
                : 'Any 6 digits accepted in preview'}
            </span>
            {countdown > 0 ? (
              <span className="text-muted tabular-nums">Resend ({countdown}s)</span>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                className="font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
              >
                Resend
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'profile' && (
        <form
          onSubmit={profileForm.handleSubmit(onSubmitProfile)}
          noValidate
          className="animate-g1-fade-in space-y-4"
        >
          <div className="flex items-center gap-2 text-[14px] font-medium text-ink">
            <CheckCircle2 className="h-4 w-4 text-gold-text" strokeWidth={1.5} aria-hidden="true" />
            <span>Mobile verified. Complete your profile:</span>
          </div>

          <Input
            label="Full name"
            placeholder="Your name"
            error={profileForm.formState.errors.name?.message}
            {...profileForm.register('name')}
          />
          <Input
            label="Email"
            type="email"
            placeholder="name@company.com"
            error={profileForm.formState.errors.email?.message}
            {...profileForm.register('email')}
          />

          <button
            type="submit"
            disabled={pendingSubmit}
            className="flex h-12 w-full items-center justify-center rounded-[10px] bg-gold px-5 text-[15px] font-semibold text-ink transition-colors duration-150 hover:bg-gold-hover disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {pendingSubmit ? 'Saving...' : 'Continue'}
          </button>
        </form>
      )}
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
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay animate-g1-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[10px] border border-line bg-paper shadow-[var(--shadow-floating)] max-h-[92vh] overflow-y-auto animate-g1-panel-in focus:outline-none"
        >
          <div className="relative border-b border-line bg-cream px-6 py-5 text-ink sm:px-7">
            <Dialog.Close
              aria-label="Close sign in dialog"
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-[6px] border border-transparent text-muted transition-colors duration-150 hover:border-line hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </Dialog.Close>

            <LogoMark size="sm" />
            <Dialog.Title className="mt-2.5 text-[22px] font-semibold tracking-[-0.01em] text-ink">
              Sign in
            </Dialog.Title>
          </div>

          {loginOpen ? <LoginModalContent /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
