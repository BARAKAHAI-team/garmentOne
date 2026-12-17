import { getSupabaseAdmin } from '../lib/supabase';
import { env } from '../config/env';
import { HttpError } from '../utils/http';

type Endpoint = 'profile' | 'list' | 'post' | 'topics' | 'comments' | 'comment' | 'rates' | 'media' | 'write';
type Profile = { id: string; role: string; blocked: boolean; name: string | null };

export async function readJournal<T = unknown>(endpoint: Endpoint, payload: object = {}): Promise<T> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new HttpError(503, 'Journal database is not configured.');
  const { data, error } = await getSupabaseAdmin().rpc('journal_' + endpoint, { payload });
  if (error) {
    switch (error.code) {
      case 'P0002':
        throw new HttpError(404, 'This item is unavailable or comments are closed.');
      case '42501':
        throw new HttpError(403, 'You do not have access to this action.');
      case '23505':
        throw new HttpError(409, 'A matching name, slug or daily rate already exists.');
      case '23503':
        throw new HttpError(
          409,
          'A linked item is in use or missing. Check the article’s category, tags and images.',
        );
      case 'P0409':
        throw new HttpError(
          409,
          'This article changed in another session. Reload before saving or deleting.',
        );
      case 'P0429':
        throw new HttpError(429, 'Please wait a minute before commenting again.');
      case 'P0400':
        throw new HttpError(400, error.message);
      default:
        console.error('Journal database request failed', endpoint, error.code);
        throw new HttpError(503, 'The journal database is unavailable. Check the connection and migration.');
    }
  }
  if (data === null) throw new HttpError(404, 'Item not found.');
  return data as T;
}
export async function getProfile(actor: string) {
  const profile = await readJournal<Profile>('profile', { actor });
  if (profile.blocked) throw new HttpError(403, 'This account has been blocked.');
  return profile;
}

export function writeJournal<T = { id: string }>(actor: string, operation: string, data: object) {
  return readJournal<T>('write', { actor, operation, data });
}
