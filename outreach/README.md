# Outreach: Sellbird for FarriTech and DoorStax

[Sellbird](https://github.com/ethanplusai/sellbird) is an open-source (AGPL-3.0) outbound agent: it finds
businesses, finds the person who decides, verifies their email, writes a short personal sequence, sends it from
your mailbox and handles replies. **Nothing sends until you approve it** (`require_approval: true` in both configs).

This folder holds only our configuration. Sellbird's own code is cloned by `setup.sh` into `.upstream/` and is
not committed here. There is one **workspace per product**, so their data, mailboxes and keys never mix:

| Workspace | Sells | To |
|---|---|---|
| `farritech/` | FarriTech app, $59.99/mo | US farriers and small farrier crews |
| `doorstax/` | DoorStax, $1/unit/mo ($100 min) | US property managers, ~100+ doors |

Each has `sellbird.local.yaml` (persona, product, ICP, offer, limits) and `skills/product_knowledge.md` +
`competitive_intel.md` (what the writer may and may not claim). Edit those files, not Sellbird's.

## Where it runs

GitHub holds the code and config. It does **not** run it: Sellbird is a long-running process with a SQLite
database, a signed-in Claude (or Codex) CLI and your mailbox login, which doesn't fit GitHub Actions. Run it on
your computer, or on a small Linux box (see Sellbird's `docs/docker.md`; reach the dashboard by SSH tunnel).
Secrets (`.env`, mailbox tokens) and `data/` are git-ignored and stay on that machine.

## Setup

```bash
cd outreach
./setup.sh          # needs Python 3.11+, git. SELLBIRD_REF=<tag> pins a Sellbird release.
claude login        # once: Sellbird thinks through your Claude plan, no API key
```

**Windows (Command Prompt or PowerShell):** use `setup.cmd` instead of `./setup.sh`, and `sb` instead of `./sb`,
for example `sb farritech status`. They need Python 3.11+ and git on your PATH, and no WSL. Everything below
works the same, with `sb` in place of `./sb`. The Windows scripts are untested on a real machine, so report any
error text.

Then, for each workspace (`farritech`, `doorstax`):

1. **Fill the TODOs** in `<ws>/sellbird.local.yaml`: your name and sending address, timezone, postal address
   (CAN-SPAM requires one), booking link, warmup start date.
2. **Add keys** in `<ws>/.env`: Gmail OAuth client, an address checker (Reoon has a free tier), and ideally
   `SERPER_API_KEY`. Without a checker, found addresses are never sent.
3. **Connect the mailbox:** `./sb <ws> gmail auth`. Use a *separate sending domain* with warmup, a different mailbox
   per product, and never your main domain.
4. **Signals:** `./sb <ws> signals --confirm free`.
5. **Find businesses:** `./sb <ws> discover --providers`, then `--estimate`, then run it. The free OpenStreetMap
   default is thin for farriers (mobile trade, no storefront); use Serper or DataForSEO, or bring your own list
   with `./sb <ws> import list.csv`.
6. **Confirm the offer** in the dashboard (Your company, Your offer). The `entry` offers in the configs are
   proposals: FarriTech's is the 30-day free trial, DoorStax's is the 14-day trial on their own portfolio.
7. **Start:** `./sb <ws> dashboard` (private link, approve drafts there), then `./sb <ws> run`.

`./sb <farritech|doorstax> <any sellbird command>` runs Sellbird against that workspace.

## Things to decide before the first send

- **DoorStax claims.** `skills/product_knowledge.md` bans guaranteeing earnings, saying DoorStax holds funds or is
  merchant of record, and quoting launch timelines. It follows doorstax.com; if the site changes, update the file.
- **Cold email law.** Both lists are US, so CAN-SPAM applies (postal address, working opt-out). Sellbird honours
  opt-outs and has a `do_not_contact` list: add existing customers and competitors.
- **Licence.** Sellbird is AGPL-3.0. Running it for yourself is fine; if you modify its code and let others use it
  over a network, you must publish those modifications. Keeping it as an untouched clone avoids the question.
