# Email templates: property manager outreach

Placeholders in `{{double braces}}` map to columns in the Leads sheet. In Make, map them from the Google Sheets module.
Items marked **[CONFIRM]** are claims to check against what Kadima actually offers you before sending.

Send plain, short, text-style emails. They get better inbox placement than designed newsletters. Link the flyer, don't attach it (see the README for why).

---

## Email 1: Day 0

**Subject options** (rotate in a Make `Switch` or pick one):
- `Online rent payments for {{company}}`
- `Quick question about how {{company}} collects rent`
- `Fewer late-rent chases at {{company}}?`

**Body**

```
Hi {{first_name_or_"there"}},

I came across {{company}} while looking at property managers in {{city}}.

I help property management companies set up online rent collection through Kadima Payments:
tenants can pay by card or bank transfer (ACH), rent can be set to collect automatically each
month, and every payment shows up in one place for easy reconciliation. [CONFIRM: ACH + recurring on your Kadima plan]

I put the details on a one-page flyer: {{flyer_url}}

Are you the right person to ask about how {{company}} takes rent payments today? If it's
someone else, point me to them and I'll leave you alone.

{{sender_name}}
{{sender_title}} | {{sender_phone}}
{{sender_company}}, {{sender_postal_address}}

If you'd rather not hear from me, reply "no thanks" or click here: {{unsubscribe_url}}
```

---

## Email 2: Day 4 (reply to the same thread)

**Subject:** `Re: ` + the original subject, so it threads.

```
Hi {{first_name_or_"there"}},

Following up in case my first note got buried. The short version: tenants pay rent online
by card or ACH, you get fewer late payments to chase, and there's no software for tenants to install.

Flyer again: {{flyer_url}}

Would a 10-minute call this week be useful? Happy to look at how you collect rent now
and tell you honestly whether it's worth changing.

{{sender_name}}

Unsubscribe: {{unsubscribe_url}}
```

---

## Email 3: Day 9, the break-up (same thread)

```
Hi {{first_name_or_"there"}},

I'll stop here so I don't clutter your inbox. If online rent collection ever becomes a priority
for {{company}}, the flyer is here: {{flyer_url}}, and you can reach me at {{sender_phone}}.

Thanks for your time,
{{sender_name}}

Unsubscribe: {{unsubscribe_url}}
```

---

## Reply-handling snippets (you send these by hand)

**"How much does it cost?"**
```
Pricing depends on your volume, average rent amount and mix of card vs. ACH, so I don't want to
quote a generic number. If you can share roughly how many units you manage and your monthly rent
volume, I'll put together a real quote. [Add your actual quoting process]
```

**"We already use [AppFolio / Buildium / Yardi / etc.]"**
```
Understood. Many of our clients do too. The question is whether your current setup gives you
the payment options and rates you want. Happy to compare, with no obligation. [CONFIRM: integrations
with that software before saying anything specific]
```

**"Not interested"**: mark `Unsubscribed` in the sheet, reply "Understood, I won't contact you again," and stop.

---

## Claims to avoid unless Kadima approves them in writing
- Specific rates, "lowest fees", or savings percentages
- "No fees to tenants". Surcharge and convenience-fee rules differ by state and card brand.
- Next-day or same-day funding guarantees
- Any statement that Kadima integrates with a named PM software product
