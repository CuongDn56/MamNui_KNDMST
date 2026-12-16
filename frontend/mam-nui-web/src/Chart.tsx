import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './api'

export type Point = { label:string; value:number }
const compact = new Intl.NumberFormat('vi-VN',{notation:'compact'})

export default function Chart({title,data,vnd=false}:{title:string;data:Point[];vnd?:boolean}) {
  return <div className="panel"><h3>{title}</h3>{data.length?<div className="chart">
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout={vnd?'horizontal':'vertical'} margin={{left:4,right:9,top:10,bottom:4}}>
      <CartesianGrid vertical={!vnd} horizontal={vnd} stroke="#e2e8de"/>
      {vnd?<><XAxis dataKey="label" tick={{fontSize:11}} tickLine={false}/><YAxis tick={{fontSize:11}} width={50} tickFormatter={(n:number)=>compact.format(n)}/></>:
        <><XAxis type="number" allowDecimals={false} tick={{fontSize:11}}/><YAxis type="category" dataKey="label" width={104} tick={{fontSize:10}} tickLine={false} interval={0}/></>}
      <Tooltip formatter={value=>vnd?money(Number(value)):String(value)} labelStyle={{color:'#263e29'}}/>
      <Bar dataKey="value" name={title} fill="#50794f" radius={vnd?[5,5,0,0]:[0,5,5,0]} maxBarSize={38} isAnimationActive={false}/>
    </BarChart></ResponsiveContainer></div>:<p className="muted">Chưa ghi nhận dữ liệu.</p>}</div>
}
