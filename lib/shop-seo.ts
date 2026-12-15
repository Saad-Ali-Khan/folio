import { canonicalIsbn } from './isbn';
export const site = 'https://oldbookshop.pk';
export function bookUrl(slug:string){return site+'/books/'+encodeURIComponent(slug)}
type Listing={id:number;slug:string;isbn:string;title:string;author:string;priceCents:number;stock:number;coverUrl:string|null;description:string};
export function describe(b:Listing){
 const price=(b.priceCents/100).toLocaleString('en-PK',{maximumFractionDigits:2});
 return (b.title+' by '+b.author+' · Rs. '+price+' · '+(b.stock>0?'In stock':'Out of stock')+'. Delivery across Pakistan. '+b.description.replace(/\s+/g,' ')).trim().slice(0,160);
}
export function imageFor(b:Listing,photo:boolean){
 if(photo)return site+'/api/books/'+encodeURIComponent(b.slug)+'/photo';
 if(!b.coverUrl)return undefined;
 try {const u=new URL(b.coverUrl,site); if(u.protocol==='https:' && !u.username && !u.password)return u.href;}catch{}
}
export function product(b:Listing,photo:boolean){
 const url=bookUrl(b.slug), isbn=canonicalIsbn(b.isbn);
 return {'@context':'https://schema.org','@type':['Product','Book'],'@id':url+'#book',url,name:b.title,
 author:{'@type':'Person',name:b.author},sku:String(b.id),description:describe(b),image:imageFor(b,photo),
 ...(isbn?{isbn,gtin13:isbn}:{}),offers:{'@type':'Offer',url,price:(b.priceCents/100).toFixed(2),priceCurrency:'PKR',
 availability:'https://schema.org/'+(b.stock>0?'InStock':'OutOfStock'),seller:{'@type':'Organization',name:'OldBookShop',url:site}}};
}
export function safeJson(data:object){return JSON.stringify(data).replace(/</g,'\\u003c')}
