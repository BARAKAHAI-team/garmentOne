'use client';

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { calculateShipping } from '@/lib/config';
import type { BagItem } from '@/types';
import { useToast } from './ToastProvider';

// TODO(integration): Sync bag state with backend /api/bag when authenticated.
const BAG_STORAGE_KEY = 'g1_mock_bag_v1';
const EMPTY_BAG: BagItem[] = [];

const bagListeners = new Set<() => void>();
let cachedBagRaw: string | null | undefined;
let cachedBagItems: BagItem[] = EMPTY_BAG;

function notifyBag() {
  bagListeners.forEach((l) => l());
}

function subscribeBag(listener: () => void): () => void {
  bagListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === BAG_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    bagListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function getBagSnapshot(): BagItem[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (raw !== cachedBagRaw) {
      cachedBagRaw = raw;
      cachedBagItems = raw ? (JSON.parse(raw) as BagItem[]) : EMPTY_BAG;
    }
    return cachedBagItems;
  } catch {
    return EMPTY_BAG;
  }
}

function getBagServerSnapshot(): BagItem[] {
  return EMPTY_BAG;
}

function writeBag(next: BagItem[]) {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(BAG_STORAGE_KEY, serialized);
    cachedBagRaw = serialized;
    cachedBagItems = next;
  } catch {
    // ignore
  }
  notifyBag();
}

const subscribeHydration = () => () => {};

interface BagContextValue {
  items: BagItem[];
  hydrated: boolean;
  itemCount: number;
  subtotal: number;
  physicalSubtotal: number;
  shipping: number;
  total: number;
  hasPhysicalItems: boolean;
  addItem: (item: BagItem) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearBag: () => void;
}

const BagContext = createContext<BagContextValue | null>(null);

export function BagProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribeBag, getBagSnapshot, getBagServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );
  const { showToast } = useToast();

  const addItem = useCallback(
    (item: BagItem) => {
      const prev = getBagSnapshot();
      const existingIndex = prev.findIndex((i) => i.id === item.id);
      if (existingIndex >= 0) {
        if (item.type === 'digital') {
          showToast(`${item.title} is already in your bag.`);
          return;
        }
        const next = prev.map((existing, idx) =>
          idx === existingIndex
            ? { ...existing, quantity: existing.quantity + item.quantity }
            : existing
        );
        writeBag(next);
      } else {
        writeBag([...prev, item]);
      }
      showToast(`${item.title} added to bag.`);
    },
    [showToast]
  );

  const removeItem = useCallback((id: string) => {
    const prev = getBagSnapshot();
    writeBag(prev.filter((item) => item.id !== id));
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    const prev = getBagSnapshot();
    const clamped = Math.max(1, Math.min(20, quantity));
    writeBag(
      prev.map((item) =>
        item.id === id && item.type !== 'digital' ? { ...item, quantity: clamped } : item
      )
    );
  }, []);

  const clearBag = useCallback(() => {
    writeBag(EMPTY_BAG);
  }, []);

  const summary = useMemo(() => {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const physicalSubtotal = items
      .filter((item) => item.type === 'physical' || item.type === 'print_addon')
      .reduce((sum, item) => sum + item.price * item.quantity, 0);
    const hasPhysicalItems = items.some(
      (item) => item.type === 'physical' || item.type === 'print_addon'
    );
    const shipping = calculateShipping(physicalSubtotal);
    const total = subtotal + shipping;
    return { itemCount, subtotal, physicalSubtotal, shipping, total, hasPhysicalItems };
  }, [items]);

  return (
    <BagContext.Provider
      value={{
        items,
        hydrated,
        ...summary,
        addItem,
        removeItem,
        updateQuantity,
        clearBag,
      }}
    >
      {children}
    </BagContext.Provider>
  );
}

export function useBag() {
  const ctx = useContext(BagContext);
  if (!ctx) throw new Error('useBag must be used within BagProvider');
  return ctx;
}
