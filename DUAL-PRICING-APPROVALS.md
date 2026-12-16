# FarriTech dual pricing: approvals checklist

Use this before more farriers rely on the card price. It lists what FarriTech does today, the questions to
put to each processor's bank in writing, and what changes in the app depending on the answers.
It is not legal advice. The card networks, acquiring banks and states decide what is allowed, and only
they can confirm it for a given merchant account.

## 1. What FarriTech does today

- **Two prices.** The farrier's service prices are the **cash price**. The **card price** is the cash price plus a
  percentage the farrier sets in Settings (default 3%, currently capped at 5%, two decimals such as 3.75).
  The percentage is copied onto each invoice when it is created, so changing Settings later never changes an
  existing invoice. This is on by default for every farrier. A farrier can turn it off in Settings, or waive it on a
  single invoice.
- **Same card price for every card.** There is one card price. It is not different for credit and debit.
- **Both prices are shown before the customer pays.** On the invoice (PDF, email, text), line by line with both
  totals, and on the pay page, which now opens with a Card price / Cash price table before any card form.
- **No extra fee at the processor.** FarriTech works out the card price and sends that exact amount to
  Stripe, iPOSpays or Kadima. iPOSpays is told not to add fees or tax (`calculateFee: false`), and nothing in the
  Kadima or Stripe requests adds a fee.
- **Receipts.** A card receipt prints every line at its card price, so the lines add up to the amount charged,
  with no separate fee line. It shows the masked card ("Visa •••• 4242"), "Sale", and the authorization code when
  the processor gives one. A cash receipt shows the cash-price lines and "You saved $X with the cash price".
- **Cash price covers:** cash, check, Zelle and Venmo, which the farrier records. There is no ACH or other
  bank payment in the app.
- **Processor receipts are off** for iPOSpays and Kadima (FarriTech sends its own). Stripe may send its own
  receipt depending on the farrier's Stripe settings.

## 2. The question that decides everything

The farrier's own price list, quotes and invoices start from the **cash price**, and the card price is that price
plus a percentage. The card networks look at which price is the regular advertised price:

- If the **card price is the regular price** and cash gets a discount, it is generally treated as a **cash discount
  / dual pricing** program.
- If the **cash price is the regular price** and cards pay more, it can be treated as a **surcharge**, even though
  every screen shows both prices.

FarriTech cannot settle which one this is. Each acquirer has to say. The answer drives the rate cap, the
notices required and the wording on receipts.

## 3. Questions to ask, in writing

Ask each of: **Kadima and its sponsor bank**, **the acquirer behind iPOSpays**, and **Stripe**.

1. Does this arrangement qualify as dual pricing or a cash discount program for our merchants, or does it count as
   a surcharge? (Describe it exactly as in section 1.)
2. If it counts as a surcharge: what is the maximum percentage, what must be registered or notified, and how far
   ahead? Are debit and prepaid cards excluded? Must the surcharge appear as a separate line on the receipt?
3. If it counts as dual pricing: what signage or disclosure wording is required, is there a maximum difference between
   the two prices, and must the account be flagged for the program?
4. Is a 3.75% difference acceptable? What is the highest percentage you will approve?
5. Is it acceptable that the same card price applies to credit and debit cards?
6. Does our receipt layout meet your requirements (masked card number, card brand, authorization code, transaction
   date, business name and location, service lines, total)?
7. Is any surcharge, convenience fee or program fee setting turned on for the merchant account or terminal that
   could add to the amount FarriTech sends? Please confirm it is off.
8. Who has to enroll or register: each farrier (the merchant of record), FarriTech as the platform, or both?
9. Are there state restrictions for the states our farriers work in (please name the states they work in)?
10. Please confirm your answers in writing.

### Draft message (fill in the brackets)

> Subject: Dual pricing / cash discount approval for [business or platform name]
>
> We provide invoicing software to farriers who accept cards through [Kadima / iPOSpays / Stripe]. Each invoice
> shows two prices before the customer pays: a card price and a lower cash price (the card price is the cash price
> plus [3.75]%). The customer chooses how to pay on a page that shows both prices; the card form then charges the
> card price exactly, with no processor fee added. Card receipts list each line at the card price with no separate
> fee line. Cash receipts show the lower price. Please answer the questions below in writing: [paste section 3].

## 4. What to attach

- The pay page with both prices, an invoice with the Card price / Cash price columns, a card receipt and a cash
  receipt. Sample images can be generated from the app on request.
- The exact wording shown to customers: "Card payments are charged the card price. The lower cash price applies when
  you pay by cash or check", and on a card receipt "Paid at the card price. The lower cash price applies to cash
  or check payments."

## 5. What to do with the answers

| Answer | Change in the app |
|---|---|
| A maximum of X% (any program type) | Set `MAX_CARD_PRICE_RATE` in `lib/pricing.js` to X/100. All Settings screens and the server follow it. A farrier whose saved rate is above X falls back to the 3% default on new invoices, so tell those farriers first. |
| Dual pricing is allowed only if the **card price is the regular price** | The farrier's entered prices become card prices and the cash price becomes a discount. This reverses today's model (cash price is the base). It needs a pricing-model change, a Settings label change and farrier communication. |
| It is a surcharge program | Needs registration and advance notice, usually a lower cap, a separate surcharge line on receipts (the opposite of the current receipt), and possibly no surcharge on debit. Do not go live before this is built. |
| Not allowed | Turn card pricing off per farrier in Settings, or change the default in `lib/pricing.js` (`cardPricingEnabled` defaults to on). |

## 6. Current exposure

Card pricing is **on by default** and was live before this review. Any farrier who has not turned it off is
already charging the card price at the saved rate. Until the answers above are in, consider telling live farriers,
lowering the default, or turning the default off.

## 7. Tracking

| Processor | Asked on | Answer received | Written confirmation | Cap | Changes needed |
|---|---|---|---|---|---|
| Kadima / sponsor bank | | | | | |
| iPOSpays acquirer | | | | | |
| Stripe | | | | | |
