import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronRight, CircleAlert, Fingerprint, Leaf, MapPin, Menu, Search, ShoppingBag, ShoppingCart, Sprout, UserRound, X } from 'lucide-react'
import { errorText, money, type Product } from './api'
import { useStore } from './state'

const nav = [['/','Trang chủ'],['/products','Sản phẩm'],['/seasonal','Chợ phiên mùa vụ'],['/producers','Hộ sản xuất'],['/story','Câu chuyện Mầm Núi']]
export function Logo() {
  return <Link to="/" className="logo" aria-label="Mầm Núi, trang chủ"><img src="/favicon.svg" alt="" /><span>MẦM NÚI<small>ĐẶC SẢN TỪ NÚI</small></span></Link>
}
export function Layout() {
  const {cart,session}=useStore()
  const navigate=useNavigate()
  const [open,setOpen]=useState(false)
  const [term,setTerm]=useState('')
  return <>
    <a className="skip" href="#main">Đến nội dung chính</a>
    <div className="topbar"><div className="wrap topbar-inner"><span><MapPin size={13}/> Từ vùng cao Nam Trà My, Quảng Nam</span><Link to="/trace"><Fingerprint size={14}/> Tra cứu nguồn gốc</Link></div></div>
    <header className="site-header">
      <div className="wrap head-row">
        <button className="icon-btn menu-toggle" type="button" onClick={()=>setOpen(!open)} aria-expanded={open} aria-controls="site-nav" aria-label={open?'Đóng điều hướng':'Mở điều hướng'}>{open?<X/>:<Menu/>}</button>
        <Logo/>
        <form className="search" role="search" onSubmit={e=>{e.preventDefault();navigate('/products'+(term.trim()?'?q='+encodeURIComponent(term.trim()):''));setOpen(false)}}>
          <Search size={18}/><input aria-label="Tìm đặc sản" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Tìm sâm, mật ong, nấm linh chi…"/><button type="submit">Tìm kiếm</button>
        </form>
        <div className="head-actions">
          <Link to={session?'/account':'/login'} className="head-action" aria-label={session?'Tài khoản':'Đăng nhập'}><UserRound size={21}/><span>{session?'Tài khoản':'Đăng nhập'}</span></Link>
          <Link to="/cart" className="head-action" aria-label={'Giỏ hàng, '+cart.reduce((sum,x)=>sum+x.quantity,0)+' sản phẩm'}><span className="cart-icon"><ShoppingBag size={22}/><b>{cart.reduce((sum,x)=>sum+x.quantity,0)}</b></span><span>Giỏ hàng</span></Link>
        </div>
      </div>
      <nav id="site-nav" className={'site-nav'+(open?' menu-open':'')} aria-label="Điều hướng chính"><div className="wrap nav-row">
        {nav.map(([url,label])=><NavLink end={url==='/'} key={url} onClick={()=>setOpen(false)} to={url}>{label}</NavLink>)}
        <NavLink to="/gifts" onClick={()=>setOpen(false)} className="gift-nav">Quà tặng</NavLink>
      </div></nav>
    </header>
    <main id="main"><Outlet/></main>
    <footer className="footer">
      <div className="wrap footer-grid">
        <div><Logo/><p>Đặc sản từ núi, trao gửi niềm tin.</p><p><MapPin size={16}/> Nam Trà My, Quảng Nam</p></div>
        <div><h3>Khám phá</h3>{nav.slice(1,4).map(([url,label])=><Link key={url} to={url}>{label}</Link>)}</div>
        <div><h3>Mầm Núi</h3><Link to="/producers">Hộ sản xuất</Link><Link to="/story">Câu chuyện Mầm Núi</Link><Link to="/gifts">Quà tặng đặc sản</Link></div>
        <div><h3>Hỗ trợ mua hàng</h3><Link to="/trace">Tra cứu nguồn gốc</Link><Link to="/orders">Theo dõi đơn hàng</Link><Link to="/account">Tài khoản của bạn</Link></div>
      </div>
      <div className="wrap footer-end"><span>© {new Date().getFullYear()} MẦM NÚI</span><span>Phiên bản demo · Dữ liệu và hình ảnh minh họa</span></div>
    </footer>
  </>
}
export function Art({tile=0,image,alt,className='',priority=false}:{tile?:number;image?:string|null;alt:string;className?:string;priority?:boolean}) {
  return image
    ? <img className={'art '+className} src={image} alt={alt} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined}/>
    : <span role="img" aria-label={alt} className={'art tile '+className} style={{'--x':(tile%4)/3*100+'%','--y':Math.floor(tile/4)/2*100+'%'} as CSSProperties}/>
}
export function ButtonLink({to,children,secondary=false}:{to:string;children:ReactNode;secondary?:boolean}) {
  return <Link className={'btn'+(secondary?' btn-light':'')} to={to}>{children}</Link>
}
export function SectionTitle({kicker,title,description,to,link}:{kicker?:string;title:string;description?:string;to?:string;link?:string}) {
  return <div className="section-title"><div>{kicker&&<div className="kicker"><span/>{kicker}</div>}<h2>{title}</h2>{description&&<p>{description}</p>}</div>
    {to&&<Link to={to} className="text-link">{link || 'Xem tất cả'} <ArrowRight size={17}/></Link>}</div>
}
export function PageTitle({title,description}:{title:string;description?:string}) {
  return <div className="page-title"><div className="wrap"><div className="crumb"><Link to="/">Trang chủ</Link><ChevronRight size={12}/><span>{title}</span></div><h1>{title}</h1>{description&&<p>{description}</p>}</div></div>
}
export function ProductCard({product:p}:{product:Product}) {
  const {add}=useStore()
  return <article className="product-card">
    <Link to={'/products/'+p.id} className="product-picture"><Art tile={p.tile} image={p.image} alt={p.name}/>
      <span className={'pill picture-badge'+(p.traceCode ? ' trace-badge':'')}>{p.traceCode?<Fingerprint size={13}/>:<Leaf size={13}/>} {p.ocopStars?'OCOP '+p.ocopStars+' sao':p.traceCode?'Có hồ sơ lô':p.seasonal?'Theo mùa':'Đặc sản bản địa'}</span>
    </Link>
    <div className="product-copy"><div className="product-origin"><MapPin size={13}/>{p.producer.location}</div>
      <Link className="product-name" to={'/products/'+p.id}>{p.name}</Link>
      <Link className="muted product-producer" to={'/producers/'+p.producer.id}>{p.producer.name}</Link>
      {p.seasonal&&p.traceCode&&<span className="product-season"><Sprout size={13}/> Theo mùa</span>}
      <div className="product-price"><span><strong>{money(p.price)}</strong> <small>/ {p.unit}</small></span><button className="add-btn" onClick={()=>add(p)} disabled={!p.stock} aria-label={'Thêm '+p.name+' vào giỏ'} title={p.stock?'Thêm vào giỏ':'Hết hàng'}><ShoppingCart size={17}/></button></div>
    </div>
  </article>
}
export function ProductGrid({items}:{items:Product[]}) {
  return items.length ? <div className="product-grid">{items.map(p=><ProductCard key={p.id} product={p}/>)}</div> : <Empty title="Chưa tìm thấy sản phẩm" message="Hãy thay đổi bộ lọc hoặc chọn danh mục khác."/>
}
export function Empty({title,message,children}:{title:string;message?:string;children?:ReactNode}) {
  return <div className="empty"><Sprout size={34}/><h2>{title}</h2>{message&&<p>{message}</p>}{children}</div>
}
export function AsyncArea<T>({query,children}:{query:{data?:T;isPending:boolean;isError:boolean;error:unknown;refetch:()=>unknown};children:(data:T)=>ReactNode}) {
  if(query.isPending) return <div className="skeleton-grid" role="status" aria-label="Đang tải dữ liệu">{[1,2,3,4].map(i=><div key={i} className="skeleton"/>)}</div>
  if(query.isError || query.data===undefined) return <div className="error-box" role="alert"><CircleAlert size={19}/><span>{errorText(query.error)}</span><button className="btn btn-light" onClick={()=>query.refetch()}>Thử lại</button></div>
  return <>{children(query.data)}</>
}
