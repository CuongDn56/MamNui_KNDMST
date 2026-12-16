import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const base = process.env.MAMNUI_TEST_API
assert(base, 'Set MAMNUI_TEST_API to a disposable API instance with fresh demo data.')
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'This test mutates local demo data only.')
const password = 'MamNuiDemo!2026'
const as = (email) => ({ email, password })
const uuid = randomUUID().slice(0, 8)
let checks = 0

async function call(path, { method = 'GET', body, token, want = 200 } = {}) {
  const response = await fetch(base + path, {
    method, headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body === undefined || body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
  })
  const binary = response.headers.get('content-type')?.includes('image/png')
  const payload = binary ? Buffer.from(await response.arrayBuffer()) : await response.text()
  assert.equal(response.status, want, method + ' ' + path + ' ' + (binary ? '(image)' : payload))
  checks++
  return binary ? payload : payload ? JSON.parse(payload) : undefined
}
async function login(name, role) {
  const session = await call('/auth/login', { method: 'POST', body: as(name + '@mamnui.demo') })
  assert.deepEqual(session.roles, [role])
  return session.token
}
const put = (path, token, body, want = 200) => call(path, { method: 'PUT', token, body, want })
const post = (path, token, body, want = 200) => call(path, { method: 'POST', token, body, want })
const get = (path, token, want = 200) => call(path, { token, want })
const health = await get('/health')
assert(['SQLite', 'SqlServer'].includes(health.provider))
assert.equal((await get('/categories')).length, 5)
assert.equal((await get('/products')).total, 13)
assert.equal((await get('/products?featured=true')).total, 5)
const mang = (await get('/products?q='+encodeURIComponent('măng nứa'))).items[0]
assert.equal(mang.ocopStars,3)
assert.equal(mang.stock,0)
assert.match(mang.image,/mang-thanh-tuyen\.jpg$/)
assert((await get('/products/'+mang.id)).videos.some(x=>x.isReference && x.url.includes('ci-010D8OCI')))
assert((await get('/producers/'+mang.producer.id)).videos.some(x=>x.isReference))
const filtered = await get('/products?min=90000&max=350000&trace=true&sort=price-asc&size=2&page=2')
assert.equal(filtered.page, 2)
assert(filtered.items.length > 0 && filtered.items.every(x => x.traceCode && x.price >= 90000 && x.price <= 350000))
assert.equal((await get('/producers')).length, 6)
assert.equal((await get('/gifts')).length, 4)
const trace = await get('/trace/MN-DEMO-001')
assert.equal(trace.batch.status, 'Approved')
assert(trace.batch.isDemo && trace.activities.length === 6 && trace.documents.length === 0)
assert.equal((await get('/trace/MN-DEMO-002')).batch.status, 'Pending')
await get('/trace/DOES-NOT-EXIST', undefined, 404)
const customer = await login('customer', 'Customer')
const farmer = await login('farmer', 'Farmer')
const verifier = await login('verifier', 'Verifier')
const admin = await login('admin', 'Admin')
const demoProducers=await get('/producers')
const householdAccounts=[
  ['farmer','Hộ Núi Tăk Pỏr'],['ong-rung','Tổ Ong Rừng Trà Mai'],['nam-may','Hộ Vườn Nấm Mây'],
  ['rau-rung','Nhóm Rau Rừng Suối Mây'],['huong-que','Hộ Hương Quế Tắk'],['thanh-tuyen','Cơ sở Thanh Tuyền'],
]
const householdTokens=new Map()
for (const [key,name] of householdAccounts) {
  const token=key==='farmer'?farmer:await login(key,'Farmer')
  householdTokens.set(key,token)
  const producer=(await get('/farmer/profile',token)).producer
  assert.equal(producer.id,demoProducers.find(x=>x.name===name).id)
  assert.equal(producer.name,name)
}
await get('/orders', undefined, 401)
await get('/admin/users', verifier, 403)
await get('/admin/dashboard', customer, 403)
await get('/admin/dashboard', admin)
await get('/farmer/dashboard', farmer)
await get('/farmer/batches/2', farmer, 404)
await put('/admin/batches/verification/2', farmer, {status: 'Approved',note:'Should be forbidden'}, 403)
const qr = await get('/admin/batches/1/qr', verifier)
assert.equal(qr.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
await put('/admin/batches/1/lock?locked=true', admin)
await get('/trace/MN-DEMO-001', undefined, 404)
await put('/admin/batches/1/lock?locked=false', admin)
await get('/trace/MN-DEMO-001')
assert((await get('/admin/batches/1', verifier)).scans.length >= 4)

const sam = await get('/products/1')
assert.equal(sam.product.ocopStars,null)
assert.match(sam.product.image,/sam-ngoc-linh\.jpg$/)
assert(sam.videos.some(x=>x.isReference))
const product = sam.product
const items = [{productId: product.id, quantity: 2}]
await put('/cart', customer, {items}, 204)
assert.equal((await get('/cart', customer))[0].quantity, 2)
const orderInput = { requestId: randomUUID(), items, recipient: 'Người mua demo', phone: '0900000000',
  address: 'Địa chỉ kiểm thử, Nam Trà My', shipping: 'express', payment: 'mock-card', coupon: 'MAMNUI10', giftMessage: 'Chúc một ngày vui.' }
await post('/checkout', customer, {...orderInput,items:[{productId:product.id,quantity:product.stock+1}]}, 409)
const order = await post('/checkout', customer, orderInput)
assert.equal(order.items[0].unitPrice, product.price)
assert.equal(order.items[0].platformFee, Math.round(product.price * .16))
assert.equal(order.total, product.price * 2 + 55000 - 50000)
assert.equal(order.payment.status, 'SimulatedPaid')
assert.equal((await post('/checkout', customer, orderInput)).id, order.id)
assert.equal((await get('/products/1')).product.stock, product.stock - 2)
assert.deepEqual(await get('/cart', customer), [])
const other = await post('/auth/register', undefined, {...as('test-'+uuid+'@mamnui.demo'),name:'Khách thử nghiệm'})
await get('/orders/'+order.id, other.token, 404)
await get('/orders/'+order.id, customer)
const path = '/farmer/orders/'+order.id+'/items/'+order.items[0].id
await put(path, farmer, {status:'Completed'}, 400)
for (const status of ['Confirmed','Packing','Shipped','Completed']) await put(path, farmer, {status})
assert.equal((await get('/orders/'+order.id, customer)).status, 'Completed')
await post('/products/1/reviews', customer, {stars:5,comment:'Đánh giá kiểm thử'}, 204)

for (const path of ['/seasonal']) {
  const campaigns = await get(path)
  assert.equal(campaigns.length, 3)
  const entry = campaigns[0]
  await post(path+'/'+entry.id+'/reserve', customer, {quantity:entry.capacity - entry.reserved + 1}, 409)
  await post(path+'/'+entry.id+'/reserve', customer, {quantity:1}, 204)
  assert.equal((await get(path+'/'+entry.id)).reserved, entry.reserved + 1)
}
await get('/group-buying',undefined,404)
await get('/farmer/group-buying',farmer,404)
await get('/admin/group-buying',admin,404)
assert((await get('/reservations', customer)).seasonal.length >= 4)

const own = await post('/auth/register', undefined, {...as('farmer-'+uuid+'@mamnui.demo'),name:'Hộ kiểm thử',farmer:true,location:'Nam Trà My'})
const profile = (await get('/farmer/profile',own.token)).producer
await put('/farmer/profile',own.token,{name:profile.name,location:profile.location,about:'Hồ sơ kiểm thử phần xác minh.',isPublic:true})
await put('/admin/producers/verification/'+profile.id,verifier,{status:'Approved',note:'Kiểm tra thiếu chứng từ'},400)
await post('/farmer/profile/documents',own.token,{title:'Chứng từ giả lập',url:'https://example.com/demo-document'})
await put('/admin/producers/verification/'+profile.id,verifier,{status:'Approved',note:'Chấp thuận trên dữ liệu kiểm thử'})
const image = new FormData()
image.append('image', new Blob([qr],{type:'image/png'}),'example.png')
const upload = await post('/farmer/uploads',own.token,image)
assert.match(upload.url,/^\/uploads\/[a-f0-9]{32}\.png$/)
const newProduct={name:'Sản phẩm kiểm thử '+uuid,description:'Sản phẩm mô phỏng',packaging:'Hộp',unit:'hộp',categoryId:1,stock:5,price:90000,seasonal:true,image:upload.url}
await post('/farmer/products',own.token,newProduct)
const managed = (await get('/farmer/products',own.token))[0]
assert.equal((await get('/farmer/products',farmer)).some(p=>p.id===managed.id),false)
await get('/products/'+managed.id,undefined,404)
await put('/farmer/products/'+managed.id,farmer,newProduct,404)
await put('/admin/products/verification/'+managed.id,verifier,{status:'Approved',note:'Duyệt sản phẩm mô phỏng'})
await get('/products/'+managed.id)
const gallery = new FormData()
gallery.append('image',new Blob([qr],{type:'image/png'}),'gallery.png')
const extraImage=await post('/farmer/uploads',own.token,gallery)
await put('/farmer/products/'+managed.id,own.token,{...newProduct,gallery:[upload.url,extraImage.url]})
await put('/admin/products/verification/'+managed.id,verifier,{status:'Approved',note:'Kiểm tra bộ ảnh'})
assert.equal((await get('/products/'+managed.id)).images.length,2)
const code = 'MN-TEST-'+uuid.toUpperCase()
const day = n => new Date(Date.now()+n*86_400_000).toISOString()
await post('/farmer/batches',own.token,{productId:managed.id,code,location:'Nam Trà My',startAt:day(-3),volume:6,packaging:'Hộp',image:upload.url})
const batch = (await get('/farmer/batches',own.token))[0]
await post('/farmer/batches/'+batch.id+'/activities',own.token,{occurredAt:day(-1),stage:'Producing',title:'Chăm sóc cây',note:'Dữ liệu thử'})
await post('/farmer/batches/'+batch.id+'/documents',own.token,{title:'Chứng từ lô giả lập',url:'https://example.com/demo-batch'})
await put('/admin/batches/verification/'+batch.id,verifier,{status:'Approved',note:'Duyệt lô trên dữ liệu thử'})
const document = (await get('/admin/batches/'+batch.id,verifier)).documents[0]
assert.equal((await get('/trace/'+code)).documents.length,0)
await put('/admin/batches/'+batch.id+'/documents/'+document.id+'?published=true',verifier)
assert.equal((await get('/trace/'+code)).documents.length,1)
await post('/farmer/seasonal',own.token,{productId:managed.id,title:'Mùa vụ kiểm thử',description:'Đợt mở minh họa.',startsAt:day(-1),endsAt:day(1),
  harvestAt:day(2),deliveryAt:day(3),price:90000,capacity:20,target:20,status:'Open'})
const season = (await get('/farmer/seasonal',own.token))[0]
assert.equal(season.status,'Draft')
await get('/seasonal/'+season.id,undefined,404)
await put('/farmer/seasonal/'+season.id+'/capacity',own.token,{capacity:30})
assert.equal((await get('/farmer/seasonal',own.token))[0].capacity,30)
const videoPath='/farmer/origin-video?productId='+managed.id
const video={title:'Vùng trồng kiểm thử',url:'https://youtu.be/SgGp6SRfslI'}
await put(videoPath,farmer,video,404)
await put(videoPath,own.token,{...video,url:'http://example.com/canh.mp4'},400)
await put(videoPath,own.token,video)
assert.equal((await get('/products/'+managed.id)).videos[0].url,video.url)
await put(videoPath,own.token,{url:null})
assert.equal((await get('/products/'+managed.id)).videos.length,0)
await put('/farmer/origin-video',own.token,video)
assert.equal((await get('/producers/'+profile.id)).videos[0].title,video.title)
assert.equal((await get('/products/'+managed.id)).videos[0].producerId,profile.id)
const question='Măng hoặc sâm được thu hái vào thời gian nào?'
await post('/products/1/consultations',undefined,{question},401)
await post('/products/1/consultations',customer,{question:' '},400)
const enquiry=await post('/products/1/consultations',customer,{question},201)
assert((await get('/farmer/consultations',farmer)).some(x=>x.id===enquiry.id))
assert(!(await get('/farmer/consultations',own.token)).some(x=>x.id===enquiry.id))
assert(!(await get('/consultations',other.token)).some(x=>x.id===enquiry.id))
await put('/farmer/consultations/'+enquiry.id+'/reply',own.token,{reply:'Kiểm tra phân quyền'},404)
await put('/admin/consultations/'+enquiry.id+'/reply',admin,{reply:'Kiểm tra phân quyền'},404)
await put('/farmer/consultations/'+enquiry.id+'/reply',farmer,{reply:'Mời bạn xem ngày thu hoạch trong hồ sơ từng lô.'})
await put('/farmer/consultations/'+enquiry.id+'/reply',farmer,{reply:'Gửi lại'},409)
assert.equal((await get('/consultations',customer)).find(x=>x.id===enquiry.id).repliedByStaff,false)
const thanhTuyen=householdTokens.get('thanh-tuyen')
const demo = await post('/products/'+mang.id+'/consultations',customer,{question},201)
assert((await get('/farmer/consultations',thanhTuyen)).some(x=>x.id===demo.id))
assert(!(await get('/admin/consultations',admin)).some(x=>x.id===demo.id))
await put('/farmer/consultations/'+demo.id+'/reply',thanhTuyen,{reply:'Cảm ơn bạn đã thử luồng tư vấn.'})
assert.equal((await get('/consultations',customer)).find(x=>x.id===demo.id).repliedByStaff,false)
const demoProfile=(await get('/farmer/profile',thanhTuyen)).producer
await put('/farmer/profile',thanhTuyen,{...demoProfile,name:'Cơ sở Thanh Tuyền cập nhật',about:'Nội dung được sửa từ tài khoản của cơ sở.'})
const updatedProfile=(await get('/farmer/profile',thanhTuyen)).producer
assert.equal(updatedProfile.id,demoProfile.id)
assert.equal(updatedProfile.name,'Cơ sở Thanh Tuyền cập nhật')
assert.equal(updatedProfile.status,'Pending')
assert.equal((await get('/farmer/profile',farmer)).producer.name,'Hộ Núi Tăk Pỏr')
await call('/auth/logout',{method:'POST',token:other.token,want:204})
await get('/auth/me',other.token,401)
console.log(checks+' HTTP checks passed using '+health.provider+'.')
