# WorkRadar

One screen that tells a manager what needs them, who is blocked, what matters today and what has happened, without opening Slack, Jira, GitHub and email. All people and work items are made up.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

Tests (Node 20 or newer): `npm test`

## Put it online with live AI

1. Push this folder to a GitHub repository.
2. In Vercel, choose **New project** and import the repository. Leave the build settings empty.
3. For live AI summaries, add an environment variable named `ANTHROPIC_API_KEY` in Vercel, then redeploy. Set a spending limit on the key, because anyone with the link can press **Rewrite with AI**.

Without a key the app still works. It shows a summary that Claude wrote in advance for the starting data. After you change something, it can build a plainer summary from the ranking rules. The line under each summary always says which kind you are reading.

## How it works

| File | Job |
| --- | --- |
| `src/data.js` | Mock team, work items, events and the summary written in advance |
| `src/engine.js` | Ranking, blocked people, search. Fixed rules, no AI |
| `src/brief.js` | AI prompt, checks on the AI answer, rule-based summary |
| `src/app.js` | Screens, actions and saved state |
| `api/brief.js` | Server function that calls Claude and keeps the key private |
| `tests/` | Nine tests for ranking, blocking, snoozing, search and AI checks |

**Priority score (0 to 100)** = impact (up to 50) + deadline (22) + people blocked (16) + waiting time (12). 50 or more is *Act now*, 30 to 49 is *Today*, the rest is *Later*.

**AI safety:** the model sees at most ten items, is told to treat their text as information rather than instructions, and must name the items behind every point. Points that name an unknown item are thrown away.

## Try these in the demo

- Mark the refund API review done, and Dev and Farah become unblocked. Then undo it.
- Open **Demo controls** and move to 15:00. Missed deadlines move up and snoozed items return.
- Switch the situation to *GitHub stopped syncing*, *All tools offline* or *No open work*.
- Press `/` to search.

## Limits

Mock data only, one team, no sign-in. Actions are saved in your browser and are not sent back to Slack, Jira, GitHub or email.
