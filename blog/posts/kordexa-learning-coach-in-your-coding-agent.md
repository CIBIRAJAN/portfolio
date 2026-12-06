Most people who teach themselves a new skill don't run out of resources. They run out of direction. They open a course, bookmark ten videos, and a week later can't say what they actually built. I made **Kordexa** to fix that for myself: a learning coach that lives inside the AI coding agent I already use, plans 30 days of work, emails me each morning and keeps a record of what I finished. This post covers the design decisions behind it and what I'd do differently.

:::glossary Words you'll see in this article
- **Coding agent**: an AI assistant that runs in your terminal or editor and can read files and run commands, such as Claude Code, Codex or Gemini CLI.
- **Skill / adapter**: a small instruction file that teaches a specific agent how to use a tool.
- **CLI**: a command-line program. Kordexa's is run with `npx kordexa`.
- **Fail soft**: when something goes wrong, fall back to a simpler result instead of crashing.
- **Evidence**: proof that a day's work was done, such as a commit link or a screenshot.
:::

## Why put the coach inside an agent?

I spend my working day in a terminal with a coding agent open. A separate learning app is one more tab to forget. If the coach lives where I already work, I can type `/kordexa` and the agent loads my plan, today's task and my progress, then helps me build the day's artifact right there.

That leads to the main design split:

- **The agent does the talking.** It asks onboarding questions, explains concepts and reviews my work.
- **A plain CLI does everything that must be exact.** It generates the plan, fetches links, sends emails and logs progress.

Language models are good at conversation and bad at doing the same thing identically every day. Anything that has to be repeatable goes in code.

## Step 1: Onboarding asks only what it needs

The agent asks for a name, email, target role, what I'm studying now, the first skill to focus on, my current stage, how many days to plan, and when and in which timezone to send the email. Everything is saved to `kordexa.config.json`, so the agent never has to ask twice.

## Step 2: A plan of at least 30 days

```js
const requestedDays = Math.max(30, Number.parseInt(profile.planDays, 10) || 30);
```

That one line is a deliberate rule. A 7-day plan feels achievable, but it's too short to produce anything worth showing. Every plan is split into phases:

| Days | Phase | Daily time box |
|---|---|---|
| 1–7 | Foundation | 35 min learn, 45 min build, 15 min review |
| 8–15 | Applied | 25 min learn, 70 min build, 15 min review |
| 16–24 | Portfolio | 25 min learn, 70 min build, 15 min review |
| 25–30 | Release and interview proof | 25 min learn, 70 min build, 15 min review |

The build time grows after the first week on purpose. Early on you need more explanation; later the work itself is the lesson. There are blueprints for four roles (agentic AI, full stack, cybersecurity and data science), and the skill you choose is moved to the front of the plan.

## Step 3: Real links, not just search queries

My first version emailed YouTube and GitHub *search* links. Nobody clicks "search results for X" at 8 am. Now the research step tries to resolve a concrete top video and the top-starred matching repository:

```js
const FETCH_TIMEOUT_MS = 7000;

async function fetchWithTimeout(url, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
```

Every resolver **fails soft**. If the network is down, a site changes its HTML or a request takes more than 7 seconds, it returns the search link instead. If a YouTube API key is set, the official API is used first. Setting `KORDEXA_OFFLINE=1` skips link resolution entirely, which also keeps the tests fast and repeatable.

## Step 4: An email with no dependencies

The package has **zero runtime dependencies**. Even the SMTP mailer uses only Node's built-in `net` and `tls` modules:

```js
// Port 465 = implicit TLS. Anything else (e.g. 587) starts plaintext and
// upgrades via STARTTLS. Both paths end fully encrypted before AUTH.
const implicitTls = smtp.port === 465;
```

Writing a mailer by hand sounds like over-engineering, but the reason is practical: `npx kordexa` must install in seconds on any machine, and every dependency is something that can break or be compromised. The password is only ever sent over an encrypted connection, whichever port you use.

`send-today --dry-run` prints the email without sending it. The agent always uses dry run first and asks before sending anything for real.

## Step 5: Emails that don't need a laptop open

An agent only runs while you have it open, so a daily email can't depend on it. The scheduled path is a GitHub Actions workflow that runs once a day (cron is in UTC, so 20:00 India time becomes `30 14 * * *`), with the SMTP settings stored as repository secrets.

The agent covers the gaps: whenever a session resumes, it checks which plan day is due and offers to send that day's email if it hasn't gone out.

## Step 6: Progress is evidence, not checkboxes

```bash
npx kordexa log-progress --day 4 --completed "RAG retriever with BM25" --evidence "https://github.com/..."
```

Each entry stores what was done, a link to proof and a confidence score. The next day is the first unfinished day, so skipping ahead doesn't hide a gap. "Momentum" looks at the last three entries:

| Last 3 entries | Momentum |
|---|---|
| Any blocker reported | blocked |
| Average confidence ≥ 4 | strong |
| Average confidence ≥ 3 | steady |
| Lower | needs support |

The agent reads this before it suggests anything. If I'm blocked, it helps with the blocker instead of pushing the next topic.

## Works in more than one agent

The same CLI is wrapped by small adapter files: a Claude Code skill, an `AGENTS.md` for Codex, a `GEMINI.md` for Gemini CLI, and a generic instruction file for anything else. If an agent can't register slash commands, typing "use Kordexa" triggers the same workflow.

## What I'd change

- **Measure, don't guess.** Momentum uses self-reported confidence. Linking it to real signals, such as commits on evidence links, would make it more honest.
- **Smaller first day.** Day 1 still asks for too much setup. It should end with something visible within 30 minutes.
- **Fewer links.** One video, one doc and one repo per day is enough. More choice means more time spent choosing.

:::faq
### Does Kordexa need an API key?
No. It works with no keys at all. A YouTube API key only makes video links more reliable, and email needs your own SMTP account or a Resend key.

### Can I use it without a coding agent?
Yes. Every feature is a normal command, such as `npx kordexa status` or `npx kordexa weekly-summary --week 2`. The agent just makes it conversational.

### What happens after 30 days?
`npx kordexa recommend-next` suggests the next skill based on your role and what you finished, and you start a new plan.
:::

## Conclusion

The idea that made Kordexa work was splitting the job in two: let the agent handle conversation, and let plain, tested code handle anything that has to be right every day. Add a hard 30-day minimum and evidence-based progress, and a chat assistant turns into a coach.

*Try it at [kordexa-learn.vercel.app](https://kordexa-learn.vercel.app), or read the [Kordexa case study](../projects/project-detail.html?id=kordexa).*
