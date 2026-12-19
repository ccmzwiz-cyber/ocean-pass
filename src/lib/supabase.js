import { createClient } from '@supabase/supabase-js';

import {owner, portal, portalStorage, sessionKey, website} from './siteSession'

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const hasValidUrl = /^https?:\/\//i.test(rawUrl);

export const isSupabaseConfigured = Boolean(hasValidUrl && rawKey);

const key = isSupabaseConfigured && sessionKey(rawUrl)
const auth = key && window.location.origin === website
  ? {storage:portalStorage(key), storageKey:key, detectSessionInUrl:false}
  : {}

if (key && window.location.origin === portal) {
  window.addEventListener('storage', event=>{
    if (event.key===key && owner(event.newValue)!==owner(event.oldValue)) window.location.reload()
  })
}

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {auth})
  : null;