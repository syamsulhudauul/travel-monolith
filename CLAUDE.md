# CLAUDE.md

Read `AGENTS.md` first — it is the universal entrypoint for all agents working on TabiTravel.

## Quick Claude Code Workflow
1. Inspect `docs/harness/STATE.md` and `docs/harness/HANDOFF_LOG.md` to understand the current wave and verified state.
2. Follow `docs/harness/CONVENTIONS.md` and `docs/harness/AGENT_PLAYBOOK.md`.
3. Export Java 25 before running any Maven commands:
   ```sh
   export JAVA_HOME=/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home
   export PATH="$JAVA_HOME/bin:$PATH"
   ```
4. Verify your changes with `./scripts/verify.sh` (or `cd backend && ./mvnw test`), update `docs/harness/STATE.md` + `docs/harness/HANDOFF_LOG.md`, and commit cleanly on your branch.
