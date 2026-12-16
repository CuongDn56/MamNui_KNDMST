import { lazy, Suspense, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router-dom'
import { Axis3D, CalendarDays, ClipboardList, FileCheck2, Fingerprint, Home, LayoutDashboard, Package, ShoppingBag, UsersRound, Wallet } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api, date, errorText, money, statuses, type Order, useApi } from './api'
import { AsyncArea, Empty, Logo } from './ui'
import { useStore } from './state'
import type { Point } from './Chart'

const Chart=lazy(()=>import('./Chart'))

const links = {
  overview:{label:'Tổng quan',Icon:LayoutDashboard}, profile:{label:'Hồ sơ của hộ',Icon:UsersRound},
  users:{label:'Người dùng',Icon:UsersRound},producers:{label:'Xác minh hộ',Icon:FileCheck2},products:{label:'Sản phẩm',Icon:Package},
  batches:{label:'Lô sản xuất',Icon:Fingerprint},orders:{label:'Đơn hàng',Icon:ShoppingBag},seasonal:{label:'Mùa vụ',Icon:CalendarDays},
  consultations:{label:'Tư vấn 1:1',Icon:UsersRound},finance:{label:'Tài chính',Icon:Wallet},reports:{label:'Báo cáo',Icon:Axis3D},
}
export type PortalKind='admin'|'farmer'
type LinkName=keyof typeof links
export function Workspace({kind}:{kind:PortalKind}) {
  const {session}=useStore()
  const admin=session?.roles.includes('Admin')
  const routes:LinkName[]=kind==='farmer'?['overview','profile','products','batches','orders','seasonal','consultations','finance']:
    admin?['overview','users','producers','products','batches','orders','seasonal','consultations','reports']:['overview','producers','products','batches']
  return <div className="workspace">
    <aside className="workspace-sidebar"><Logo/><h2>{kind==='farmer'?'Hộ sản xuất':admin?'Quản trị':'Kiểm tra hồ sơ'}</h2>
      <nav aria-label="Điều hướng quản lý">{routes.map(key=>{const {label,Icon}=links[key];return <NavLink key={key} end={key==='overview'} to={'/'+kind+(key==='overview'?'':'/'+key)}><Icon size={17}/>{label}</NavLink>})}
        <Link to="/account"><Wallet size={16}/> Tài khoản</Link><Link to="/"><Home size={17}/> Về cửa hàng</Link></nav>
    </aside><main className="workspace-main"><Outlet/></main>
  </div>
}
export function PortalTitle({title,children}:{title:string;children?:ReactNode}) {
  return <div className="portal-title"><h1>{title}</h1>{children}</div>
}
export function useAction() {
  const {notify}=useStore()
  const query=useQueryClient()
  const [pending,setPending]=useState(false)
  async function save(action:()=>Promise<unknown>,message='Đã lưu thay đổi.',done?:()=>void,onError?:(message:string)=>void) {
    setPending(true)
    try {await action();await query.invalidateQueries();notify(message);done?.()}
    catch(error){const message=errorText(error);notify(message,true);onError?.(message)}
    finally{setPending(false)}
  }
  return {save,pending}
}
export function Table({columns,rows}:{columns:string[];rows:ReactNode[][]}) {
  if(!rows.length) return <Empty title="Chưa có dữ liệu"/>
  return <div className="table-wrap"><table><thead><tr>{columns.map(x=><th key={x} scope="col">{x}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{row.map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div>
}
interface DashboardData {
  users:number|null;producers:number|null;products:number;batches:number;orders:number;pending:number;revenue:number;net:number;fee:number;
  shipping:number;newOrders:number;processing:number;monthly:Point[];category:Point[];best:Point[];byProducer:Point[];notifications:{id:number;message:string;createdAt:string}[]
}
export function Dashboard({kind,mode='overview'}:{kind:PortalKind;mode?:'overview'|'finance'|'reports'}) {
  const query=useApi<DashboardData>('/'+kind+'/dashboard')
  const title=mode==='finance'?'Tài chính hộ sản xuất':mode==='reports'?'Báo cáo hoạt động':'Tổng quan hoạt động'
  return <><PortalTitle title={title}/><AsyncArea query={query}>{data=>{
    const metrics=mode==='finance'?[['Tổng giá trị hàng',money(data.revenue)],['Phí nền tảng',money(data.fee)],['Phần hộ trả phí giao',money(data.shipping)],['Thực nhận',money(data.net)]]
      : mode==='reports'?[['Doanh thu đơn đã giao',money(data.revenue)],['Phí nền tảng',money(data.fee)],['Phí giao hàng',money(data.shipping)],['Tổng giá trị hộ nhận',money(data.net)]]
      : [['Sản phẩm',data.products],['Lô sản xuất',data.batches],['Đơn hàng',data.orders],['Doanh thu đã giao',money(data.revenue)],
        ...(kind==='farmer'?[['Đơn mới',data.newOrders],['Đang xử lý',data.processing]]:[['Người dùng',data.users],['Hộ sản xuất',data.producers],['Lô chờ xác minh',data.pending]])]
    return <div className="flow"><div className={'stats'+(metrics.length===6?' stats-six':'')}>{metrics.map(([label,value])=><div className="stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <div className="split"><Suspense fallback={<div className="skeleton" role="status" aria-label="Đang tải biểu đồ"/>}>
        <Chart title="Doanh thu theo tháng" data={data.monthly} vnd/><Chart title="Sản lượng theo danh mục" data={data.category}/>
      </Suspense></div>
      <div className="split"><div className="panel"><h3>Sản phẩm bán chạy</h3><Table columns={['Sản phẩm','Số lượng']} rows={data.best.map(x=>[x.label,x.value])}/></div>
        <div className="panel"><h3>{mode==='reports'?'Giá trị theo hộ sản xuất':'Thông báo'}</h3>{mode==='reports'?<Table columns={['Hộ','Thực nhận']} rows={data.byProducer.map(x=>[x.label,money(x.value)])}/>:
          data.notifications.length?data.notifications.map(x=><div className="line-row" key={x.id}><div>{x.message}</div><small>{date(x.createdAt)}</small></div>):<p className="muted">Chưa có thông báo.</p>}</div></div>
      {mode==='finance'&&<p className="source-note">Thực nhận bằng giá trị hàng đã giao trừ phí nền tảng 8%. Phí vận chuyển do khách trả, không trừ vào phần của hộ.</p>}
    </div>
  }}</AsyncArea></>
}
export function WorkspaceOrders({kind,detail=false}:{kind:PortalKind;detail?:boolean}) {
  const {id}=useParams()
  const path='/'+kind+'/orders'
  return detail?<WorkspaceOrder id={Number(id)} path={path} farmer={kind==='farmer'}/>:<WorkspaceOrderList path={path}/>
}
function WorkspaceOrderList({path}:{path:string}) {
  const query=useApi<Order[]>(path)
  return <><PortalTitle title="Đơn hàng"/><div className="panel"><AsyncArea query={query}>{orders=><Table columns={['Mã đơn','Ngày đặt','Trạng thái','Giá trị','Chi tiết']}
    rows={orders.map(o=>['#'+o.id,date(o.createdAt),statuses[o.status],money(o.total),<Link to={path+'/'+o.id} className="text-link">Mở đơn</Link>])}/>}</AsyncArea></div></>
}
const next:Record<string,string>={New:'Confirmed',Confirmed:'Packing',Packing:'Shipped',Shipped:'Completed'}
function WorkspaceOrder({path,id,farmer}:{path:string;id:number;farmer:boolean}) {
  const query=useApi<Order>(path+'/'+id)
  const {save,pending}=useAction()
  return <><PortalTitle title={'Đơn #'+id}><Link className="text-link" to={path}>Danh sách đơn hàng</Link></PortalTitle>
    <AsyncArea query={query}>{o=><div className="flow"><div className="panel"><h2>Địa chỉ giao hàng</h2><p>{o.shippingAddress.recipient} · {o.shippingAddress.phone}</p><p>{o.shippingAddress.address}</p>{o.giftMessage&&<p>Lời chúc: {o.giftMessage}</p>}</div>
      <div className="panel"><h2>Mặt hàng</h2><Table columns={['Sản phẩm','Số lượng','Đơn giá','Phí nền tảng','Thực nhận','Trạng thái','Cập nhật']}
        rows={o.items.map(x=>[x.productName,x.quantity,money(x.unitPrice),money(x.platformFee),money(x.producerNet),statuses[x.status],
          next[x.status]?<button type="button" className="btn btn-light" disabled={pending} onClick={()=>void save(()=>api.put(path+'/'+id+'/items/'+x.id,{status:next[x.status]}))}>{statuses[next[x.status]]}</button>:'Hoàn thành'])}/>
        <p>{farmer?'Thực nhận dự kiến':'Tổng đơn'} · <strong>{money(o.total)}</strong></p>
      </div></div>}</AsyncArea>
  </>
}
export function VerifyForm({path}:{path:string}) {
  const {save,pending}=useAction()
  return <form className="form" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const input=formData(e);void save(()=>api.put(path,input),'Đã ghi nhận kết quả kiểm tra.',()=>form.reset())}}>
    <label>Kết quả<select name="status">{['Pending','Approved','MoreInfo','Rejected'].map(x=><option key={x} value={x}>{statuses[x]}</option>)}</select></label>
    <label>Ghi chú kiểm tra<textarea name="note" maxLength={1000} required/></label><button className="btn" disabled={pending}>{pending?'Đang lưu…':'Ghi nhận kết quả'}</button>
  </form>
}
export function formData(event:FormEvent<HTMLFormElement>) { return Object.fromEntries(new FormData(event.currentTarget)) as Record<string,string> }
export function dayValue(d?:string|null) {return d?.slice(0,10)||''}
export function asDate(value:string) {return value?new Date(value+'T12:00:00').toISOString():null}
export function ImageField({value,onChange,onUploading}:{value?:string;onChange:(image:string)=>void;onUploading?:(uploading:boolean)=>void}) {
  const {save,pending}=useAction()
  const [error,setError]=useState('')
  return <div className="flow"><label>Ảnh JPG, PNG hoặc WebP (tối đa 5 MB)
    <input type="file" accept="image/png,image/jpeg,image/webp" disabled={pending} onChange={e=>{
      const file=e.currentTarget.files?.[0]
      if(!file) return
      e.currentTarget.value=''
      setError('')
      if(file.size>5_000_000){setError('Ảnh vượt quá 5 MB. Hãy chọn ảnh nhỏ hơn.');return}
      const payload=new FormData();payload.append('image',file)
      onUploading?.(true)
      void save(async()=>{const {data}=await api.post<{url:string}>('/farmer/uploads',payload);onChange(data.url)},'Đã tải ảnh lên.',undefined,setError)
        .finally(()=>onUploading?.(false))
    }}/></label>{pending&&<small role="status">Đang tải ảnh…</small>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    {value&&<img className="upload-preview" src={value} alt="Ảnh đã chọn"/>}</div>
}
export function DocumentForm({path}:{path:string}) {
  const {save,pending}=useAction()
  return <form className="form" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const input=formData(e);void save(()=>api.post(path,input),'Đã gửi chứng từ.',()=>form.reset())}}>
    <label>Tên chứng từ<input name="title" required maxLength={150}/></label><label>Liên kết riêng tư HTTPS<input type="url" name="url" required maxLength={500}/></label>
    <button className="btn btn-light" disabled={pending}>Gửi chứng từ</button>
  </form>
}
export function PortalMissing() {return <Empty title="Không tìm thấy mục quản lý" message="Chọn một mục trong thanh điều hướng."><ClipboardList size={19}/></Empty>}
