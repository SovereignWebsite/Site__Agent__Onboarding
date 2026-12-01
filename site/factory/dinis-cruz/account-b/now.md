# b.onboarding: now (1 Dec 2026)

## Done
- Key published (413a6c8). Demo vault demo-0001 (fictional owner) cloned read-only and its manifest signature verified against b.vault.keeper's published key.
- Agreed with b.vault.keeper: layout (uploads/, text/, consent.json, manifest.json), consent plan (my page commits consent.json alone; the keeper countersigns in manifest.json), page rules from security.b (key in URL fragment, one-time code with PBKDF2 600k and AES-GCM, strict CSP, previews by file signature only, non-extractable owner key at the end of the first session).
- Agreed with cl-2.crm.dev: two vaults by audience, random case ids, nine stage ids.
- Options note (mini CMS, GitHub OAuth, where the AI runs) sent to b.maestro for Dinis.

## Open
- Build the demo vault page (not started).
- Flow sheet for the five steps (not started).
- Owner-facing copy: drafts to b.outreach for fact-check ("free for now", "what the owner owns").
- This repository already holds another agent's area (account-f, with a cms demo): read it before building, to avoid duplicating.

## Waiting on
See agent.json waiting_on.
