import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { publicEnv } from '@/lib/env';
import { api, query } from '@/lib/api';
import type { List, Story } from '@/types/journal';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const site = publicEnv.siteUrl;
  const urls: MetadataRoute.Sitemap = ['/', '/journal', '/market-rates'].map((path) => ({
    url: site + path,
  }));
  const limit = 48;
  let page = 1;
  while (urls.length < 50000) {
    const results: List<Story> | null = await api<List<Story>>('/posts' + query({ page, limit })).catch(
      () => null,
    );
    // Keep platform pages discoverable while the journal database is offline.
    if (!results) break;
    for (const item of results.items) {
      if (urls.length >= 50000) break;
      urls.push({ url: site + '/journal/' + item.slug, lastModified: item.updated_at });
    }
    if (!results.items.length || page * limit >= results.total) break;
    page++;
  }
  return urls;
}
