import {timingSafeEqual} from 'node:crypto'

const headers = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'"
}

export async function googleRedirect(request) {
  if (request.method !== 'POST') {
    return new Response(null, {status: 405, headers: {...headers, Allow: 'POST'}})
  }

  const failed = () => new Response(null, {status: 303, headers: {...headers, Location: '/?google-result=failed'}})
  let form
  try { form = await request.formData() } catch { return failed() }
  const cookie = /(?:^|;\s*)g_csrf_token=([^;]*)/.exec(request.headers.get('cookie') ?? '')
  const saved = Buffer.from(cookie?.[1] ?? '')
  const submitted = Buffer.from(String(form.get('g_csrf_token') ?? ''))
  const credential = form.get('credential')
  const csrfMatches = saved.length > 0 && saved.length === submitted.length && timingSafeEqual(saved, submitted)
  if (!csrfMatches || typeof credential !== 'string' || credential.length > 8192 ||
    !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(credential)) {
    return failed()
  }

  // This same-origin document is only a relay. It cannot create a session.
  // The app consumes the credential with the nonce from the initiating tab.
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>OCEAN PASS</title>
<meta name="google-credential" content="${credential}"><script defer src="/google-redirect.js"></script></head>
<body><p>Google 로그인 확인 중…</p><noscript><a href="/">로그인으로 돌아가기</a></noscript></body></html>`, {
    headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'}
  })
}

export default {fetch: googleRedirect}
