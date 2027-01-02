'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { LogoMark } from '@/components/layout/Logo';
import { useAuth } from '@/context/AuthProvider';
import {
  applySupabaseSession,
  sendPhoneOtp,
  verifyPhoneOtp,
} from '@/lib/auth/phone';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { cn } from '@/lib/cn';
import type { User } from '@/types';

const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Enter a valid 10-digit mobile number.'),
});

const nameSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
});

type PhoneFormValues = z.infer<typeof phoneSchema>;
type NameFormValues = z.infer<typeof nameSchema>;

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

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

function WelcomeAnimation({
  name,
  isReturning,
  onDone,
}: {
  name: string;
  isReturning: boolean;
  onDone: () => void;
}) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      doneRef.current();
    }, 1950);
    return () => window.clearTimeout(timer);
  }, []);

  const displayName = name && name !== 'Member' ? name : 'to Garments One';

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex flex-col items-center overflow-hidden px-6 pb-8 pt-9 text-center"
    >
      {/* Animated gold badge + halo + radial sparks */}
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span
          aria-hidden="true"
          className="animate-g1-welcome-halo absolute inset-1 rounded-full bg-gold/35"
        />
        <span
          aria-hidden="true"
          className="animate-g1-welcome-halo-2 absolute inset-1 rounded-full border-2 border-gold/50"
        />

        {SPARK_ANGLES.map((angle, i) => (
          <span
            key={angle}
            aria-hidden="true"
            style={
              {
                '--spark-angle': `${angle}deg`,
                animationDelay: `${160 + i * 25}ms`,
              } as React.CSSProperties
            }
            className={cn(
              'animate-g1-welcome-spark absolute h-2 w-2 rounded-full',
              i % 2 === 0 ? 'bg-gold' : 'bg-ink/75'
            )}
          />
        ))}

        <div className="animate-g1-welcome-pop relative flex h-20 w-20 items-center justify-center rounded-full bg-ink shadow-[0_10px_28px_-8px_rgba(233,185,46,0.55)]">
          <svg
            viewBox="0 0 64 64"
            className="h-20 w-20"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="32"
              cy="32"
              r="28"
              stroke="#E9B92E"
              strokeWidth="2.5"
              strokeLinecap="round"
              pathLength={1}
              className="animate-g1-welcome-ring"
            />
            <path
              d="M21 33.5L28.5 41L43.5 24"
              stroke="#E9B92E"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              className="animate-g1-welcome-check"
            />
          </svg>
        </div>
      </div>

      <p className="animate-g1-welcome-rise-1 mt-5 text-[12px] font-semibold uppercase tracking-[0.2em] text-gold-text">
        {isReturning ? 'Welcome back' : 'Welcome'}
      </p>
      <h2 className="animate-g1-welcome-rise-2 mt-1.5 text-[28px] font-black leading-[1.15] tracking-[-0.025em] text-ink">
        {displayName}
      </h2>
      <p className="animate-g1-welcome-rise-3 mt-2 text-[14px] text-muted">
        You&apos;re signed in &amp; ready to go.
      </p>

      {/* Bottom progress bar */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-cream">
        <div className="animate-g1-welcome-bar h-full w-full bg-gold" />
      </div>
    </div>
  );
}

function LoginModalContent({
  onStepChange,
}: {
  onStepChange: (step: 'phone' | 'otp' | 'name' | 'welcome') => void;
}) {
  const { completeLogin, closeLogin } = useAuth();

  const [step, setStep] = useState<'phone' | 'otp' | 'name' | 'welcome'>('phone');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [otpProvider, setOtpProvider] = useState<'dev' | 'msg91'>('dev');
  const [devOtpCode, setDevOtpCode] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [phoneApiError, setPhoneApiError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [pendingGoogle, setPendingGoogle] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);

  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);
  const [isReturningUser, setIsReturningUser] = useState(false);
  const finishedRef = useRef(false);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const phoneForm = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '' },
  });

  const nameForm = useForm<NameFormValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: { name: '' },
  });

  const goToStep = (next: 'phone' | 'otp' | 'name' | 'welcome') => {
    setStep(next);
    onStepChange(next);
  };

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const finishWelcome = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onStepChange('phone');
    completeLogin(verifiedUser ?? undefined);
  };

  const handleGoogleLogin = async () => {
    setGoogleError(null);
    if (!isSupabaseConfigured()) {
      setGoogleError('Google sign-in is not configured right now.');
      return;
    }

    setPendingGoogle(true);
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
        setPendingGoogle(false);
      }
    } catch {
      setGoogleError('Google sign-in is unavailable right now.');
      setPendingGoogle(false);
    }
  };

  const onSubmitPhone = async (values: PhoneFormValues) => {
    setPhoneApiError(null);
    setPendingSubmit(true);
    try {
      const res = await sendPhoneOtp(values.phone);
      setPhoneDigits(res.phone);
      setChallengeToken(res.challengeToken);
      setOtpProvider(res.provider);
      setDevOtpCode(res.devOtp ?? '');
      setOtpDigits(['', '', '', '', '', '']);
      setOtpError(null);
      goToStep('otp');
      setCountdown(30);
    } catch (err) {
      setPhoneApiError(err instanceof Error ? err.message : 'Could not send OTP. Try again.');
    } finally {
      setPendingSubmit(false);
    }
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

    setOtpError(null);
    setPendingSubmit(true);
    try {
      const res = await verifyPhoneOtp({
        phone: phoneDigits,
        otp: code,
        challengeToken,
      });

      if (res.mode === 'signed_in') {
        await applySupabaseSession(res.session);
        const mappedUser: User = {
          id: res.user.id,
          name: res.user.name,
          email: res.user.email,
          phone: res.user.phone,
          provider: 'phone',
          role: res.user.role,
          avatarUrl: null,
        };
        setVerifiedUser(mappedUser);

        const needsName =
          !mappedUser.name ||
          mappedUser.name === 'Member' ||
          mappedUser.name === 'User';

        if (needsName) {
          setIsReturningUser(false);
          setNameError(null);
          goToStep('name');
        } else {
          setIsReturningUser(true);
          goToStep('welcome');
        }
      }
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Verification failed. Try again.');
    } finally {
      setPendingSubmit(false);
    }
  };

  const onSubmitName = async (values: NameFormValues) => {
    if (!verifiedUser) return;
    setNameError(null);
    setPendingSubmit(true);
    try {
      const cleanName = values.name.trim();
      const supabase = createClient();
      const { error: profileErr } = await supabase
        .from('profiles')
        .update({ full_name: cleanName })
        .eq('id', verifiedUser.id);
      if (profileErr) {
        throw new Error(profileErr.message || 'Could not save your name.');
      }
      await supabase.auth
        .updateUser({ data: { full_name: cleanName } })
        .catch(() => {});

      setVerifiedUser({ ...verifiedUser, name: cleanName });
      goToStep('welcome');
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Could not save your name.');
    } finally {
      setPendingSubmit(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || pendingSubmit) return;
    setPendingSubmit(true);
    setOtpError(null);
    try {
      const res = await sendPhoneOtp(phoneDigits);
      setChallengeToken(res.challengeToken);
      setOtpProvider(res.provider);
      setDevOtpCode(res.devOtp ?? '');
      setOtpDigits(['', '', '', '', '', '']);
      setCountdown(30);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Could not resend OTP.');
    } finally {
      setPendingSubmit(false);
    }
  };

  if (step === 'welcome' && verifiedUser) {
    return (
      <WelcomeAnimation
        name={verifiedUser.name}
        isReturning={isReturningUser}
        onDone={finishWelcome}
      />
    );
  }

  const phoneError = phoneForm.formState.errors.phone?.message;

  return (
    <div className="px-6 py-6 sm:px-7">
      {step === 'phone' && (
        <div className="animate-g1-fade-in space-y-5">
          <button
            type="button"
            disabled={pendingGoogle || pendingSubmit}
            onClick={handleGoogleLogin}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-[10px] border border-line bg-paper px-4 text-[15px] font-semibold text-ink transition-colors duration-150 hover:border-ink hover:bg-cream disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            <GoogleLogoSvg />
            <span>{pendingGoogle ? 'Redirecting to Google...' : 'Continue with Google'}</span>
          </button>
          {googleError && (
            <p role="alert" className="text-[13px] font-medium text-error">
              {googleError}
            </p>
          )}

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
                  phoneError || phoneApiError ? 'border-error' : 'border-line focus-within:border-ink'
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
                  aria-invalid={Boolean(phoneError || phoneApiError)}
                  className="h-full w-full bg-transparent px-3.5 text-[16px] text-ink tabular-nums placeholder:text-muted focus:outline-none"
                  {...phoneForm.register('phone')}
                />
              </div>
              {(phoneError || phoneApiError) && (
                <p role="alert" className="text-[13px] font-medium text-error">
                  {phoneError || phoneApiError}
                </p>
              )}

              <div className="mt-1.5 flex items-start gap-2.5 rounded-[6px] border border-line bg-cream px-3 py-2.5 text-[12px] leading-[1.55] text-muted">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-gold-text"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p>
                  Your mobile number is used only for account verification and order updates. Protected under our{' '}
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
              disabled={pendingSubmit || pendingGoogle}
              className="flex h-12 w-full items-center justify-center rounded-[10px] bg-gold px-5 text-[15px] font-semibold text-ink transition-colors duration-150 hover:bg-gold-hover disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {pendingSubmit ? 'Sending...' : 'Send OTP'}
            </button>
          </form>
        </div>
      )}

      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} noValidate className="animate-g1-fade-in space-y-5">
          <div className="flex items-center justify-between text-[14px]">
            <span className="text-ink tabular-nums">
              Code sent to <strong>+91 {phoneDigits}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                goToStep('phone');
                setOtpError(null);
              }}
              className="text-[14px] font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
            >
              Change
            </button>
          </div>

          {otpProvider === 'dev' && devOtpCode && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-[6px] border border-notice-border bg-notice-bg px-3.5 py-2.5 text-[13px] text-notice-text"
            >
              <div>
                <span className="font-medium">Testing OTP: </span>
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
            {pendingSubmit ? 'Verifying...' : 'Verify OTP'}
          </button>

          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted">
              {otpProvider === 'dev' ? 'SMS testing mode (expires in 5m)' : 'SMS code expires in 5m'}
            </span>
            {countdown > 0 ? (
              <span className="text-muted tabular-nums">Resend ({countdown}s)</span>
            ) : (
              <button
                type="button"
                disabled={pendingSubmit}
                onClick={handleResend}
                className="font-medium text-gold-text underline underline-offset-4 hover:text-ink cursor-pointer"
              >
                Resend
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'name' && (
        <form
          onSubmit={nameForm.handleSubmit(onSubmitName)}
          noValidate
          className="animate-g1-fade-in space-y-4"
        >
          <p className="text-[14px] leading-[1.5] text-muted">
            Mobile verified. Tell us your name so we can personalize your account.
          </p>

          <Input
            label="Your name"
            placeholder="e.g. Aarav Sharma"
            autoFocus
            error={nameForm.formState.errors.name?.message || nameError || undefined}
            {...nameForm.register('name')}
          />

          <button
            type="submit"
            disabled={pendingSubmit}
            className="flex h-12 w-full items-center justify-center rounded-[10px] bg-gold px-5 text-[15px] font-semibold text-ink transition-colors duration-150 hover:bg-gold-hover disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {pendingSubmit ? 'Saving...' : 'Continue'}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setIsReturningUser(false);
                goToStep('welcome');
              }}
              className="text-[13px] font-medium text-muted underline underline-offset-4 transition-colors hover:text-ink cursor-pointer"
            >
              Skip for now
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function LoginModal() {
  const { loginOpen, closeLogin } = useAuth();
  const [modalStep, setModalStep] = useState<'phone' | 'otp' | 'name' | 'welcome'>('phone');
  const displayedStep = loginOpen ? modalStep : 'phone';

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setModalStep('phone');
      closeLogin();
    }
  };

  return (
    <Dialog.Root open={loginOpen} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay animate-g1-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[10px] border border-line bg-paper shadow-[var(--shadow-floating)] max-h-[92vh] overflow-y-auto animate-g1-panel-in focus:outline-none"
        >
          {displayedStep !== 'welcome' ? (
            <div className="relative border-b border-line bg-cream px-6 py-5 text-ink sm:px-7">
              <Dialog.Close
                aria-label="Close sign in dialog"
                className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-[6px] border border-transparent text-muted transition-colors duration-150 hover:border-line hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold cursor-pointer"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </Dialog.Close>

              <LogoMark size="sm" />
              <Dialog.Title className="mt-2.5 text-[22px] font-semibold tracking-[-0.01em] text-ink">
                {displayedStep === 'name' ? 'One quick thing' : 'Sign in'}
              </Dialog.Title>
            </div>
          ) : (
            <Dialog.Title className="sr-only">Welcome to Garments One</Dialog.Title>
          )}

          {loginOpen ? <LoginModalContent onStepChange={setModalStep} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
