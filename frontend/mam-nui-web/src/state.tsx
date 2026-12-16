import { createContext, useContext, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, errorText, type Product, type Session } from './api'
export interface CartLine { product:Product; quantity:number }
interface State {
  session:Session | null; setSession:(value:Session | null)=>void;
  cart:CartLine[]; add:(product:Product, quantity?:number)=>boolean; setQuantity:(id:number, quantity:number)=>void;
  addMany:(items:CartLine[])=>boolean; clear:()=>void; notify:(message:string, error?:boolean)=>void;
  giftMessage:string; setGiftMessage:(value:string)=>void;
}
const StateContext = createContext<State>(null!)
export const useStore = () => useContext(StateContext)
function stored<T,>(storage:Storage, key:string, fallback:T):T {
  try { return JSON.parse(storage.getItem(key) || 'null') ?? fallback } catch { return fallback }
}

export function Store({children}:{children:ReactNode}) {
  const queryClient = useQueryClient()
  const [session, saveSession] = useState(() => stored<Session|null>(sessionStorage,'mn-user',null))
  const cartKey = (user:Session|null) => 'mn-cart:' + (user?.email || 'guest')
  const [cart, saveCart] = useState(() => stored<CartLine[]>(localStorage,cartKey(session),[]))
  const [giftMessage, setGiftMessage] = useState('')
  const [messages, setMessages] = useState<{id:string;message:string;error:boolean}[]>([])
  const notify = (message:string, error=false) => {
    const id = crypto.randomUUID()
    setMessages(current => [...current.slice(-2), {id,message,error}])
    window.setTimeout(() => setMessages(current => current.filter(x => x.id !== id)),4000)
  }
  function update(next:CartLine[], user=session) {
    saveCart(next)
    localStorage.setItem(cartKey(user),JSON.stringify(next))
    if (user) {
      const token = user.token
      const items = next.map(x => ({productId:x.product.id,quantity:x.quantity}))
      cartWrite = cartWrite.catch(() => undefined).then(() => api.put('/cart',{items},{headers:{Authorization:'Bearer '+token}}))
      void cartWrite.catch(error => notify(errorText(error),true))
    }
  }
  function setSession(value:Session|null) {
    const guest = session ? [] : cart
    saveSession(value)
    void queryClient.invalidateQueries()
    if (value) {
      sessionStorage.setItem('mn-token',value.token)
      sessionStorage.setItem('mn-user',JSON.stringify(value))
      if (session?.email === value.email) return
      const cached = stored<CartLine[]>(localStorage,cartKey(value),[])
      saveCart(cached)
      void api.get<CartLine[]>('/cart').then(({data}) => {
        if (sessionStorage.getItem('mn-token') !== value.token) return
        const combined = new Map(data.map(line => [line.product.id,line]))
        guest.forEach(line => {
          const quantity = Math.min(line.product.stock, line.quantity + (combined.get(line.product.id)?.quantity || 0))
          if (quantity > 0) combined.set(line.product.id,{...line,quantity})
        })
        if (guest.length) {
          update([...combined.values()],value)
          localStorage.removeItem(cartKey(null))
        } else {
          saveCart(data)
          localStorage.setItem(cartKey(value), JSON.stringify(data))
        }
      }).catch(error => notify(errorText(error),true))
    } else {
      sessionStorage.removeItem('mn-token')
      sessionStorage.removeItem('mn-user')
      saveCart(stored(localStorage,cartKey(null),[]))
      setGiftMessage('')
    }
  }
  function addMany(items:CartLine[]) {
    const next = new Map(cart.map(line => [line.product.id,line]))
    for (const {product,quantity} of items) {
      const total = (next.get(product.id)?.quantity || 0) + quantity
      if (quantity < 1 || total > product.stock || total > 500) { notify('Số lượng trong giỏ vượt mức cho phép của '+product.name+'.',true); return false }
      next.set(product.id,{product,quantity:total})
    }
    update([...next.values()])
    notify('Đã thêm vào giỏ hàng.')
    return true
  }
  function setQuantity(id:number,quantity:number) {
    if (quantity < 1) { update(cart.filter(x => x.product.id !== id)); return }
    const line = cart.find(x => x.product.id === id)
    if (!line || quantity > line.product.stock) { notify('Số lượng vượt quá tồn kho.',true); return }
    update(cart.map(x => x.product.id === id ? {...x,quantity} : x))
  }
  return <StateContext.Provider value={{session,setSession,cart,add:(product,quantity=1)=>addMany([{product,quantity}]),addMany,
    setQuantity,clear:()=>{ saveCart([]); localStorage.removeItem(cartKey(session)); setGiftMessage('') },notify,giftMessage,setGiftMessage}}>
    {children}
    <div className="toasts" aria-live="polite">{messages.map(x=><div className={x.error?'toast toast-error':'toast'} key={x.id}>{x.message}</div>)}</div>
  </StateContext.Provider>
}
let cartWrite:Promise<unknown> = Promise.resolve()
export const settleCart = () => cartWrite.catch(() => undefined)
