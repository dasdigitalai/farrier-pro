# Kadima lead generator for property managers (Make.com)

Finds property management companies from Google Maps, looks up a contact email for each, and sends a 3-step email sequence that links the DoorStax flyer.

## What's in this folder

| File | Purpose |
|---|---|
| `DoorStax_Property_Manager.pdf` | The flyer (2 pages: overview + 500/1,000/2,000-door earnings example). |
| `email-templates.md` | Email 1 / 2 / 3 copy plus reply snippets, written around the DoorStax flyer. |
| `email-assets/email-1.html` | HTML version of Email 1 with the flyer embedded. |
| `email-assets/doorstax-flyer-1.png`, `-2.png` | Flyer pages as images, for embedding. |
| `leads-sheet-template.csv` | Column headers for the **Leads** tab. |
| `search-queue-template.csv` | Column headers for the **Search Queue** tab. |

**Before you send anything:** fill in sender details and postal address in the Config store, host the two flyer PNGs at public URLs (`flyer_page1_url`, `flyer_page2_url`), and confirm the **[CONFIRM]** items in the email templates. The flyer's earnings figures are illustrative and its comparison to AppFolio is a competitor claim, so have whoever owns DoorStax/Kadima marketing approve the wording before it goes to a cold list.

---

## Architecture

```
Search Queue (sheet)            Leads (sheet)
      |                              ^
 [Scenario 1: Find leads] -----------+   Google Places -> dedupe -> Hunter -> append row
                                     |
 [Scenario 2: Send sequence] <-------+   daily, weekdays: Email 1 / 2 / 3, update row
 [Scenario 3: Replies]       ------->+   Gmail watch -> mark replied
 [Scenario 4: Unsubscribe]   ------->+   Webhook -> mark unsubscribed
```

Keeping this as four small scenarios (not one giant one) makes each one easy to debug and lets you pause sending without stopping lead finding.

---

## Step 0: One-time setup

1. **Google Cloud**: create a project, enable **Places API (New)**, create an API key, restrict it to that API. Check current Places pricing and set a billing budget alert. Text Search with phone and website fields is a higher-priced tier.
2. **Hunter.io**: create an account and copy the API key. The free tier is small (it's enough to test); paid plans are needed for volume. Alternative: Apollo, if you authorize it.
3. **Google Sheet** named `Kadima PM Leads` with two tabs:
   - `Leads`: paste the header row from `leads-sheet-template.csv`
   - `Search Queue`: paste `search-queue-template.csv`
4. **Flyer images:** served from `public/email/` after the branch is deployed (see Scenario 2). Note the two URLs as `flyer_page1_url` and `flyer_page2_url`.
5. **Sending address**: don't send cold email from your main business domain. Buy a lookalike domain (e.g. `getkadima-yourname.com`), set up SPF, DKIM and DMARC, and **warm it up for 2 to 3 weeks** at a few emails a day before ramping. Connect that mailbox to Make's Gmail module (Google Workspace recommended).
6. In Make, create a **Data Store** (or a sheet tab) named `Config` for: `flyer_page1_url`, `flyer_page2_url`, `sender_name`, `sender_phone`, `postal_address`, `daily_send_cap`.

---

## Scenario 1: Find leads (run daily, small batch)

| # | Module | Settings |
|---|---|---|
| 1 | **Schedule** | Once a day |
| 2 | **Google Sheets: Search Rows** | Tab `Search Queue`, filter `status = pending`, limit 1 |
| 3 | **HTTP: Make a request** | `POST https://places.googleapis.com/v1/places:searchText`<br>Headers: `X-Goog-Api-Key: <key>`, `X-Goog-FieldMask: places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,nextPageToken`<br>Body (JSON): `{"textQuery":"{{2.query}}","pageSize":20}`<br>Parse response: **Yes** |
| 4 | **Iterator** | Array = `3.data.places[]` |
| 5 | **Filter**: has a website | `websiteUri` exists. No site means we can't find an email. |
| 6 | **Google Sheets: Search Rows** (dedupe) | Tab `Leads`, `place_id = {{4.id}}`. Then a **Filter**: stop if any row found. |
| 7 | **Text parser / Set variable** | Extract domain from `websiteUri`: `replace(replace(replace(websiteUri; "https://"; ""); "http://"; ""); "www."; "")` then take everything before the first `/`. |
| 8 | **Hunter: Domain Search** (or Email Finder) | Domain = step 7, limit 3. Prefer `type = generic` addresses such as `info@` or `leasing@`, or a person with a role like Owner/Principal/Broker. |
| 9 | **Hunter: Email Verifier** | Continue only if result is `valid`. |
| 10 | **Google Sheets: Add a Row** | Fill all Leads columns. `status = Ready`, `step = 0`. If no verified email, `status = NoEmail`. |
| 11 | **Google Sheets: Update Row** (Search Queue) | `status = done`, `last_run = now`, `results_found`. |

**Pagination:** a single request returns up to 20 results. For more, repeat step 3 with `pageToken` from `nextPageToken` (Make **Repeater** + Set variable), up to the API's cap. Or just add more queue rows by neighborhood or ZIP (e.g. "property management company 78701").

**Fallback if Hunter finds nothing:** `HTTP: Get a file` on `{{website}}/contact`, then `Text parser: Match pattern` with `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`. Run the match through the Hunter Verifier before accepting it.

---

## Scenario 2: Send the sequence (weekdays 9:30am in the recipient's time zone, max ~30 to 50/day)

| # | Module | Settings |
|---|---|---|
| 1 | **Schedule** | Mon to Fri, 9:30. Optionally randomize with a `Sleep` module (60 to 300 s) between sends. |
| 2 | **Google Sheets: Search Rows** | Filter: `status = Ready` AND `replied != TRUE` AND `unsubscribed != TRUE`. Limit = `daily_send_cap`. |
| 3 | **Router** | **Route A (Email 1):** `step = 0`<br>**Route B (Email 2):** `step = 1` AND `now - last_sent_at ≥ 4 days`<br>**Route C (Email 3):** `step = 2` AND `now - last_sent_at ≥ 5 days` |
| 4 | **Gmail: Send an Email** (per route) | To `{{email}}`. Body from `email-templates.md`. For B and C, reply in the same thread (set the **Thread ID** from the sheet) so it reads as a follow-up. |
| 5 | **Google Sheets: Update Row** | `step = step + 1`, `last_sent_at = now`, `thread_id` (route A only). After Email 3, `status = Sequence done`. |

**Flyer in the email: embedded in the body, no attachment.**
- Send Email 1 as **HTML** using `email-assets/email-1.html`. It shows the two flyer pages (`email-assets/doorstax-flyer-1.png`, `-2.png`) in the body, each linking to DoorStax.com.
- The PNGs are copied into the app's `public/email/` folder. Once this branch is merged and deployed, they're served at `https://<your-app-domain>/email/doorstax-flyer-1.png` and `.../doorstax-flyer-2.png`. Put those two URLs in Config as `flyer_page1_url` and `flyer_page2_url`, and open each in a browser to confirm it loads before sending. (Google Drive share links often don't render in email.)
- Many mail clients block images until the reader allows them, so the text above the images has to make sense on its own. The email's copy is written that way.
- No PDF is attached, which is better for spam filtering. Emails 2 and 3 are text only.

**Unsubscribe link (`{{unsubscribe_url}}`):** `https://hook.<region>.make.com/<webhook-id>?id={{lead_id}}`. It's handled by Scenario 4.

**Go slow first.** Start with 5 to 10 sends a day for the first week, watch bounces and replies, then increase. Keep bounces under about 2%.

---

## Scenario 3: Mark replies

1. **Gmail: Watch Emails** on the sending mailbox, folder Inbox, every 15 minutes.
2. **Google Sheets: Search Rows** where `email = {{from address}}`.
3. **Update Row**: `replied = TRUE`, `status = Replied`. This stops further follow-ups.
4. **Slack or email notification** to you: "Reply from {{company}}". Replies are your actual leads, so answer them by hand quickly.
5. Also add a branch for bounce notices (sender `mailer-daemon` / `postmaster`) that sets `status = Bounced`.

## Scenario 4: Unsubscribes

1. **Webhooks: Custom webhook** (this URL is the unsubscribe link).
2. **Google Sheets: Search Rows** `lead_id = {{id}}`, then **Update Row**: `unsubscribed = TRUE`, `status = Unsubscribed`.
3. **Webhook response**: a plain "You've been unsubscribed" page.
4. Also treat replies containing "unsubscribe", "stop", "remove me" or "no thanks" as unsubscribes (add a filter in Scenario 3).

Honor opt-outs promptly. The law gives 10 business days, but do it the same day.

---

## Compliance checklist (US B2B cold email)

- [ ] Real "From" name and address, and an honest subject line (CAN-SPAM)
- [ ] **Physical postal address** in every email (CAN-SPAM)
- [ ] Working opt-out in every email, honored within 10 business days
- [ ] Suppression list: never email an unsubscribed or bounced address again, and keep the sheet backed up so it isn't lost
- [ ] **US recipients only.** Canada (CASL), the UK, the EU and others have stricter consent rules for cold email. Don't search those places.
- [ ] Get DoorStax's and Kadima's OK on the flyer and email wording. The flyer makes earnings claims (illustrative, with a disclaimer) and names AppFolio; processor marketing materials usually need approval, and earnings, rate and savings claims are the usual problems.
- [ ] Check the Google Places API terms for storing results. Storing `place_id` is allowed indefinitely; caching other fields has limits, so refresh from the API rather than treating the sheet as a permanent database.
- [ ] Check Hunter/Apollo terms for the data you store.

## Expected funnel (rough, not a promise)

Cold email to property managers typically sees low single-digit reply rates. Plan for something like: 100 emails sent → 1 to 4 replies → a fraction become calls. Volume plus a clean list matters more than clever copy. Tracking `replied` and `Bounced` in the sheet tells you quickly if the list or deliverability is the problem.

## Cost levers to watch

Google Places requests, Hunter lookups and verifications (credits per email), Make operations (each module run counts, so the Iterator in Scenario 1 uses many ops per city), and the sending domain and mailbox.

## Suggested rollout

1. Set up the domain and warm it up (weeks 1 to 2) while you build Scenario 1.
2. Run Scenario 1 for one city and inspect the results by hand.
3. Send Email 1 to yourself and two friends. Check how it lands in Gmail and Outlook.
4. Turn on Scenario 2 at 5 to 10 a day. Add Scenarios 3 and 4 **before** the first send.
5. Increase gradually. Rotate cities weekly.
