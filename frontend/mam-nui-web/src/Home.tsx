import { ArrowRight, CalendarDays, Fingerprint, Gift as GiftIcon, MapPin, Sprout, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { type Campaign, type Category, type Gift, type Page, type Producer, type Product, useApi, date, money } from './api'
import { Art, AsyncArea, ButtonLink, ProductGrid, SectionTitle } from './ui'

const values = [
  {Icon:Fingerprint,title:'Truy xuất nguồn gốc',description:'Theo dõi hành trình của từng lô sản phẩm'},
  {Icon:UsersRound,title:'Kết nối trực tiếp hộ dân',description:'Biết ai trồng và nơi sản phẩm được làm ra'},
  {Icon:CalendarDays,title:'Sản vật đúng mùa',description:'Đặt trước khi đến kỳ thu hoạch'},
]

export function CampaignCard({item}:{item:Campaign}) {
  return <article className="campaign-card"><Link to={'/seasonal/'+item.id}>
    <Art tile={item.product.tile} image={item.product.image} alt={item.product.name}/>
    <div className="campaign-body"><span className="mini-label"><CalendarDays size={14}/> Thu hoạch {date(item.harvestAt)}</span>
      <h3>{item.title}</h3><p>{item.product.name}</p><strong>{money(item.price)} <small>/ {item.product.unit}</small></strong>
      <progress max={item.capacity} value={Math.min(item.reserved,item.capacity)}/>
      <span className="muted">{item.reserved}/{item.capacity} đã đặt</span>
    </div>
  </Link></article>
}
export function ProducerCard({producer:p}:{producer:Producer}) {
  return <article className="producer-card"><Link to={'/producers/'+p.id}><img src={p.image} alt={'Ảnh minh họa '+p.name} loading="lazy"/><div><p className="mini-label"><MapPin size={14}/>{p.location}</p><h3>{p.name}</h3><span className="text-link">Xem hồ sơ <ArrowRight size={15}/></span></div></Link></article>
}
export function Home() {
  const categories=useApi<Category[]>('/categories')
  const products=useApi<Page<Product>>('/products?featured=true&size=4')
  const seasonal=useApi<Campaign[]>('/seasonal')
  const producers=useApi<Producer[]>('/producers')
  const gifts=useApi<Gift[]>('/gifts')
  return <>
    <section className="hero">
      <div className="wrap hero-inner">
        <div className="hero-copy"><div className="kicker hero-kicker"><span/> NAM TRÀ MY, QUẢNG NAM</div>
          <h1>Tinh hoa núi rừng<br/><em>Gửi trọn niềm tin</em></h1>
          <p>Khám phá đặc sản Nam Trà My, gặp gỡ người làm ra sản phẩm và theo dõi hành trình từ vùng trồng đến bàn ăn.</p>
          <div className="hero-actions"><ButtonLink to="/products">Khám phá đặc sản <ArrowRight size={18}/></ButtonLink><Link className="btn btn-outline" to="/trace"><Fingerprint size={19}/> Tìm hiểu nguồn gốc</Link></div>
        </div>
      </div>
    </section>
    <section className="value-strip" aria-label="Giá trị Mầm Núi"><div className="wrap values">{values.map(({Icon,title,description})=><div className="value" key={title}><span className="value-icon"><Icon size={24}/></span><div><h2>{title}</h2><p>{description}</p></div></div>)}</div></section>
    <section className="wrap section category-section">
      <SectionTitle kicker="TỪ NÚI VỀ NHÀ" title="Danh mục đặc sản" to="/products" link="Xem tất cả sản phẩm"/>
      <AsyncArea query={categories}>{items=><div className="category-grid">{items.map(item=><Link className="category-card" to={'/products?categoryId='+item.id} key={item.id}>
        <Art tile={item.tile} alt={item.name}/><span>{item.name}<ArrowRight size={14}/></span>
      </Link>)}</div>}</AsyncArea>
    </section>
    <section className="section section-tint"><div className="wrap">
      <SectionTitle kicker="TỪ CÁC HỘ SẢN XUẤT" title="Đặc sản nổi bật" to="/products"/>
      <AsyncArea query={products}>{data=><ProductGrid items={data.items}/>}</AsyncArea>
    </div></section>
    <section className="section wrap"><SectionTitle kicker="THEO NHỊP MÙA VỤ" title="Chợ phiên mùa vụ" description="Đặt trước sản vật sắp đến kỳ thu hoạch." to="/seasonal" link="Xem lịch mùa vụ"/>
      <AsyncArea query={seasonal}>{items=><div className="trio">{items.slice(0,3).map(item=><CampaignCard item={item} key={item.id}/>)}</div>}</AsyncArea>
    </section>
    <section className="section wrap"><SectionTitle title="Gặp gỡ hộ sản xuất" to="/producers" link="Xem các hộ sản xuất"/>
      <AsyncArea query={producers}>{items=><div className="trio">{items.slice(0,3).map(p=><ProducerCard key={p.id} producer={p}/>)}</div>}</AsyncArea>
    </section>
    <section className="wrap section">
      <div className="story-feature"><img src="/assets/harvest.png" loading="lazy" alt="Minh họa người trồng đang thu hoạch rau ở vùng núi"/><div><div className="kicker"><span/> CÂU CHUYỆN MẦM NÚI</div><h2>Từ những mùa thu hoạch ở Nam Trà My</h2><p>Mỗi sản vật gắn với một vùng trồng, một khoảng thời gian thu hoạch và những người chăm sóc qua từng mùa.</p><ButtonLink to="/story" secondary>Đọc câu chuyện <ArrowRight size={16}/></ButtonLink></div></div>
    </section>
    <section className="section section-tint"><div className="wrap"><SectionTitle title="Quà tặng từ núi" to="/gifts" link="Chọn quà"/>
      <AsyncArea query={gifts}>{items=><div className="gift-links">{items.map(item=><Link key={item.id} to={'/gifts#gift-'+item.id}><GiftIcon size={22}/><strong>{item.name}</strong><span>{money(item.price)}</span><ArrowRight size={16}/></Link>)}</div>}</AsyncArea>
    </div></section>
  </>
}

export function Story() {
  return <div className="wrap section story-page"><img src="/assets/harvest.png" alt="Minh họa thu hoạch ở vùng núi"/><article><div className="kicker"><Sprout size={18}/> CÂU CHUYỆN MẦM NÚI</div><h1>Đặc sản từ núi, trao gửi niềm tin</h1><p>Ở Nam Trà My, mùa thu hoạch quyết định khi nào một bó rau rừng, một mẻ mật hay một lô dược liệu có thể rời vườn. Mầm Núi mang lịch mùa vụ và câu chuyện của từng hộ đến gần người mua.</p><p>Trên hồ sơ lô, bạn có thể xem nơi sản xuất, các mốc cập nhật và trạng thái kiểm tra. Với những sản vật chưa đến vụ, đặt trước giúp hộ sản xuất biết nhu cầu trước ngày thu hoạch.</p><ButtonLink to="/producers">Gặp gỡ hộ sản xuất <ArrowRight size={17}/></ButtonLink></article></div>
}
