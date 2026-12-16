// Dual pricing (card price vs cash price) — shared by the browser pages and the api/
// functions so the amount a farrier sees is the amount Stripe charges.
//
// Plain script on purpose: the pages load it with <script src="/lib/pricing.js">
// (window.FarriPricing) and the server does `import '../lib/pricing.js'` and reads
// globalThis.FarriPricing.
//
// The farrier's setting (farriers/{uid}.cardPricingEnabled, default on, and .cardPriceRate,
// default 0.03) is copied onto each invoice as invoice.cardPriceRate when the invoice is
// created, so changing the setting later never changes an existing invoice. Invoices from
// before dual pricing have no cardPriceRate and have no card price.
//
// All money math is integer cents. An invoice's balance is always tracked at the cash
// price; a card payment pays down round(charged / (1 + rate)) of it. That way a partial
// cash payment followed by a card payment only puts the card price on what's left.
(function (root) {
  const DEFAULT_CARD_PRICE_RATE = 0.03;
  // The highest card price a farrier can set (0.05 = 5%). Every screen and the server read this one value,
  // so if a processor or bank sets a lower limit, change it here only. A farrier whose saved rate is above it
  // falls back to DEFAULT_CARD_PRICE_RATE on new invoices (see validRate).
  const MAX_CARD_PRICE_RATE = 0.05;
  const MAX_CARD_PRICE_PERCENT = Math.round(MAX_CARD_PRICE_RATE * 10000) / 100;
  const CARD_METHODS = ['card_link', 'card_keyed', 'tap_to_pay', 'card_terminal'];
  const MANUAL_METHODS = {
    cash: 'Cash', check: 'Check', ach: 'ACH', zelle: 'Zelle', venmo: 'Venmo',
    card_terminal: 'External card', other: 'Other',
  };

  const isCardMethod = (method) => CARD_METHODS.includes(method);

  function validRate(r) {
    const n = Number(r);
    return Number.isFinite(n) && n >= 0 && n <= MAX_CARD_PRICE_RATE ? n : null;
  }

  // The rate to snapshot onto a new invoice from the farrier's settings (0 when off).
  function farrierCardPriceRate(farrier) {
    if (farrier && farrier.cardPricingEnabled === false) return 0;
    return validRate(farrier?.cardPriceRate) ?? DEFAULT_CARD_PRICE_RATE;
  }

  // The rate this invoice was created with (0 for invoices from before dual pricing).
  const invoiceRate = (invoice) => validRate(invoice?.cardPriceRate) ?? 0;

  const toCents = (dollars) => Math.round((Number(dollars) || 0) * 100);
  const cardCents = (cashCents, rate) => Math.round(cashCents * (1 + (rate || 0)));

  // Cash-price amount already paid down. Payments recorded before dual pricing have no
  // creditAmount — they paid down exactly what they collected.
  function creditedCents(invoice) {
    if (!invoice) return 0;
    const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
    if (payments.length) return payments.reduce((s, p) => s + toCents(p.creditAmount ?? p.amount), 0);
    return toCents(invoice.paidAmount);
  }

  // Remaining balance at the cash price.
  function balanceCents(invoice) {
    if (!invoice || invoice.status === 'paid' || invoice.status === 'cancelled') return 0;
    return Math.max(0, toCents(invoice.total) - creditedCents(invoice));
  }

  // What to charge with this method. Card methods get the card price unless the farrier
  // waived it on this invoice; everything else gets the cash price. `cashCents` defaults to
  // the remaining balance (the whole total when nothing has been paid yet).
  function getChargeCents(invoice, method, cashCents = balanceCents(invoice)) {
    if (isCardMethod(method) && !invoice?.cardFeeWaived) return cardCents(cashCents, invoiceRate(invoice));
    return cashCents;
  }

  // How much of the cash balance a payment pays down.
  function creditForPayment(invoice, method, chargedCents) {
    const rate = invoiceRate(invoice);
    if (!isCardMethod(method) || invoice?.cardFeeWaived || !rate) return chargedCents;
    const balance = balanceCents(invoice);
    if (chargedCents >= cardCents(balance, rate)) return balance;
    return Math.round(chargedCents / (1 + rate));
  }

  // Extra collected on a fully paid invoice because card payments are charged the card price
  // (cents; 0 when nothing extra was collected). Receipts and PDFs show it as its own line and
  // add it to the total, so Total and Paid match.
  function cardAdjustmentCents(invoice) {
    if (!invoice || invoice.status !== 'paid') return 0;
    const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
    if (!payments.length) return 0;
    const paid = payments.reduce((s, p) => s + toCents(p.amount), 0);
    return Math.max(0, paid - creditedCents(invoice));
  }

  // A line's cash-price total in cents (the invoice's `amount`, worked back from rate x qty on older lines).
  function itemCashCents(item) {
    const a = item?.amount ?? item?.price;
    if (a !== undefined && a !== null && a !== '' && Number.isFinite(Number(a))) return toCents(a);
    return toCents(lineAmount(itemUnitPrice(item), itemQty(item)));
  }

  // Scales the invoice's lines so they add up to `targetCents` (the card price of the whole invoice).
  // Rounding is per line; any leftover cents land on the largest line so the sum is exact.
  // Returns copies of the items with the card-price `amount` / `unitPrice`, flagged `cardPriced`,
  // and `cardUnitExact` (false when amount / qty doesn't come to whole cents, so the per-horse
  // price shouldn't be printed). Null when the lines don't add up to the invoice total.
  function scaleItemsTo(invoice, targetCents) {
    const items = Array.isArray(invoice.items) ? invoice.items : [];
    if (!items.length) return null;
    const cash = items.map(itemCashCents);
    const cashTotal = toCents(invoice.total);
    if (cashTotal <= 0 || cash.reduce((a, b) => a + b, 0) !== cashTotal) return null;
    const card = cash.map(c => Math.round(c * targetCents / cashTotal));
    let big = 0;
    cash.forEach((c, i) => { if (c > cash[big]) big = i; });
    card[big] += targetCents - card.reduce((a, b) => a + b, 0);
    return items.map((item, i) => {
      const qty = itemQty(item);
      return { ...item, amount: card[i] / 100, unitPrice: card[i] / 100 / qty, cardPriced: true, cardUnitExact: card[i] % qty === 0 };
    });
  }

  // The invoice's lines at the card price, for an invoice paid entirely by card: the lines add up
  // to the amount charged, so the receipt needs no separate "card price adjustment" line.
  // Returns null when it doesn't apply: not fully paid, nothing extra collected, any non-card
  // payment (a cash deposit then a card payment), no lines, or lines that don't add up to the
  // invoice total. Callers then fall back to the adjustment line.
  function cardPricedItems(invoice) {
    if (!invoice || invoice.status !== 'paid') return null;
    const adj = cardAdjustmentCents(invoice);
    if (adj <= 0) return null;
    const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
    if (!payments.every(p => isCardMethod(p.method) || p.method === 'credit_card')) return null;
    return scaleItemsTo(invoice, toCents(invoice.total) + adj);
  }

  // The lines of an invoice nothing has been paid on, at the card price (what the customer sees
  // on the page before paying). Null when there is no separate card price, a payment has already
  // been made (then only the balance is shown), or the lines don't add up to the total.
  function openCardPricedItems(invoice) {
    const { card } = dualPrices(invoice);
    if (card === null || creditedCents(invoice) > 0) return null;
    return scaleItemsTo(invoice, card);
  }

  // An unpaid invoice's lines at both prices, for the two-column Card price / Cash price layout.
  // { items, cardItems, cardCents[], cashCents[], cardTotal, cashTotal } (all cents), index-aligned with
  // invoice.items. Null when there is no separate card price, something has already been paid (then only
  // the balance is shown), or the lines don't add up to the invoice total.
  function dualLines(invoice) {
    const cardItems = openCardPricedItems(invoice);
    if (!cardItems) return null;
    const { cash, card } = dualPrices(invoice);
    return {
      items: invoice.items, cardItems,
      cardCents: cardItems.map(i => toCents(i.amount)), cashCents: invoice.items.map(itemCashCents),
      cardTotal: card, cashTotal: cash,
    };
  }

  // What a cash receipt can tell the customer: they paid the cash price instead of the card price.
  // Cents saved, or 0 unless the invoice is paid, was created with a card price (not waived), and every
  // payment was cash, check, Zelle, Venmo or similar (a card payment, even part of it, means no saving).
  function cashSavingsCents(invoice) {
    if (!invoice || invoice.status !== 'paid' || invoice.cardFeeWaived) return 0;
    const rate = invoiceRate(invoice);
    const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
    if (!(rate > 0) || !payments.length) return 0;
    if (payments.some(p => isCardMethod(p.method) || p.method === 'credit_card')) return 0;
    const total = toCents(invoice.total);
    return Math.max(0, cardCents(total, rate) - total);
  }

  // "You saved $9.75 with the cash price (card price would have been $269.75)." or ''.
  function cashSavingsText(invoice) {
    const saved = cashSavingsCents(invoice);
    if (saved <= 0) return '';
    return `You saved ${money(saved)} with the cash price (card price would have been ${money(toCents(invoice.total) + saved)}).`;
  }

  // One line for a card receipt: it was paid at the card price, and cash is cheaper. '' unless the invoice is
  // paid, was created with a card price (not waived), and at least one payment was by card.
  function cardPriceNote(invoice) {
    if (!invoice || invoice.status !== 'paid' || invoice.cardFeeWaived || !(invoiceRate(invoice) > 0)) return '';
    const payments = Array.isArray(invoice.payments) ? invoice.payments : [];
    if (!payments.some(p => isCardMethod(p.method) || p.method === 'credit_card')) return '';
    return 'Paid at the card price. The lower cash price applies to cash or check payments.';
  }

  // The lines a receipt or PDF should print: card prices after a card payment, else as saved.
  const receiptItems = (invoice) => cardPricedItems(invoice) || (Array.isArray(invoice?.items) ? invoice.items : []);

  // Extra collected that the printed lines do NOT already include (cents). Only a mixed
  // cash + card payment still needs its own line; a fully card-paid invoice prints card prices.
  const unlistedAdjustmentCents = (invoice) => (cardPricedItems(invoice) ? 0 : cardAdjustmentCents(invoice));

  // Negative amounts (an invoice discount) read as −$45.00, not $-45.00.
  const money = (cents) => { const n = (Number(cents) || 0) / 100; return (n < 0 ? '−' : '') + '$' + Math.abs(n).toFixed(2); };

  // ── Invoice line items ──
  // A line is { description, amount, qty, unitPrice, horseId, horseName, note, ... }.
  // `amount` is always the line total (unitPrice x qty), so anything that just adds up
  // amounts, like the invoice total, reports and exports, stays right. `qty` is how many
  // horses the price covers (1 when unset, as on older invoices). A line for horses the
  // farrier doesn't know individually uses horseName MULTIPLE_HORSES with no horseId, and
  // `note` says what they are ("polo string, fronts only").
  const MULTIPLE_HORSES = 'Multiple horses';

  function itemQty(item) {
    const n = Math.floor(Number(item?.qty));
    return n >= 1 ? n : 1;
  }

  // Per-horse price: the saved unitPrice, or worked back from the line total on older lines.
  function itemUnitPrice(item) {
    const saved = item?.unitPrice;
    if (saved !== undefined && saved !== null && saved !== '' && Number.isFinite(Number(saved))) return Number(saved);
    return (Number(item?.amount) || 0) / itemQty(item);
  }

  // Line total for a per-horse price and a quantity, worked in cents so it never drifts.
  function lineAmount(unitPrice, qty) {
    const n = Math.floor(Number(qty));
    return Math.round((Number(unitPrice) || 0) * 100) * (n >= 1 ? n : 1) / 100;
  }

  // "Multiple horses × 10 — polo string, fronts only"; '' for a plain line with no horse.
  function itemHorseLabel(item) {
    const name = String(item?.horseName || '').trim();
    const qty = itemQty(item);
    const note = String(item?.note || '').trim();
    const head = name + (qty > 1 ? `${name ? ' ' : ''}× ${qty}` : '');
    return [head, note].filter(Boolean).join(' — ');
  }

  // Invoice items grouped by horse, in their saved order: [{label, items, subtotal}].
  // Consecutive items for the same horse form one group; items with no horse get label ''.
  function groupItemsByHorse(items) {
    const groups = [];
    (Array.isArray(items) ? items : []).forEach((item) => {
      const label = itemHorseLabel(item);
      const key = (item?.horseId || '') + '|' + label;
      const last = groups[groups.length - 1];
      const amt = Number(item?.amount ?? item?.price) || 0;
      if (last && last.key === key) { last.items.push(item); last.subtotal = Math.round((last.subtotal + amt) * 100) / 100; }
      else groups.push({ key, label, items: [item], subtotal: amt });
    });
    return groups;
  }

  // What an invoice text says the invoice is for: " For: Bella: Full Set, Duke: Trim."
  // Each line is "horse: service" (just the service when it isn't for a horse); a long
  // invoice lists the first few and says how many more. '' when there are no lines.
  function itemsSmsText(invoice, maxLines = 4) {
    const parts = (Array.isArray(invoice?.items) ? invoice.items : []).map((item) => {
      let svc = String(item?.serviceNameSnapshot || item?.description || '').replace(/\s+/g, ' ').trim();
      if (svc === 'Custom Service (enter manually)') svc = 'Custom Service';
      const name = String(item?.horseName || '').replace(/\s+/g, ' ').trim();
      const note = String(item?.note || '').replace(/\s+/g, ' ').trim();
      const horse = name === MULTIPLE_HORSES ? `${itemQty(item)} horses${note ? ` (${note})` : ''}` : name;
      return [horse, svc].filter(Boolean).join(': ');
    }).filter(Boolean);
    if (!parts.length) return '';
    const shown = parts.slice(0, maxLines);
    const more = parts.length - shown.length;
    return ` For: ${shown.join(', ')}${more > 0 ? ` +${more} more` : ''}.`;
  }

  // { cash, card } in cents for what's still owed; card is null when there's no separate
  // card price (no rate on the invoice, waived, or nothing owed).
  function dualPrices(invoice) {
    const cash = balanceCents(invoice);
    const rate = invoiceRate(invoice);
    const card = rate > 0 && !invoice?.cardFeeWaived && cash > 0 ? cardCents(cash, rate) : null;
    return { cash, card };
  }

  // "Card price $154.50 / Cash or check $150.00", or just "$150.00".
  function dualPriceText(invoice) {
    const { cash, card } = dualPrices(invoice);
    return card === null ? money(cash) : `Card price ${money(card)} / Cash or check ${money(cash)}`;
  }

  // Line added to texts, emails and the invoice PDF wherever there's a pay link, when the
  // farrier also takes Zelle / Venmo (farriers/{uid}.zelleVenmoNote, default off), naming
  // their Zelle phone or email (farriers/{uid}.zelleContact) and Venmo username
  // (farriers/{uid}.venmoHandle) when set. Those are paid in the customer's own app and
  // recorded by the farrier with Record Payment.
  // Both are cut down to phone/email/username characters so they're safe to drop into HTML.
  const zelleContact = (farrier) => String(farrier?.zelleContact || '').replace(/[^\w@.+\-() ]/g, '').trim().slice(0, 80);
  const venmoHandle = (farrier) => String(farrier?.venmoHandle || '').replace(/[^\w-]/g, '').slice(0, 40);
  function altPayNote(farrier) {
    if (!farrier?.zelleVenmoNote) return '';
    const zelle = zelleContact(farrier), venmo = venmoHandle(farrier);
    const where = [zelle && `Zelle: ${zelle}`, venmo && `Venmo: @${venmo}`].filter(Boolean).join(', ');
    return where
      ? `Prefer Zelle or Venmo? Feel free to pay through your own app instead (${where}).`
      : 'Prefer Zelle or Venmo? Feel free to pay through your Zelle or Venmo app instead.';
  }

  // Venmo link that opens the farrier's profile with this invoice's cash-price balance and
  // number filled in ('' when the note is off, there's no handle, or nothing is owed).
  // Zelle has no equivalent — it lives inside each bank's app — so it's only named.
  function venmoPayUrl(farrier, invoice) {
    const handle = farrier?.zelleVenmoNote ? venmoHandle(farrier) : '';
    const cents = balanceCents(invoice);
    if (!handle || cents <= 0) return '';
    const note = encodeURIComponent(`Invoice #${invoice?.invoiceNumber || ''}`.trim());
    return `https://venmo.com/${handle}?txn=pay&amount=${(cents / 100).toFixed(2)}&note=${note}`;
  }

  // The note plus Venmo link for a text message, with a leading space ('' when off).
  function altPaySms(farrier, invoice) {
    const note = altPayNote(farrier);
    if (!note) return '';
    const venmo = venmoPayUrl(farrier, invoice);
    return ` ${note}${venmo ? ` Pay with Venmo: ${venmo}` : ''}`;
  }

  // The note plus a "Pay with Venmo" button for an email ('' when off). Everything in it is
  // already cut down to safe characters (see zelleContact / venmoHandle).
  function altPayHtml(farrier, invoice) {
    const note = altPayNote(farrier);
    if (!note) return '';
    const venmo = venmoPayUrl(farrier, invoice);
    return `<p style="text-align:center;color:#4b5563;font-size:14px;margin-top:16px;">${note}</p>`
      + (venmo ? `<p style="text-align:center;margin:12px 0;"><a href="${venmo}" style="background:#008CFF;color:#fff;padding:10px 28px;text-decoration:none;border-radius:8px;font-weight:700;display:inline-block;">Pay ${money(balanceCents(invoice))} with Venmo</a></p>` : '');
  }

  // The "how to pay" part of an invoice email ('' when nothing is owed), split so the
  // customer can tell the two apart at a glance:
  //   💳 Pay by Credit Card — the pay link, at the card price (only when there's a pay link)
  //   Pay by Other Method  — the cash price: cash or check, plus Zelle / Venmo when the
  //                          farrier turned that note on (Venmo gets its own button)
  // Buttons are a solid colour on a table cell (bgcolor) as well as the link: Gmail drops
  // CSS gradients, which left white button text on white.
  const emailButton = (url, label, color) => `
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;"><tr>
          <td bgcolor="${color}" style="background-color:${color};border-radius:8px;">
            <a href="${url}" style="background-color:${color};color:#ffffff;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:700;display:inline-block;font-size:16px;">${label}</a>
          </td>
        </tr></table>`;

  function payOptionsHtml(farrier, invoice, payUrl) {
    const { cash, card } = dualPrices(invoice);
    if (cash <= 0) return '';
    const cardBlock = payUrl ? `
      <div style="border:2px solid #059669;border-radius:10px;padding:16px;margin:0 0 14px;text-align:center;">
        <div style="font-weight:700;color:#065f46;font-size:15px;margin-bottom:10px;">💳 Pay by Credit Card — ${money(card ?? cash)}</div>
        ${emailButton(payUrl, 'Click Here to Pay by Card', '#059669')}
        <div style="color:#6b7280;font-size:12px;margin-top:8px;">Secure online card payment</div>
      </div>` : '';
    const zelle = farrier?.zelleVenmoNote ? zelleContact(farrier) : '';
    const venmo = venmoPayUrl(farrier, invoice);
    const ways = [
      'Cash or check',
      farrier?.zelleVenmoNote ? `Zelle${zelle ? ` to <strong>${zelle}</strong>` : ' (in your bank\'s app)'}` : '',
      farrier?.zelleVenmoNote && !venmo ? 'Venmo' : '',
    ].filter(Boolean);
    const otherBlock = `
      <div style="border:2px solid #cbd5e1;border-radius:10px;padding:16px;text-align:center;">
        <div style="font-weight:700;color:#334155;font-size:15px;margin-bottom:6px;">Pay by Other Method — ${money(cash)}</div>
        <div style="color:#4b5563;font-size:14px;">${ways.join(' &middot; ')}</div>
        ${venmo ? `<div style="margin-top:12px;">${emailButton(venmo, 'Click Here to Pay with Venmo', '#008CFF')}</div>` : ''}
      </div>`;
    return `<div style="margin:28px 0;">${cardBlock}${otherBlock}</div>`;
  }

  root.FarriPricing = {
    DEFAULT_CARD_PRICE_RATE, MAX_CARD_PRICE_RATE, MAX_CARD_PRICE_PERCENT, CARD_METHODS, MANUAL_METHODS,
    isCardMethod, farrierCardPriceRate, invoiceRate, toCents, cardCents, creditedCents, balanceCents, cardAdjustmentCents, itemCashCents, cardPricedItems, openCardPricedItems, dualLines, cashSavingsCents, cashSavingsText, cardPriceNote, receiptItems, unlistedAdjustmentCents,
    getChargeCents, creditForPayment, money, MULTIPLE_HORSES, itemQty, itemUnitPrice, lineAmount, itemHorseLabel, groupItemsByHorse, itemsSmsText, dualPrices, dualPriceText, zelleContact, venmoHandle, altPayNote, venmoPayUrl, altPaySms, altPayHtml, payOptionsHtml,
  };
})(typeof window !== 'undefined' ? window : globalThis);
