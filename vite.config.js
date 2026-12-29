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
    plugins: [react(), {
      // Fetch the engine alongside the small model selector, only on the 3D page.
      name: 'preload-pool-engine',
      apply: 'build',
      transformIndexHtml(_, {path, chunk, bundle}) {
        if (path !== '/deepstation.html') return
        const files = new Set(chunk.dynamicImports)
        for (const file of files) {
          for (const dependency of bundle[file].imports) files.add(dependency)
        }
        return [...files].map(file => ({
          tag: 'link', attrs: {rel:'modulepreload', crossorigin:true, href:'/'+file}
        }))
      }
    }],
    build: {
      // 글꼴은 항상 파일로 내보낸다. data: 주소로 들어가면 보안 정책(CSP)이 막는다.
      assetsInlineLimit: file => /\.woff2$/.test(file) ? false : undefined,
      rolldownOptions: {
        input: ['index.html', 'deepstation.html', 'in-action.html', 'furniture/index.html', 'furniture/catalog.html', 'furniture/item.html', 'site-auth.js', 'src/actionFeed.js', 'src/actionStrip.js'],
        preserveEntrySignatures: 'exports-only',
        output: {
          // public/의 정적 페이지가 고정 주소로 불러오는 모듈
          entryFileNames: chunk => ['site-auth','actionFeed','actionStrip'].includes(chunk.name) ? '[name].js' : 'assets/[name]-[hash].js',
          codeSplitting: {
            groups: [
              {name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js$/},
              {name: 'three-renderer', test: /three[\\/]build[\\/]three\.module\.js$/},
              {name: 'supabase', test: /node_modules[\\/]@supabase/},
              {name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/}
            ]
          }
        }
      }
    },
  }
})
