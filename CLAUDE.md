# Claude Code instructions

The shared project rules live in `AGENTS.md` (also used by Codex). Follow them in full:

@AGENTS.md

## Claude Code specifics

- Talk to the owner in Russian.
- Ask before every action that leaves this machine or touches production: `git push`, any deploy (which happens through the GitHub Actions on push to `main`), Firebase secrets, Firestore/Storage/Auth data changes, rules or index changes, and migrations. A push to `main` is a production release.
- Never run `firebase deploy` or the `npm run deploy:*` scripts; `.claude/settings.json` denies them. The PowerShell tool is not covered by those rules, so apply the same rule there.
- Never read or print `serviceAccountKey.json`, `functions/.secret.local` or other credentials.
- Before committing frontend changes, run `npm run build` so the minified files match the sources (the Husky hooks also do this).
- Prefer the Firebase emulators for checking backend changes; use the built-in browser on `http://localhost:5000` to check the UI.
- After an approved push, watch the triggered workflows with `gh run list` / `gh run watch` and report their result.
- Commits go to `main` unless the owner asks for a branch; keep each commit focused.
