'use cache';

import { cacheLife } from 'next/cache';
import { publicEnv } from '../env';
import {
  mapCategoryRow,
  mapPatternRow,
  mapPostRow,
  mapProductRow,
} from './mappers';
import type {
  Pattern,
  PatternCategory,
  PatternCategorySlug,
  PatternFilters,
  Post,
  PostCategory,
  Product,
  ProductFilters,
} from '@/types';

async function serverRestSelect<T>(path: string): Promise<T[]> {
  cacheLife('seconds');

  if (!publicEnv.supabaseUrl || !publicEnv.supabaseAnonKey) {
    return [];
  }

  try {
    const res = await fetch(`${publicEnv.supabaseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: publicEnv.supabaseAnonKey,
        Authorization: `Bearer ${publicEnv.supabaseAnonKey}`,
      },
    });
    if (!res.ok) return [];
    return (await res.json()) as T[];
  } catch {
    return [];
  }
}

export async function getPatternCategories(): Promise<PatternCategory[]> {
  const rows = await serverRestSelect<Record<string, unknown>>(
    'pattern_categories?select=*&order=sort_order.asc'
  );
  return rows.map(mapCategoryRow);
}

export async function getPatterns(filters: PatternFilters = {}): Promise<Pattern[]> {
  const rows = await serverRestSelect<Record<string, unknown>>(
    'patterns?select=*&status=eq.approved&order=created_at.desc'
  );
  let list = rows.map(mapPatternRow);

  if (filters.category && filters.category !== 'all') {
    list = list.filter((p) => p.category === filters.category);
  }
  if (filters.type === 'free') list = list.filter((p) => p.isFree);
  else if (filters.type === 'paid') list = list.filter((p) => !p.isFree);
  if (filters.format && filters.format !== 'all') {
    const fmt = filters.format;
    list = list.filter((p) => p.formats.includes(fmt));
  }

  switch (filters.sort) {
    case 'price-asc':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'title-asc':
      list.sort((a, b) => a.title.localeCompare(b.title));
      break;
    default:
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  return list;
}

export async function getPattern(
  slug: string,
  category?: PatternCategorySlug
): Promise<Pattern | null> {
  const categoryQuery = category ? `&category_slug=eq.${encodeURIComponent(category)}` : '';
  const rows = await serverRestSelect<Record<string, unknown>>(
    `patterns?select=*&slug=eq.${encodeURIComponent(slug)}&status=eq.approved${categoryQuery}&limit=1`
  );
  return rows[0] ? mapPatternRow(rows[0]) : null;
}

export async function getRelatedPatterns(pattern: Pattern, limit = 3): Promise<Pattern[]> {
  const all = await getPatterns();
  const sameCategory = all.filter(
    (p) => p.id !== pattern.id && p.slug !== pattern.slug && p.category === pattern.category
  );
  const others = all.filter(
    (p) => p.id !== pattern.id && p.slug !== pattern.slug && p.category !== pattern.category
  );
  return [...sameCategory, ...others].slice(0, limit);
}

export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const rows = await serverRestSelect<Record<string, unknown>>(
    'products?select=*,product_variants(*)&is_active=eq.true&order=created_at.desc'
  );
  let list = rows.map((r) => mapProductRow(r));

  if (filters.category && filters.category !== 'all') {
    list = list.filter((p) => p.category === filters.category);
  }
  if (filters.size && filters.size !== 'all') {
    list = list.filter((p) => p.variants.some((v) => v.size === filters.size && v.stock > 0));
  }
  if (filters.color && filters.color !== 'all') {
    list = list.filter((p) =>
      p.variants.some((v) => v.color.toLowerCase() === filters.color?.toLowerCase() && v.stock > 0)
    );
  }
  if (filters.priceRange && filters.priceRange !== 'all') {
    if (filters.priceRange === 'under-800') list = list.filter((p) => p.price < 800);
    if (filters.priceRange === '800-1200')
      list = list.filter((p) => p.price >= 800 && p.price <= 1200);
    if (filters.priceRange === 'over-1200') list = list.filter((p) => p.price > 1200);
  }

  switch (filters.sort) {
    case 'price-asc':
      list.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      list.sort((a, b) => b.price - a.price);
      break;
    case 'name-asc':
      list.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  return list;
}

export async function getProduct(slug: string): Promise<Product | null> {
  const rows = await serverRestSelect<Record<string, unknown>>(
    `products?select=*,product_variants(*)&slug=eq.${encodeURIComponent(slug)}&is_active=eq.true&limit=1`
  );
  return rows[0] ? mapProductRow(rows[0]) : null;
}

export async function getPosts(category?: PostCategory | 'all'): Promise<Post[]> {
  const rows = await serverRestSelect<Record<string, unknown>>(
    'posts?select=*&published=eq.true&order=published_at.desc'
  );
  const mapped = rows.map(mapPostRow);
  if (!category || category === 'all') return mapped;
  return mapped.filter((p) => p.category === category);
}

export async function getPost(slug: string): Promise<Post | null> {
  const rows = await serverRestSelect<Record<string, unknown>>(
    `posts?select=*&slug=eq.${encodeURIComponent(slug)}&published=eq.true&limit=1`
  );
  return rows[0] ? mapPostRow(rows[0]) : null;
}
