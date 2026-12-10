# Shop-owner demo and catalog readiness

Reviewed December 10, 2026. Store: https://folio.saadalik11.workers.dev

## Five-minute demo

Opening: “Keep Instagram as the place people discover your shop. Give them one link where they can search your books, see prices and availability, and request cash on delivery. You get the order details together instead of collecting them across messages.”

| Time | Show | Explain the benefit |
| --- | --- | --- |
| 0:00–1:00 | Open the storefront on a phone; search an author and use Available now or Under Rs 2,000. | Customers can find a book without asking about every post. |
| 1:00–2:00 | Open The little prince; show cover, uploaded photo, price, stock and edition details. | The customer can inspect the listing before ordering. |
| 2:00–3:00 | Add one copy, open the cart, show Rs 500 books + Rs 250 delivery = Rs 750 and the COD form. | Delivery costs and the final total are visible before submitting. |
| 3:00–4:00 | Explain the previously tested WhatsApp confirmation and acknowledgment, then show the inbox with private customer details hidden. | The shop can collect confirmation and manage replies in one place. |
| 4:00–5:00 | Explain packing, entering tracking, reviewing a dispatch update, then recording delivery and courier payout when those events occur. | The owner can follow fulfillment and outstanding COD cash. |

Close: “The first step is putting your real stock and prices into the catalog, then adding the store link to your Instagram bio.”

During a presentation, stop at the COD form unless a specific test recipient and disposable order have been agreed. Use the earlier acceptance evidence to explain confirmation and dispatch. Test order #9 was removed after acceptance; do not present it as an active order. Courier tracking is entered by the owner; WhatsApp dispatch is an explicit reviewed send, not automatic courier integration. Do not claim automatic Instagram inventory sync, guaranteed sales, or live courier tracking.

## Catalog review

Update December 10: owner confirmed the East of Eden copies are different editions; both remain published. The Rs 750 Kafka listing (128) was a testing duplicate and is now a draft, excluded from the storefront. The Rs 1,500 Kafka listing (125), stock one, is retained. The table below records the earlier nine-listing snapshot; the published catalog now has eight listings. Descriptions were subsequently applied as recorded below. Exact East of Eden edition details still need confirmation.

Database review found 28 listings: nine published and nineteen drafts. Eight published listings have positive stock; one is sold out. Every published listing has a positive price and a primary cover URL. These checks establish stored values, not a physical stock count or verification of every external image. Prices below are current stored prices, not suggested prices.

| ID | Published listing | PKR | Stock | Content work |
| --- | --- | ---: | ---: | --- |
| 19 | East of Eden | 3,000 | 2 | Add description; identify the difference from listing 53. |
| 52 | Love in the time of cholera | 800 | 1 | Add description; standardize title capitalization. |
| 53 | East of Eden | 1,200 | 1 | Add description; verify edition/condition differences before labeling. |
| 119 | The little prince | 500 | 1 | Add description; standardize title capitalization. |
| 120 | The Odyssey | 800 | 1 | Replace cataloging notes with reader-facing copy; retain provenance in edition evidence. |
| 125 | The Complete Stories | 1,500 | 1 | Add description; review cryptic edition value “T · published 2017”. |
| 126 | The greatest minds and ideas of all time | 650 | 1 | Replace cataloging notes; standardize title capitalization. |
| 127 | Blood Meridian | 1,200 | 1 | Add description. |
| 128 | The complete Stories | 750 | 0 | Replace cataloging notes; clarify difference from listing 125 and review the edition value. |

Six descriptions are empty. The remaining three are provenance/operator notes rather than reader summaries. Do not merge same-title listings without checking physical copies, edition and condition. The nineteen draft listings include eighteen earlier sample-like entries with unusually low stored PKR prices and Fahrenheit 451 with zero price/stock. Keep these drafts unpublished until their real stock, prices and metadata are confirmed.

## Applied descriptions

Applied to the nine published listings on December 10, 2026. These original summaries describe the works without claiming a particular translator, printing, binding or physical condition. Previous cataloging notes were preserved in edition evidence. The catalog-review table above records the pre-edit findings.

| Listing IDs | Proposed copy |
| --- | --- |
| 19, 53 | Set in California’s Salinas Valley, John Steinbeck’s family saga follows rivalries, inherited wounds and the struggle to choose a different future. A sweeping novel about love, jealousy and moral choice. |
| 52 | Gabriel García Márquez follows a love that endures across decades of separation and changing lives. A rich, reflective novel about longing, aging and the many forms of devotion. |
| 119 | A pilot stranded in the desert meets a young traveler from another planet. Their conversations turn a simple adventure into a thoughtful story about friendship, responsibility and what matters most. |
| 120 | After the Trojan War, Odysseus faces dangerous seas, strange encounters and years of wandering on his journey home. Homer’s epic explores loyalty, endurance and the pull of belonging. |
| 125, 128 | Franz Kafka’s short fiction brings the strange into everyday life, where ordinary people face unsettling transformations and bewildering authority. Stories shaped by dark humor, isolation and uncertainty. |
| 126 | Will Durant reflects on influential thinkers, books and ideas across history. A compact collection of essays for readers curious about philosophy, literature and the people who shaped them. |
| 127 | A young runaway joins a violent band on the nineteenth-century borderlands. Cormac McCarthy’s stark, demanding novel examines brutality, power and the myths of the American West. Contains graphic violence. |

## Verification completed

- Production storefront, database availability and admin access-protection probes passed on December 10.
- At a 390 × 844 browser viewport, The little prince page showed the primary cover, uploaded cover photo, price, stock and reviewed edition details. The cart showed Rs 500 + Rs 250 = Rs 750; blank COD submission was stopped by required-field validation. The consent checkbox and mobile form layout were visible. The cart was restored to its empty baseline.
- Earlier live acceptance established WhatsApp confirmation, acknowledgment, closed-window dispatch delivery and persistence of its single send across refresh. This review did not create another COD request or send another WhatsApp message.
- Remaining owner decisions: physical stock/price approval and edition/condition distinctions for same-title listings. The initial review made no catalog changes; the later authorized copy update applied the descriptions above and preserved all prices and stock.


## East of Eden catalog evidence

The Rs 1,200 listing’s existing ISBN matches [Penguin Books paperback, 1992](https://openlibrary.org/books/OL1710270M). The Rs 3,000 listing’s saved catalog artwork links to [Heinemann hardcover reprint, 1970](https://openlibrary.org/books/OL22640535M), retained as a suggestion because the listing has no confirmed ISBN or physical-copy photograph. Existing OCR confirmed title/author on the Penguin catalog image but was inconclusive on the Heinemann image. These are catalog associations, not new physical-copy verification. AGENTS.md now instructs future edition reviews to use existing title, images and OCR first.
