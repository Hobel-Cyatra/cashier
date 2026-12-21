# Hobel Cyatra

Hobel Cyatra is a Windows x64 desktop application for managing cash accounts and recording counter transactions. The [v1 feature specification](docs/v1.0.0/features.md) describes its five modules and six charts.

[Tauri 2](https://v2.tauri.app/start/frontend/sveltekit/) hosts a static SvelteKit 3 client in WebView2. Svelte 5, strict TypeScript 6, Carbon Components Svelte and Carbon Icons Svelte provide the UI. Rust owns the embedded SQLite database. The installed application requires no Node.js or database server.

## First run

The desktop opens maximized. Use F11 to toggle full-screen mode.

1. Create the system owner and enter the store information. If interrupted, the application resumes at the unfinished step. Sign in with the owner's username, mobile number or email. Login expires at the end of the local day.
2. In **Kas → Akun Kas**, create a **Tunai** account with its opening balance. In **Kas → Pengaturan Kas Cepat**, set the sales drawer and any default accounts. Add fee ranges for each service you offer. Ranges exclude the lower endpoint and include the upper one.
3. Open **Kas Cepat → Pengaturan Akun** and activate the accounts. Check the actual drawer amount when opening a session. A deferred discrepancy requires an authorized adjustment in **Kas → Transaksi Kas** before closing.
4. Use **F1–F6** for payment types and **F7** for history. Enter a principal amount to preview the service and platform fees. Review the values before confirming. Closing creates a draft. An authorized user must review and post it in **Kas → Kas Cepat** before another session can begin.
5. In **Pengguna**, create roles or assign the built-in roles. Copy newly generated passwords immediately. **Saya** contains profile, password and theme settings. **Pengaturan Sistem** contains transaction description rules and the activity log.

Administrators can delegate only permissions they already hold. The owner can assign any role. Use **Saya** to edit your own profile or change your password.

Use **F11** to toggle full screen. Pin frequently used modules on the home page. **Lokasi log** shows the release error log location.

## Start on Windows

1. Install [Microsoft C++ Build Tools and WebView2](https://v2.tauri.app/start/prerequisites/). Select **Desktop development with C++** with the MSVC x64 tools and Windows SDK. Install the Evergreen WebView2 Runtime if missing.
2. Install [Rust](https://rustup.rs/) with the stable `x86_64-pc-windows-msvc` toolchain. Run `rustup component add rustfmt clippy`.
3. Install [Node.js](https://nodejs.org/) 24 LTS or 26 with npm 11. The project uses the local Tauri CLI. Run the following in the repository root.

```powershell
npm.cmd ci
npm.cmd run dev
```

PowerShell users can use `npm.cmd` for every command if script policy blocks `npm.ps1`. The first build downloads Rust dependencies. Vite serves the frontend at `127.0.0.1:1420` with hot reload. Tauri recompiles Rust changes. Stop development with Ctrl+C.

| Command                                   | Purpose                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `npm run dev:web`                         | Theme preview only. The authenticated workflows require Tauri.         |
| `npm run check`                           | Sync SvelteKit types, run Svelte and TypeScript checks, and check Rust |
| `npm run lint`                            | Run ESLint and Clippy with Rust warnings treated as errors             |
| `npm run format` / `npm run format:check` | Apply or check Prettier and rustfmt                                    |
| `npm run test:unit`                       | Run Vitest with jsdom and Rust unit tests                              |
| `npm run test:integration`                | Run Rust workflows against temporary SQLite databases                  |
| `npm test`                                | Run both suites                                                        |
| `npm run build:web`                       | Generate static assets in `build/`                                     |
| `npm run build`                           | Build the Windows executable and Indonesian NSIS installer             |

The release executable is `src-tauri/target/release/hobel-cyatra.exe`. The installer is in `src-tauri/target/release/bundle/nsis/`. Tauri fetches the NSIS tools on first use. Release artifacts are unsigned. Configure signing with a protected certificate before distributing signed builds.

## Project map

- `src/routes/` contains the desktop shell and error boundary. `src/lib/` contains shared state, typed IPC, administration, cash workflows and Carbon controls. Vitest tests live beside the components.
- `src-tauri/src/` holds the Tauri entry point, authentication, permissions, SQLite operations and ledger. Rust tests use in-memory or temporary databases.
- `src-tauri/tauri.conf.json` and `src-tauri/capabilities/main.json` restrict the local main and counter windows to application commands, lifecycle events and display controls. The frontend has no SQL, shell or filesystem command.
- `wbl-logo.png` is the approved source wordmark. The Windows icon uses its W, isolated on a transparent square and converted with `npm run tauri -- icon <square.png>`. Keep the Windows assets in `src-tauri/icons/` and the NSIS strings in `src-tauri/installer/`.

## Preferences and migrations

On startup, Rust creates `%LOCALAPPDATA%\com.hobelcyatra.cashier\cashier.sqlite3`. Debug builds use the separate `dev\cashier.sqlite3` below that directory. One synchronized `rusqlite` connection uses bundled SQLite, foreign keys, WAL and a five-second busy timeout.

Add numbered SQL files under `src-tauri/migrations/` and append their `include_str!` entries to `MIGRATIONS` in `database.rs`. Keep released migrations immutable. [rusqlite_migration](https://docs.rs/rusqlite_migration/) applies pending changes transactionally and owns `PRAGMA user_version`. Update the migration tests for each version. Test upgrades with temporary data.

The default preference follows Windows, including changes while running. Carbon Gray 10 is light and Gray 80 is dark. The [Carbon theme](https://github.com/carbon-design-system/carbon-components-svelte#theming) applies to the document before the desktop window opens. Failed writes restore the previous choice.

User passwords are hashed with Argon2id. The local database also holds personal data, session state and financial records. Restrict access to the Windows account and protect backups. Release errors go to `critical.log` alongside the database. Debug errors go to the terminal.

Rupiah amounts use one signed 64-bit integer per amount at scale six. The IPC contract uses decimal strings, for example `"2600000.89765"`. Preserve the versioned currency and scale when moving data. A future PostgreSQL deployment can copy the integer units into `BIGINT`. Follow [the migration checks](docs/v1.0.0/features.md#102-migration-and-integrity-checks) before switching databases.

### Optional PostgreSQL portability test

Set `PG_BIN` to a local PostgreSQL installation's binary directory. Run `cargo test --locked --manifest-path src-tauri/Cargo.toml --test money_portability -- --ignored` to exercise SQLite INTEGER and PostgreSQL BIGINT using temporary data. This test starts a single-user backend without a network listener. It never connects to a running database.

## Optional repository tools

The [Svelte MCP server](https://svelte.dev/docs/mcp/remote-setup) provides documentation through `.codex/config.toml` and `opencode.json` for trusted Codex and OpenCode 2 projects. Only section listing and documentation retrieval are enabled. These calls require internet access. Check with `codex mcp get svelte` or `opencode mcp list`. Use Cargo, Clippy, local Carbon types, upstream docs and temporary database tests for the other layers. No agent needs live database or desktop access.

With Python 3 and the Codex system skill installer available, run `npm run setup:skills`. The script uses `CODEX_HOME` (default `~/.codex`) to find the installer and downloads [Superpowers 7.1.0](https://github.com/obra/superpowers/tree/v7.1.0/skills) and [Ponytail 5.4.0](https://github.com/DietrichGebert/ponytail/tree/v5.4.0/skills/ponytail) by commit into [`.agents/skills/`](https://developers.openai.com/codex/skills/). Open a new agent session for discovery. The script skips existing skill folders with a manifest. Review pinned revisions in `scripts/install-skills.py` before updating, then move aside only the affected generated folders and rerun setup. No global hooks or credentials are installed.

## Troubleshooting

Open **Pengaturan Sistem → Log aktivitas → Lokasi log kritis** to view and copy the critical-log path. Successful copying closes the dialog and returns focus to the button. If copying fails, the dialog preserves the path and offers **Coba lagi**.

- If port 1420 is busy, stop the previous dev server before restarting Tauri.
- If SQLite linking fails with MinGW symbols, check `rustup show` for the MSVC host. The repository's `.cargo/config.toml` lets MSVC discovery take precedence over a generic `CC=gcc`.
- If preferences fail to load, close the app, check write access and disk space, and check the development terminal for diagnostics. Back up the database and its WAL files before repair. Open a newer schema with the matching app version. Never delete it to force migration.
