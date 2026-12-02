# Email templates: property manager outreach (DoorStax flyer)

Placeholders in `{{double braces}}` map to columns in the Leads sheet or the Make Config store.
Every claim below comes from the DoorStax flyer (`DoorStax_Property_Manager.pdf`). The flyer's own disclaimer applies: earnings are illustrative estimates, not a quote or guarantee. Don't add numbers that aren't on the flyer.

**Email 1** is sent as HTML with the flyer pages embedded in the body and **no attachment**: use `email-assets/email-1.html` (the text below is its copy). **Emails 2 and 3** are short plain text and point to DoorStax.com.

---

## Email 1: Day 0

**Subject options** (rotate or pick one):
- `Rent collection that pays you back, {{company}}`
- `Quick question about how {{company}} collects rent`
- `Replacing AppFolio at {{company}}?`

**Body**

```
Hi {{first_name_or_"there"}},

I came across {{company}} while looking at property managers in {{city}}.

DoorStax is rent-collection and property management software that lets managers earn on the
payment volume they already create: rent settles to your own Kadima Payments merchant account,
books reconcile nightly, and owner statements and payouts come from the same ledger.
Pricing is $1 per door per month (no % of rent, no setup fees).

The flyer is below, including an example at 500 doors.
[flyer pages embedded here]

Are you the right person to ask about how {{company}} handles rent collection today?
If not, point me to the right person and I'll leave you alone.

{{sender_name}}
{{sender_title}} | {{sender_phone}}
{{sender_company}}, {{sender_postal_address}}

Don't want these? Reply "no thanks" or click: {{unsubscribe_url}}
```

---

## Email 2: Day 4 (same thread)

**Subject:** `Re: ` + original subject.

```
Hi {{first_name_or_"there"}},

Following up in case my note got buried. Short version: DoorStax collects rent by ACH and card,
reconciles nightly, handles owner payouts, and your merchant account earns on the volume you
already process. Your data comes over with a CSV import.

Flyer is in my first email, or see DoorStax.com.

Worth a 10-minute look at your numbers? I'll tell you honestly whether it makes sense for {{company}}.

{{sender_name}}

Unsubscribe: {{unsubscribe_url}}
```

---

## Email 3: Day 9, break-up (same thread)

```
Hi {{first_name_or_"there"}},

I'll stop here so I don't clutter your inbox. If changing how {{company}} collects rent ever
comes up, see DoorStax.com or reach me at {{sender_phone}}.

Thanks for your time,
{{sender_name}}

Unsubscribe: {{unsubscribe_url}}
```

---

## Reply snippets (send by hand)

**"How much does it cost?"**
```
Software is $1 per door per month ($100 minimum under 100 doors), no percentage of rent, no setup
fees. Card/ACH processing is priced separately on your own Kadima merchant account, so I'd want to
look at your portfolio before quoting that. Can you share roughly how many doors you manage?
```

**"We're on AppFolio / Buildium / Yardi"**
```
Understood. Many managers are. The flyer walks through the math for moving off AppFolio at 500 doors.
Happy to run your actual door count if you'd like. No obligation. [CONFIRM: what you can say about
migration from Buildium/Yardi/etc. before replying specifically. The flyer only mentions CSV import.]
```

**"Not interested"**: mark `Unsubscribed` in the sheet, reply "Understood, I won't contact you again," and stop.

---

## Claims to avoid
- Any earnings figure beyond the flyer's illustrative 500 / 1,000 / 2,000-door table, and never as a promise
- Processing rates or "lowest fees" (the flyer says processing is priced separately)
- Statements about AppFolio beyond what's on the flyer. It must stay factual and carry the flyer's "not affiliated with AppFolio" note.
- Integrations or migration support the flyer doesn't mention
