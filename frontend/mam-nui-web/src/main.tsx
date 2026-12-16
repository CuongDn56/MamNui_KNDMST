import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/be-vietnam-pro/400.css'
import '@fontsource-variable/be-vietnam-pro/600.css'
import '@fontsource-variable/be-vietnam-pro/700.css'
import '@fontsource-variable/be-vietnam-pro/800.css'
import '@fontsource-variable/newsreader'
import '@fontsource-variable/newsreader/wght-italic.css'
import './styles.css'
import { Store } from './state'
import { ButtonLink, Empty, Layout } from './ui'
import { Home, Story } from './Home'
import { ProducerPage, Producers, ProductPage, Products, TracePage } from './Catalog'
import { CampaignDetail, Campaigns, Gifts } from './Campaigns'
import { Account, AuthPage, Cart, Checkout, OrderDetail, Orders, RequireRole } from './Commerce'
import { Dashboard, PortalMissing, Workspace, WorkspaceOrders } from './Portal'
import { BatchDetail, ManageBatches, ManageCampaigns, ManageProducers, ManageProducts, ManageUsers, PortalProducer } from './Management'
import { ConsultationInbox, MyConsultations } from './ProducerContact'

const client=new QueryClient({defaultOptions:{queries:{retry:1,staleTime:20000,refetchOnWindowFocus:false}}})
function ScrollToPage() {
  const {pathname,hash}=useLocation()
  useEffect(()=>{
    if(hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0,0)
  },[pathname,hash])
  return null
}
function App() {
  return <><ScrollToPage/><Routes>
    <Route element={<Layout/>}>
      <Route index element={<Home/>}/>
      <Route path="products" element={<Products/>}/><Route path="products/:id" element={<ProductPage/>}/>
      <Route path="trace" element={<TracePage/>}/><Route path="trace/:code" element={<TracePage/>}/>
      <Route path="seasonal" element={<Campaigns key="seasonal"/>}/><Route path="seasonal/:id" element={<CampaignDetail key="seasonal"/>}/>
      <Route path="group-buying/*" element={<Navigate replace to="/seasonal"/>}/>
      <Route path="producers" element={<Producers/>}/><Route path="producers/:id" element={<ProducerPage/>}/>
      <Route path="gifts" element={<Gifts/>}/><Route path="story" element={<Story/>}/><Route path="cart" element={<Cart/>}/>
      <Route path="login" element={<AuthPage key="login"/>}/><Route path="register" element={<AuthPage key="register" register/>}/>
      <Route element={<RequireRole/>}><Route path="account" element={<Account/>}/></Route>
      <Route element={<RequireRole roles={['Customer']}/>}>
        <Route path="consultations" element={<MyConsultations/>}/>
        <Route path="checkout" element={<Checkout/>}/><Route path="orders" element={<Orders/>}/><Route path="orders/:id" element={<OrderDetail/>}/>
      </Route>
      <Route path="*" element={<div className="wrap section"><Empty title="Không tìm thấy trang"><ButtonLink to="/">Về trang chủ</ButtonLink></Empty></div>}/>
    </Route>
    <Route element={<RequireRole roles={['Farmer']}/>}>
      <Route path="farmer" element={<Workspace kind="farmer"/>}>
        <Route index element={<Dashboard kind="farmer"/>}/><Route path="profile" element={<PortalProducer farmer/>}/>
        <Route path="products" element={<ManageProducts kind="farmer"/>}/>
        <Route path="batches" element={<ManageBatches kind="farmer"/>}/><Route path="batches/:id" element={<BatchDetail kind="farmer"/>}/>
        <Route path="orders" element={<WorkspaceOrders kind="farmer"/>}/><Route path="orders/:id" element={<WorkspaceOrders kind="farmer" detail/>}/>
        <Route path="seasonal" element={<ManageCampaigns kind="farmer"/>}/><Route path="consultations" element={<ConsultationInbox kind="farmer"/>}/>
        <Route path="finance" element={<Dashboard kind="farmer" mode="finance"/>}/><Route path="*" element={<PortalMissing/>}/>
      </Route>
    </Route>
    <Route element={<RequireRole roles={['Admin','Verifier']}/>}>
      <Route path="admin" element={<Workspace kind="admin"/>}>
        <Route index element={<Dashboard kind="admin"/>}/>
        <Route path="producers" element={<ManageProducers/>}/><Route path="producers/:id" element={<PortalProducer/>}/>
        <Route path="products" element={<ManageProducts kind="admin"/>}/>
        <Route path="batches" element={<ManageBatches kind="admin"/>}/><Route path="batches/:id" element={<BatchDetail kind="admin"/>}/>
        <Route element={<RequireRole roles={['Admin']}/>}>
          <Route path="users" element={<ManageUsers/>}/><Route path="orders" element={<WorkspaceOrders kind="admin"/>}/><Route path="orders/:id" element={<WorkspaceOrders kind="admin" detail/>}/>
          <Route path="seasonal" element={<ManageCampaigns kind="admin"/>}/><Route path="consultations" element={<ConsultationInbox kind="admin"/>}/>
          <Route path="reports" element={<Dashboard kind="admin" mode="reports"/>}/>
        </Route>
        <Route path="*" element={<PortalMissing/>}/>
      </Route>
    </Route>
  </Routes></>
}
createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={client}><BrowserRouter><Store><App/></Store></BrowserRouter></QueryClientProvider></StrictMode>)
