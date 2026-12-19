import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({command, mode}) => {
  if (command === 'build') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    const url = env.VITE_SUPABASE_URL?.trim()
    const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim()
    let anon = false
    try { anon = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon' } catch { /* non-JWT */ }
    if (!url?.startsWith('https://') || !(key.startsWith('sb_publishable_') || anon)) {
      throw new Error('Set the HTTPS Supabase URL and a public publishable/anon key before building.')
    }
    if (env.VITE_GOOGLE_AUTH_MODE === 'gis' &&
        !/^[\w-]+\.apps\.googleusercontent\.com$/.test(env.VITE_GOOGLE_CLIENT_ID?.trim() ?? '')) {
      throw new Error('Set the Google OAuth web client ID before building with GIS.')
    }
  }
  return {
    plugins: [react()],
    build: {
      rolldownOptions: {
        input: ['index.html', 'deepstation.html', 'in-action.html'],
        output: {
          codeSplitting: {
            groups: [
              {name: 'supabase', test: /node_modules[\\/]@supabase/},
              {name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/}
            ]
          }
        }
      }
    },
  }
})
