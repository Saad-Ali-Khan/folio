"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const id = "G-28M14QSH5N";
const key = "obs.analytics.v1";
const site = "https://oldbookshop.pk";
let loaded = false;
let last = "";
function allowed() {
  try { return localStorage.getItem(key) === "yes"; } catch { return false; }
}
function publicPage() {
  const path = location.pathname;
  if (location.origin !== site) return "";
  if (["/", "/policies", "/cart"].includes(path)) return site+path;
  if (/^\/books\/[^/]+$/.test(path) && document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href === site+path) return site+path;
  return "";
}
function tag(...args: unknown[]) {
  const w = window as Window & { dataLayer?: unknown[] };
  // gtag consumes Arguments objects.
  // eslint-disable-next-line prefer-rest-params -- Preserve the Google tag's Arguments object format.
  (w.dataLayer ??= []).push(arguments);
  void args;
}
function context(url:string) {
  return {page_location:url, page_referrer:"", page_title:url.includes("/books/")?"Book":url.slice(site.length), send_to:id};
}
export function measure(name:"page_view"|"view_item"|"add_to_cart"|"begin_checkout"|"cod_requested"|"cod_confirmed", data:object={}) {
  try {
    const url = publicPage();
    if (!url || !allowed()) return;
    if (!loaded) {
      tag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
      tag("js",new Date());
      tag("config",id,{...context(url),send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
      const script=document.createElement("script");
      script.async=true;
      script.referrerPolicy="no-referrer";
      script.src="https://www.googletagmanager.com/gtag/js?id="+id;
      document.head.appendChild(script);
      loaded=true;
    }
    tag("event",name,{...context(url),...data});
  } catch { /* Analytics must never interrupt checkout. */ }
}
function record() {
  const url=publicPage();
  if (!url || !allowed() || last===url) return;
  last=url;
  measure("page_view");
  if (!url.includes("/books/")) return;
  try {
    const book=JSON.parse(document.querySelector('main script[type="application/ld+json"]')?.textContent || "{}");
    if (book.url!==url || !book.sku) return;
    const price=Number(book.offers.price);
    measure("view_item",{currency:"PKR",value:price,items:[{item_id:book.sku,item_name:book.name,price,quantity:1}]});
  } catch { /* No valid product data. */ }
}
function disable() {
  Object.assign(window,{["ga-disable-"+id]:true});
  for (const cookie of ["_ga","_ga_"+id.slice(2)]) {
    for(const domain of ["","; Domain=oldbookshop.pk"]) document.cookie=cookie+"=; Max-Age=0; Path=/"+domain;
  }
  if (loaded) location.reload();
}
export function ShopAnalytics(){
  const path=usePathname();
  const [show,setShow]=useState(false);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    function update(){
      const active=!!publicPage();
      setVisible(active);
      if(!active){ last="";return; }
      try { setShow(!localStorage.getItem(key)); } catch { setShow(false); }
      record();
    }
    function sync(e:StorageEvent){
      if(e.key===key || e.key===null){ if(!allowed()) disable(); update(); }
    }
    update();
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[path]);
  function choose(value:string){
    setShow(false);
    try { localStorage.setItem(key,value); } catch { /* Stay off by default. */ }
    if(value==="yes") record(); else disable();
  }
  if(!visible) return null;
  return <>
    <button type="button" className="text-xs underline text-ink" onClick={()=>setShow(true)}>Analytics settings</button>
    {show && <aside aria-label="Optional analytics" className="fixed bottom-4 left-4 z-50 max-w-sm rounded-xl bg-ink p-4 text-left text-sm text-ink shadow-lg" style={{background:"#16150f",color:"#ffedac",width:"calc(100vw - 2rem)",textTransform:"none",letterSpacing:"normal"}}>
      Allow Google Analytics cookies to measure visits, book views and checkout activity? You can change this in the footer. <a href="/policies#privacy" className="underline">Privacy</a>
      <div className="mt-3 flex gap-3">
        <button type="button" className="rounded border px-4 py-2" onClick={()=>choose("no")}>Decline</button>
        <button type="button" className="rounded border px-4 py-2" onClick={()=>choose("yes")}>Allow</button>
      </div>
    </aside>}
  </>;
}
