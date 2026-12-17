'use client';
import { useState, useEffect, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSession } from '@/components/session';
import { createClient } from '@/lib/supabase/client';
import { publicEnv } from '@/lib/env';
import { safeNext } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/feedback';

export default function SignIn() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const account = useSession();
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (account.profile) window.location.replace(next);
  }, [account.profile, next]);
  const demo = publicEnv.demo;
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const auth = createClient().auth;
      const { error } = !e
        ? await auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: location.origin + '/sign-in?next=' + encodeURIComponent(next) },
          })
        : sent
          ? await auth.verifyOtp({ phone, token: otp, type: 'sms' })
          : await auth.signInWithOtp({ phone });
      if (error) throw error;
      if (e) setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-card panel stack">
      <div>
        <p className="kicker">Garments One</p>
        <h1>Sign in</h1>
        <p className="muted">
          {next.startsWith('/admin')
            ? 'Use your administrator account to continue.'
            : next.startsWith('/journal')
              ? 'Sign in to join the discussion.'
              : 'Sign in to Garments One.'}
        </p>
      </div>
      <Alert message={error || account.error || params.get('error_description')} />
      {!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey ? (
        <Alert message="Sign-in hasn’t been configured yet." />
      ) : account.token ? (
        <p role="status">
          {account.error ? 'Use the sign-out button in the header to switch accounts.' : 'Signing you in…'}
        </p>
      ) : (
        <>
          {demo ? (
            <div className="notice space-y-2">
              <strong>Local demo only</strong>
              <p>
                Select a role, then use code <b>123456</b>. No SMS is sent.
              </p>
              <div className="flex gap-2">
                {['Admin', 'Reader'].map((role, i) => (
                  <Button
                    key={role}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPhone('+91900000000' + (i + 1));
                      setSent(false);
                      setOtp('');
                    }}
                  >
                    {role}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            !sent && (
              <>
                <Button variant="outline" disabled={busy} onClick={() => submit()}>
                  Continue with Google
                </Button>
                <span className="divider">or</span>
              </>
            )
          )}
          <form onSubmit={submit} className="stack">
            <label>
              Mobile number
              <Input
                type="tel"
                autoComplete="tel"
                required
                pattern="\+[1-9][0-9]{7,14}"
                readOnly={sent}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\s/g, ''))}
              />
              <small>Include the country code.</small>
            </label>
            {sent && (
              <label>
                Verification code
                <Input
                  required
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  minLength={4}
                  maxLength={10}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.trim())}
                />
              </label>
            )}
            <Button type="submit" disabled={busy || account.loading}>
              {busy ? 'Please wait…' : sent ? 'Verify & sign in' : 'Send code'}
            </Button>
            {sent && (
              <Button
                variant="ghost"
                onClick={() => {
                  setSent(false);
                  setOtp('');
                }}
              >
                Change number or resend
              </Button>
            )}
          </form>
        </>
      )}
    </div>
  );
}
