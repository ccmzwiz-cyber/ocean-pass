import {supabase} from './supabase'

export const useGoogleIdentity = import.meta.env.VITE_GOOGLE_AUTH_MODE === 'gis'
export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()

const sdkUrl = 'https://accounts.google.com/gsi/client'
const challengeKey = 'o51:google-challenge'
let sdkPromise

export function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (sdkPromise) return sdkPromise

  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = sdkUrl
    script.async = true
    script.referrerPolicy = 'strict-origin-when-cross-origin'
    const fail = () => {
      window.clearTimeout(timeout)
      script.remove()
      reject(new Error('Google Identity Services unavailable'))
    }
    const timeout = window.setTimeout(fail, 10000)
    script.onerror = fail
    script.onload = () => {
      const identity = window.google?.accounts?.id
      if (!identity) return fail()
      window.clearTimeout(timeout)
      resolve(identity)
    }
    document.head.append(script)
  }).catch(error => {
    sdkPromise = undefined
    throw error
  })
  return sdkPromise
}

const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
export async function createGoogleNonce() {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))
  return {nonce, hashedNonce: hex(new Uint8Array(digest))}
}

export function needsGoogleRedirect(navigator) {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

export function saveGoogleChallenge(nonce) {
  sessionStorage.setItem(challengeKey, JSON.stringify({nonce, time: Date.now()}))
}

export async function signInWithGoogleCredential(credential, nonce) {
  if (!supabase || !credential || !/^[a-f0-9]{64}$/.test(nonce ?? '')) {
    throw new Error('Missing Google credential or nonce')
  }
  // Supabase verifies signature, issuer, audience, expiry and the SHA-256 nonce.
  const {data, error} = await supabase.auth.signInWithIdToken({provider: 'google', token: credential, nonce})
  if (error || !data.session) throw new Error('Google session unavailable')
}

export const returningFromGoogle = () => new URLSearchParams(window.location.search).has('google-result')

export async function finishGoogleRedirect() {
  const query = new URLSearchParams(window.location.search)
  if (!query.has('google-result')) return
  const result = query.get('google-result')
  query.delete('google-result')
  window.history.replaceState(null, '', window.location.pathname + (query.size ? '?' + query : ''))
  const savedChallenge = sessionStorage.getItem(challengeKey)
  const credential = sessionStorage.getItem('o51:google-credential')
  sessionStorage.removeItem(challengeKey)
  sessionStorage.removeItem('o51:google-credential')
  const challenge = JSON.parse(savedChallenge ?? 'null')
  if (!useGoogleIdentity || result !== 'received' || !challenge || Date.now() - challenge.time > 600000) {
    throw new Error('Google login expired')
  }
  await signInWithGoogleCredential(credential, challenge.nonce)
}
