# skills

The agent skills I use every day. Several rely on [T3 Code](https://t3.codes)
features, like launching threads and watching PRs, and a few assume a Notion
workspace.

## Install

Install every skill globally:

```sh
npx skills add cameronmolen/skills -g --skill '*'
```

Or one at a time:

```sh
npx skills add cameronmolen/skills --skill create-pr
```

## Skills

| Skill | Say | What it does |
|---|---|---|
| `audit-change` | "audit this diff" | Runs one agent over a change through eight review lenses (criteria, completeness, security, performance, compatibility, tests, standards, maintainability), and returns the findings that hold up against the code. |
| `create-pr` | "open a PR" | Reviews the current changes the way reviewers' agents will, fixes what it finds, and debates you on the judgment calls, then opens a PR with a log of those decisions, publishes its full Terraform plan as a PR artifact, links its Notion ticket, and babysits it through CI and review until it merges. |
| `create-project-tasks` | `/create-project-tasks` | Grills you on a Notion project's design, then creates its tasks with acceptance criteria, Figma links, code locations, and a dependency graph. |
| `create-ticket` | "create a ticket" | Asks for the details only you know, then files one ticket in a Notion tasks database. |
| `drive-browser` | `/drive-browser` | Loads the agent guide that ships with your `ardia` CLI, then does the task in your own Ardia browser with your tabs and logins. |
| `html-communication` | "write this up in HTML" | Writes a report, dashboard, plan, spec, or diagram as one HTML page, and uploads it for sharing. |
| `html-prototype` | "prototype this" | Copies the real product page from its code into one clickable HTML file, highlights the change, and puts every state one click away. |
| `html-upload` | "share this HTML" | Publishes an HTML file as a Claude artifact (or to postplan.dev when artifacts are unavailable), revises an existing link, or reads one back. |
| `launch-video` | `/launch-video` | Turns a feature or release into a 10–30 second launch video, built from frozen pages or screen recordings of the real product, with camera moves, captions, and an outro card. |
| `leaving-pr-comments` | (automatic) | Formats comments that an agent posts on your behalf. |
| `orchestrate-project` | `/orchestrate-project` | Runs a Notion project as one stacked PR chain, with one worker thread per ticket and GitHub updates polled through `gh` after you approve the plan. |
| `pr-brief` | "review this PR" | Audits someone else's PR with `audit-change`, requests changes on clear problems, then briefs you on risk and blast radius with a recommended verdict and posts the review you pick. |
| `watch-review-requests` | `/watch-review-requests` | Watches GitHub for PRs that request your review, and launches a T3 Code thread that briefs each one. |
| `writing-for-agents` | (automatic) | Style guide for anything an agent reads: skills, `AGENTS.md`, and `CLAUDE.md`. |

Some skills call others. Install the ones they need too:

- `create-pr` uses `audit-change`, `create-ticket`, and `leaving-pr-comments`.
- `html-communication` and `html-prototype` use `html-upload`.
- `orchestrate-project` uses `create-pr`, and runs tickets that `create-project-tasks` writes.
- `pr-brief` uses `audit-change` and `leaving-pr-comments`.
- `watch-review-requests` uses `pr-brief`.

## Requirements

- An authenticated [GitHub CLI](https://cli.github.com) (`gh`) for the PR skills.
- A Notion MCP server for `create-pr`, `create-ticket`, `create-project-tasks`,
  and `orchestrate-project`. `create-project-tasks` also reads Figma designs
  through the Figma MCP server when it is connected.
- [T3 Code](https://t3.codes) for `watch-review-requests` and
  `orchestrate-project`, which launch threads, and for `create-pr`, which
  debates with you and watches its PR through T3 Code's tools. `audit-change`
  runs its audit on GPT Sol/Astra through T3 Code's Codex provider, and on a
  Sonnet subagent when that's unavailable.
- Claude Code's Artifact tool for `html-upload` to publish Claude artifacts.
  Without it, `html-upload` falls back to postplan.dev.
- `python3` for `watch-review-requests` and `html-communication`, and Node.js
  for `orchestrate-project` and the postplan.dev fallback in `html-upload`.
- GitHub's "Pull Request Artifacts" feature preview, turned on in your GitHub
  feature preview settings, to see the Terraform plan artifact that `create-pr`
  publishes.
- Node.js 20.11+, `ffmpeg`, `playwright-core`, and a Chromium or Google Chrome
  for `launch-video`. It uses the product's own `playwright-core` when present,
  else one installed once with
  `npm i --prefix ~/.cache/launch-video playwright-core`.
