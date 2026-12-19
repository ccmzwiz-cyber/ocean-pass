const credential = document.querySelector('meta[name="google-credential"]')
credential?.remove()
let result = 'failed'
try {
  if (sessionStorage.getItem('o51:google-challenge') && credential?.content) {
    sessionStorage.setItem('o51:google-credential', credential.content)
    result = 'received'
  }
} catch { /* Return to the sign-in screen if tab storage is unavailable. */ }
window.location.replace('/?google-result=' + result)
