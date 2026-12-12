import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const hasValidUrl = /^https?:\/\//i.test(rawUrl);

export const isSupabaseConfigured = Boolean(hasValidUrl && rawKey);

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawKey)
  : null;