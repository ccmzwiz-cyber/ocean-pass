// 바이어 공장가: 로그인 → 회사명으로 신청 → 매니저 이상이 승인. 승인 전에는 DB가 가격을 내려주지 않는다.
import {supabase} from '../lib/supabase'
import {el, icon, toast} from './data'
import {signed} from './login'

const table = 'o51_furniture_buyer'
export const usdMap = list => new Map(list.map(x => [x.code, Number(x.usd).toLocaleString('en-US', {maximumFractionDigits:2})]))
export async function check(page, user) {
  if (!user) user = (await supabase.auth.getSession()).data.session?.user
  if (!user) return ''
  const [mine, prices] = await Promise.all([supabase.from(table).select('approved').eq('user_id', user.id).maybeSingle(), supabase.from('o51_furniture_cost').select('code,usd')])
  if (mine.error || prices.error) throw mine.error || prices.error
  const costs = usdMap(prices.data)
  const state = mine.data?.approved || costs.size ? 'ok' : mine.data ? 'wait' : ''
  page.trade({state, costs})
  return state
}
export async function ask(page) {
  await signed(async user => {
    try {
      const state = await check(page, user)
      if (state === 'ok') toast('공장가를 볼 수 있습니다.')
      else if (state === 'wait') toast('이미 신청하셨습니다. 승인되면 공장가가 보입니다.')
      else apply(page, user)
    } catch { toast('신청 상태를 확인하지 못했습니다. 다시 시도해 주세요.') }
  })
}
function apply(page, user) {
  const company = el('input', {required:true, maxlength:'80', autocomplete:'organization', 'aria-label':'회사명', placeholder:'회사명'}), status = el('p', {class:'status', role:'status'})
  const form = el('form', {}, el('header', {}, el('h2', {}, '사업자 회원 신청'), el('button', {type:'button', class:'close', 'aria-label':'닫기', onclick:() => dialog.close()}, icon('close'))),
    el('div', {class:'editor'}, el('p', {}, '공장가는 사업자 확인을 마친 승인 회원에게만 보입니다. 신청하시면 사업자등록증 등 확인 방법을 안내해 드립니다.'), company, el('small', {}, `회사명과 로그인 이메일(${user.email})은 승인 확인에만 씁니다. `, el('a', {href:'/privacy-policy.html', target:'_blank'}, '개인정보처리방침'))),
    el('footer', {}, status, el('button', {type:'submit', class:'btn'}, '신청하기')))
  const dialog = el('dialog', {class:'edit small', 'aria-label':'사업자 회원 신청'}, form)
  form.addEventListener('submit', async event => {
    event.preventDefault()
    const name = company.value.trim(), button = form.querySelector('[type=submit]')
    if (!name) return void (status.textContent = '회사명을 적어 주세요.')
    button.disabled = true
    const {error} = await supabase.from(table).insert({company:name})
    button.disabled = false
    if (error && error.code !== '23505') return void (status.textContent = '신청하지 못했습니다. 다시 시도해 주세요.')
    dialog.close(); toast('신청했습니다. 사업자 확인 후 승인되면 공장가가 보입니다.')
    check(page, user).catch(() => {})
  })
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog); dialog.showModal()
}
