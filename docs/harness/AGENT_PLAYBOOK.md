# AGENT_PLAYBOOK.md — Universal Agent Onboarding & Handoff Protocol

This playbook applies to **every** AI coding agent (Antigravity, Claude Code, Codex, OpenCode, Copilot) picking up TabiTravel.

## Step 1: Orient (Read Order)
1. `AGENTS.md` — non-negotiable architectural invariants & repo layout.
2. `docs/harness/STATE.md` — what is built, what is verified, what is next.
3. `docs/harness/HANDOFF_LOG.md` — recent decisions and gotchas.
4. `docs/harness/CONVENTIONS.md` — language, SQL, and module boundary rules.
5. `contracts/openapi/travel-api.yaml` and `contracts/events/booking-events.v1.json` — canonical API & event schemas.

## Step 2: Environment & Branch Discipline
- Work only on your assigned branch/worktree. Never merge directly into `main` unless explicitly instructed.
- Always export Java 25 before invoking Maven:
  ```sh
  export JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
  export PATH="$JAVA_HOME/bin:$PATH"
  ```
- Respect directory ownership when working alongside parallel agents.

## Step 3: Implement & Verify Loop
1. Make minimal, well-structured changes adhering to `CONVENTIONS.md`.
2. Run the verification gate (`./scripts/verify.sh` or `cd backend && ./mvnw test`).
3. Fix all compilation, test, or Flyway errors before proceeding.

## Step 4: Handoff & Commit
1. Update `docs/harness/STATE.md` with newly completed modules, verified commands, and any remaining gaps.
2. Append a concise session summary to `docs/harness/HANDOFF_LOG.md`.
3. Stage and commit all changes with a Conventional Commit message (`feat:`, `fix:`, `docs:`, etc.).
4. Verify `git status` is clean.
