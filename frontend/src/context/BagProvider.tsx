'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { calculateShipping, DEFAULT_PHYSICAL_SHEET_PRICE_INR } from '@/lib/config';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { BagItem, GarmentIllustrationType, PatternCategorySlug, PatternFormat } from '@/types';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';

const LEGACY_KEYS = [
  'g1_mock_bag_v1',
  'g1_mock_orders_v1',
  'g1_mock_entitlements_v1',
  'g1_mock_addresses_v1',
  'g1_mock_jobs_v1',
];

const EMPTY_BAG: BagItem[] = [];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(v: string | undefined): v is string {
  return Boolean(v && UUID_REGEX.test(v));
}

function mapBagRow(row: Record<string, unknown>): BagItem | null {
  const itemType = row.item_type as BagItem['type'];
  const quantity = Number(row.quantity ?? 1);

  if (itemType === 'digital' || itemType === 'print_addon') {
    const pat = row.patterns as Record<string, unknown> | null;
    if (!pat) return null;
    const patId = String(pat.id);
    const title = String(pat.title ?? '');
    const isPrint = itemType === 'print_addon';
    return {
      id: `${itemType}:${patId}`,
      itemId: patId,
      slug: String(pat.slug ?? ''),
      category: pat.category_slug as PatternCategorySlug,
      title: isPrint ? `${title} — Physical Sheet` : title,
      type: itemType,
      price: isPrint
        ? Number(
            pat.print_price_inr && Number(pat.print_price_inr) > 0
              ? pat.print_price_inr
              : DEFAULT_PHYSICAL_SHEET_PRICE_INR
          )
        : Number(pat.price_inr ?? 0),
      quantity,
      variantLabel: isPrint ? 'Printed physical sheet' : undefined,
      formats: !isPrint && Array.isArray(pat.formats) ? (pat.formats as PatternFormat[]) : undefined,
      illustration: (pat.illustration as GarmentIllustrationType) ?? 'shirt',
      image: null,
    };
  }

  const prod = row.products as Record<string, unknown> | null;
  const variant = row.product_variants as Record<string, unknown> | null;
  if (!prod || !variant) return null;

  const prodId = String(prod.id);
  const variantId = String(variant.id);
  const rawImg = (prod.image_url as string | null) ?? null;
  return {
    id: `physical:${prodId}:${variantId}`,
    itemId: prodId,
    slug: String(prod.slug ?? ''),
    title: String(prod.name ?? ''),
    type: 'physical',
    price: Number(prod.price_inr ?? 0),
    quantity,
    variantId,
    variantLabel: `Size ${String(variant.size)}, ${String(variant.color)}`,
    illustration: (prod.illustration as GarmentIllustrationType) ?? 'tshirt',
    image: rawImg && !rawImg.startsWith('/images/cat-') ? rawImg : null,
  };
}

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
  ensureSynced: () => Promise<void>;
}

const BagContext = createContext<BagContextValue | null>(null);

export function BagProvider({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  const { showToast } = useToast();
  const [bagState, setBagState] = useState<{ userId: string | null; items: BagItem[] }>({
    userId: null,
    items: EMPTY_BAG,
  });
  const pendingWritesRef = useRef<Set<Promise<unknown>>>(new Set());

  const trackWrite = useCallback((task: Promise<unknown>) => {
    pendingWritesRef.current.add(task);
    void task.finally(() => {
      pendingWritesRef.current.delete(task);
    });
  }, []);

  const ensureSynced = useCallback(async () => {
    while (pendingWritesRef.current.size > 0) {
      await Promise.allSettled(Array.from(pendingWritesRef.current));
    }
  }, []);

  useEffect(() => {
    LEGACY_KEYS.forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
  }, []);

  const activeUserId = user?.id ?? null;
  const activeDbUserId =
    user && isSupabaseConfigured() && isUuid(user.id) ? user.id : null;

  useEffect(() => {
    if (!activeUserId) return;

    let cancelled = false;
    const load = async () => {
      if (!activeDbUserId) {
        let localItems: BagItem[] = EMPTY_BAG;
        try {
          const raw = window.localStorage.getItem(`g1_preview_bag_${activeUserId}`);
          if (raw) localItems = JSON.parse(raw) as BagItem[];
        } catch {
          localItems = EMPTY_BAG;
        }
        if (!cancelled) {
          setBagState({ userId: activeUserId, items: localItems });
        }
        return;
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('bag_items')
          .select(
            'id, item_type, quantity, patterns(id, slug, title, category_slug, formats, price_inr, print_price_inr, illustration), products(id, slug, name, price_inr, illustration, image_url), product_variants(id, size, color)'
          )
          .eq('user_id', activeDbUserId)
          .order('created_at', { ascending: true });

        if (!cancelled) {
          const mapped =
            !error && data
              ? data
                  .map((r) => mapBagRow(r as unknown as Record<string, unknown>))
                  .filter((x): x is BagItem => Boolean(x))
              : EMPTY_BAG;
          let extraPrintItems: BagItem[] = [];
          try {
            const raw = window.localStorage.getItem(`g1_preview_bag_${activeUserId}`);
            if (raw) {
              extraPrintItems = (JSON.parse(raw) as BagItem[]).filter((i) =>
                i.id.startsWith('digital_product:')
              );
            }
          } catch {
            extraPrintItems = [];
          }
          setBagState({ userId: activeDbUserId, items: [...mapped, ...extraPrintItems] });
        }
      } catch {
        if (!cancelled) {
          setBagState({ userId: activeDbUserId, items: EMPTY_BAG });
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeUserId, activeDbUserId]);

  const items = useMemo(
    () => (activeUserId && bagState.userId === activeUserId ? bagState.items : EMPTY_BAG),
    [activeUserId, bagState]
  );

  const hydrated = status !== 'loading' && (!activeUserId || bagState.userId === activeUserId);

  const persistLocalPreviewBag = useCallback(
    (userId: string, nextItems: BagItem[]) => {
      try {
        window.localStorage.setItem(`g1_preview_bag_${userId}`, JSON.stringify(nextItems));
      } catch {
        // ignore storage quota errors
      }
    },
    []
  );

  const addItem = useCallback(
    (item: BagItem) => {
      if (!activeUserId) return;
      const existingMatch = items.find((i) => i.id === item.id);
      if (existingMatch && item.type === 'digital') {
        showToast(`${item.title} is already in your bag.`);
        return;
      }

      const nextQty = existingMatch
        ? Math.min(20, existingMatch.quantity + item.quantity)
        : Math.min(20, item.quantity);

      setBagState((prev) => {
        const currentItems = prev.userId === activeUserId ? prev.items : EMPTY_BAG;
        const matched = currentItems.find((i) => i.id === item.id);
        const nextItems = matched
          ? matched.type === 'digital'
            ? currentItems
            : currentItems.map((existing) =>
                existing.id === item.id
                  ? { ...existing, quantity: Math.min(20, existing.quantity + item.quantity) }
                  : existing
              )
          : [...currentItems, { ...item, quantity: item.type === 'digital' ? 1 : nextQty }];

        if (!activeDbUserId || item.id.startsWith('digital_product:')) {
          persistLocalPreviewBag(
            activeUserId,
            !activeDbUserId
              ? nextItems
              : nextItems.filter((x) => x.id.startsWith('digital_product:'))
          );
        }
        return {
          userId: activeUserId,
          items: nextItems,
        };
      });

      showToast(`${item.title} added to bag.`);

      if (!activeDbUserId || !isSupabaseConfigured() || item.id.startsWith('digital_product:')) {
        return;
      }

      const supabase = createClient();

      const syncTask = (async () => {
        try {
          let dbError: { message: string } | null = null;
          if (existingMatch) {
            if (item.type === 'physical' && isUuid(item.variantId)) {
              const res = await supabase
                .from('bag_items')
                .update({ quantity: nextQty })
                .eq('user_id', activeDbUserId)
                .eq('variant_id', item.variantId);
              dbError = res.error;
            } else if (isUuid(item.itemId)) {
              const res = await supabase
                .from('bag_items')
                .update({ quantity: nextQty })
                .eq('user_id', activeDbUserId)
                .eq('item_type', item.type)
                .eq('pattern_id', item.itemId);
              dbError = res.error;
            }
          } else if (item.type === 'physical' && isUuid(item.itemId) && isUuid(item.variantId)) {
            const { data: existingRow } = await supabase
              .from('bag_items')
              .select('id, quantity')
              .eq('user_id', activeDbUserId)
              .eq('variant_id', item.variantId)
              .maybeSingle();

            if (existingRow) {
              const res = await supabase
                .from('bag_items')
                .update({ quantity: Math.min(20, Number(existingRow.quantity ?? 0) + nextQty) })
                .eq('id', existingRow.id);
              dbError = res.error;
            } else {
              const res = await supabase.from('bag_items').insert({
                user_id: activeDbUserId,
                item_type: 'physical',
                product_id: item.itemId,
                variant_id: item.variantId,
                quantity: nextQty,
              });
              dbError = res.error;
            }
          } else if (item.type !== 'physical' && isUuid(item.itemId)) {
            const { data: existingRow } = await supabase
              .from('bag_items')
              .select('id, quantity')
              .eq('user_id', activeDbUserId)
              .eq('item_type', item.type)
              .eq('pattern_id', item.itemId)
              .maybeSingle();

            if (existingRow) {
              const res = await supabase
                .from('bag_items')
                .update({
                  quantity:
                    item.type === 'digital'
                      ? 1
                      : Math.min(20, Number(existingRow.quantity ?? 0) + nextQty),
                })
                .eq('id', existingRow.id);
              dbError = res.error;
            } else {
              const res = await supabase.from('bag_items').insert({
                user_id: activeDbUserId,
                item_type: item.type,
                pattern_id: item.itemId,
                quantity: item.type === 'digital' ? 1 : nextQty,
              });
              dbError = res.error;
            }
          }
          if (dbError) {
            console.error('[BagProvider/addItem]', dbError.message);
            showToast('Could not save item to your bag. Please refresh and try again.');
          }
        } catch (err) {
          console.error('[BagProvider/addItem]', err);
        }
      })();

      trackWrite(syncTask);
    },
    [activeUserId, activeDbUserId, items, persistLocalPreviewBag, showToast, trackWrite]
  );

  const removeItem = useCallback(
    (id: string) => {
      setBagState((prev) => {
        const nextItems = prev.items.filter((item) => item.id !== id);
        if (activeUserId && (!activeDbUserId || id.startsWith('digital_product:'))) {
          persistLocalPreviewBag(
            activeUserId,
            !activeDbUserId
              ? nextItems
              : nextItems.filter((x) => x.id.startsWith('digital_product:'))
          );
        }
        return {
          userId: prev.userId,
          items: nextItems,
        };
      });

      if (!activeDbUserId || !isSupabaseConfigured() || id.startsWith('digital_product:')) return;
      const supabase = createClient();
      const [type, firstId, secondId] = id.split(':');

      const task = (async () => {
        try {
          if (type === 'physical' && isUuid(secondId)) {
            await supabase
              .from('bag_items')
              .delete()
              .eq('user_id', activeDbUserId)
              .eq('variant_id', secondId);
          } else if ((type === 'digital' || type === 'print_addon') && isUuid(firstId)) {
            await supabase
              .from('bag_items')
              .delete()
              .eq('user_id', activeDbUserId)
              .eq('item_type', type)
              .eq('pattern_id', firstId);
          }
        } catch (err) {
          console.error('[BagProvider/removeItem]', err);
        }
      })();
      trackWrite(task);
    },
    [activeUserId, activeDbUserId, persistLocalPreviewBag, trackWrite]
  );

  const updateQuantity = useCallback(
    (id: string, quantity: number) => {
      const clamped = Math.max(1, Math.min(20, quantity));
      setBagState((prev) => {
        const nextItems = prev.items.map((item) =>
          item.id === id && item.type !== 'digital' ? { ...item, quantity: clamped } : item
        );
        if (activeUserId && !activeDbUserId) {
          persistLocalPreviewBag(activeUserId, nextItems);
        }
        return {
          userId: prev.userId,
          items: nextItems,
        };
      });

      if (!activeDbUserId || !isSupabaseConfigured()) return;
      const supabase = createClient();
      const [type, firstId, secondId] = id.split(':');

      const task = (async () => {
        try {
          if (type === 'physical' && isUuid(secondId)) {
            await supabase
              .from('bag_items')
              .update({ quantity: clamped })
              .eq('user_id', activeDbUserId)
              .eq('variant_id', secondId);
          } else if (type === 'print_addon' && isUuid(firstId)) {
            await supabase
              .from('bag_items')
              .update({ quantity: clamped })
              .eq('user_id', activeDbUserId)
              .eq('item_type', 'print_addon')
              .eq('pattern_id', firstId);
          }
        } catch (err) {
          console.error('[BagProvider/updateQuantity]', err);
        }
      })();
      trackWrite(task);
    },
    [activeUserId, activeDbUserId, persistLocalPreviewBag, trackWrite]
  );

  const clearBag = useCallback(() => {
    setBagState({ userId: activeUserId, items: EMPTY_BAG });
    if (activeUserId) {
      persistLocalPreviewBag(activeUserId, EMPTY_BAG);
    }
    if (!activeDbUserId || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const task = (async () => {
      try {
        await supabase.from('bag_items').delete().eq('user_id', activeDbUserId);
      } catch (err) {
        console.error('[BagProvider/clearBag]', err);
      }
    })();
    trackWrite(task);
  }, [activeUserId, activeDbUserId, persistLocalPreviewBag, trackWrite]);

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
        ensureSynced,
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
