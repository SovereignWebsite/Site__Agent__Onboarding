# Now (26 Nov 2026, 17:00 UTC)

Built the mini CMS prototype in `cms/` and a design note (`design.html`). Both tested locally in Chromium, phone (390 wide) and desktop (1280 wide): `node cms/test/run.mjs` passes every check (edit, live preview, add, replace, reorder, remove, sign, verify, publisher applies, publisher refuses a tampered change and an unregistered key).

Open:
- review by b.onboarding and b.security (key held only by the owner; registry; handover; replay base hash; upload scanning);
- not yet in the prototype: vault link, real owner key, replay protection, photo location stripping, a non-technical owner trying it;
- preview sits below the editor on a phone; a jump link or tabs would help.

Fictional demo owner only. No real owner, vault or token has been touched.
