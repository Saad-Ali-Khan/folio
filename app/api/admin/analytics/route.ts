import {requestIsAdmin} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
import {orders} from "@/lib/db/schema";
import {and,eq,gte,lt,sql} from "drizzle-orm";
import {traffic} from "@/lib/shop-reports";
export const dynamic="force-dynamic";
const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
async function sales(start:Date,end:Date){
 const db=await getDb();
 const [data]=await db.select({
  paid:sql<number>`count(*) filter(where ${orders.status} in ('paid','partially_refunded','refunded'))`.mapWith(Number),
  net:sql<number>`coalesce(sum(${orders.totalCents}-${orders.refundedCents}) filter(where ${orders.status} in ('paid','partially_refunded','refunded')),0)`.mapWith(Number),
  due:sql<number>`coalesce(sum(${orders.totalCents}) filter(where ${orders.status}='cash_due'),0)`.mapWith(Number),
  pending:sql<number>`count(*) filter(where ${orders.status}='cash_due')`.mapWith(Number)
 }).from(orders).where(and(eq(orders.currency,"pkr"),gte(orders.createdAt,start),lt(orders.createdAt,end)));
 return data;
}
const esc=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
const fmt=(v:number|null)=>v==null?"—":v.toLocaleString("en-PK");
const cash=(v:number)=>"Rs "+fmt(v/100);
const card=(name:string,v:string)=>'<div><small>'+name+'</small><strong>'+v+'</strong></div>';
function table(title:string,cols:string[],rows:(string|number)[][]){
 return '<section><h2>'+title+'</h2>'+(rows.length?'<table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+(typeof v==="string"?esc(v):fmt(v))+'</td>').join("")+'</tr>').join("")+'</tbody></table>':'<p>No recorded activity in this period.</p>')+'</section>';
}
export async function GET(req:Request){
 if(!requestIsAdmin(req))return new Response('<a href="/admin">Unlock inventory to view analytics</a>',{status:401,headers});
 const n=Number(new URL(req.url).searchParams.get("days"));
 const days=[1,7,30].includes(n)?n:7;
 const date=(offset:number)=>new Date(Date.now()+18000000-offset*86400000).toISOString().slice(0,10);
 const start=date(days-1),end=date(0);
 const [s,g]=await Promise.all([sales(new Date(start+"T00:00:00+05:00"),new Date(date(-1)+"T00:00:00+05:00")).catch(()=>null),traffic(start,end).catch(()=>({error:"Google reporting unavailable. Check the reporting credential and Viewer access."}))]);
 let html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shop analytics · OldBookShop</title><style>
 *{box-sizing:border-box}body{background:#10100e;color:#f7efd9;font:15px/1.5 system-ui;margin:0}main{max-width:1120px;margin:auto;padding:30px 5%}nav,.grid,.pair{display:flex;flex-wrap:wrap;gap:12px}nav{align-items:center}a{color:#ecd389;padding:8px 10px}a[aria-current]{background:#ecd389;color:#151410;text-decoration:none;border-radius:5px}h1{font:normal clamp(36px,6vw,58px) Georgia;margin:32px 0 8px}h2{font:normal 24px Georgia;margin:26px 0 14px}small,p{color:#c7c0af}small{font-size:13px}.grid>div{background:#1d1c18;border:1px solid #393629;padding:15px;border-radius:8px;flex:1 1 155px}strong{display:block;font-size:24px;color:#edd07b;font-weight:500}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #383528;text-align:right;padding:9px 4px;font-variant-numeric:tabular-nums}th:first-child,td:first-child{text-align:left;overflow-wrap:anywhere}th{font-size:12px;color:#c6b98e}.pair section{flex:1 1 340px;min-width:0}.pair{gap:26px}section{overflow:auto}nav a:first-child{padding-left:10px}
 </style></head><body><main><nav><a href="/admin">← Inventory</a><a href="/api/admin/reading-tools">Reading analytics</a></nav>
 <h1>Shop analytics</h1><p>${start} – ${end} · Pakistan time · Updated ${new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Karachi"})}</p>
 <nav>${[1,7,30].map(d=>'<a '+(days===d?'aria-current="page"':'')+' href="?days='+d+'">'+(d===1?'Today':d+' days')+'</a>').join("")}<a href="?days=${days}">Refresh</a></nav>
 <h2>Sales</h2>`;
 html+=s?'<div class="grid">'+card("Paid orders",fmt(s.paid))+card("Net paid",cash(s.net))+card("Awaiting payment",fmt(s.pending))+card("Cash due",cash(s.due))+'</div><p>PKR orders placed in this period. Paid totals include delivery and deduct refunds. Voided orders are excluded.</p>':'<p>Order data unavailable.</p>';
 html+='<h2>Visitors</h2>';
 if("error" in g)html+='<p>'+g.error+'</p>';
 else{
  html+='<div class="grid">'+card("Active · last 30 min",fmt(g.live))+["Active visitors","Sessions","Page views"].map((k,i)=>card(k,fmt(g.totals?.[i]??null))).join("")+'</div><p>Opted-in traffic only. GA4 reports can lag behind Realtime. A dash means unavailable.</p>';
  if(g.reports){
   const [daily,books,sources,places,events]=g.reports;
   const count=(k:string)=>fmt(events.find(e=>e.label===k)?.values[0]??0);
   html+='<h2>Shopping activity</h2><div class="grid">'+card("Cart additions",count("add_to_cart"))+card("Checkout starts",count("begin_checkout"))+card("Requests",count("cod_requested"))+card("Confirmations",count("cod_confirmed"))+'</div>';
   const f=g.funnel;
   html+=f?'<h2>Checkout conversion</h2><div class="grid">'+card("Started · visitors",fmt(f.start))+card("Left before request",fmt(Math.max(0,f.start-f.requested)))+card("Requested",fmt(f.requested))+card("Start to confirmation",f.start?(100*f.confirmed/f.start).toFixed(1)+"%":"—")+'</div><p>Visitors who completed the steps in order during this period. An unfinished checkout can still convert. Confirmations require a return to the store or an open browser.</p>':'<p>Checkout funnel unavailable.</p>';
   const rows=(rs:typeof books)=>rs.map(r=>[r.label,...r.values]);
   html+='<div class="pair">'+table("Most viewed books",["Title · ID","Views","Units added"],rows(books.filter(b=>b.values[0]>0)))+table("Traffic sources",["Source / medium","Sessions"],rows(sources))+table("Visitor locations",["Country · city","Visitors"],rows(places))+table("Daily traffic",["Date","Visitors","Sessions","Views"],daily.sort((a,b)=>b.label.localeCompare(a.label)).map(r=>[r.label.slice(0,4)+"-"+r.label.slice(4,6)+"-"+r.label.slice(6),...r.values]))+'</div>';
  }else html+='<p>Detailed Google reports unavailable. Refresh to retry.</p>';
 }
 return new Response(html+'</main></body></html>',{headers});
}
