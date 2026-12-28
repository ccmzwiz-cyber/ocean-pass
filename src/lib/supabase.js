import { createClient } from '@supabase/supabase-js';

import {portal, sessionKey, sharedStorage, watchAccount, website} from './siteSession'

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const hasValidUrl = /^https?:\/\//i.test(rawUrl);

export const isSupabaseConfigured = Boolean(hasValidUrl && rawKey);

const key = isSupabaseConfigured && sessionKey(rawUrl)
const shared = key && [website, portal].includes(window.location.origin)
const storage = shared && sharedStorage(key)
const auth = shared
  ? {storage, storageKey:key, ...(window.location.origin === website ? {detectSessionInUrl:false} : {})}
  : {}

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {auth})
  : null;

if (shared) {
  const remember = watchAccount(storage, key, () => window.location.reload())
  supabase.auth.onAuthStateChange((_event, session) => remember(session?.user?.id || null))
}
