---
name: check-memoization
description: Scan React components for unnecessary useMemo, useCallback, and React.memo usage
version: 1.0.0
type: command
---

# Check Memoization Command

Systematically scan the project for unnecessary memoization (`useMemo`, `useCallback`, `React.memo`) and report findings directly in the chat.

The anti-pattern definitions live in `.claude/rules/typescript.md` **Rule 2**
("Memoization — Flag Only Clear Anti-Patterns"), which is the single source of truth —
this command applies that rule, it does not redefine it.

**No report files, no metrics, no TODOs** - results are displayed inline only.

## Workflow

### Step 1: Precondition Check

Verify this is a React project:

1. Use Glob to check for `.tsx` files in `src/`
2. Use Read to verify `package.json` contains a `react` dependency

If either check fails, inform the user: "This does not appear to be a React project. Aborting."

### Step 2: Find All Memoization Usage

Use Grep to search `src/` for all occurrences of:

- `useMemo(`
- `useCallback(`
- `React.memo(`

Collect file path, line number, and surrounding context (5 lines before and after each match).

### Step 3: Analyze Each Occurrence

First, read `.claude/rules/typescript.md` **Rule 2** ("Memoization — Flag Only Clear
Anti-Patterns"). That rule defines the five clear anti-patterns and their correct
alternatives — use its definitions and examples as the authority. Do not restate them here.

For each found occurrence, read the full file for context, then evaluate the memoization
against those five anti-patterns:

1. Trivial computation in `useMemo`
2. Service / singleton lookup in `useMemo`
3. `useCallback` with no memoized child consumer
4. `React.memo` with unstable props
5. `useMemo` with empty deps `[]` for static values

Follow the rule's guardrail: only flag memoization that is **obviously wrong** — if a
pattern does not clearly match one of the five anti-patterns, classify it as **Correct**
or **Review**, never flag speculatively.

If `.claude/rules/typescript.md` is not present in the project, fall back to flagging only
clearly unnecessary `useMemo` / `useCallback` / `React.memo` and mark anything uncertain
as "Review".

### Step 4: Classify and Report

For each occurrence, classify as one of:

- **Unnecessary** - Clearly matches one of the five anti-patterns in `typescript.md` Rule 2; should be simplified
- **Correct** - Memoization provides genuine value (expensive computation, stable reference for memoized children, etc.)
- **Review** - Cannot determine automatically, manual review recommended

### Step 5: Present Results

Output the results directly in chat using this format:

```
## Memoization Check Results

### <filename>

**Line <N>**: `useMemo` / `useCallback` / `React.memo`
- **Category**: Unnecessary / Correct / Review
- **Reason**: <Brief explanation>
- **Suggestion**: <Recommended change, if Unnecessary>

---
```

Group findings by file. At the end, provide a summary:

```
### Summary
- Total: X memoization instances found
- Unnecessary: X (should be simplified)
- Correct: X (genuine optimization)
- Review: X (needs manual check)
```

If any findings are marked "Unnecessary", ask:
"Would you like me to remove the unnecessary memoization instances?"

Wait for user confirmation before making any code changes.
