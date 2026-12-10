'use client';

import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import type { WishlistItem } from '@/types';
import { useToast } from './ToastProvider';

// TODO(integration): Sync wishlist with backend /api/me/wishlist.
const WISHLIST_STORAGE_KEY = 'g1_mock_wishlist_v1';
const EMPTY_WISHLIST: WishlistItem[] = [];

const wishlistListeners = new Set<() => void>();
let cachedWishlistRaw: string | null | undefined;
let cachedWishlistItems: WishlistItem[] = EMPTY_WISHLIST;

function notifyWishlist() {
  wishlistListeners.forEach((l) => l());
}

function subscribeWishlist(listener: () => void): () => void {
  wishlistListeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === WISHLIST_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    wishlistListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function getWishlistSnapshot(): WishlistItem[] {
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (raw !== cachedWishlistRaw) {
      cachedWishlistRaw = raw;
      cachedWishlistItems = raw ? (JSON.parse(raw) as WishlistItem[]) : EMPTY_WISHLIST;
    }
    return cachedWishlistItems;
  } catch {
    return EMPTY_WISHLIST;
  }
}

function getWishlistServerSnapshot(): WishlistItem[] {
  return EMPTY_WISHLIST;
}

function writeWishlist(next: WishlistItem[]) {
  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, serialized);
    cachedWishlistRaw = serialized;
    cachedWishlistItems = next;
  } catch {
    // ignore
  }
  notifyWishlist();
}

const subscribeHydration = () => () => {};

interface WishlistContextValue {
  items: WishlistItem[];
  hydrated: boolean;
  isWishlisted: (id: string) => boolean;
  toggleItem: (item: WishlistItem) => void;
  removeItem: (id: string) => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(
    subscribeWishlist,
    getWishlistSnapshot,
    getWishlistServerSnapshot
  );
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false
  );
  const { showToast } = useToast();

  const isWishlisted = useCallback(
    (id: string) => items.some((item) => item.id === id),
    [items]
  );

  const toggleItem = useCallback(
    (item: WishlistItem) => {
      const prev = getWishlistSnapshot();
      const exists = prev.some((x) => x.id === item.id);
      const next = exists ? prev.filter((x) => x.id !== item.id) : [item, ...prev];
      writeWishlist(next);
      showToast(
        exists ? `${item.title} removed from wishlist.` : `${item.title} saved to wishlist.`
      );
    },
    [showToast]
  );

  const removeItem = useCallback((id: string) => {
    const prev = getWishlistSnapshot();
    writeWishlist(prev.filter((x) => x.id !== id));
  }, []);

  return (
    <WishlistContext.Provider value={{ items, hydrated, isWishlisted, toggleItem, removeItem }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
