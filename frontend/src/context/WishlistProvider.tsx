'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  GarmentIllustrationType,
  PatternCategorySlug,
  PatternFormat,
  WishlistItem,
} from '@/types';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

const LEGACY_WISHLIST_KEY = 'g1_mock_wishlist_v1';
const EMPTY_WISHLIST: WishlistItem[] = [];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(v: string | undefined): v is string {
  return Boolean(v && UUID_REGEX.test(v));
}

const CATEGORY_LABELS: Record<PatternCategorySlug, string> = {
  mens: "Men's wear",
  womens: "Women's wear",
  kids: 'Kids and babywear',
  innerwear: 'Innerwear and activewear',
};

function mapWishlistRow(row: Record<string, unknown>): WishlistItem | null {
  const kind = row.kind as WishlistItem['kind'];

  if (kind === 'pattern') {
    const pat = row.patterns as Record<string, unknown> | null;
    if (!pat) return null;
    const cat = (pat.category_slug as PatternCategorySlug) ?? 'mens';
    const formats = Array.isArray(pat.formats) ? (pat.formats as PatternFormat[]) : ['PDF'];
    return {
      id: String(pat.id),
      kind: 'pattern',
      slug: String(pat.slug ?? ''),
      category: cat,
      title: String(pat.title ?? ''),
      subtitle: `${CATEGORY_LABELS[cat] ?? cat}, ${formats.join(', ')}`,
      price: Boolean(pat.is_free) ? 0 : Number(pat.price_inr ?? 0),
      isFree: Boolean(pat.is_free),
      illustration: (pat.illustration as GarmentIllustrationType) ?? 'shirt',
      image: null,
    };
  }

  const prod = row.products as Record<string, unknown> | null;
  if (!prod) return null;
  const rawImg = (prod.image_url as string | null) ?? null;
  return {
    id: String(prod.id),
    kind: 'product',
    slug: String(prod.slug ?? ''),
    category: String(prod.category_label ?? 'Essentials'),
    title: String(prod.name ?? ''),
    subtitle: String(prod.short_description ?? ''),
    price: Number(prod.price_inr ?? 0),
    illustration: (prod.illustration as GarmentIllustrationType) ?? 'tshirt',
    image: rawImg && !rawImg.startsWith('/images/cat-') ? rawImg : null,
  };
}

interface WishlistContextValue {
  items: WishlistItem[];
  hydrated: boolean;
  isWishlisted: (id: string) => boolean;
  toggleItem: (item: WishlistItem) => void;
  removeItem: (id: string) => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  const { showToast } = useToast();
  const [wishlistState, setWishlistState] = useState<{
    userId: string | null;
    items: WishlistItem[];
  }>({
    userId: null,
    items: EMPTY_WISHLIST,
  });

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_WISHLIST_KEY);
    } catch {
      // ignore
    }
  }, []);

  const activeUserId = user?.id ?? null;
  const activeDbUserId =
    user && isSupabaseConfigured() && isUuid(user.id) ? user.id : null;

  useEffect(() => {
    if (!activeUserId) return;

    let cancelled = false;
    const load = async () => {
      if (!activeDbUserId) {
        let localItems: WishlistItem[] = EMPTY_WISHLIST;
        try {
          const raw = window.localStorage.getItem(`g1_preview_wishlist_${activeUserId}`);
          if (raw) localItems = JSON.parse(raw) as WishlistItem[];
        } catch {
          localItems = EMPTY_WISHLIST;
        }
        if (!cancelled) {
          setWishlistState({ userId: activeUserId, items: localItems });
        }
        return;
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('wishlist_items')
          .select(
            'id, kind, patterns(id, slug, title, category_slug, formats, is_free, price_inr, illustration), products(id, slug, name, category_label, short_description, price_inr, illustration, image_url)'
          )
          .eq('user_id', activeDbUserId)
          .order('created_at', { ascending: false });

        if (!cancelled) {
          const mapped =
            !error && data
              ? data
                  .map((r) => mapWishlistRow(r as unknown as Record<string, unknown>))
                  .filter((x): x is WishlistItem => Boolean(x))
              : EMPTY_WISHLIST;
          setWishlistState({ userId: activeDbUserId, items: mapped });
        }
      } catch {
        if (!cancelled) {
          setWishlistState({ userId: activeDbUserId, items: EMPTY_WISHLIST });
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeUserId, activeDbUserId]);

  const items = useMemo(
    () =>
      activeUserId && wishlistState.userId === activeUserId
        ? wishlistState.items
        : EMPTY_WISHLIST,
    [activeUserId, wishlistState]
  );

  const hydrated =
    status !== 'loading' && (!activeUserId || wishlistState.userId === activeUserId);

  const persistLocalWishlist = useCallback((userId: string, nextItems: WishlistItem[]) => {
    try {
      window.localStorage.setItem(`g1_preview_wishlist_${userId}`, JSON.stringify(nextItems));
    } catch {
      // ignore
    }
  }, []);

  const isWishlisted = useCallback(
    (id: string) => items.some((item) => item.id === id),
    [items]
  );

  const toggleItem = useCallback(
    (item: WishlistItem) => {
      if (!activeUserId) return;
      const exists = items.some((x) => x.id === item.id);
      setWishlistState((prev) => {
        const current = prev.userId === activeUserId ? prev.items : EMPTY_WISHLIST;
        const nextItems = exists
          ? current.filter((x) => x.id !== item.id)
          : [item, ...current];
        if (!activeDbUserId) {
          persistLocalWishlist(activeUserId, nextItems);
        }
        return {
          userId: activeUserId,
          items: nextItems,
        };
      });
      showToast(
        exists ? `${item.title} removed from wishlist.` : `${item.title} saved to wishlist.`
      );

      if (!activeDbUserId || !isSupabaseConfigured() || !isUuid(item.id)) return;
      const supabase = createClient();

      void (async () => {
        try {
          if (exists) {
            const col = item.kind === 'pattern' ? 'pattern_id' : 'product_id';
            await supabase
              .from('wishlist_items')
              .delete()
              .eq('user_id', activeDbUserId)
              .eq(col, item.id);
          } else {
            await supabase.from('wishlist_items').insert({
              user_id: activeDbUserId,
              kind: item.kind,
              pattern_id: item.kind === 'pattern' ? item.id : null,
              product_id: item.kind === 'product' ? item.id : null,
            });
          }
        } catch (err) {
          console.error('[WishlistProvider/toggleItem]', err);
        }
      })();
    },
    [activeUserId, activeDbUserId, items, persistLocalWishlist, showToast]
  );

  const removeItem = useCallback(
    (id: string) => {
      if (!activeUserId) return;
      const target = items.find((x) => x.id === id);
      setWishlistState((prev) => {
        const nextItems = prev.items.filter((x) => x.id !== id);
        if (!activeDbUserId) {
          persistLocalWishlist(activeUserId, nextItems);
        }
        return {
          userId: prev.userId,
          items: nextItems,
        };
      });

      if (!activeDbUserId || !isSupabaseConfigured() || !isUuid(id)) return;
      const supabase = createClient();
      void (async () => {
        try {
          if (target) {
            const col = target.kind === 'pattern' ? 'pattern_id' : 'product_id';
            await supabase.from('wishlist_items').delete().eq('user_id', activeDbUserId).eq(col, id);
          } else {
            await supabase
              .from('wishlist_items')
              .delete()
              .eq('user_id', activeDbUserId)
              .or(`pattern_id.eq.${id},product_id.eq.${id}`);
          }
        } catch (err) {
          console.error('[WishlistProvider/removeItem]', err);
        }
      })();
    },
    [activeUserId, activeDbUserId, items, persistLocalWishlist]
  );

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
