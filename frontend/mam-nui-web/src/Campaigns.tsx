import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CalendarDays, Gift as GiftIcon, PackageCheck } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api, date, errorText, money, type Campaign, type Gift, type Page, type Product, useApi } from './api'
import { CampaignCard } from './Home'
import { Art, AsyncArea, ButtonLink, Empty, PageTitle } from './ui'
import { Quantity } from './Catalog'
import { useStore } from './state'

export function Campaigns() {
  const [params]=useSearchParams()
  const query=useApi<Campaign[]>('/seasonal')
  return <><PageTitle title="Chợ phiên mùa vụ" description="Theo dõi lịch thu hoạch và giữ chỗ trước khi sản vật về."/>
    <div className="wrap section"><AsyncArea query={query}>{data=>{
      const items=data.filter(x=>!params.has('productId')||String(x.product.id)===params.get('productId'))
      if(!items.length) return <Empty title="Chưa có đợt đang công khai"><ButtonLink to="/seasonal">Xem toàn bộ mùa vụ</ButtonLink></Empty>
      return <div className="flow"><div className="panel"><h2>Lịch thu hoạch</h2>{items.map(x=><div className="line-row" key={x.id}><CalendarDays size={17}/><div><Link className="text-link" to={'/seasonal/'+x.id}>{x.title}</Link></div><span>{date(x.harvestAt)}</span></div>)}</div>
        <div className="trio">{items.map(item=><CampaignCard item={item} key={item.id}/>)}</div></div>
    }}</AsyncArea></div></>
}
export function CampaignDetail() {
  const {id}=useParams()
  const path='/seasonal/'+id
  const query=useApi<Campaign>(path)
  const {session,notify}=useStore()
  const location=useLocation()
  const navigate=useNavigate()
  const client=useQueryClient()
  const [quantity,setQuantity]=useState(1)
  const [pending,setPending]=useState(false)
  async function reserve() {
    if(!session) { navigate('/login',{state:{next:location.pathname}});return }
    setPending(true)
    try {
      await api.post(path+'/reserve',{quantity})
      await client.invalidateQueries()
      notify('Đã ghi nhận đơn đặt trước.')
    } catch(error) {notify(errorText(error),true)}
    finally {setPending(false)}
  }
  return <div className="wrap section"><AsyncArea query={query}>{x=><div className="flow"><div className="split">
    <div className="detail-art"><Art tile={x.product.tile} image={x.product.image} alt={x.product.name}/></div>
    <div className="detail-copy"><div className="kicker"><CalendarDays size={18}/>CHỢ PHIÊN MÙA VỤ</div><h1>{x.title}</h1><p>{x.description}</p>
      <Link to={'/products/'+x.product.id} className="text-link">{x.product.name}</Link><p className="price">{money(x.price)} <small>/ {x.product.unit}</small></p>
      <dl className="detail-info"><dt>Kết thúc đăng ký</dt><dd>{date(x.endsAt)}</dd>
        <dt>Thu hoạch</dt><dd>{date(x.harvestAt)}</dd><dt>Dự kiến giao</dt><dd>{date(x.deliveryAt)}</dd></dl>
      <div><progress value={Math.min(x.reserved,x.capacity)} max={x.capacity}/>
        <span>{x.reserved}/{x.capacity} đã đặt · Còn {x.capacity-x.reserved}</span></div>
      <p className="source-note">{x.accepting?'Đang nhận đăng ký. Giá hiển thị là giá dự kiến khi giao.':'Đợt này hiện chưa nhận đăng ký.'}</p>
      <div className="button-row"><Quantity value={quantity} limit={x.capacity-x.reserved} onChange={setQuantity}/>
        <button className="btn" disabled={!x.accepting||pending||quantity>x.capacity-x.reserved||Boolean(session&&!session.roles.includes('Customer'))} onClick={reserve}>
          <PackageCheck size={17}/>{pending?'Đang lưu…':'Đặt trước mùa vụ'}</button></div>
      {session?.roles.includes('Customer')&&<Link to="/account" className="text-link">Xem các lượt đã đăng ký</Link>}
    </div></div>
    </div>}</AsyncArea></div>
}
export function Gifts() {
  const query=useApi<Gift[]>('/gifts')
  const {addMany,setGiftMessage}=useStore()
  const {hash}=useLocation()
  useEffect(()=>{if(query.data&&hash)document.getElementById(hash.slice(1))?.scrollIntoView()},[query.data,hash])
  const [custom,setCustom]=useState(false)
  return <><PageTitle title="Quà tặng từ núi" description="Chọn hộp quà, tùy chỉnh đặc sản và gửi lời chúc theo dịp."/><div className="wrap section flow">
    <div className="button-row"><button type="button" className="btn btn-light" aria-expanded={custom} onClick={()=>setCustom(!custom)}><GiftIcon size={17}/>{custom?'Đóng phần tự chọn':'Tự chọn sản phẩm'}</button></div>
    {custom&&<CustomGift/>}
    <AsyncArea query={query}>{items=>items.length?<div className="trio">{items.map(x=><article className="campaign-card" id={'gift-'+x.id} key={x.id}><Art tile={9} alt={x.name}/>
      <div className="campaign-body"><span className="mini-label">{x.audience}</span><h3>{x.name}</h3><p>{x.description}</p><p>{x.items.map(i=>i.product.name).join(', ')}</p><strong>{money(x.price)} / hộp</strong>
        <form className="form" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const quantity=Number(data.get('quantity'));
          if(addMany(x.items.map(i=>({product:i.product,quantity:i.quantity*quantity}))))setGiftMessage(String(data.get('message')||''))}}>
          <label>Số hộp<input name="quantity" type="number" min="1" max={Math.max(1,Math.min(500,...x.items.map(i=>Math.floor(i.product.stock/i.quantity))))} defaultValue="1" required/></label>
          <label>Lời chúc<textarea name="message" maxLength={300} placeholder="Gửi lời chúc đến người nhận"/></label>
          <button type="submit" className="btn" disabled={!x.items.length||x.items.some(i=>i.product.stock<i.quantity)}>Thêm hộp quà vào giỏ</button>
        </form>
      </div></article>)}</div>:<Empty title="Chưa có hộp quà"/>}</AsyncArea>
  </div></>
}
function CustomGift() {
  const query=useApi<Page<Product>>('/products?inStock=true&size=40')
  const {addMany,setGiftMessage,cart}=useStore()
  const [selected,setSelected]=useState<Record<number,number>>({})
  const [search,setSearch]=useState('')
  const [added,setAdded]=useState(false)
  return <section className="panel flow" aria-label="Tự chọn sản phẩm làm quà"><h2>Tự chọn đặc sản làm quà</h2>
    <label className="field">Tìm đặc sản<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tên đặc sản"/></label>
    <AsyncArea query={query}>{({items})=>{
      const choices=items.filter(p=>p.name.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')))
      const lines=items.filter(p=>selected[p.id]>0).map(product=>({product,quantity:selected[product.id]}))
      return <form className="form" onSubmit={event=>{
        event.preventDefault()
        if(addMany(lines)){
          setGiftMessage(String(new FormData(event.currentTarget).get('message')||''))
          setSelected({})
          setAdded(true)
        }
      }}>
        <div className="gift-picker">{choices.length?choices.map(product=>{
          const available=Math.min(500,product.stock)-(cart.find(item=>item.product.id===product.id)?.quantity||0)
          return <label className="gift-picker-row" key={product.id}><Art tile={product.tile} image={product.image} alt={product.name}/>
            <span><strong>{product.name}</strong><small>{money(product.price)} / {product.unit}</small></span>
            <input aria-label={'Số lượng '+product.name} type="number" min={0} max={Math.max(0,available)} value={selected[product.id]||0}
              onChange={e=>{setAdded(false);setSelected(previous=>({...previous,[product.id]:Number(e.target.value)}))}}/></label>
        }):<p className="muted">Chưa tìm thấy đặc sản phù hợp.</p>}</div>
        <label>Lời chúc<textarea name="message" maxLength={300}/></label>
        <div className="button-row"><button className="btn" disabled={!lines.length}>Thêm {lines.length||''} mặt hàng vào giỏ</button>
          {lines.length>0&&<strong>{money(lines.reduce((total,line)=>total+line.product.price*line.quantity,0))}</strong>}
          {added&&<Link className="text-link" to="/cart">Xem giỏ hàng</Link>}
        </div>
      </form>
    }}</AsyncArea>
  </section>
}
