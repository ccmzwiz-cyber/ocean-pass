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

// 로그인 여부만 담은 표시(개인정보·토큰 없음). 홈페이지가 첫 화면에서 바로
// 계정 상태를 불러오도록 ocean-51.com 전체에 공유한다.
if (supabase && /(^|\.)ocean-51\.com$/.test(window.location.hostname)) {
  supabase.auth.onAuthStateChange((_event, session) => {
    const on = !!session?.user
    document.cookie = 'o51_auth=' + (on ? '1' : '') + '; domain=ocean-51.com; path=/; SameSite=Lax; Secure; max-age=' + (on ? 2592000 : 0)
  })
}