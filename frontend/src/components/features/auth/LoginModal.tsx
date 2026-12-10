'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthProvider';
import { useToast } from '@/context/ToastProvider';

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

  return (
    <>
      {step === 'phone' && (
        <div className="space-y-5">
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={pendingSubmit}
            onClick={handleGoogleLogin}
          >
            Continue with Google
          </Button>

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="text-[12px] font-medium text-muted">or sign in with mobile</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={phoneForm.handleSubmit(onSubmitPhone)} noValidate className="space-y-4">
            <Input
              label="Mobile number"
              prefixText="+91"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              error={phoneForm.formState.errors.phone?.message}
              {...phoneForm.register('phone')}
            />
            <Button type="submit" className="w-full" disabled={pendingSubmit}>
              {pendingSubmit ? 'Sending code...' : 'Send OTP'}
            </Button>
          </form>
        </div>
      )}

      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
          <div className="flex items-center justify-between text-[13px] text-muted">
            <span>Enter 6-digit code sent to +91 {phoneDigits}</span>
            <button
              type="button"
              onClick={() => setStep('phone')}
              className="font-bold text-ink underline underline-offset-4 hover:text-gold-text cursor-pointer"
            >
              Change
            </button>
          </div>

          <div>
            <label className="mb-2 block text-[13px] font-bold text-ink">
              Verification code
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
                  className="h-12 w-full rounded-[4px] border border-input-border bg-white text-center text-[18px] font-bold text-ink transition-colors duration-150 focus:border-ink focus:outline-2 focus:outline-offset-2 focus:outline-ink"
                />
              ))}
            </div>
            {otpError && (
              <p role="alert" className="mt-2 text-[12px] font-medium text-error">
                {otpError}
              </p>
            )}
            <p className="mt-2 text-[12px] text-muted">
              Mock mode: any 6 digits are accepted.
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={pendingSubmit}>
            {pendingSubmit ? 'Verifying...' : 'Verify'}
          </Button>

          <div className="flex items-center justify-between pt-1 text-[13px]">
            <span className="text-muted">Did not receive the code?</span>
            {countdown > 0 ? (
              <span className="text-muted">Resend in {countdown}s</span>
            ) : (
              <button
                type="button"
                onClick={handleResend}
                className="font-bold text-ink underline underline-offset-4 hover:text-gold-text cursor-pointer"
              >
                Resend
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'profile' && (
        <form onSubmit={profileForm.handleSubmit(onSubmitProfile)} noValidate className="space-y-4">
          <p className="text-[13px] text-muted">
            Complete your account details to continue.
          </p>
          <Input
            label="Full name"
            placeholder="Your name or business name"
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
          <Button type="submit" className="w-full" disabled={pendingSubmit}>
            {pendingSubmit ? 'Saving...' : 'Continue'}
          </Button>
        </form>
      )}
    </>
  );
}

export function LoginModal() {
  const { loginOpen, closeLogin } = useAuth();

  return (
    <Modal
      open={loginOpen}
      onOpenChange={(open) => {
        if (!open) closeLogin();
      }}
      title="Sign in to Garments One"
      description="An account is needed to download files, save items to your wishlist, place orders and submit job enquiries."
    >
      {loginOpen ? <LoginModalContent /> : null}
    </Modal>
  );
}
