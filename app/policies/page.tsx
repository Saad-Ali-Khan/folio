const sections = [
 ['delivery','Shipping & delivery',[
 ['What will I pay?', 'We deliver across Pakistan where our courier operates. Delivery costs Rs. 250 for book subtotals below Rs. 5,000 and is free from Rs. 5,000. Pay the confirmed total in cash to the courier on delivery.'],
 ['When will my books arrive?', 'Allow 3–7 business days after order confirmation. This is an estimate. Courier coverage, remote locations and service disruptions can affect delivery. Message us with your order number if your parcel is late.'],
 ['Can I change my address or cancel?', 'Contact us on WhatsApp as soon as possible with your order number. We’ll check whether we can make the change before dispatch.']
 ]],
 ['returns','Returns & refunds',[
 ['Which books can I return?', 'Please report a problem within 7 calendar days of delivery. We accept returns if we sent the wrong book, the book arrived damaged or incomplete, or it differs materially from the listing. We cover return shipping for approved returns.'],
 ['What about used books?', 'Wear or markings described in the listing are part of the condition you chose. We do not offer change-of-mind returns. These policies do not limit your rights under applicable law.'],
 ['How do I start a return?', 'Send your order number and a description of the problem on WhatsApp. If possible, include photos of the book and packaging. If an item is missing, tell us which one. Wait for our return instructions before sending anything back.'],
 ['When will I get my refund?', 'For approved returns, we initiate your refund by bank transfer or mobile wallet within 5 business days of receiving the returned book. We’ll confirm the amount and payment details with you. Your bank or wallet provider may take additional time to credit the funds.']
 ]],
 ['privacy','Privacy',[
 ['Optional analytics', 'If you allow Google Analytics, Google uses cookies and receives device and browsing information to help us count visits, book views, cart additions, checkout starts and order confirmations. We do not include your delivery details or WhatsApp number in these events. Your choice is stored in this browser. Choose Analytics settings in the footer to withdraw consent at any time.'],
 ['Information we use', 'We use your name, WhatsApp number, delivery address, order details and messages to confirm your request, deliver books, process returns and answer questions. If you request a refund, we may need your bank or mobile wallet details. Never share a PIN, password or one-time code.'],
 ['Who handles your information?', 'We share delivery and cash collection details with the courier. WhatsApp (Meta) handles order messages. Hosting and database providers process site requests and order records. Banks or wallet providers process refunds.'],
 ['Your browser and order records', 'Your browser saves cart items locally and uses session storage to track checkout attempts. We keep order and support records for fulfillment, reconciliation, disputes and applicable recordkeeping duties. Contact us to request access, correction or deletion. Some records may need to be retained.']
 ]],
 ['terms','Terms of sale',[
 ['Choosing a book', 'We sell new and used books. Check the title, edition, language, price and condition before ordering. If a specific cover, ISBN or condition matters to you, ask us to check the copy first. All prices are in Pakistani rupees.'],
 ['Confirming an order', 'Enter accurate contact and delivery details and use a WhatsApp number you control. Submitting your request does not reserve a copy. Follow the WhatsApp instructions and wait for confirmation. If you receive no reply, send us your request reference before trying again.'],
 ['Adding books', 'For an unshipped order, use the same name, address and WhatsApp number. If the orders are combined, check the updated total in your confirmation. Keep that message and your receipt for any delivery or return questions.']
 ]]
] as const;
export const metadata = {alternates:{canonical:"https://oldbookshop.pk/policies"},description:"OldBookShop delivery charges in Pakistan, cash on delivery, returns, refunds, privacy and terms of sale.",title: "Shipping, returns, privacy and terms"};
export default function Policies(){
 return <article className="obs-policy">
  <header><p className="obs-label">OldBookShop · Customer care</p>
   <h1>Before you order</h1>
   <p>Delivery usually takes 3–7 business days after confirmation, subject to courier coverage. Please report any problem with a book within 7 days of delivery.</p>
   <nav aria-label="Policy sections">{sections.map(([id,label])=><a key={id} href={"#"+id}>{label}</a>)}</nav>
  </header>
  {sections.map(([id,label,items],index)=><section key={id} id={id} aria-labelledby={id+"-title"}>
   <h2 id={id+"-title"}><span aria-hidden="true">0{index+1}</span>{label}</h2>
   <div>{items.map(([question,answer])=><div key={question}><h3>{question}</h3><p>{answer}</p></div>)}
   <a href="https://wa.me/923255539117" target="_blank" rel="noopener noreferrer">Message OldBookShop on WhatsApp ↗</a></div>
  </section>)}
 </article>
}
