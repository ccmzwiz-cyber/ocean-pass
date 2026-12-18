import {supabase} from './supabase'

export async function invoke(action,subscription,reminders) {
  const {data,error}=await supabase.functions.invoke('ocean-push',{body:{action,subscription:subscription?.toJSON(),reminders}})
  if (error) throw Error(error.context?.status===429 ? '30초 후 다시 테스트해 주세요.' : '알림 서버 연결을 확인한 후 다시 시도하세요.')
  return data
}

export async function disconnectDevice() {
  const registration=await navigator.serviceWorker?.getRegistration('/')
  const subscription=await registration?.pushManager?.getSubscription()
  if (!subscription) return
  // Invalidate at the browser even if the network fails.
  try {await invoke('disable',subscription)} finally {await subscription.unsubscribe()}
}
