import { useState, type FormEvent } from 'react'
import { ExternalLink, Film, MessageCircle, Play } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, date, errorText, type OriginVideo, type Product, useApi } from './api'
import { useStore } from './state'
import { AsyncArea, ButtonLink, Empty, PageTitle } from './ui'
import { PortalTitle, useAction } from './Portal'

function mediaUrl(value?: string | null) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

function embedUrl(url: URL) {
  const host = url.hostname.replace(/^www\./, '')
  const videoId = host === 'youtu.be' ? url.pathname.slice(1)
    : host === 'youtube.com' ? url.searchParams.get('v') || /^\/(?:embed|shorts)\/([^/]+)$/.exec(url.pathname)?.[1]
      : undefined
  if (videoId && /^[\w-]{11}$/.test(videoId)) return 'https://www.youtube-nocookie.com/embed/' + videoId
  const vimeo = host === 'vimeo.com' ? /^\/(\d+)$/.exec(url.pathname)?.[1] : undefined
  if (vimeo) return 'https://player.vimeo.com/video/' + vimeo
  return undefined
}

export function OriginVideos({videos,poster,productId}:{videos:OriginVideo[];poster?:string;productId?:number}) {
  return <section className="panel flow">
    <h2><Film className="inline" size={22}/> Video nguồn gốc</h2>
    {videos.length ? <div className="origin-videos">{videos.map(video=>
      <OriginVideoCard key={video.id} video={video} poster={poster} fromProducer={productId!==undefined && video.producerId!=null}/>)}</div>
      : <p className="muted">Hộ sản xuất chưa cung cấp video cho hồ sơ này.</p>}
  </section>
}

function OriginVideoCard({video,poster,fromProducer}:{video:OriginVideo;poster?:string;fromProducer:boolean}) {
  const [playing,setPlaying] = useState(false)
  const url = mediaUrl(video.url)
  const embed = url && embedUrl(url)
  const file = url && /\.(mp4|webm)$/i.test(url.pathname)
  const article = mediaUrl(video.articleUrl)
  return <article className="origin-video flow">
    <div><p className="pill">{video.isReference?'Video tư liệu vùng sản xuất':fromProducer?'Video của hộ sản xuất':'Video do hộ cung cấp'}</p>
      <h3>{video.title}</h3>
      {video.isReference&&<p className="muted">Phạm vi tư liệu là vùng sản xuất. Xem hồ sơ lô để kiểm tra thông tin về hàng hóa cụ thể.</p>}
    </div>
    {embed&&(!playing
      ? <button type="button" className="video-poster" onClick={()=>setPlaying(true)} aria-label={'Phát '+video.title}>
          {poster&&<img src={poster} alt="" loading="lazy"/>}<span><Play size={23}/> Phát video</span>
        </button>
      : <iframe className="video-frame" src={embed+'?autoplay=1'} title={video.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/>)}
    {file&&<video className="video-frame" controls preload="none" poster={poster} src={url.href}/>}
    <div className="button-row">
      {url&&<a className="text-link" href={url.href} target="_blank" rel="noreferrer">Mở nguồn video <ExternalLink size={15}/></a>}
      {article&&<a className="text-link" href={article.href} target="_blank" rel="noreferrer">Đọc bài gốc <ExternalLink size={15}/></a>}
    </div>
  </article>
}

export function ConsultationForm({product}:{product:Product}) {
  const {session}=useStore()
  const location=useLocation()
  const client=useQueryClient()
  const [open,setOpen]=useState(false)
  const [sent,setSent]=useState(false)
  const [sending,setSending]=useState(false)
  const [error,setError]=useState('')
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question=String(new FormData(event.currentTarget).get('question')||'').trim()
    if (!question) { setError('Vui lòng nhập câu hỏi.'); return }
    setSending(true)
    setError('')
    try {
      await api.post('/products/'+product.id+'/consultations',{question})
      await client.invalidateQueries({queryKey:['/consultations']})
      setSent(true)
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSending(false)
    }
  }
  const assigned=product.producer.acceptsConsultations
  return <section className="consultation-card" id="tu-van">
    <div className="consultation-icon"><MessageCircle size={23}/></div>
    <div className="flow">
      <div><h2>Tư vấn 1:1 miễn phí</h2>
        <p>{assigned?'Gửi câu hỏi về sản phẩm đến '+product.producer.name+' và nhận phản hồi trong tài khoản.'
          :product.isDemo?'Hộ này là hồ sơ demo chưa liên kết tài khoản. Bạn có thể gửi yêu cầu thử và nhận phản hồi từ quản trị viên demo.'
            :'Hộ sản xuất chưa mở tiếp nhận tư vấn trên Mầm Núi.'}</p></div>
      {sent?<p role="status">Đã gửi yêu cầu. <Link className="text-link" to="/consultations">Xem tư vấn của tôi</Link></p>:
        (assigned||product.isDemo)&&(!session?
          <div><Link className="btn" to="/login" state={{next:location.pathname+'#tu-van'}}>Đăng nhập để gửi câu hỏi</Link></div>:
          session.roles.includes('Customer')?(open?<form className="form" onSubmit={submit}>
            <label>Câu hỏi của bạn<textarea autoFocus name="question" required maxLength={1200}/></label>
            {error&&<p role="alert" className="form-error">{error}</p>}
            <div className="button-row"><button className="btn" disabled={sending}>{sending?'Đang gửi…':'Gửi yêu cầu'}</button>
              <button type="button" className="btn btn-light" disabled={sending} onClick={()=>setOpen(false)}>Đóng</button></div>
          </form>:<div><button type="button" className="btn" onClick={()=>setOpen(true)}>Gửi câu hỏi</button></div>):
            <p className="muted">Tính năng gửi câu hỏi dành cho tài khoản khách hàng.</p>)}
    </div>
  </section>
}

interface Consultation {
  id:number; productId:number; productName:string; producerName:string; question:string; reply?:string;
  repliedByStaff:boolean; createdAt:string;
}

function Message({item,children}:{item:Consultation;children?:React.ReactNode}) {
  return <article className="panel flow">
    <div className="section-title"><div><Link className="text-link" to={'/products/'+item.productId}>{item.productName}</Link>
      <p>{item.producerName} · {date(item.createdAt)}</p></div><span className="pill">{item.reply?'Đã phản hồi':'Đang chờ phản hồi'}</span></div>
    <p className="consultation-message">{item.question}</p>
    {item.reply&&<div className="consultation-reply"><h3>{item.repliedByStaff?'Quản trị viên demo':'Hộ sản xuất phản hồi'}</h3><p className="consultation-message">{item.reply}</p></div>}
    {children}
  </article>
}

export function MyConsultations() {
  const {session}=useStore()
  const query=useApi<Consultation[]>('/consultations',Boolean(session),session?.email)
  return <><PageTitle title="Tư vấn của tôi"/><div className="wrap section"><AsyncArea query={query}>{items=>
    items.length?<div className="flow">{items.map(item=><Message item={item} key={item.id}/>)}</div>:
      <Empty title="Bạn chưa gửi câu hỏi tư vấn"><ButtonLink to="/products">Xem sản phẩm</ButtonLink></Empty>
  }</AsyncArea></div></>
}

export function ConsultationInbox({kind}:{kind:'farmer'|'admin'}) {
  const path='/'+kind+'/consultations'
  const {session}=useStore()
  const query=useApi<Consultation[]>(path,Boolean(session),session?.email)
  return <><PortalTitle title={kind==='farmer'?'Yêu cầu tư vấn':'Tư vấn demo'}/>
    <AsyncArea query={query}>{items=> items.length
      ? <div className="flow">{items.map(item=><Message item={item} key={item.id}>{!item.reply&&<ReplyForm path={path+'/'+item.id+'/reply'}/>}</Message>)}</div>
      : <Empty title="Chưa có yêu cầu tư vấn"/>}</AsyncArea></>
}

function ReplyForm({path}:{path:string}) {
  const {save,pending}=useAction()
  return <form className="form" onSubmit={event=>{
    event.preventDefault()
    const reply=String(new FormData(event.currentTarget).get('reply')||'').trim()
    if(reply) void save(()=>api.put(path,{reply}),'Đã gửi phản hồi.')
  }}><label>Phản hồi<textarea name="reply" required maxLength={1600}/></label><div><button className="btn" disabled={pending}>Gửi phản hồi</button></div></form>
}

export function OriginVideoEditor({productId}:{productId?:number}) {
  const path='/farmer/origin-video'+(productId===undefined?'':'?productId='+productId)
  const {session}=useStore()
  const query=useApi<OriginVideo|null>(path,Boolean(session),session?.email)
  const {save,pending}=useAction()
  return <section className="panel flow"><h2>Video nguồn gốc</h2>
    <AsyncArea query={query}>{video=><form key={video?.updatedAt||'new'} className="form" onSubmit={event=>{
      event.preventDefault()
      const values=new FormData(event.currentTarget)
      void save(()=>api.put(path,{title:values.get('title'),url:values.get('url')}),'Đã cập nhật video.')
    }}>
      <label>Tên video<input name="title" defaultValue={video?.title} maxLength={140}/></label>
      <label>Liên kết video công khai<input name="url" type="url" required defaultValue={video?.url||''} maxLength={600}/></label>
      <div className="button-row"><button className="btn" disabled={pending}>Lưu video</button>
        {video&&<button type="button" className="btn btn-light" disabled={pending}
          onClick={()=>void save(()=>api.put(path,{url:null}),'Đã gỡ video.')}>Gỡ video</button>}</div>
    </form>}</AsyncArea>
  </section>
}
