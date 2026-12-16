import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Download, Fingerprint, Plus, X } from 'lucide-react'
import { api, date, errorText, money, statuses, type Batch, type Campaign, type Category, type Producer, useApi } from './api'
import { Art, AsyncArea, Empty } from './ui'
import { Confirm } from './Commerce'
import { useStore } from './state'
import { OriginVideoEditor } from './ProducerContact'
import { DocumentForm, ImageField, PortalTitle, Table, VerifyForm, asDate, dayValue, formData, type PortalKind, useAction } from './Portal'

interface ManagedProduct {id:number;name:string;description:string;packaging:string;unit:string;price:number;stock:number;categoryId:number;seasonal:boolean;status:string;producer:string;image?:string;images:string[]}
interface ManagedBatch extends Batch {productId:number;product:string;locked:boolean;scans:number}
interface Document {id:number;title:string;url:string;published?:boolean}
interface History {id:number;status:string;note:string;createdAt:string;reviewerId:string}
interface ProducerInfo {producer:Producer&{isPublic:boolean};documents:Document[];history:History[]}
interface Journal extends Omit<ManagedBatch,'scans'> {
  activities:{id:number;occurredAt:string;stage:string;title:string;note:string;image?:string}[];
  documents:Document[];history:History[];scans:{id:number;createdAt:string}[];
}
export function ManageProducts({kind}:{kind:PortalKind}) {
  const query=useApi<ManagedProduct[]>('/'+kind+'/products')
  const farmer=kind==='farmer'
  const {save,pending}=useAction()
  const [edit,setEdit]=useState<number>()
  const [video,setVideo]=useState<number>()
  const [remove,setRemove]=useState<number>()
  return <><PortalTitle title={farmer?'Quản lý sản phẩm':'Kiểm duyệt sản phẩm'}>{farmer&&<button className="btn" onClick={()=>setEdit(0)}><Plus size={17}/> Thêm sản phẩm</button>}</PortalTitle>
    <div className="flow"><AsyncArea query={query}>{products=><>
      {farmer&&video!==undefined&&<div className="flow"><div><button className="btn btn-light" onClick={()=>setVideo(undefined)}>Đóng mục video</button></div>
        <h3>{products.find(item=>item.id===video)?.name}</h3><OriginVideoEditor key={video} productId={video}/></div>}
      {edit!==undefined&&(farmer?<ProductForm key={edit} value={products.find(x=>x.id===edit)} onClose={()=>setEdit(undefined)}/>:
        products.filter(x=>x.id===edit).map(x=><section className="panel split" key={x.id}>
          <div className="flow">{x.image&&<Art image={x.image} alt={x.name}/>}<div><h2>{x.name}</h2><p>{x.description}</p><p>{x.packaging} · {money(x.price)} / {x.unit}</p><p>{x.producer}</p></div></div>
          <VerifyForm path={'/admin/products/verification/'+x.id}/>
        </section>))}
      <div className="panel"><Table columns={['Sản phẩm','Giá','Tồn','Trạng thái','Thao tác']} rows={products.map(x=>[
        <div><strong>{x.name}</strong><p className="muted">{x.producer}</p></div>,money(x.price),x.stock,
        <span className="pill">{x.status==='Approved'?'Đã duyệt đăng bán':statuses[x.status]}</span>,
        <div className="button-row"><button className="btn btn-light" onClick={()=>setEdit(x.id)}>{farmer?'Sửa':'Kiểm tra'}</button>
          {farmer&&<><button className="btn btn-light" onClick={()=>setVideo(x.id)}>Video nguồn gốc</button><button className="btn btn-light" onClick={()=>setRemove(x.id)}>Xóa</button></>}</div>
      ])}/></div></>}</AsyncArea></div>
    {remove!==undefined&&<Confirm title="Gỡ sản phẩm khỏi cửa hàng?" onClose={()=>setRemove(undefined)} pending={pending}
      onConfirm={()=>void save(()=>api.delete('/farmer/products/'+remove),'Đã gỡ sản phẩm.',()=>{if(edit===remove)setEdit(undefined);if(video===remove)setVideo(undefined);setRemove(undefined)})}>
      <p>Sản phẩm đã phát sinh giao dịch hoặc tham gia chiến dịch sẽ được giữ lại.</p></Confirm>}
  </>
}
function ProductForm({value,onClose}:{value?:ManagedProduct;onClose:()=>void}) {
  const categories=useApi<Category[]>('/categories')
  const {save,pending}=useAction()
  const [gallery,setGallery]=useState(value?.images||[])
  return <form className="panel form" onSubmit={e=>{
    e.preventDefault();const fields=formData(e)
    const input={...fields,price:Number(fields.price),stock:Number(fields.stock),categoryId:Number(fields.categoryId),seasonal:fields.seasonal==='on',gallery}
    void save(()=>value?api.put('/farmer/products/'+value.id,input):api.post('/farmer/products',input),'Đã gửi sản phẩm để kiểm duyệt.',onClose)
  }}><h2>{value?'Sửa sản phẩm':'Thêm sản phẩm'}</h2><div className="form-grid">
    <label>Tên sản phẩm<input name="name" defaultValue={value?.name} required maxLength={160}/></label>
    <label>Danh mục<select name="categoryId" defaultValue={value?.categoryId||''} required><option value="">Chọn danh mục</option>{categories.data?.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <label>Quy cách<input name="packaging" defaultValue={value?.packaging} required maxLength={120}/></label>
    <label>Đơn vị<input name="unit" defaultValue={value?.unit} required maxLength={35}/></label>
    <label>Giá (₫)<input name="price" type="number" min="1" max="100000000" defaultValue={value?.price} required/></label>
    <label>Tồn kho<input name="stock" type="number" min="0" max="100000" defaultValue={value?.stock??0} required/></label>
    </div><label>Mô tả<textarea name="description" defaultValue={value?.description} required maxLength={4000}/></label>
    <label className="check"><input type="checkbox" name="seasonal" defaultChecked={value?.seasonal}/> Sản phẩm mùa vụ</label>
    <div className="flow"><h3>Ảnh sản phẩm</h3><div className="gallery-grid">{gallery.map((url,index)=><div key={url}><img src={url} alt={'Ảnh sản phẩm '+(index+1)}/>
      <div className="button-row">{index===0?<span className="pill">Ảnh bìa</span>:<button className="btn btn-light" type="button" onClick={()=>setGallery([url,...gallery.filter(x=>x!==url)])}>Đặt làm bìa</button>}
        <button className="icon-btn" type="button" aria-label={'Bỏ ảnh '+(index+1)} onClick={()=>setGallery(gallery.filter(x=>x!==url))}><X size={15}/></button></div></div>)}</div>
      {gallery.length<4&&<ImageField onChange={url=>setGallery(previous=>[...previous,url].slice(0,4))}/>}
    </div><div className="button-row"><button className="btn" disabled={pending}>{pending?'Đang lưu…':'Gửi kiểm duyệt'}</button><button className="btn btn-light" type="button" onClick={onClose}>Đóng</button></div>
  </form>
}
export function ManageBatches({kind}:{kind:PortalKind}) {
  const query=useApi<ManagedBatch[]>('/'+kind+'/batches')
  const farmer=kind==='farmer'
  const [edit,setEdit]=useState<number>()
  return <><PortalTitle title={farmer?'Lô sản xuất':'Xác minh lô và quản lý QR'}>{farmer&&<button className="btn" onClick={()=>setEdit(0)}><Plus size={17}/> Tạo lô</button>}</PortalTitle>
    <AsyncArea query={query}>{batches=><div className="flow">
      {farmer&&edit!==undefined&&<BatchForm key={edit} value={batches.find(x=>x.id===edit)} onClose={()=>setEdit(undefined)}/>}
      <div className="panel"><Table columns={['Mã lô','Sản phẩm','Thu hoạch','Hồ sơ','Thao tác']} rows={batches.map(x=>[
        x.code,x.product,date(x.harvestAt),<div><span className="pill">{statuses[x.status]}</span>{x.locked&&<p>QR đã khóa</p>}</div>,
        <div className="button-row">{farmer&&<button className="btn btn-light" onClick={()=>setEdit(x.id)}>Sửa</button>}
          <Link className="btn btn-light" to={'/'+kind+'/batches/'+x.id}>{farmer?'Nhật ký':'Kiểm tra và QR'}</Link></div>
      ])}/></div>
    </div>}</AsyncArea>
  </>
}
function BatchForm({value,onClose}:{value?:ManagedBatch;onClose:()=>void}) {
  const products=useApi<ManagedProduct[]>('/farmer/products')
  const [image,setImage]=useState(value?.image)
  const {save,pending}=useAction()
  return <form className="panel form" onSubmit={e=>{
    e.preventDefault();const f=formData(e)
    const input={...f,productId:value?.productId||Number(f.productId),volume:Number(f.volume),startAt:asDate(f.startAt),harvestAt:asDate(f.harvestAt),image}
    void save(()=>value?api.put('/farmer/batches/'+value.id,input):api.post('/farmer/batches',input),'Đã lưu hồ sơ lô.',onClose)
  }}>
    <h2>{value?'Sửa hồ sơ lô':'Tạo lô sản xuất'}</h2>
    <div className="form-grid"><label>Mã lô<input name="code" defaultValue={value?.code} readOnly={!!value} required maxLength={60} placeholder="MN-2026-001"/></label>
      <label>Sản phẩm<select name="productId" defaultValue={value?.productId||''} required disabled={!!value}><option value="">Chọn sản phẩm</option>{products.data?.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Khu vực<input name="location" defaultValue={value?.location} maxLength={160} required/></label>
      <label>Sản lượng<input name="volume" type="number" min="1" defaultValue={value?.volume} required/></label>
      <label>Ngày bắt đầu<input name="startAt" type="date" defaultValue={dayValue(value?.startAt)} required/></label>
      <label>Ngày thu hoạch<input name="harvestAt" type="date" defaultValue={dayValue(value?.harvestAt)}/></label>
    </div><label>Đóng gói<input name="packaging" defaultValue={value?.packaging} required maxLength={120}/></label><ImageField value={image} onChange={setImage}/>
    <div className="button-row"><button className="btn" disabled={pending}>{pending?'Đang lưu…':'Lưu hồ sơ'}</button><button className="btn btn-light" type="button" onClick={onClose}>Đóng</button></div>
  </form>
}
export function BatchDetail({kind}:{kind:PortalKind}) {
  const {id}=useParams()
  const path='/'+kind+'/batches/'+id
  const query=useApi<Journal>(path)
  const {save,pending}=useAction()
  const farmer=kind==='farmer'
  return <><PortalTitle title={farmer?'Nhật ký sản xuất':'Kiểm tra hồ sơ lô'}><Link className="text-link" to={'/'+kind+'/batches'}>Danh sách lô</Link></PortalTitle>
    <AsyncArea query={query}>{x=><div className="flow">
      <div className="panel flow"><h2>{x.code} <span className="pill">{statuses[x.status]}</span></h2><p>{x.location} · {x.volume} đơn vị · {x.packaging}</p>
        <p>Bắt đầu {date(x.startAt)} · Thu hoạch {date(x.harvestAt)}</p>{x.image&&<img className="upload-preview" src={x.image} alt="Ảnh của lô"/>}</div>
      <div className="split"><section className="panel"><h3>Nhật ký sản xuất</h3>{x.activities.length?<ol className="timeline">{x.activities.map(a=>
        <li key={a.id}><time>{date(a.occurredAt)} · {statuses[a.stage]}</time><h3>{a.title}</h3><p>{a.note}</p>{a.image&&<img src={a.image} alt={a.title}/>}</li>)}</ol>:<p>Chưa ghi nhận hoạt động.</p>}</section>
        <section className="panel flow">{farmer?<ActivityForm path={path} stage={x.stage}/>:<><h3>Kết quả kiểm tra</h3><VerifyForm path={'/admin/batches/verification/'+id}/></>}</section></div>
      <div className="split"><section className="panel flow"><h3>Chứng từ</h3>{x.documents.length?x.documents.map(d=><div className="line-row" key={d.id}><a className="text-link" href={d.url} target="_blank" rel="noreferrer">{d.title}</a>
        {!farmer&&<button className="btn btn-light" disabled={pending||x.status!=='Approved'} onClick={()=>void save(()=>api.put(path+'/documents/'+d.id+'?published='+!d.published))}>{d.published?'Thu hồi công khai':'Công khai chứng từ'}</button>}</div>):<p>Chưa có chứng từ.</p>}
        {farmer&&<DocumentForm path={path+'/documents'}/>}</section>
        <section className="panel"><h3>Lịch sử kiểm tra</h3><HistoryTable history={x.history}/></section></div>
      {!farmer&&<div className="split"><QrPanel path={path} batch={x}/><div className="panel"><h3>Lượt truy cập gần đây</h3>
        <Table columns={['Mã lượt','Ngày truy cập']} rows={x.scans.map(s=>['#'+s.id,date(s.createdAt)])}/></div></div>}
    </div>}</AsyncArea>
  </>
}
function ActivityForm({path,stage}:{path:string;stage:string}) {
  const {save,pending}=useAction()
  const [image,setImage]=useState<string>()
  const order=['Created','Producing','Harvested','Checked','Packed','Distributed']
  const options=order.filter((x,i)=>x!=='Checked'&&i>=Math.max(1,order.indexOf(stage)))
  return <form className="form" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const f=formData(e);void save(
    ()=>api.post(path+'/activities',{...f,occurredAt:asDate(f.occurredAt),image}),'Đã thêm nhật ký.',()=>{form.reset();setImage(undefined)})}}>
    <h3>Thêm nhật ký</h3><label>Ngày hoạt động<input name="occurredAt" type="date" required defaultValue={new Date().toISOString().slice(0,10)}/></label>
    <label>Giai đoạn<select name="stage">{options.map(x=><option key={x} value={x}>{statuses[x]}</option>)}</select></label>
    <label>Hoạt động<input name="title" required maxLength={180}/></label><label>Ghi chú<textarea name="note" maxLength={1000}/></label>
    <ImageField value={image} onChange={setImage}/><button className="btn" disabled={pending}>Ghi nhật ký</button>
  </form>
}
function QrPanel({path,batch}:{path:string;batch:Journal}) {
  const {save,pending}=useAction()
  const [enabled,setEnabled]=useState(false)
  const [url,setUrl]=useState('')
  const [err,setErr]=useState('')
  useEffect(()=>{
    if(!enabled) return
    let active=true
    let objectUrl=''
    api.get(path+'/qr',{responseType:'blob'}).then(({data})=>{
      if(active){objectUrl=URL.createObjectURL(data);setUrl(objectUrl)}
    }).catch(e=>{if(active)setErr(errorText(e))})
    return ()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}
  },[enabled,path])
  return <section className="panel flow"><h3><Fingerprint className="inline" size={17}/> Mã QR truy xuất</h3>
    <p>{batch.locked?'Đã khóa truy xuất':'Đang cho phép truy xuất'}</p>
    {!enabled?<div><button className="btn btn-light" onClick={()=>{setErr('');setEnabled(true)}}>Sinh và xem QR</button></div>:
      url?<><img className="qr" src={url} alt={'QR hồ sơ '+batch.code}/><a className="text-link" href={url} download={batch.code+'.png'}><Download size={16}/> Tải ảnh QR</a></>:
        err?<div className="flow"><p role="alert">{err}</p><button className="btn btn-light" onClick={()=>{setEnabled(false);setErr('')}}>Quay lại để thử lại</button></div>:<p role="status">Đang tạo ảnh QR…</p>}
    <div className="button-row"><button className="btn btn-light" disabled={pending} onClick={()=>void save(()=>api.put(path+'/lock?locked='+!batch.locked))}>{batch.locked?'Mở khóa':'Khóa truy xuất'}</button>
      {!batch.locked&&<Link className="text-link" to={'/trace/'+batch.code}>Mở hồ sơ công khai</Link>}</div>
  </section>
}
function HistoryTable({history}:{history:History[]}) {
  return <Table columns={['Kết quả','Người xử lý','Thời điểm','Ghi chú']} rows={history.map(h=>[statuses[h.status],h.reviewerId,date(h.createdAt),h.note])}/>
}
export function ManageProducers() {
  const query=useApi<Producer[]>('/admin/producers')
  return <><PortalTitle title="Xác minh hộ sản xuất"/><div className="panel"><AsyncArea query={query}>{items=><Table columns={['Hộ sản xuất','Khu vực','Trạng thái','Thao tác']}
    rows={items.map(p=>[p.name,p.location,statuses[p.status],<Link className="btn btn-light" to={'/admin/producers/'+p.id}>Kiểm tra</Link>])}/>}</AsyncArea></div></>
}
export function PortalProducer({farmer=false}:{farmer?:boolean}) {
  const {id}=useParams()
  const {session}=useStore()
  const path=farmer?'/farmer/profile':'/admin/producers/'+id
  const query=useApi<ProducerInfo>(path,Boolean(session),session?.email)
  return <><PortalTitle title={farmer?'Hồ sơ hộ sản xuất':'Kiểm tra hồ sơ hộ'}/><AsyncArea query={query}>{({producer,documents,history})=>
    <div className="flow"><div className="split">{farmer?<ProducerForm key={producer.id} producer={producer}/>:<div className="panel flow"><h2>{producer.name}</h2>
      <span className="pill">{statuses[producer.status]}</span>
      <img className="upload-preview" src={producer.image} alt={'Ảnh hồ sơ đã lưu của '+producer.name}/>
      <p>{producer.location}</p><p>{producer.about}</p>
      <p className="muted">{producer.isPublic?'Hộ đồng ý công khai hồ sơ sau khi được duyệt.':'Hộ chọn giữ hồ sơ riêng tư.'}</p></div>}
      <div className="panel flow"><h3>Chứng từ đã nộp</h3>{documents.length?documents.map(d=><a className="text-link" key={d.id} href={d.url} target="_blank" rel="noreferrer">{d.title}</a>):<p>Chưa nộp giấy tờ.</p>}
        {farmer?<DocumentForm path={path+'/documents'}/>:<VerifyForm path={'/admin/producers/verification/'+id}/>}</div></div>
      <div className="panel"><h3>Lịch sử xác minh</h3><HistoryTable history={history}/></div>
      {farmer&&<OriginVideoEditor/>}
    </div>}</AsyncArea></>
}
function ProducerForm({producer:p}:{producer:ProducerInfo['producer']}) {
  const [image,setImage]=useState(p.image)
  const [uploading,setUploading]=useState(false)
  const [error,setError]=useState('')
  const {save,pending}=useAction()
  const hasNewPhoto=image!==p.image
  return <form className="panel form" onSubmit={e=>{
    e.preventDefault()
    if(uploading||pending) return
    setError('')
    const f=formData(e)
    void save(()=>api.put('/farmer/profile',{...f,image,isPublic:f.isPublic==='on'}),'Đã lưu ảnh và thông tin hồ sơ.',undefined,setError)
  }}>
    <h2>{p.name}</h2><span className="pill">{statuses[p.status]}</span>
    {p.status==='Pending'&&<p className="source-note" role="status">Phiên bản đã lưu đang chờ xác minh. {p.isPublic?'Hồ sơ sẽ hiển thị trên cửa hàng sau khi được duyệt.':'Hồ sơ đang được đặt ở chế độ riêng tư.'}</p>}
    <label>Tên hộ<input name="name" required maxLength={160} defaultValue={p.name}/></label>
    <label>Khu vực<input name="location" required maxLength={150} defaultValue={p.location}/></label>
    <label>Giới thiệu<textarea name="about" required maxLength={2000} defaultValue={p.about}/></label>
    <label className="check"><input name="isPublic" type="checkbox" defaultChecked={p.isPublic}/> Đồng ý công khai hồ sơ sau khi được duyệt</label>
    <ImageField value={image} onChange={setImage} onUploading={setUploading}/>
    {hasNewPhoto&&!uploading&&<p role="status" className="muted">Ảnh mới đã tải lên. Chọn Lưu hồ sơ để áp dụng ảnh và thông tin.</p>}
    {error&&<p role="alert" className="form-error">{error}</p>}
    <button className="btn" disabled={pending||uploading}>{pending?'Đang lưu hồ sơ…':uploading?'Đang tải ảnh…':'Lưu hồ sơ'}</button>
  </form>
}
export function ManageUsers() {
  const query=useApi<{id:string;email:string;displayName:string;roles:string[]}[]>('/admin/users')
  const {save,pending}=useAction()
  const [email,setEmail]=useState('')
  return <><PortalTitle title="Quản lý người dùng"/><div className="panel flow"><label className="field">Tìm email<input value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <AsyncArea query={query}>{items=><Table columns={['Họ tên','Email','Vai trò hiện tại','Cập nhật vai trò']} rows={items.filter(x=>x.email.includes(email.trim())).map(u=>[
      u.displayName,u.email,u.roles.map(role=>roleLabels[role]||role).join(', '),
      <form className="button-row" onSubmit={e=>{e.preventDefault();const f=formData(e);void save(()=>api.put('/admin/users/'+u.id+'/role',{role:f.role}))}}>
        <select aria-label={'Vai trò '+u.email} key={u.roles.join(',')} name="role" defaultValue={u.roles[0]}>{Object.entries(roleLabels).map(([role,label])=><option key={role} value={role}>{label}</option>)}</select>
        <button className="btn btn-light" disabled={pending}>Lưu</button></form>
    ])}/>}</AsyncArea></div></>
}
const roleLabels:Record<string,string>={Customer:'Khách hàng',Farmer:'Hộ sản xuất',Verifier:'Nhân viên xác minh',Admin:'Quản trị viên'}
export function ManageCampaigns({kind}:{kind:PortalKind}) {
  const path='/'+kind+'/seasonal'
  const query=useApi<Campaign[]>(path)
  const farmer=kind==='farmer'
  const [edit,setEdit]=useState<number>()
  return <><PortalTitle title="Chiến dịch mùa vụ"><button className="btn" onClick={()=>setEdit(0)}><Plus size={17}/> {farmer?'Đăng ký tham gia':'Tạo chiến dịch'}</button></PortalTitle>
    <AsyncArea query={query}>{items=><div className="flow">
      {edit!==undefined&&<CampaignForm key={path+edit} value={items.find(x=>x.id===edit)} kind={kind} path={path} onClose={()=>setEdit(undefined)}/>}
      <div className="panel"><Table columns={['Tên','Sản phẩm','Kết thúc','Đã đặt','Trạng thái','Thao tác']}
        rows={items.map(x=>[x.title,x.product.name,date(x.endsAt),x.reserved+' / '+x.capacity,statuses[x.status],
          !farmer||x.status==='Draft'?<button className="btn btn-light" onClick={()=>setEdit(x.id)}>Chỉnh sửa</button>:
            x.status==='Open'&&new Date(x.endsAt)>new Date()?<CapacityForm path={path} item={x} minimum={Math.max(1,x.reserved)}/>:x.accepting?'Đang mở':'—'])}/></div>
    </div>}</AsyncArea>
  </>
}
function CapacityForm({path,item,minimum}:{path:string;item:Campaign;minimum:number}) {
  const {save,pending}=useAction()
  return <form className="form capacity-form" onSubmit={e=>{e.preventDefault();const fields=formData(e);void save(()=>api.put(path+'/'+item.id+'/capacity',{capacity:Number(fields.capacity)}))}}>
    <label>Số lượng cung cấp<input key={item.capacity} name="capacity" type="number" min={minimum} max={100000} required defaultValue={item.capacity}/></label>
    <button className="btn btn-light" disabled={pending}>Cập nhật</button>
  </form>
}
function CampaignForm({kind,value,path,onClose}:{kind:PortalKind;value?:Campaign;path:string;onClose:()=>void}) {
  const products=useApi<ManagedProduct[]>('/'+kind+'/products')
  const {save,pending}=useAction()
  const farmer=kind==='farmer'
  const choices=products.data?.filter(x=>x.seasonal) || []
  return <form className="panel form" onSubmit={e=>{
    e.preventDefault();const f=formData(e)
    const input={...f,productId:Number(f.productId),price:Number(f.price),capacity:Number(f.capacity),target:Number(f.capacity),
      startsAt:asDate(f.startsAt),endsAt:asDate(f.endsAt),harvestAt:asDate(f.harvestAt),deliveryAt:asDate(f.deliveryAt),status:farmer?'Draft':f.status}
    void save(()=>value?api.put(path+'/'+value.id,input):api.post(path,input),farmer?'Đã gửi đăng ký chiến dịch.':'Đã lưu chiến dịch.',onClose)
  }}><h2>{value?'Cập nhật chiến dịch':farmer?'Đăng ký tham gia':'Tạo chiến dịch'}</h2>
    {products.isSuccess&&!choices.length?<Empty title="Chưa có sản phẩm phù hợp" message="Hãy thêm sản phẩm phù hợp trước khi đăng ký."/>:<>
      <div className="form-grid"><label>Tên chiến dịch<input name="title" required maxLength={150} defaultValue={value?.title}/></label>
      <label>Sản phẩm<select name="productId" required defaultValue={value?.product.id||''}><option value="">Chọn sản phẩm</option>{choices.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label>Ngày mở<input name="startsAt" type="date" required defaultValue={dayValue(value?.startsAt)}/></label><label>Ngày kết thúc<input name="endsAt" type="date" required defaultValue={dayValue(value?.endsAt)}/></label>
      <label>Dự kiến thu hoạch<input name="harvestAt" type="date" required defaultValue={dayValue(value?.harvestAt)}/></label><label>Dự kiến giao<input name="deliveryAt" type="date" required defaultValue={dayValue(value?.deliveryAt)}/></label>
      <label>Giá dự kiến (₫)<input name="price" type="number" min="1" max="100000000" required defaultValue={value?.price}/></label>
      <label>Số lượng cung cấp<input name="capacity" type="number" min="1" max="100000" required defaultValue={value?.capacity}/></label>
      {!farmer&&<label>Trạng thái<select name="status" defaultValue={value?.status||'Draft'}>{['Draft','Open','Closed'].map(status=><option key={status} value={status}>{statuses[status]}</option>)}</select></label>}</div>
      <label>Mô tả<textarea name="description" required maxLength={1200} defaultValue={value?.description}/></label>
    </>}
    <div className="button-row"><button className="btn" disabled={pending||!choices.length}>{pending?'Đang lưu…':farmer?'Gửi đăng ký':'Lưu chiến dịch'}</button>
      <button type="button" className="btn btn-light" onClick={onClose}>Đóng</button></div>
  </form>
}
