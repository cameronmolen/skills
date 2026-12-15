---
name: create-pr
description: Open a pull request and babysit it until it merges. Use when opening any PR or babysitting one.
argument-hint: [ENG-xxx]
allowed-tools: Agent, Bash, Read, Edit, MultiEdit, Glob, Grep, AskUserQuestion, ToolSearch, Skill, mcp__notion__notion-fetch, mcp__notion__notion-search, mcp__notion__notion-update-page, mcp__notion__notion-create-pages, mcp__notion__notion-get-self, mcp__notion__notion-query-data-sources, mcp__claude_ai_Notion__notion-fetch, mcp__claude_ai_Notion__notion-search, mcp__claude_ai_Notion__notion-update-page, mcp__claude_ai_Notion__notion-create-pages, mcp__claude_ai_Notion__notion-get-self, mcp__claude_ai_Notion__notion-query-data-sources, mcp__t3-code__link_pull_request, mcp__t3-code__t3_thread_update, mcp__t3-code__watch_pull_request, mcp__t3-code__unwatch_pull_request
---

Work the steps in order.

Arguments: `$ARGUMENTS` — an `ENG-xxx` task ID when one is given.

## 1. Determine the branch and base

- Read the current branch with `git branch --show-current`.
- On a feature branch (anything but `main`, `master`, `staging`), stay on it.
- On `main`/`master`/`staging`, read the changes with `git diff --stat` and `git diff --cached --stat`, then create and check out a kebab-case branch named for them (e.g. `add-user-endpoint`, `fix-search-pagination`).

Then pick the **base**, the branch the PR merges into. When the PR already exists, its `baseRefName` is the base. Otherwise take the first source that names one:

1. A base the user, the task prompt, or this thread states.
2. An open PR this branch is stacked on: after `git fetch origin`, list each open PR whose head commit this branch already contains:

   ```sh
   gh pr list --state open --json headRefName,headRefOid --jq '.[] | "\(.headRefOid) \(.headRefName)"' |
     while read -r oid ref; do [ "$ref" != "<branch>" ] && git merge-base --is-ancestor "$oid" HEAD 2>/dev/null && echo "$ref"; done
   ```

3. A target the repo's `AGENTS.md`, `CLAUDE.md`, or `CONTRIBUTING.md` documents for feature PRs, such as `test` or `staging`.
4. The default branch: `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`.

Two candidates from the same source go to the user. Every later `<base>` in this skill is this one.

Done when `git branch --show-current` reports a feature branch and you hold the base.

## 2. Review the change

Reviewers' agents audit each PR before a person reads it. Run the same audit now, so its findings get fixed or answered before a reviewer raises them.

`git add -A`, then save the change with `git diff --cached $(git merge-base HEAD origin/<base>) > "$TMPDIR/review-<branch>.diff"`.

A **small change** is under 50 changed lines of app code, meaning code that ships: tests, mocks, fixtures, factories, snapshots, and stories don't count. Read the counts from `git diff --cached --numstat <merge-base>`. PRs that small average under one review comment, so check the change yourself against every `CODING_STANDARDS.md` and agent doc (`AGENTS.md`, `CLAUDE.md`) at the root or above a changed file, and go to Act on findings.

Otherwise invoke the `audit-change` skill with the diff path, this checkout as the worktree, and the **acceptance criteria**: from the ticket when `$ARGUMENTS`, this thread, or the branch name already names one (fetch it), otherwise the request as this thread states it.

### Act on findings

Settle each finding:

- **Missing demo**: step 6's Demo section settles it.
- **Blocking**: fix it.
- **Clear win**: a note whose fix is right, inside this change's scope, and gives up nothing a reviewer would weigh. Fix it.
- **Contested**: every other finding. Applying it gives something up (complexity, scope, a behavior change, a guess about intent), or you doubt the finding itself, blocking ones included. Settle it under Contested findings (below).

Record the consumers the audit lists, and any deploy order they need, for the design decisions too. Run focused tests on each fix, then delete the diff file.

### Contested findings

Each contested finding ends with one **outcome** and a row in step 6's decisions log, so the reviewer finds every judgment call already settled:

- **Fixed**: apply it and run focused tests.
- **Accepted risk**: leave it, and name the risk being accepted.
- **Follow-up**: leave it, file a ticket with the `create-ticket` skill, and link it.
- **Won't fix**: the finding is wrong, or not worth it in this change. Say which.

You're **confident** in an outcome when evidence you can cite settles it: a `path:line`, a test, the ticket's acceptance criteria, a written rule, or a consumer the audit found, and the other side's strongest argument fails against that evidence. A call that rests on product intent, priorities, or taste is never confident, however sure you feel, and neither is one where the evidence cuts both ways.

- Confident: carry out the outcome and log its row as decided by `agent`. The user skims those rows and can reopen any of them; a reopened row goes through the debate and is rewritten with the new outcome.
- Otherwise: debate it.

### Debate

The user takes the reviewer's side of the argument, answering through AskUserQuestion. Its dialog can hide everything else on screen, so each question stands on its own.

1. Ask every finding up for debate with AskUserQuestion, one question per finding and up to four per call; ask the rest in further calls once each is answered. For each:
   - **Question**: what was flagged, at `path:line`, and what applying it would give up.
   - **Options**: your call first, labeled with its outcome and `(Recommended)`, its description your case for it. Then the strongest competing outcome, its description the strongest case for it, argued as its advocate would. Add a third outcome only when it is a real contender.
2. Settle each finding from the answer. A chosen option is the user's outcome. A typed answer is their argument: when it answers yours, take their outcome; otherwise rebut once in a follow-up AskUserQuestion that names the specific risk their answer leaves open, with their outcome and yours as the options. That answer is final.
3. Carry out the outcome and log its row as decided by `user`.

Done when every blocking and clear-win finding is fixed, every contested finding has an outcome and a decisions-log row, every debate has the user's final answer, and the tests covering each fix pass.

## 3. Commit

`git status --porcelain` for what is outstanding, `git add -A` to stage it, then commit with a message describing the change.

Done when `git status --porcelain` comes back empty.

## 4. Push

The remote branch can move without you: a teammate's push, or a restack force-pushed from another worktree. Sync with it before this push and every later one:

```sh
echo "old=$(git rev-parse -q --verify origin/<branch>)"; git fetch origin   # keep the old SHA
git rev-parse -q --verify origin/<branch> >/dev/null && git rev-list --left-right --count origin/<branch>...HEAD   # remote-only, then local-only
```

- No `origin/<branch>` yet (the second line prints nothing): this is the first push. Bring the branch onto the base first: when `git merge-base --is-ancestor origin/<base> HEAD` fails, `git rebase origin/<base>`, and a conflict goes to the user. Skip the rebase in an orchestrate-project stack, whose base is managed below. Then push.
- No remote-only commits: push.
- Remote-only commits: reconcile onto the remote first. When `git rev-list <old>..HEAD` is empty, every local commit is already pushed, so `git reset --hard origin/<branch>`. Otherwise `git rebase --onto origin/<branch> <old>` replays only the commits made here since the last sync. A conflict, or no old SHA, goes to the user.
- In an orchestrate-project stack (`refs/stack-base/<branch>` exists), also check that the layer below still holds your fork point: `git merge-base --is-ancestor refs/stack-base/<branch> <base ref>`, where `<base ref>` is `origin/<base>`, or the local `<base>` before it has ever been pushed. A failure means the layer below was rewritten: push nothing, tell the user, and wait for the orchestrator's restack message, which carries the exact commands.

The base branch may be checked out in another worktree. Read it by ref and leave its checkout to that worktree.

`git push -u origin HEAD`

Done when the push lands as a fast-forward of `origin/<branch>`.

## 5. Find or create the ticket

Every PR links a ticket in the Project Tasks data source (`collection://9bde6985-9747-4684-b969-c8ecec481b63`). Take the first source that names one:

- the `ENG-xxx` in `$ARGUMENTS`, or a ticket URL or `ENG-xxx` in this thread;
- the branch name or commit messages;
- the existing PR's `**Related Notion ticket:**` line, when the PR is already open.

None of those: search the data source with the Notion search tool (`data_source_url` set to the `collection://` URL), querying on the change's plain-language outcome and its key nouns. A **match** is an open ticket whose description asks for the work this diff does; `Done` and `Abandoned` tickets are closed work and never match.

- One clear match: use it.
- Several plausible matches: ask the user to pick one or create a new ticket.
- No match: invoke the `create-ticket` skill, passing a plain-language description of the change (the user-facing problem or outcome, why it matters, and any links from this thread), plus the `Team` of any ticket this thread, the stacked-on PR, or an earlier ticket in this session names. Then claim it.

To **claim** a ticket this step created, fill in the two fields `create-ticket` leaves blank, since it is the user's work in the current sprint:

1. **Assignee**: the connected Notion user, from `notion-get-self`, written as `["user://<user id>"]`.
2. **Sprint**: the active sprint for the ticket's `Team`. Query the Sprints data source (`collection://86133bd6-b63a-4993-9bfc-90f56c5a31c5`) with `notion-query-data-sources` in `rows` mode, filtering `Team` `enum_is` the ticket's Team, `Start Date` `date_is_on_or_before` relative `today`, and `End Date` `date_is_on_or_after` relative `today`. `Team` and the dates are the authority; sprint names are inconsistent. Write the row's full page URL as `["<sprint URL>"]`. When the query returns no row or several, ask the user which sprint to use, listing the candidates, or to leave it blank.

Write both in one `notion-update-page` call (`command: "update_properties"`), then fetch the ticket and confirm both read back. Leave `Status` alone; step 7 moves it.

Fetch the ticket and hold its URL, page ID, `ENG-xxx` ID, and title. Step 6 uses the ID in the PR title and the URL in the description; step 7 and BABYSITTING.md's On merge write back to the page ID.

Done when you hold the ticket's URL, page ID, and `ENG-xxx` ID, a ticket this step created reads back with you as `Assignee` and its `Sprint` set (or left blank by the user's choice), or the user has declined a ticket and the PR goes out with `N/A`.

## 6. Create the PR

### Title

The ticket's `ENG-xxx` prefix (dropped only when step 5 ended without a ticket), then a brief title-case summary of what the change does: `ENG-1000 Create Get User Endpoint`, `Fix Search Results Pagination`.

Write the summary in plain language describing the user-facing symptom or outcome, not the internal mechanism, class/method name, or implementation detail — a non-engineer skimming the PR list should understand what changed and why it matters. Save the technical specifics for the description body.

| Bad (internal/technical)                                                | Good (plain language)                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Derive `reconcile_facility_listings` Presence Set From Partner Response | Partner Sync Error Wrongly Removes Available Units                             |
| Extend `ListingVariations::Delete` with the Delete-audit Surface        | Update ListingVariation Delete Service to Record Delete History                |
| Refactor `OrgMembership` Query to Fix N+1                               | Host Dashboard Takes 10+ Seconds to Load for Organizations with Many Locations |

### Description

````md
<!-- Summary -->

## Demo

TODO: Add screenshots and/or videos for frontend-facing changes.

**Related Notion ticket:** <!-- Link to Notion ticket -->

<details>
<summary>Design decisions and acceptance criteria</summary>

<!-- Include full breakdown of architectural and design decisions and acceptance criteria here -->
</details>

<details>
<summary>Terraform plan</summary>

<!-- Root module path -->

```text
<!-- terraform plan output -->
```
</details>
````

#### Summary

When writing the summary, pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

  ```text
  on(save)
    if content is unchanged
      return cached result
    write new content
    return fresh result
  ```

- Show runtime control flow as a call tree:

  ```text
  submitForm
    createSession
      persistPrompt
      launchAgent
    navigateToSession
  ```

- Show UI structure as a component tree, including state and module boundaries that matter:

  ```tsx
  <SessionPage>(apps / example / src / routes / session.tsx);
  useSessionEvents() < SessionToolbar > <RunSkillButton>(packages / ui);
  ```

- Show file responsibility or a broad refactor as a shallow file tree:

  ```text
  src/
  ├── commands/       # parses user actions
  ├── sessions/       # owns session state
  └── transport/      # sends API requests
  ```

- Show component interaction, control flow, or data flow with Mermaid:

  ```mermaid
  sequenceDiagram
      participant User
      participant UI
      participant Daemon
      User->>UI: choose command
      UI->>Daemon: send expanded prompt
      Daemon-->>UI: stream result
  ```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
<SessionPage>
  useSessionEvents()
  <SessionToolbar>
+    <RunSkillButton />
  <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
src/
├── commands/
+│   └── show-me.ts       # expands the slash command
├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
submitForm
  createSession
    persistPrompt
+    expandSkillMention
    launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1)
  return `use the ${skillName} skill`
}
```

##### Guidance

- Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.
- You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgment and don't overwhelm the user.

#### Other Description Sections

- `## Demo` belongs to frontend-facing changes only; backend, infra, docs, and test-only PRs drop the section. Screenshots and videos you recorded while verifying the change become the demo: replace the TODO line with one `![<what it shows>](<path>)` per file, each path also passed to `--attach` (see Command). With nothing recorded, leave the TODO line in place for the author's screenshots.

  A change to a screen that already exists shows it **before and after**. Shoot the before from the base, in a worktree at `origin/<base>` run the same way or an environment that runs the base, such as staging, at the same URL, data, page state, and window size as the after shot. Put each pair in a table:

  ```md
  | Before | After |
  | --- | --- |
  | ![<screen> before](<path>) | ![<screen> after](<path>) |
  ```
- `**Related Notion ticket:**` takes step 5's ticket URL, or `N/A` when step 5 ended without one.
- The collapsible section carries the design decisions reviewers need (product, architecture, data model, API, UI, testing, migration, compatibility) and the acceptance criteria that shaped the work — this is where the technical specifics belong. It also carries everything step 2 recorded: the consumers, the deploy order, and the **decisions log**, a `#### Decisions` table with one row per contested finding. Trivial PRs — copy changes, one-line fixes, dependency bumps, mechanical cleanup — drop the section when step 2 recorded nothing.

  ```md
  #### Decisions

  | Finding | Outcome | Decided by | Why |
  |---|---|---|---|
  | Retry on 429 has no cap (`client.rb:42`) | Accepted risk | user | Partner caps us at 10 rps; the worst case is a slow job, not an outage |
  | N+1 in `HostsController#index` | Follow-up: [ENG-1234](<ticket URL>) | user | The fix touches serializers outside this PR |
  | `PriceFormatter` has no direct spec (`price_formatter.rb:12`) | Won't fix | agent | `listing_spec.rb:40` covers every branch through its only caller |
  ```

  Once the PR is open, change the log by rewriting the body: `gh pr view <PR> --json body --jq .body > "$TMPDIR/body-<branch>.md"`, edit the table there (adding the heading and table when the PR has none), then `gh pr edit <PR> --body-file "$TMPDIR/body-<branch>.md"`.
- The `Terraform plan` section belongs to PRs that change Terraform (`.tf`, `.tfvars`, `.terraform.lock.hcl`) only; every other PR drops it. Run the plan the way the repo does — a Makefile target, script, or README instructions — falling back to `terraform init -lockfile=readonly` then `terraform plan -no-color -lock=false` in each root module the diff affects, including root modules that call a changed module. Paste from `Terraform will perform the following actions` through the `Plan:` line (or the `No changes.` line), one path line and fenced block per root module. When the plans together run past 60,000 characters (GitHub caps a PR body at 65,536), cut each to its `# <resource> will be ...` lines and its `Plan:` line, and end the section with `Full plan: Terraform Plan artifact.` Redact any secret that shows in plain text. The uncut plans also go in the `Terraform Plan` artifact (below). When the plan can't run (missing credentials, init fails), put `TODO: Add terraform plan output.` in the section and tell the user why.

### Command

```
gh pr create --base <base> --title "<title>" --body "<description>" --attach <path> --attach <path>
```

Always pass step 1's `--base`; without it gh targets the default branch.

One `--attach` per demo file; drop the flag when there are none. gh uploads each file and rewrites the body reference with the matching path to point at the uploaded asset. When some uploads fail, gh still creates the PR, prints its URL, and exits non-zero: take the URL, report the files that failed, and carry on.

When the PR already exists, `gh pr view --json url,state,number,headRefName,baseRefName` names the target instead; attach demo files recorded since with `gh pr edit <PR> --attach <path>`, which appends them to the existing body.

Link the PR to this thread with `link_pull_request` as soon as you hold its URL, so T3 Code shows its status beside the thread. Then, unless this thread's title already contains the ticket's `ENG-xxx` ID, rename the thread to the PR's exact title, so the thread list reads the same as the PR list:

```
t3_thread_update({action: "rename", title: "<PR title>"})
```

### Terraform Plan artifact

When the PR changes Terraform, also publish the full plans as the PR artifact `Terraform Plan`, shown on the PR's Artifacts tab. Reviewers see the tab only after turning on GitHub's "Pull Request Artifacts" feature preview, so the body's section stays. Write a Markdown file with one `### <root module path>` heading and fenced `text` block per root module, holding the plan output uncut and with secrets redacted as in the body, then publish it against the pushed head. The PUT creates the artifact, or replaces yours on a later push:

```sh
gh api -X PUT 'repos/<owner>/<repo>/pulls/<PR>/artifacts/Terraform%20Plan' -f type=generic -f commit_oid="$(git rev-parse HEAD)" -F body=@"$TMPDIR/terraform-plan-<branch>.md"
```

A PUT that fails (a 404 means the repo doesn't serve artifacts) is reported with its error, and the step carries on.

Done when you hold a linked PR URL, its `baseRefName` is step 1's base (name it when you report the PR), the thread title contains the ticket's `ENG-xxx` ID or matches the PR title, every placeholder comment in the body has resolved to real content or `N/A`, the decisions log carries every row step 2 recorded, every recorded demo file shows in the body as an uploaded asset, and a Terraform PR's `Terraform Plan` artifact is published on the head commit or its failure reported.

## 7. Append the PR to the Notion ticket

Skip when step 5 turned up no ticket.

`PR(s)` is a free-text property on the Project Tasks data source (`collection://9bde6985-9747-4684-b969-c8ecec481b63`). It is **append-only**: Notion's update replaces the whole value, so every write carries the entries already there.

1. Fetch the ticket and read `PR(s)` and `Status` from the `<properties>` block. When `PR(s)` reads back `<omitted />` or truncated, ask the user for its current contents — writing from an unconfirmed value loses whatever it held.
2. Build the `PR(s)` value. Blank field: the new URL alone. Existing entries: those entries verbatim and in order, then `, ` and the new URL. New URL already present: the ticket is already linked, so skip the `PR(s)` write, but still check `Status` below. Any non-URL text carries over verbatim.

   ```
   https://github.com/neiybor/rails-api/pull/11070, https://github.com/neiybor/rails-api/pull/11067
   ```

3. Decide on `Status`. `Status` values on this data source: `Blocked`, `Inbound`, `Ready`, `In progress`, `In review`, `In verification`, `Abandoned`, `Done`. Move it to `In review` only when the current value is `Blocked`, `Inbound`, `Ready`, or `In progress` — those are the states linking a PR should advance out of. Leave `In review`, `In verification`, `Abandoned`, and `Done` untouched; each is either already past this point or a state a human parked it in on purpose, and this step never moves a ticket backward.
4. Write with the Notion update-page tool: the page ID, `command: "update_properties"`, `properties` carrying `"PR(s)"` (when it changed) and `"Status": "In review"` (when step 3 called for it). Skip the call entirely when neither changed.

Done when a re-fetch shows `PR(s)` holding every pre-existing entry plus the new URL and `Status` reflecting step 3's decision; report both alongside the ticket URL. A failed write is reported with the values you meant to write, and step 8 continues.

## 8. Babysit the PR

Read `BABYSITTING.md` now and run it.

Done when the PR is closed, or merged and On merge is done.

## Guardrails

- Commit and push through the hooks; `--no-verify` stays out of every command.
- Commit messages, the PR body, and comments are the user's own: no `Co-Authored-By` or `Generated with` trailer naming an AI.
- A failing step stops the run and reports the error rather than retrying blindly. Step 7 is the exception: report and carry on to step 8.
