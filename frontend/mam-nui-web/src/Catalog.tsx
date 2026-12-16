import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Fingerprint, MapPin, Minus, Plus, ShoppingBag, Star } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { api, date, errorText, money, statuses, type Batch, type Category, type OriginVideo, type Page, type Producer, type Product, type ProductDetails, type Trace, useApi } from './api'
import { Art, AsyncArea, ButtonLink, Empty, PageTitle, ProductGrid, SectionTitle } from './ui'
import { ProducerCard } from './Home'
import { useStore } from './state'
import { ConsultationForm, OriginVideos } from './ProducerContact'

export function Quantity({value,limit,onChange}:{value:number;limit:number;onChange:(value:number)=>void}) {
  return <div className="quantity"><button type="button" disabled={value<=1} aria-label="Giảm số lượng" onClick={()=>onChange(value-1)}><Minus size={15}/></button>
    <output aria-label="Số lượng">{value}</output><button type="button" disabled={value>=limit} aria-label="Tăng số lượng" onClick={()=>onChange(value+1)}><Plus size={15}/></button></div>
}
export function Products() {
  const [params,setParams]=useSearchParams()
  const request=new URLSearchParams(params)
  if(!request.has('size')) request.set('size','8')
  const query=useApi<Page<Product>>('/products?'+request.toString())
  const categories=useApi<Category[]>('/categories')
  const current=params.get('page') || '1'
  function filter(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values=new URLSearchParams()
    new FormData(event.currentTarget).forEach((value,key)=>{if(String(value).trim()) values.set(key,String(value).trim())})
    if(params.get('sort')) values.set('sort',params.get('sort')!)
    setParams(values)
  }
  function option(key:string,value:string) {
    const next=new URLSearchParams(params)
    if(value) next.set(key,value); else next.delete(key)
    if(key!=='page') next.delete('page')
    setParams(next)
  }
  return <><PageTitle title="Đặc sản Nam Trà My" description="Tìm đặc sản theo vùng trồng, mùa thu hoạch và hồ sơ lô."/>
    <div className="wrap section catalog-layout">
      <form className="panel filters" onSubmit={filter} key={params.toString()}>
        <h3>Bộ lọc</h3>
        <label className="field">Tìm sản phẩm<input name="q" placeholder="Tên đặc sản hoặc hộ" defaultValue={params.get('q')||''}/></label>
        <label className="field">Danh mục<select name="categoryId" defaultValue={params.get('categoryId')||''}><option value="">Tất cả danh mục</option>
          {categories.data?.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="field">Giá từ (₫)<input name="min" type="number" min="0" defaultValue={params.get('min')||''}/></label>
        <label className="field">Giá đến (₫)<input name="max" type="number" min="0" defaultValue={params.get('max')||''}/></label>
        <label className="check"><input type="checkbox" name="inStock" value="true" defaultChecked={params.get('inStock')==='true'}/> Còn hàng</label>
        <label className="check"><input type="checkbox" name="trace" value="true" defaultChecked={params.get('trace')==='true'}/> Có hồ sơ truy xuất</label>
        <button className="btn">Áp dụng bộ lọc</button>
        <Link className="btn btn-light" to="/products">Xóa bộ lọc</Link>
      </form>
      <div><div className="catalog-toolbar"><span>{query.data ? query.data.total+' sản phẩm' : 'Kết quả tìm kiếm'}</span><select aria-label="Sắp xếp" value={params.get('sort')||''} onChange={e=>option('sort',e.target.value)}>
        <option value="">Mới nhất</option><option value="price-asc">Giá tăng dần</option><option value="price-desc">Giá giảm dần</option></select></div>
        <AsyncArea query={query}>{data=><><ProductGrid items={data.items}/>{(data.total>data.size || Number(current)>1)&&<div className="pagination">
          <button className="btn btn-light" disabled={data.page<=1} onClick={()=>option('page',String(data.page-1))}>Trang trước</button><span>Trang {data.page}</span>
          <button className="btn btn-light" disabled={data.page*data.size>=data.total} onClick={()=>option('page',String(data.page+1))}>Trang sau</button>
        </div>}</>}</AsyncArea>
      </div>
    </div></>
}
export function ProductPage() {
  const {id}=useParams()
  const query=useApi<ProductDetails>('/products/'+id)
  return <div className="wrap section"><AsyncArea query={query}>{data=><ProductContent key={data.product.id} data={data}/>}</AsyncArea></div>
}
function ProductContent({data}:{data:ProductDetails}) {
  const p=data.product
  const [quantity,setQuantity]=useState(1)
  const [image,setImage]=useState<string|undefined>(p.image)
  const photo=data.videos.find(video=>video.productId===p.id&&video.photoCredit)
  const {hash}=useLocation()
  useEffect(()=>{if(hash==='#tu-van')document.getElementById('tu-van')?.scrollIntoView()},[hash])
  const {add,session,notify}=useStore()
  const navigate=useNavigate()
  const client=useQueryClient()
  const [sending,setSending]=useState(false)
  async function review(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields=new FormData(event.currentTarget)
    setSending(true)
    try {
      await api.post('/products/'+p.id+'/reviews',{stars:Number(fields.get('stars')),comment:fields.get('comment')})
      await client.invalidateQueries({queryKey:['/products/'+p.id]})
      notify('Đã lưu đánh giá.')
    } catch(error) {notify(errorText(error),true)}
    finally {setSending(false)}
  }
  return <div className="flow">
    <div className="crumb"><Link to="/products">Sản phẩm</Link><ArrowRight size={13}/><span>{p.category.name}</span></div>
    <div className="split"><div><figure><div className="detail-art"><Art priority image={image} tile={p.tile} alt={data.images.find(x=>x.url===image)?.alt||p.name}/></div>
      {photo?.articleUrl&&image?.startsWith('/assets/sources/')&&<figcaption className="media-credit"><a href={photo.articleUrl} target="_blank" rel="noreferrer">{photo.photoCredit}</a></figcaption>}</figure>
      {data.images.length>1&&<div className="gallery-thumbs">{data.images.map(i=><button key={i.url} type="button" aria-label={i.alt} onClick={()=>setImage(i.url)}><img src={i.url} alt={i.alt}/></button>)}</div>}</div>
      <div className="detail-copy"><div className="kicker"><MapPin size={16}/>{p.producer.location}</div><h1>{p.name}</h1>
        {p.ocopStars&&<p><span className="pill"><Star size={14}/> OCOP {p.ocopStars} sao</span> <small className="muted">Theo bài báo tháng 12/2024</small></p>}
        <div><p className="price">{money(p.price)} <small>/ {p.unit}</small></p>
          {p.ocopStars&&<small className="muted">Giá tham khảo trong bài báo</small>}</div><p>{p.description}</p>
        <dl className="detail-info"><dt>Hộ sản xuất</dt><dd><Link className="text-link" to={'/producers/'+p.producer.id}>{p.producer.name}</Link></dd>
          <dt>Quy cách</dt><dd>{p.packaging}</dd><dt>Tình trạng</dt><dd>{p.stock>0?p.stock+' đơn vị':p.ocopStars?'Sản phẩm trưng bày':'Tạm hết hàng'}</dd></dl>
        {!!p.stock&&<div className="button-row"><Quantity value={quantity} limit={p.stock} onChange={setQuantity}/>
          <button className="btn" disabled={!p.stock} onClick={()=>add(p,quantity)}><ShoppingBag size={17}/> Thêm vào giỏ</button>
          <button className="btn btn-light" disabled={!p.stock} onClick={()=>{if(add(p,quantity))navigate('/checkout')}}>Mua ngay</button></div>}
        <div className="button-row">{p.traceCode&&<ButtonLink to={'/trace/'+p.traceCode} secondary><Fingerprint size={16}/> Xem hồ sơ nguồn gốc</ButtonLink>}
          {p.seasonal&&<ButtonLink to={'/seasonal?productId='+p.id} secondary>Đặt trước mùa vụ</ButtonLink>}</div>
        {p.isDemo&&<p className="source-note">{photo?'Thông tin bán hàng thuộc bản demo. Ảnh tư liệu có ghi nguồn.':'Dữ liệu và hình ảnh minh họa của MẦM NÚI.'}</p>}
        <ConsultationForm product={p}/>
      </div>
    </div>
    <OriginVideos videos={data.videos} poster={p.image} productId={p.id}/>
    <section className="panel"><h2>Lô sản xuất</h2><BatchLinks batches={data.batches}/></section>
    <section className="panel"><h2>Đánh giá</h2>{data.reviews.length ? data.reviews.map((r,i)=><div className="line-row" key={i}><Star size={16}/><span>{r.stars}/5</span><div>{r.comment}</div><small>{date(r.createdAt)}</small></div>) : <p className="muted">Chưa có đánh giá cho sản phẩm này.</p>}
      {session?.roles.includes('Customer')&&<details><summary>Viết đánh giá sau khi nhận hàng</summary><form className="form" onSubmit={review}>
        <label>Điểm<select name="stars">{[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label><label>Nội dung<textarea name="comment" required maxLength={500}/></label>
        <button className="btn" disabled={sending}>{sending?'Đang lưu…':'Lưu đánh giá'}</button>
      </form></details>}</section>
    {data.related.length>0&&<section><SectionTitle title="Đặc sản liên quan"/><ProductGrid items={data.related}/></section>}
  </div>
}
function BatchLinks({batches}:{batches:Batch[]}) {
  return batches.length ? <div>{batches.map(b=><div className="line-row" key={b.id}><Fingerprint size={18}/><div><Link to={'/trace/'+b.code} className="text-link">{b.code}</Link><p className="muted">Thu hoạch {date(b.harvestAt)}</p></div><span className="pill">{statuses[b.status]}</span></div>)}</div>
    : <p className="muted">Chưa có lô đang công khai.</p>
}
export function TracePage() {
  const {code}=useParams()
  const navigate=useNavigate()
  const query=useApi<Trace>('/trace/'+encodeURIComponent(code||''),Boolean(code))
  return <><PageTitle title="Truy xuất nguồn gốc" description="Tra cứu vùng sản xuất, nhật ký và trạng thái hồ sơ của từng lô."/>
    <div className="wrap section flow">
      <form className="panel form" key={code} onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('code')).trim().toUpperCase();if(value) navigate('/trace/'+encodeURIComponent(value))}}>
        <label>Mã lô<input name="code" defaultValue={code||''} placeholder="Ví dụ MN-DEMO-001" required maxLength={60}/></label>
        <div className="button-row"><button className="btn"><Fingerprint size={17}/> Tra cứu hồ sơ</button><Link className="text-link" to="/trace/MN-DEMO-001">Xem hồ sơ minh họa <ArrowRight size={15}/></Link></div>
      </form>
      {code&&<AsyncArea query={query}>{record=><TraceContent record={record}/>}</AsyncArea>}
    </div></>
}
const stages=['Created','Producing','Harvested','Checked','Packed','Distributed']
function TraceContent({record:r}:{record:Trace}) {
  const b=r.batch
  return <><div className="panel split"><div className="detail-copy">
    <span className="pill">{statuses[b.status]}</span><h2>{r.product.name}</h2>
    <dl className="detail-info"><dt>Mã lô</dt><dd>{b.code}</dd><dt>Hộ sản xuất</dt><dd><Link to={'/producers/'+r.product.producer.id}>{r.product.producer.name}</Link></dd>
      <dt>Khu vực</dt><dd>{b.location}</dd><dt>Tạo hồ sơ</dt><dd>{date(b.createdAt)}</dd><dt>Thu hoạch</dt><dd>{date(b.harvestAt)}</dd>
      <dt>Sản lượng ban đầu</dt><dd>{b.volume} {r.product.unit}</dd><dt>Đóng gói</dt><dd>{b.packaging}</dd><dt>Cập nhật</dt><dd>{date(b.updatedAt)}</dd></dl>
    {b.isDemo&&<p className="source-note">Hồ sơ và trạng thái trên trang này là dữ liệu giả lập.</p>}
    <p className="muted">Mã QR mở hồ sơ của lô. Mức xác minh được ghi riêng trong hồ sơ.</p></div>
    <div className="detail-art"><Art tile={r.product.tile} image={b.image||r.product.image} alt={b.image?'Ảnh của lô':'Ảnh minh họa sản phẩm'}/></div></div>
    <div className="split">
      <section className="panel"><h2>Hành trình lô hàng</h2><ol className="timeline">{stages.map(stage=>{
        const entries=r.activities.filter(x=>x.stage===stage)
        return <li key={stage}><h3>{entries.length>0&&<Check size={15} className="inline"/>} {statuses[stage]}</h3>{entries.length?entries.map((item,i)=><div key={i}><time>{date(item.occurredAt)}</time><p>{item.title}{item.note&&' · '+item.note}</p>{item.image&&<img src={item.image} alt={item.title}/>}</div>):<p className="muted">Chưa ghi nhận</p>}</li>
      })}</ol></section>
      <div className="flow"><div className="panel"><h2>Chứng từ công khai</h2>{r.documents.length?r.documents.map(doc=><p key={doc.url}><a className="text-link" href={doc.url} target="_blank" rel="noreferrer">{doc.title}</a></p>):<p className="muted">Chưa có chứng từ được công khai.</p>}</div>
      <div className="panel"><h2>Lịch sử xác minh</h2>{r.history.length?r.history.map((x,i)=><p key={i}>{date(x.createdAt)} · {statuses[x.status]}</p>):<p className="muted">Chưa ghi nhận lần kiểm tra nào.</p>}</div></div>
    </div>
  </>
}
export function Producers() {
  const query=useApi<Producer[]>('/producers')
  return <><PageTitle title="Hộ sản xuất" description="Gặp gỡ những người trồng, thu hoạch và đóng gói đặc sản vùng cao."/><div className="wrap section">
    <AsyncArea query={query}>{items=>items.length?<div className="trio">{items.map(item=><ProducerCard producer={item} key={item.id}/>)}</div>:<Empty title="Chưa có hộ sản xuất công khai"/>}</AsyncArea>
  </div></>
}
export function ProducerPage() {
  const {id}=useParams()
  const query=useApi<{producer:Producer;products:Product[];batches:Batch[];history:{status:string;createdAt:string}[];videos:OriginVideo[]}>('/producers/'+id)
  return <div className="wrap section flow"><AsyncArea query={query}>{({producer:p,products,batches,history,videos})=><>
    <div className="story-feature"><img src={p.image} alt={videos.find(v=>v.photoCredit)?.photoCredit||'Minh họa '+p.name}/><div><div className="kicker"><MapPin size={16}/>{p.location}</div><h1>{p.name}</h1><p>{p.about}</p>
      <span className="pill">{p.isDemo?'Hồ sơ minh họa':statuses[p.status]}</span></div></div>
    {p.image.startsWith('/assets/sources/')&&videos.filter(v=>v.articleUrl&&v.photoCredit).map(v=><p className="media-credit" key={v.id}><a href={v.articleUrl} target="_blank" rel="noreferrer">{v.photoCredit}</a></p>)}
    <OriginVideos videos={videos} poster={p.image}/>
    <section><SectionTitle title="Đặc sản của hộ"/><ProductGrid items={products}/></section>
    <section className="panel"><h2>Các lô sản xuất</h2><BatchLinks batches={batches}/></section>
    <section className="panel"><h2>Lịch sử hoạt động</h2>{history.length?history.map((item,i)=><p key={i}>{date(item.createdAt)} · {statuses[item.status]}</p>):<p>Chưa có mốc công khai.</p>}</section>
  </>}</AsyncArea></div>
}
