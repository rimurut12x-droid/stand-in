# Netlify Unwrapped submission: Stand-In

Submit at https://www.netlify.com/unwrapped/submit/ (sign in with the same Netlify account that owns the site).
Week 2 (Track 2) is open **Dec 8, 00:00 PT to Dec 14, 23:59 PT** (Dec 8 08:00 UTC to Dec 15 07:59 UTC).
After the deadline: no production deploys to this site until winners are announced (Dec 18).

| Field | Value |
| --- | --- |
| Name | (your name, as on the Netlify account) |
| Email | (your Netlify account email) |
| App name | Stand-In |
| One-line description | An out-of-office that actually answers: it turns your pre-holiday brain dump into a handoff, finds the holes before you leave, answers your team while you're away, and briefs you when you're back. |
| Live Netlify site URL | https://standin-desk.netlify.app |
| Netlify team | rimurut12x-droid |
| Track / week | Week 2 |
| Theme | Work tools |
| Netlify primitive | Netlify Database and Netlify AI Gateway (pick both if the form allows; otherwise Netlify Database) |
| How the app uses it | See the line below |
| Teammates | none (solo) |
| Code link (optional) | https://github.com/rimurut12x-droid/stand-in |
| Test credentials | Not needed. No login. Demo team page: https://standin-desk.netlify.app/s/robin-demo · demo desk: https://standin-desk.netlify.app/s/robin-demo/desk#demo |
| Demo video (if asked) | https://youtu.be/BoCkIZCSa8w |
| X handle (if asked) | @0xmaxzz |

## "How your app uses the primitive" (paste)

Netlify Database is the stand-in's memory: handoffs, stress-test gaps, every colleague question with its answer status, the owner's replies (stored as facts the stand-in reads on every answer, so it learns while you're away), welcome-back briefings and rate limits, all in Postgres with schema and demo data shipped as migrations. Netlify AI Gateway powers the four AI steps with no API keys in code: turning a brain dump into a structured handoff with secrets stripped, stress-testing it with likely team questions, answering colleagues strictly from the handoff plus learned facts, and writing the welcome-back briefing from the question log.

## Short version (if the field is one line)

Postgres (Netlify Database) stores handoffs, questions, gaps and learned answers; AI Gateway writes the handoff, stress-tests it, answers colleagues from it, and writes the welcome-back briefing.

## Social post (optional, #NetlifyUnwrapped)

Your out-of-office says "back Jan 5" and your team guesses for two weeks. Stand-In answers for you: brain dump in, handoff out, holes found before you leave, questions answered while you're away, a briefing when you're back. Built on Netlify Database + AI Gateway. https://standin-desk.netlify.app #NetlifyUnwrapped
