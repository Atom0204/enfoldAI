# Agents.md

Guidance for AI coding agents (Claude Code, Codex, Cursor, etc.) working in this repository.

## Project overview

Phone-browser voice app that keeps 50-65 year-old Indian users safe from scams (Hindi + English). Node + Express backend, static frontend in `public/`. Part A (check a message) is built; B and C are not. Safety rules are enforced in code (`server/safety.js`). See [docs/INDEX.md](docs/INDEX.md).

## Repository layout

<!-- Key directories and what lives in them, e.g.
- `src/` – application source
- `tests/` – test suite
- `docs/` – documentation
-->

## Setup

```bash
# Install dependencies
npm install   # then copy .env.example to .env
```

## Common commands

| Task        | Command |
|-------------|---------|
| Run app     | `npm start` |
| Run tests   | `npm test` (stubbed model); `npm run live` needs API key |
| Lint/format |         |
| Build       | none |

## Coding conventions

- Follow the existing style of the surrounding code.
- Keep changes focused; avoid unrelated refactors.
- Add or update tests for behavior changes.

## Workflow rules for agents

- Run tests and linters before declaring work done.
- Never commit secrets (`.env`, credentials, API keys).
- Ask before destructive operations (deleting files, force-pushing, rewriting history).
- Commit only when asked; use clear, descriptive commit messages.

## Scope and authority

- The user is the sole developer. Prefer a small, understandable codebase, explicit configuration, narrow vertical slices and actionable setup notes.

## Security and secrets

- Never put keys, passwords, tokens, bank details, verification documents or production records in source, web parts, browser storage, logs, fixtures or documentation. Do not reproduce credentials from screenshots. Use placeholders and server-side secret references; record only a credential's purpose and approved storage.
- Enforce authorisation at the data or mutation boundary. A UI filter is not access control. Keep private member data separate from shared calendar information. Fail closed on incomplete grants.
- Member identity comes from the authenticated item author, never from a field the member can submit.

## Engineering practice

- Make focused, reversible changes; implement small reviewable slices.
- Test meaningful behaviour: security boundaries, concurrent bookings, duplicate processing, retries, payment events, failure and negative paths. **Never state that a test passed unless you ran it**; record what was actually verified, as which account, and what still needs tenant access or a client decision.
- Keep practice, development and production configuration separate. Provide reproducible setup, config templates without secrets, deployment and rollback steps, and handover notes.
- Do not claim live setup, licence compliance or liability allocation from documentation alone.
- Deactivate members; never delete them. Recycle test data by explicit id; never bulk-delete.

## Traceability and records

- After meaningful work update the document that owns the changed information ([docs/INDEX.md](docs/INDEX.md) lists owners), [docs/STATUS.md](docs/STATUS.md) when progress, blockers or next steps change, and add a concise [docs/CHANGELOG.md](docs/CHANGELOG.md) entry.
- Record agreed decisions with source and date in [docs/DECISIONS_AND_OPEN_QUESTIONS.md](docs/DECISIONS_AND_OPEN_QUESTIONS.md). Maintain stage → feature → acceptance-evidence traceability ([docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md)).
- Commit or push only when the user asks.

## Rules

- Keep changes minimal and test-focused; no extra scaffolding unless asked.
- Add or update a test for every change and run it before finishing.
- Ask before adding dependencies.
- Summarize changes in a few lines.

## Notes

<!-- Anything else agents should know: gotchas, external services, environment variables. -->
