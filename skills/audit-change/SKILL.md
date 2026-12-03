---
name: audit-change
description: Audit a code change through review lenses and return verified findings. Use when auditing a diff, before opening a PR or while reviewing one.
allowed-tools: Agent, Bash, Read, Glob, Grep, mcp__t3-code__orchestrator_capabilities, mcp__t3-code__delegate_task, mcp__t3-code__task_status, mcp__t3-code__task_cancel
---

An **audit** runs every **lens** in [`LENSES.md`](LENSES.md) across a change and returns the **findings** that hold up against the code. The caller decides what happens to them.

## Inputs

The calling skill or the user supplies:

- **diff**: the path to a saved diff of the change;
- **worktree**: a checkout at the change's head;
- **acceptance criteria**: quoted with their source (description, ticket, or request), or the reason there are none;
- **model**: `terra` unless the caller names another GPT model, such as `sol`.

And, when the caller has them:

- **PR**: its URL, so the lenses read its description and comments;
- **audit base**: a commit; the lenses audit `git -C <worktree> diff <audit base> HEAD`, reading the full diff for context;
- **review threads**: existing threads on the PR, so a finding someone already raised is marked rather than reported fresh.

## 1. Gather the rules

List the repo's agent docs (`AGENTS.md`, `CLAUDE.md`) and every `CODING_STANDARDS.md` that `git -C <worktree> ls-files '*CODING_STANDARDS.md'` lists, keeping each one at the root or above a changed file. Their rules are what the Standards lens cites.

Done when you hold every such path.

## 2. Dispatch the audit agent

Run the audit as one **audit agent** on the GPT model through Codex. Look up the newest model of that name and its provider instance with `orchestrator_capabilities` (search the name), then call `delegate_task` with:

- that `target`, with options `serviceTier: "default"` (`priority` is fast mode) and, for Terra, `reasoningEffort: "medium"`;
- `mode: "async"`, `role: "review"`;
- a `clientRequestId` of `audit-<repo>-<first 8 of git hash-object on the diff>`.

Its completion wakes you, so end your turn until it's back.

Whenever Codex can't run the audit, run it as an `Agent` subagent with `model: "sonnet"` and the same prompt. That covers the model missing from the catalog, `delegate_task` unavailable outside T3 Code, and a run that fails for any reason, including a usage or credit limit (`Usage limit reached`, `out of credits`). If the Sonnet run fails too, run the lenses yourself. An audit result that arrives after its replacement has run, or after the caller has acted on findings, ends your turn in one line.

The audit agent starts without this conversation, so its prompt carries:

- the absolute path to `LENSES.md`, with the instruction to read it in full and run every lens across the whole change;
- the worktree path and the diff path, plus the PR URL and the audit base when there are ones;
- the acceptance criteria;
- the rule paths from step 1;
- the review threads, so it skips findings already raised;
- the instruction to return findings in the format `LENSES.md` gives and to edit nothing.

Done when the audit has returned results for all eight lenses.

## 3. Verify the findings

Read [`LENSES.md`](LENSES.md), then verify each finding before you keep it: re-read the code in the worktree, and confirm the trigger, the consequence, and the severity against the bar. Merge duplicates that several lenses raise, and drop nitpicks and anything you can't confirm. A finding already raised in an open review thread stays as a note marked _already raised by @login_.

Return the kept findings in `LENSES.md`'s format, most severe first, followed by the met criteria and the consumers.

Done when every finding you kept carries a lens, a severity, a location, a consequence, and evidence.
