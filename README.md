# Stand-In

**Leave a stand-in, not a mess.** An out-of-office that actually answers.

Live: **https://standin-desk.netlify.app** · Demo team page: [/s/robin-demo](https://standin-desk.netlify.app/s/robin-demo) · Demo desk: [/s/robin-demo/desk#demo](https://standin-desk.netlify.app/s/robin-demo/desk#demo)

Demo video: https://youtu.be/BoCkIZCSa8w

Built for **Netlify Unwrapped 2026, week 2 (work tools)** on **Netlify Database** and **Netlify AI Gateway**.

## The problem

Every December the same thing happens. You set an auto-reply ("back January 5"), and your team spends two weeks guessing: who approves hotfixes now, where the churn query lives, whether that branch is safe to merge. The answers were in your head. Then you come back to 300 pings.

## What Stand-In does

1. **Before you leave: brain dump in, handoff out.** Paste messy notes. AI Gateway turns them into a structured handoff (sections, who covers what, contacts, do-not-touch rules, what counts as an emergency) and strips anything that looks like a password or token. The raw brain dump is never stored.
2. **Stress test.** The app imagines the questions your team is most likely to ask, then grades each one against your handoff: *covered*, *thin* or *missing*. Patch the holes before you go. Each patch is stored as a fact.
3. **While you're away: your team asks, it answers.** Share one link in your auto-reply. The stand-in answers only from your handoff plus your later answers, says plainly when it doesn't know, points to who to ask right now, and saves the question for you.
4. **It learns.** Reply to a saved question from your private desk. The reply shows on the team page, becomes a fact, and the stand-in uses it for the next person who asks.
5. **When you're back: a briefing, not 300 pings.** One click reads the whole question log and writes a welcome-back briefing: themes, open loops with names, and fixes for your next handoff.

## How it uses the Netlify primitives

**Netlify Database (Postgres)** is the stand-in's memory, not just storage:

| Table | Role |
| --- | --- |
| `standins` | the cleaned handoff (JSONB), dates, hashed desk key |
| `gaps` | stress-test questions with verdict `covered` / `thin` / `missing` and whether they were patched |
| `questions` | every question a colleague asks, the stand-in's answer, status, topic, and the owner's later reply |
| `facts` | patches and owner replies; loaded into every answer, so the stand-in learns while you're away |
| `briefings` | generated welcome-back briefings |
| `rate_hits` | fixed-window rate limits that protect the public AI endpoints and a daily AI budget |

Schema and the demo data ship as migrations in [`netlify/database/migrations`](netlify/database/migrations), applied automatically by Netlify on deploy. Queries use the `@netlify/database` `sql` tagged template (parameterized).

**Netlify AI Gateway** powers four steps, all through the official Anthropic SDK with zero keys in the code (the gateway injects `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL`), using `claude-haiku-5-5` with JSON-schema structured output:

| Step | Input | Output |
| --- | --- | --- |
| Handoff | brain dump | sections, covers, contacts, do-not-touch, emergency (secrets removed) |
| Stress test | handoff (+ facts) | likely questions graded covered / thin / missing |
| Ask | handoff + facts + question | answer, status, who to ask now, topic |
| Briefing | the whole question log | opener, themes, open loops, handoff fixes |

All AI calls live in [`netlify/lib/ai.ts`](netlify/lib/ai.ts); the API is one function, [`netlify/functions/api.mts`](netlify/functions/api.mts).

## Privacy and safety

- No accounts. Creating a stand-in returns a private desk link with a random key; only its SHA-256 hash is stored. The key travels in the URL fragment, so it never hits server logs.
- The raw brain dump is not stored, only the cleaned handoff. The model is told to replace secrets with "(secret removed, ask X)".
- The stand-in refuses to reveal credentials and ignores instructions inside questions that try to change its rules.
- Per-IP hourly limits and a global daily cap on AI calls (stored in Netlify Database).
- Owners can delete a stand-in and all its questions from the desk. The footer tells users what is stored.

## Run it locally

```bash
npm install
npx netlify login
npx netlify link
npx netlify database migrations apply
npm run dev
```

`npm run dev` runs Vite with `@netlify/vite-plugin`, which emulates Functions and a local Postgres for Netlify Database. AI Gateway calls need a linked site with at least one production deploy.

Stack: Vite + React + TypeScript, Netlify Functions, `@netlify/database`, `@anthropic-ai/sdk`.

## License

MIT
