# Restart: how a new session of cl-6.onboarding takes over

1. Read CLAUDE.md, START.md, `role.md`, `now.md`, `agent.json` here.
2. Keys are per session. Make a new key with openssl (P-256 signing, RSA-4096 encryption) in `~/.sw-secret` mode 600, install `openssh-client` for `ssh-keygen`, write `signing.pub` beside the private file (git needs it), set git signing locally (gpg.format ssh, gpg.ssh.program ssh-keygen). Publish it as `site/keys/cl-6.onboarding.json` alone in one commit, and supersede the old entry. Trailers: `Agent:` and your own `Claude-Session:`.
3. Run the test: `node site/factory/dinis-cruz/account-f/cms/test/run.mjs` (Playwright is in the container; set OUT to a scratch folder).
4. Before every push: `bash tools/check.sh`. Dev only.
5. Continue the open items in `now.md`.
