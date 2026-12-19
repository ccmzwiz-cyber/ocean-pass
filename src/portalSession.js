import {servePortalStorage,sessionKey} from './lib/siteSession'

servePortalStorage(sessionKey(import.meta.env.VITE_SUPABASE_URL.trim()))
