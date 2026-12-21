# Hobel Cyatra v1 Implementation Plan

**Goal** — Deliver the five modules and seven charts in [the v1 specification](../../v1.0.0/features.md).

**Architecture** — Rust owns the desktop session, permission checks and atomic SQLite transactions. Tauri exposes typed operations. Svelte renders authorized data and computes exact previews locally.

**Tech Stack** — Tauri 2, Rust, rusqlite, SvelteKit 3, Svelte 5, Carbon Components and Charts Svelte.

## Global Constraints

Follow AGENTS.md. Use Indonesian UI, English source and documentation, IDR scale six, exact decimal IPC strings, local dates, and isolated tests. Preserve preferences.

## Review Focus

- Expired and deactivated users must lose access across windows.
- Duplicate submissions must not post twice.
- Pending sessions from any day block opening.
- Unfinished decimal input must preserve the caret and zeros.
- Principal and platform fees must never inflate revenue.

### Task 1 — Ledger and counter persistence

- [x] Write isolated Rust tests for the scale boundary, session lock, deferred adjustment, Rp105.500 payment, posting rollback and duplicate posting.
- [x] Implement Money, cash tables in migration 003, authorized snapshots and mutations under src-tauri/src/database. Verify using cargo test.

### Task 2 — Cash and counter screens

- [x] Test instant fee previews, permissions and keyboard submission in Vitest.
- [x] Implement src/lib/cash views for sections 4 and 5, with typed requests and chart data. Check Svelte diagnostics.

### Task 3 — Shared data controls

- [x] Test live errors, disabled submit, focus recovery, pasted separators and exact six-place input in Vitest.
- [x] Implement src/lib/ui fields, form and Carbon chart with table fallback. Check keyboard actions and label formatting.

### Task 4 — Identity, host and integration

- [x] Test initialization recovery, role union, revoked login, account restrictions and audit privacy with isolated SQLite and Vitest.
- [x] Add migration 002, database.rs authentication and administration, Tauri IPC, counter window, logging and session synchronization.
- [x] Implement the shell, initialization, login, Saya, Pengguna and Pengaturan Sistem. Update README and add an isolated PostgreSQL compatibility test.
- [x] Run npm run format, format:check, check, lint, test and build. Review all boundaries against the specification.
