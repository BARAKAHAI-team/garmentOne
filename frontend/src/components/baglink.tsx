'use client';
import Link from 'next/link';
import { useBag } from '@/context/BagContext';

export default function BagLink() {
  const { count } = useBag();
  return (
    <Link href="/bag" aria-label={`Shopping bag, ${count} items`}
      className="relative inline-flex items-center gap-2 rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 transition hover:border-stone-900">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M6 7h12l1 13H5L6 7z" /><path d="M9 7a3 3 0 016 0" />
      </svg>
      Bag
      {count > 0 && (
        <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-stone-900 px-1 text-[11px] text-white">
          {count}
        </span>
      )}
    </Link>
  );
}