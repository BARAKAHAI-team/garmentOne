import { Suspense } from 'react';
import { publicEnv } from '@/lib/env';

export const metadata = { alternates: { canonical: '/' } };

type Health = { status: string; service: string; timestamp: string };

async function getHealth(): Promise<Health | null> {
  try {
    const res = await fetch(`${publicEnv.apiUrl}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? ((await res.json()) as Health) : null;
  } catch {
    return null;
  }
}

async function BackendStatus() {
  const health = await getHealth();
  return health ? (
    <div className="text-green-700">● {health.status} — {health.service}</div>
  ) : (
    <div className="text-red-700">● unreachable (is the backend running at {publicEnv.apiUrl}?)</div>
  );
}

export default function Home() {
  return (
    <section className="platform-home" aria-labelledby="platform-name">
      <h1 id="platform-name">Garments One</h1>
      <p className="muted">Platform scaffold is running.</p>
      <div className="health-check" role="status">
        <div className="font-semibold">Backend status</div>
        <Suspense fallback={<div className="text-gray-500">Checking backend…</div>}>
          <BackendStatus />
        </Suspense>
      </div>
    </section>
  );
}
