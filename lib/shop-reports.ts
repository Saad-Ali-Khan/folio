import { sign } from "node:crypto";
const property="properties/570010603";
const endpoint="https://oauth2.googleapis.com/token";
const encode=(v:object)=>Buffer.from(JSON.stringify(v)).toString("base64url");
async function authorize(raw:string,fetcher:typeof fetch){
 const {client_email,private_key}=JSON.parse(raw);
 if(client_email!=="ga4-reports@oldbookshop-reports.iam.gserviceaccount.com") throw Error();
 const iat=Math.floor(Date.now()/1000);
 const data=encode({alg:"RS256",typ:"JWT"})+"."+encode({iss:client_email,scope:"https://www.googleapis.com/auth/analytics.readonly",aud:endpoint,iat,exp:iat+1800});
 const assertion=data+"."+sign("RSA-SHA256",Buffer.from(data),private_key).toString("base64url");
 const r=await fetcher(endpoint,{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
 if(!r.ok) throw Error();
 const {access_token}=await r.json();
 if(!access_token)throw Error();
 return access_token as string;
}
type Report={rows?:{dimensionValues?:{value:string}[],metricValues:{value:string}[]}[],metricHeaders?:{name:string}[]};
function flatten(report:Report){
 return (report.rows||[]).map(row=>({label:row.dimensionValues?.map(d=>d.value).join(" · ")||"",values:row.metricValues.map(m=>Number(m.value))}));
}
export async function traffic(startDate:string,endDate:string,fetcher:typeof fetch=fetch){
 const raw=process.env.OBS_GA4_REPORTS;
 if(!raw)return {error:"Google reporting is not connected yet."} as const;
 const token=await authorize(raw,fetcher);
 async function call(method:string,body:object){
  const version=method==="runFunnelReport"?"v1alpha":"v1beta";
  const res=await fetcher("https://analyticsdata.googleapis.com/"+version+"/"+property+":"+method,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(9000),body:JSON.stringify(body)});
  if(!res.ok) throw Error();
  return await res.json() as Report & {reports?:Report[],funnelTable?:Report};
 }
 const dateRanges=[{startDate,endDate}];
 const names=(list:string[])=>list.map(name=>({name}));
 const report=(dims:string[],metrics:string[],limit=8)=>({dateRanges,dimensions:names(dims),metrics:names(metrics),limit:String(limit),orderBys:[{metric:{metricName:metrics[0]},desc:true}]});
 const [live,history,path,totals]=await Promise.all([
  call("runRealtimeReport",{metrics:names(["activeUsers"])}).catch(()=>null),
  call("batchRunReports",{requests:[
    report(["date"],["activeUsers","sessions","screenPageViews"],31),
    report(["itemName","itemId"],["itemsViewed","itemsAddedToCart"]),
    report(["sessionSourceMedium"],["sessions"]),
    report(["country","city"],["activeUsers"]),
    report(["eventName"],["eventCount"],100)
  ]}).catch(()=>null),
  call("runFunnelReport",{dateRanges,funnel:{isOpenFunnel:false,steps:["begin_checkout","cod_requested","cod_confirmed"].map(eventName=>({name:eventName,filterExpression:{funnelEventFilter:{eventName}}}))}}).catch(()=>null),
  call("runReport",{dateRanges,metrics:names(["activeUsers","sessions","screenPageViews"])}).catch(()=>null)
 ]);
 if(!live&&!history&&!path&&!totals)return {error:"Google reporting unavailable. Check the reporting credential and Viewer access."} as const;
 const funnel=path?.funnelTable;
 const steps=funnel?flatten(funnel):[];
 const step=(name:string)=>steps.find(r=>r.label.endsWith(name))?.values[0];
 return {
  live:live?(flatten(live)[0]?.values[0]??0):null,
  reports:history?.reports?.length===5?history.reports.map(flatten):null,
  totals:totals?(flatten(totals)[0]?.values??[0,0,0]):null,
  funnel:funnel?{start:step("begin_checkout")??0,requested:step("cod_requested")??0,confirmed:step("cod_confirmed")??0}:null
 };
}
