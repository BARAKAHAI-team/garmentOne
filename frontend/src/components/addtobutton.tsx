'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useBag } from '@/context/BagContext';

export default function AddToBagButton({ variantId, stock, quantity = 1 }: {
  variantId: string | null; stock: number; quantity?: number;
}) {
  const { add } = useBag();
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'added'>('idle');
  const [error, setError] = useState('');

  const disabled = !variantId || stock <= 0 || state === 'busy';

  async function onClick() {
    if (!variantId) return;
    setError(''); setState('busy');
    try {
      await add(variantId, quantity);
      setState('added');
      setTimeout(() => setState('idle'), 2500);
    } catch (e: any) {
      setState('idle');
      if (e?.message === 'LOGIN_REQUIRED') return router.push('/login');
      setError(e?.message ?? 'Could not add to bag.');
    }
  }

  return (
    <div className="space-y-2">
      <button onClick={onClick} disabled={disabled}
        className="w-full rounded-full bg-stone-900 px-6 py-3.5 text-sm font-semibold tracking-wide text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-300">
        {!variantId ? 'Select a size' : stock <= 0 ? 'Out of stock' : state === 'busy' ? 'Adding…' : state === 'added' ? 'Added to bag ✓' : 'Add to bag'}
      </button>
      {state === 'added' && (
        <Link href="/bag" className="block text-center text-sm font-medium text-stone-700 underline underline-offset-4">View bag & checkout</Link>
      )}
      {error && <p role="alert" className="text-center text-sm text-red-600">{error}</p>}
    </div>
  );
}