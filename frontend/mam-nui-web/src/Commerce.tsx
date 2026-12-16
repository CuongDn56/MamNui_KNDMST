import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight, PackageCheck, Trash2, Truck } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, date, errorText, money, statuses, type Order, type Session, useApi } from './api'
import { settleCart, useStore } from './state'
import { Quantity } from './Catalog'
import { Art, AsyncArea, ButtonLink, Empty, PageTitle } from './ui'

export function RequireRole({roles}:{roles?:string[]}) {
  const {session}=useStore()
  const loc=useLocation()
  if(!session) return <Navigate replace to="/login" state={{next:loc.pathname+loc.search}}/>
  if(roles&&!roles.some(role=>session.roles.includes(role))) return <div className="wrap section"><Empty title="Bạn chưa có quyền truy cập" message="Chọn khu vực phù hợp với tài khoản."><ButtonLink to="/account">Về tài khoản</ButtonLink></Empty></div>
  return <Outlet/>
}
const loginSchema=z.object({email:z.string().email('Nhập địa chỉ email hợp lệ.'),password:z.string().min(1,'Nhập mật khẩu.')})
const registerSchema=loginSchema.extend({name:z.string().trim().min(2,'Nhập họ tên.').max(120),
  password:z.string().min(10,'Mật khẩu cần ít nhất 10 ký tự.').max(128),farmer:z.boolean(),location:z.string().max(150)}).refine(x=>!x.farmer||x.location.trim().length>0,{path:['location'],message:'Nhập khu vực sản xuất.'})
const roleHome=(session:Session)=>session.roles.includes('Admin')||session.roles.includes('Verifier')?'/admin':session.roles.includes('Farmer')?'/farmer':'/account'
export function AuthPage({register=false}:{register?:boolean}) {
  const {setSession}=useStore()
  const loc=useLocation()
  const nav=useNavigate()
  const [error,setError]=useState('')
  const defaultValues={name:'',email:'',password:'',farmer:false,location:''}
  const form=useForm<z.infer<typeof registerSchema>>({
    resolver:zodResolver(register?registerSchema:loginSchema.extend({name:z.string(),farmer:z.boolean(),location:z.string()})),defaultValues})
  const {errors,isSubmitting}=form.formState
  const next=typeof loc.state?.next==='string' && /^\/(?![/\\])/.test(loc.state.next) ? loc.state.next : null
  async function submit(values:typeof defaultValues) {
    setError('')
    try {
      const {data}=await api.post<Session>(register?'/auth/register':'/auth/login',values)
      setSession(data)
      nav(next||roleHome(data),{replace:true})
    } catch(e) {setError(errorText(e))}
  }
  return <><PageTitle title={register?'Tạo tài khoản':'Đăng nhập'}/><div className="wrap section">
    <form className="panel narrow form" onSubmit={form.handleSubmit(submit)} noValidate>
      <h2>{register?'Gia nhập Mầm Núi':'Chào bạn trở lại'}</h2>
      {register&&<label>Họ tên<input autoComplete="name" {...form.register('name')}/>{errors.name&&<span className="form-error">{errors.name.message}</span>}</label>}
      <label>Email<input type="email" autoComplete="email" {...form.register('email')}/>{errors.email&&<span className="form-error">{errors.email.message}</span>}</label>
      <label>Mật khẩu<input type="password" autoComplete={register?'new-password':'current-password'} {...form.register('password')}/>{errors.password&&<span className="form-error">{errors.password.message}</span>}</label>
      {register&&<><label className="check"><input type="checkbox" {...form.register('farmer')}/> Tôi là hộ sản xuất</label>
        {form.watch('farmer')&&<label>Khu vực sản xuất<input {...form.register('location')}/>{errors.location&&<span className="form-error">{errors.location.message}</span>}</label>}</>}
      {error&&<p role="alert" className="form-error">{error}</p>}
      <button className="btn" disabled={isSubmitting}>{isSubmitting?'Đang xử lý…':register?'Đăng ký':'Đăng nhập'}</button>
      <Link className="text-link" to={register?'/login':'/register'} state={loc.state}>{register?'Đã có tài khoản':'Tạo tài khoản mới'} <ArrowRight size={15}/></Link>
    </form>
  </div></>
}
type Reservation = {id:number;title:string;quantity:number;unitPrice:number;createdAt:string;endsAt?:string;deliveryAt?:string}
export function Account() {
  const {session,setSession,notify}=useStore()
  const [pending,setPending]=useState(false)
  const nav=useNavigate()
  const customer=Boolean(session?.roles.includes('Customer'))
  const reservations=useApi<{seasonal:Reservation[]}>('/reservations',customer)
  const home=session?roleHome(session):'/'
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name=new FormData(event.currentTarget).get('name')
    setPending(true)
    try {const result=await api.put<Session>('/auth/me',{name});setSession(result.data);notify('Đã cập nhật tài khoản.')}
    catch(e){notify(errorText(e),true)}
    finally{setPending(false)}
  }
  async function logout() {
    setPending(true)
    try {await api.post('/auth/logout')}
    catch(e) {notify(errorText(e),true)}
    finally{setSession(null);setPending(false);nav('/')}
  }
  return <><PageTitle title="Tài khoản"/><div className="wrap section flow">
    <div className="split"><form className="panel form" onSubmit={submit}><h2>Thông tin cá nhân</h2>
      <label>Tên hiển thị<input key={session?.name} name="name" defaultValue={session?.name} required maxLength={120}/></label>
      <label>Email<input value={session?.email||''} readOnly/></label><button className="btn" disabled={pending}>{pending?'Đang xử lý…':'Lưu thông tin'}</button>
    </form><div className="panel flow"><h2>Hoạt động của bạn</h2>
      <ButtonLink to={customer?'/orders':home}>{customer?'Theo dõi đơn hàng':'Mở khu vực làm việc'}</ButtonLink>
      {customer&&<ButtonLink to="/consultations" secondary>Tư vấn của tôi</ButtonLink>}
      <button className="btn btn-light" onClick={logout} disabled={pending}>Đăng xuất</button>
    </div></div>
    {customer&&<AsyncArea query={reservations}>{data=><div className="split">
      <ReservationList title="Đặt trước mùa vụ" items={data.seasonal}/>
    </div>}</AsyncArea>}
  </div></>
}
function ReservationList({title,items}:{title:string;items:Reservation[]}) {
  return <div className="panel"><h2>{title}</h2>{items.length?items.map(x=><div className="line-row" key={x.id}><div><strong>{x.title}</strong><p>{x.quantity} × {money(x.unitPrice)}</p></div><small>{date(x.deliveryAt||x.endsAt)}</small></div>):<p>Chưa có lượt đăng ký.</p>}</div>
}
export function Confirm({title,children,onClose,onConfirm,pending=false}:{title:string;children:ReactNode;onClose:()=>void;onConfirm:()=>void;pending?:boolean}) {
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{dialog.current?.showModal()},[])
  return <dialog className="panel confirm-dialog" ref={dialog} aria-labelledby="confirm-title" onCancel={e=>{e.preventDefault();if(!pending)onClose()}}>
    <h2 id="confirm-title">{title}</h2>{children}<div className="button-row"><button type="button" className="btn btn-light" autoFocus onClick={onClose} disabled={pending}>Quay lại</button>
      <button type="button" className="btn" onClick={onConfirm} disabled={pending}>{pending?'Đang xử lý…':'Xác nhận'}</button></div>
  </dialog>
}
export function Cart() {
  const {cart,setQuantity}=useStore()
  const [remove,setRemove]=useState<number>()
  const subtotal=cart.reduce((sum,x)=>sum+x.product.price*x.quantity,0)
  return <><PageTitle title="Giỏ hàng"/><div className="wrap section">
    {cart.length?<div className="split"><div className="panel">{cart.map(({product:p,quantity})=><div className="line-row" key={p.id}>
      <Art tile={p.tile} image={p.image} alt={p.name}/><div><Link className="product-name" to={'/products/'+p.id}>{p.name}</Link><small>{money(p.price)} / {p.unit}</small></div>
      <Quantity value={quantity} limit={p.stock} onChange={value=>setQuantity(p.id,value)}/><button className="icon-btn" aria-label={'Xóa '+p.name} onClick={()=>setRemove(p.id)}><Trash2 size={16}/></button>
    </div>)}</div><div className="panel flow"><h2>Tạm tính</h2><div className="totals"><div><span>Tiền hàng</span><strong>{money(subtotal)}</strong></div></div>
      <p className="muted">Phí vận chuyển và ưu đãi được tính khi thanh toán.</p><ButtonLink to="/checkout">Tiến hành thanh toán <ArrowRight size={16}/></ButtonLink><Link className="text-link" to="/products">Tiếp tục mua hàng</Link>
    </div></div>:<Empty title="Giỏ hàng đang trống" message="Chọn đặc sản để bắt đầu."><ButtonLink to="/products">Khám phá đặc sản</ButtonLink></Empty>}
    {remove!==undefined&&<Confirm title="Xóa sản phẩm khỏi giỏ?" onClose={()=>setRemove(undefined)} onConfirm={()=>{setQuantity(remove,0);setRemove(undefined)}}><p>Bạn có thể thêm lại sản phẩm từ danh mục.</p></Confirm>}
  </div></>
}
const checkoutSchema=z.object({
  recipient:z.string().trim().min(2,'Nhập tên người nhận.').max(120),
  phone:z.string().trim().regex(/^\+?[0-9 .()-]{8,20}$/,'Nhập số điện thoại hợp lệ.'),
  address:z.string().trim().min(8,'Nhập địa chỉ giao hàng đầy đủ.').max(300),
  shipping:z.enum(['standard','express']),payment:z.enum(['cod','mock-card']),
  coupon:z.string().trim().refine(code=>!code||code.toUpperCase()==='MAMNUI10','Mã ưu đãi không hợp lệ.'),
  giftMessage:z.string().max(300),
})
type CheckoutInput=z.infer<typeof checkoutSchema>
export function Checkout() {
  const {cart,clear,session,giftMessage,notify}=useStore()
  const requestId=useRef(crypto.randomUUID())
  const [confirm,setConfirm]=useState<CheckoutInput>()
  const [pending,setPending]=useState(false)
  const [error,setError]=useState('')
  const nav=useNavigate()
  const client=useQueryClient()
  const form=useForm<CheckoutInput>({resolver:zodResolver(checkoutSchema),defaultValues:{recipient:session?.name,phone:'',address:'',shipping:'standard',payment:'cod',coupon:'',giftMessage}})
  const subtotal=cart.reduce((sum,x)=>sum+x.product.price*x.quantity,0)
  const shipping=form.watch('shipping')==='express'?55000:30000
  const discount=form.watch('coupon').trim().toUpperCase()==='MAMNUI10'?Math.min(50000,Math.round(subtotal*.1)):0
  async function order() {
    if(!confirm) return
    setPending(true)
    setError('')
    try {
      await settleCart()
      const {data}=await api.post<Order>('/checkout',{...confirm,requestId:requestId.current,items:cart.map(x=>({productId:x.product.id,quantity:x.quantity}))})
      clear()
      await client.invalidateQueries()
      notify('Đã đặt hàng thành công.')
      nav('/orders/'+data.id)
    } catch(e) {setError(errorText(e));setConfirm(undefined)}
    finally {setPending(false)}
  }
  return <><PageTitle title="Thanh toán"/><div className="wrap section">
    {!cart.length?<Empty title="Giỏ hàng đang trống"><ButtonLink to="/products">Chọn đặc sản</ButtonLink></Empty>:<form className="split" onSubmit={form.handleSubmit(setConfirm)} noValidate>
      <div className="panel form"><h2>Thông tin nhận hàng</h2>
        {([['recipient','Người nhận','name'],['phone','Số điện thoại','tel'],['address','Địa chỉ giao hàng','street-address']] as const).map(([key,label,autocomplete])=>
          <label key={key}>{label}<input autoComplete={autocomplete} {...form.register(key)}/>{form.formState.errors[key]&&<span className="form-error">{form.formState.errors[key]?.message}</span>}</label>)}
        <label>Vận chuyển<select {...form.register('shipping')}><option value="standard">Tiêu chuẩn · {money(30000)}</option><option value="express">Nhanh · {money(55000)}</option></select></label>
        <label>Thanh toán<select {...form.register('payment')}><option value="cod">Khi nhận hàng (mô phỏng)</option><option value="mock-card">Thanh toán trước (mô phỏng)</option></select></label>
        <label>Lời chúc<textarea {...form.register('giftMessage')} maxLength={300}/></label>
      </div>
      <div className="panel form"><h2>Đơn hàng của bạn</h2>
        {cart.map(x=><div className="line-row" key={x.product.id}><div>{x.product.name} × {x.quantity}</div><strong>{money(x.product.price*x.quantity)}</strong></div>)}
        <label>Mã ưu đãi<input placeholder="MAMNUI10" {...form.register('coupon')}/>{form.formState.errors.coupon&&<span className="form-error">{form.formState.errors.coupon.message}</span>}</label>
        <Totals subtotal={subtotal} shipping={shipping} discount={discount} total={subtotal+shipping-discount}/>
        {error&&<p role="alert" className="form-error">{error}</p>}
        <p className="source-note">Đơn hàng và thanh toán được mô phỏng trong bản localhost.</p><button className="btn" disabled={pending}>Đặt hàng</button>
      </div>
    </form>}
    {confirm&&<Confirm title="Xác nhận đặt hàng" onClose={()=>setConfirm(undefined)} onConfirm={order} pending={pending}><p>Giao tới {confirm.recipient} · {confirm.address}. Tổng cộng {money(subtotal+shipping-discount)}.</p></Confirm>}
  </div></>
}
export function Totals({subtotal,shipping,discount,total}:{subtotal:number;shipping:number;discount:number;total:number}) {
  return <div className="totals"><div><span>Tiền hàng</span><span>{money(subtotal)}</span></div>
    <div><span>Vận chuyển</span><span>{money(shipping)}</span></div><div><span>Ưu đãi</span><span>−{money(discount)}</span></div>
    <div><span>Tổng cộng</span><span>{money(total)}</span></div></div>
}
export function Orders() {
  const query=useApi<Order[]>('/orders')
  return <><PageTitle title="Đơn hàng của bạn"/><div className="wrap section"><AsyncArea query={query}>{orders=>orders.length?<div className="panels">{orders.map(order=>
    <Link className="panel line-row" key={order.id} to={'/orders/'+order.id}><PackageCheck size={22}/><div><strong>Đơn #{order.id}</strong><p>{date(order.createdAt)} · {order.items.length} mặt hàng</p></div>
      <span className="pill">{statuses[order.status]}</span><strong>{money(order.total)}</strong><ArrowRight size={17}/></Link>
  )}</div>:<Empty title="Bạn chưa đặt đơn nào"><ButtonLink to="/products">Chọn đặc sản</ButtonLink></Empty>}</AsyncArea></div></>
}
export function OrderDetail() {
  const {id}=useParams()
  const query=useApi<Order>('/orders/'+id)
  return <><PageTitle title={'Đơn hàng #'+id}/><div className="wrap section"><AsyncArea query={query}>{order=><div className="split">
    <div className="panel"><h2>Theo dõi đơn hàng</h2><p>{date(order.createdAt)} · <span className="pill">{statuses[order.status]}</span></p>
      {order.items.map(line=><div className="line-row" key={line.id}><div><Link className="text-link" to={'/products/'+line.productId}>{line.productName}</Link><p>{line.quantity} × {money(line.unitPrice)}</p></div>
        <span className="pill">{statuses[line.status]}</span></div>)}</div>
    <div className="panel flow"><h2><Truck className="inline" size={21}/> Nhận hàng</h2><p>{order.shippingAddress.recipient} · {order.shippingAddress.phone}<br/>{order.shippingAddress.address}</p>
      <p>{order.payment?.method==='cod'?'Khi nhận hàng':'Thanh toán trước'} · {order.payment?.status==='SimulatedPaid'?'Đã thanh toán mô phỏng':'Chờ thanh toán'}</p>
      {order.giftMessage&&<p>Lời chúc: {order.giftMessage}</p>}
      <Totals subtotal={order.subtotal} shipping={order.shippingFee} discount={order.discount} total={order.total}/>
    </div>
  </div>}</AsyncArea></div></>
}
