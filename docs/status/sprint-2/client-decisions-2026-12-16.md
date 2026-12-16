# Client Decisions — Arica Questionnaire (2026-12-16)

The Ondina administrator for the Arica branch answered the development questionnaire on 2026-12-16 (one response). This page records the decisions and what each one changes. Tracking: GitHub #135 (closed) and the follow-up issues listed below.

## Decisions and impact

| # | Topic | Decision | Impact | Tracking |
| --- | --- | --- | --- | --- |
| 1 | Sales without signal | The app stores the sale and sends it automatically when the signal returns | New offline capability; `registrar_venta` is already idempotent | #145 |
| 2 | Inactive customer | 30 days without purchases | Matches the production setting; no change | HU-12 #60 |
| 3 | Inactive customer action | Notify the customer's seller; the administrator can reassign the customer; record the removal of goods on loan | Reassignment and loan-goods record are missing | #141 |
| 4 | Seller leaves | Their customers are split among the other sellers | Bulk reassignment is missing | #141 |
| 5 | Visits without a sale | Record them with a reason | Implemented: "Visita sin compra" on the seller's customer list (reasons: not there, had stock, closed, no money, other with note); the admin follow-up shows the count and last visit | #142 |
| 6 | Phone/WhatsApp orders | Record them and assign them to a seller | Implemented: "Pedidos" screen; admin or seller records the order, it is assigned to a seller of the customer's branch, who marks it delivered or cancelled (with reason) | #143 |
| 7 | Credit | No credit sales | Nothing to build | — |
| 8 | Discounts | No special prices per customer; every discount needs authorization | Implemented: sellers register at list price (enforced in the database); the branch administrator applies a discount with a reason in "Ventas del día" (`aplicar_descuento_venta`) | #140 |
| 9 | Cancellation window | Always, with authorization | Implemented: any day; past-day units return to bodega ([E6](e06-corrections-and-cancellation.md)) | HU-13 #61 |
| 10 | Field corrections | Not requested; cancel and register again | HU-13 can close without field edits | HU-13 #61 |
| 11 | Deposit / containers per customer | No deposit; they need to know how many company containers each customer holds | Container balance per customer is missing | #141 |
| 12 | Unsold product at day end | Returns to bodega and is recorded, except ice | Matches the current returns flow | — |
| 13 | Expenses | Fuel, vehicle repairs, cleaning supplies, tyre repairs and small accessories; paid from sales cash and deducted at settlement; every expense must be reported first and wait for administrator approval; each seller always uses the same vehicle | Implemented: expenses start pending and count only once approved ([E7](e07-gasto-receipt-whatsapp.md)) | #144 |
| 14 | Commissions | Fixed amount per unit sold, per product: 20 L $100, 10 L $40, ice $40; same for all sellers; on list price; paid weekly | Implemented in #138: `monto_fijo` is per unit and a rule may target one product | #138 |
| 15 | Initial stock count | As soon as possible | Schedule with the production release | — |
| 16 | GPS | Purpose: coordinate deliveries and orders, seller safety, confirm visits. View the day's route. Retention 30 days. All sellers have working hours in their contract. The development team drafts the notice to sellers | Unblocks HU-16 ([E8](e08-map-and-gps.md)) | HU-16 #64 |
| 17 | Read-only access | Only the owner | New read-only role | #146 |
| 18 | Electronic receipts | They use the free SII invoicing service, not for every sale; invoices only on request. Automation: later | HU-06 deferred | HU-06 #68 |

## Operational facts

- 5 sellers and 6 people in production; production is recorded by the bodega lead.
- Sellers use Android phones, most of them their own; staff turnover is a few times a year.
- Payment methods: cash and bank transfer.
- The customer list is kept on paper; it needs an initial load.
- Required customer data: name, address, phone, RUT, map location, visit days, shop name and owner, goods delivered on loan.

## Price list received

Implemented in #139: each product has a unit price (`precio_base`) and optional wholesale (`precio_mayor`) and apartment (`precio_departamento`) prices. The sale form uses the wholesale price for `mayorista` customers and the apartment price for the new `departamento` customer type; an empty list price falls back to the unit price. Price changes are audited with the catalog. The prices below still have to be entered in Administración → Catálogo. Sellers can still edit the line price until #150.

| Product | Wholesale | Unit | Other |
| --- | --- | --- | --- |
| 20 L bottle (refill) | $1.000 | $1.500 | $2.000 apartment |
| 20 L bottle with new container | | $8.000 | |
| 10 L returnable (refill) | | $800 | |
| 10 L bottle with refill | | $5.000 | |
| 10 L disposable | $1.000 | $1.500 | |
| Ice 1.5 kg | $500 | $1.000 | |
| Ice 3 kg | $1.000 | $1.500 | |
| Frappé ice 1.5 kg | $600 | $1.200 | |

## Client priorities

Clear sales figures and per-customer consumption, knowing where products and goods on loan are, and avoiding losses from closed shops, petty theft and lost containers. The client wants this first stage live now and improvements made along the way.

Ideas for later: a single complaints contact for customers, and broadcasting price changes, discounts and new products to all customers from the owner's phone.
