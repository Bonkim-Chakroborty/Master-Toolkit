import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { normalizeSupabaseUrl } from './url';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

const supabaseUrl = normalizeSupabaseUrl(rawUrl) ?? '';
const supabaseAnonKey = rawAnonKey.trim();

export function isValidHttpsUrl(value: string): boolean {
  return normalizeSupabaseUrl(value) !== null;
}

export function isSupabaseClientConfigured(): boolean {
  return supabaseUrl.length > 0 && supabaseAnonKey.length > 10;
}

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  if (!isSupabaseClientConfigured()) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedClient;
}
