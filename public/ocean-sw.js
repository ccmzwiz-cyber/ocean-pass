self.addEventListener('push',event=>{
  const data=event.data?.json() || {}
  event.waitUntil(self.registration.showNotification(data.title || 'OCEAN PASS',{
    body:data.body,icon:'/pass-192.png',tag:data.tag,data:{url:data.url}
  }))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const target=new URL(event.notification.data?.url || '/',self.location.origin)
  if (target.origin!==self.location.origin || target.pathname!=='/') return
  event.waitUntil(self.clients.openWindow(target.href))
})
