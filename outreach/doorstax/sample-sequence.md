# DoorStax: sample 3-email sequence

For review only. Sellbird writes each real email from the prospect's own site, and every draft waits for approval.
The prospect below is invented. Sellbird appends the postal address and opt-out line to each email.
Follows `.upstream/skills/email_frameworks.md`: lowercase 2 to 5 word subjects, one question, no links, no dashes.
Claims follow `skills/product_knowledge.md`: no guaranteed earnings, DoorStax is not the merchant of record.

## Email 1: the observation
Hook: tech-stack detection of the prospect's tenant portal. Ask: an earnings estimate, clearly an illustration.
Naming the incumbent only happens when Sellbird detected it, and the wording stays hedged ("looks like").

Subject: `lakeshore rent payments`
```
Dana, Lakeshore's tenant portal looks like it runs on AppFolio, so I'm curious who earns on the rent moving through it.

Want a quick estimate of what that volume could earn you? It's an illustration, not a promise.
```

## Email 2: the angle (reconciliation)
Subject: `owner statements`
```
Dana, month-end owner statements can mean matching rent payments to bank deposits by hand. DoorStax reconciles every payment against processor settlement each night, and owner statements come from the same ledger.

Is month-end already painless for you?
```

## Email 3: the breakup
Subject: `closing the loop`
```
Dana, I'll leave it here. If rent payments or month-end ever become a priority, just reply.
```

## To check before use
- The email 1 ask is an estimate. The offer in `sellbird.local.yaml` is the 14-day trial. Decide which leads email 1 and update the config and Sellbird's Your offer setting to match.
