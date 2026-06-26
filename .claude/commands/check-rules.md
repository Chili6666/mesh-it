---
name: check-rules
description: Audit the codebase against all installed Claude Code rules and report violations
version: 1.0.0
type: command
last_updated: 2026-06-23
---

# Check Rules Command

Audit the current codebase against **every rule installed in this project** and
report violations directly in the chat. This command discovers the installed
rules at runtime, so it always reflects the project's current rule set.

**No report files, no metrics files, no TODOs** — results are displayed inline only.

## Workflow

### Step 1: Discover Installed Rules

Find the rule files installed in this project:

1. Use Glob to list `.claude/rules/*.md`.
2. If no rule files are found, inform the user:
   "No installed rules found in `.claude/rules/`. Nothing to audit." and stop.

Read each rule file and extract:

- The `paths` globs from its YAML frontmatter — these define which files the rule applies to.
- The rule body — the actual guidance to enforce.

A rule with no `paths` applies to all files; treat its glob as `**/*`.

### Step 2: Resolve Files Per Rule

For each rule, use Glob with the rule's `paths` to collect the set of project
files it applies to. Skip a rule if it matches no files.

### Step 3: Audit (one agent per rule)

Launch the audits **in parallel** — one subagent (Task tool, `general-purpose`)
per rule — so independent rules run concurrently. Send all the Task calls in a
single message.

Give each subagent:

- The full text of the rule it must enforce (frontmatter + body).
- The list of files that rule applies to (from Step 2).
- These instructions:
  - Read each applicable file and check it against **only** this rule.
  - Report every violation as a concrete finding: file path, line number,
    a one-line description of what the rule requires, and the offending snippet.
  - Do **not** modify any files. Do **not** invent violations — only report
    clear, rule-grounded issues. If a file is compliant, say nothing about it.
  - Return findings as a structured list; if there are none, return "No violations."

### Step 4: Aggregate and Present Results

Collect the findings from all subagents and present them directly in chat,
grouped by rule:

```
## Rule Audit Results

### <rule-file-name> (<N> files checked)

**<file path>:<line>** — <what the rule requires>
> <offending snippet>

---
```

If a rule produced no violations, list it under a short "Clean" summary instead
of repeating every file.

At the end, provide a summary:

```
### Summary
- Rules audited: X
- Rules with violations: X
- Total violations: X
```

### Step 5: Offer to Fix

If any violations were found, ask:
"Would you like me to fix any of these violations? If so, which rules or files?"

Wait for explicit user confirmation before making any code changes.
