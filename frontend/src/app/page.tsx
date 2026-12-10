import { publicEnv } from '@/lib/env';

type Health = { status: string; service: string; timestamp: string };

async function getHealth(): Promise<Health | null> {
  try {
    const res = await fetch(`${publicEnv.apiUrl}/health`, { cache: 'no-store' });
    return res.ok ? ((await res.json()) as Health) : null;
  } catch {
    return null;
  }
}

export default async function Home() {
  const health = await getHealth();
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-3xl font-bold">Garments One</h1>
      <p className="text-gray-600">Platform scaffold is running.</p>
      <div className="rounded-lg border p-4 text-sm">
        <div className="font-semibold">Backend status</div>
        {health ? (
          <div className="text-green-600">● {health.status} — {health.service}</div>
        ) : (
          <div className="text-red-600">● unreachable (is the backend running at {publicEnv.apiUrl}?)</div>
        )}
      </div>
    </main>
  );
}
