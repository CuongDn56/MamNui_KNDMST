import axios from 'axios'
import { useQuery } from '@tanstack/react-query'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })
api.interceptors.request.use(config => {
  const token = sessionStorage.getItem('mn-token')
  if (token) config.headers.Authorization = 'Bearer ' + token
  return config
})
export function errorText(error: unknown) {
  if (axios.isAxiosError(error)) {
    const {status,data}=error.response || {}
    if(data?.detail) return data.detail
    if(status===401) return 'Bạn cần đăng nhập lại để tiếp tục.'
    if(status===403) return 'Tài khoản của bạn chưa có quyền thực hiện thao tác này.'
    return data?.title || 'Chưa kết nối được. Vui lòng thử lại.'
  }
  return error instanceof Error ? error.message : 'Có lỗi xảy ra.'
}
export function useApi<T>(path: string, enabled = true, account?: string) {
  return useQuery({ queryKey: account ? [path, account] : [path], queryFn: async () => (await api.get<T>(path)).data, enabled })
}
export const money = (value: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value)
export const date = (value?: string | null) => value ? new Intl.DateTimeFormat('vi-VN', {dateStyle: 'medium'}).format(new Date(value)) : 'Chưa cập nhật'
export const statuses: Record<string, string> = {
  Pending:'Đang chờ xác minh', Approved:'Đã xác minh hồ sơ', MoreInfo:'Cần bổ sung thông tin', Rejected:'Không đủ điều kiện xác minh',
  New:'Đơn mới', Confirmed:'Đã xác nhận', Packing:'Đang chuẩn bị', Shipped:'Đang giao', Completed:'Hoàn thành',
  Open:'Đang nhận đăng ký', Draft:'Bản nháp', Closed:'Đã kết thúc', Created:'Tạo hồ sơ lô hàng', Producing:'Ghi nhận sản xuất',
  Harvested:'Ghi nhận thu hoạch', Checked:'Kiểm tra và xác minh', Packed:'Đóng gói', Distributed:'Phân phối'
}
export interface Category { id:number; name:string; slug:string; tile:number }
export interface OriginVideo { id:number; productId?:number; producerId?:number; title:string; url?:string; isReference:boolean; articleUrl?:string; photoCredit?:string; updatedAt:string }
export interface Producer { id:number; name:string; location:string; about:string; image:string; status:string; isDemo:boolean; acceptsConsultations:boolean }
export interface Product {
  id:number; name:string; description:string; unit:string; packaging:string; tile:number; price:number; stock:number;
  producer:Producer; category:Category; seasonal:boolean; isDemo:boolean; traceCode?:string; traceStatus?:string; image?:string; ocopStars?:number
}
export interface ProductDetails { product:Product; images:{url:string;alt:string}[]; batches:Batch[]; reviews:{stars:number;comment:string;createdAt:string}[]; related:Product[]; videos:OriginVideo[] }
export interface Batch { id:number; code:string; location:string; startAt:string; harvestAt?:string; createdAt:string; updatedAt:string; volume:number; packaging:string; stage:string; status:string; image?:string; isDemo:boolean }
export interface Trace { batch:Batch; product:Product; activities:{title:string;occurredAt:string;stage:string;note:string;image?:string}[]; documents:{title:string;url:string}[]; history:{status:string;note:string;createdAt:string}[] }
export interface Page<T> { items:T[]; total:number; page:number; size:number }
export interface Campaign { id:number; campaignId:number; title:string; description:string; product:Product; startsAt:string; endsAt:string; harvestAt?:string; deliveryAt?:string; price:number; capacity:number; target:number; reserved:number; producerCount:number; status:string; accepting:boolean }
export interface Gift { id:number; name:string; description:string; audience:string; price:number; items:{product:Product;quantity:number}[] }
export interface Session { token:string; name:string; email:string; roles:string[] }
export interface OrderItem { id:number; productId:number; productName:string; quantity:number; unitPrice:number; platformFee:number; producerNet:number; status:string }
export interface Order { id:number; items:OrderItem[]; status:string; createdAt:string; subtotal:number; total:number; shippingFee:number; discount:number; shippingAddress:{recipient:string;phone:string;address:string}; payment:{method:string;status:string}; giftMessage:string }
