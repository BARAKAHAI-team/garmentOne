'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { addToBag, Bag, fetchBag, removeBagItem, updateBagItem } from '@/lib/shop';

interface BagCtx {
  bag: Bag | null;
  count: number;
  loading: boolean;
  refresh: () => Promise<void>;
  add: (variantId: string, qty?: number) => Promise<void>;
  setQty: (variantId: string, qty: number) => Promise<void>;
  remove: (variantId: string) => Promise<void>;
}
const Ctx = createContext<BagCtx | null>(null);

export function BagProvider({ children }: { children: ReactNode }) {
  const [bag, setBag] = useState<Bag | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setBag(await fetchBag());
    } catch {
      setBag(null); // not logged in or offline
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const value = useMemo<BagCtx>(() => ({
    bag,
    count: bag?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0,
    loading,
    refresh,
    add: async (id, qty = 1) => setBag(await addToBag(id, qty)),
    setQty: async (id, qty) => setBag(await updateBagItem(id, qty)),
    remove: async (id) => setBag(await removeBagItem(id)),
  }), [bag, loading, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useBag() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useBag must be used inside BagProvider');
  return c;
}