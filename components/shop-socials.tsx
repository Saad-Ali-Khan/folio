const whatsapp = 'https://wa.me/923255539117';
const instagram = 'https://www.instagram.com/oldbookshop.pk/';
function WhatsAppIcon() {
 return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 11.7a8.6 8.6 0 0 1-12.6 7.6L3 21l1.6-4.8A8.6 8.6 0 1 1 20.5 11.7Z"/><path d="M8.3 7.7c-.8.8-.3 2.6 1.5 4.4s3.6 2.3 4.4 1.5l1-1-2-1.2-.7.7c-.7-.2-1.8-1.3-2-2l.7-.7-1.2-2Z"/></svg>;
}
function InstagramIcon() {
 return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>;
}
export function ShopSocials() {
 return <div className="shop-socials" aria-label="Follow and contact OldBookShop"><a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Chat with OldBookShop on WhatsApp (opens a new tab)"><WhatsAppIcon/><span>WhatsApp</span></a><a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="OldBookShop on Instagram (opens a new tab)"><InstagramIcon/><span>Instagram</span></a></div>;
}
export function WhatsAppButton() {
 return <a className="shop-whatsapp-float" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Chat with OldBookShop on WhatsApp (opens a new tab)"><WhatsAppIcon/><span>Chat on WhatsApp</span><span aria-hidden="true">↗</span></a>;
}
