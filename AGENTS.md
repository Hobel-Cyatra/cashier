# Working in Hobel Cyatra

Never write development, to deep specification, in README.md. use README as README, not for ai agents. 

Read this file and inspect relevant code and tests before editing. Keep changes focused, reuse established patterns and skip unrelated refactors, speculative features and unused layers. Update the README when workflows change.

- Use npm and the committed npm and Cargo lockfiles. Add stable, compatible dependencies only when existing code or platform features cannot do the job.
- Keep SvelteKit 3 static with strict TypeScript, Svelte 5 runes and no server runtime. Put routes in `src/routes` and shared state and typed IPC in `src/lib`. Keep business logic in Rust.
- Use natural Indonesian for all user-visible strings, including accessible labels, errors and installer copy. Use `id-ID` for local formatting. Keep identifiers, comments, logs, tests, documentation and commit messages in English.
- Use Carbon Components Svelte, Carbon Icons Svelte and Carbon tokens. Preserve keyboard access and focus. Keep CSS limited to layout needs. Apply Gray 10 or Gray 80 at the document root. Persist the preference in SQLite and follow live OS changes only in system mode.
- Keep Tauri 2 commands narrow in `src-tauri/src/lib.rs`. Validate untrusted requests in Rust. Keep SQL in `database.rs`, bind parameters and transact multi-step writes. Append immutable SQL migrations under `src-tauri/migrations` and register them in order. Never edit user data for tests.
- Keep capabilities and CSP minimal. Never expose raw SQL, arbitrary filesystem or shell access, secrets or technical errors to the UI. Keep agent configuration repository-local and send no private data to remote tools.
- Start with `npm ci` and `npm run dev`. Use only Vitest and Rust unit tests plus isolated Rust integration tests. Do not add browser, GUI, end-to-end or visual regression automation.
- Run `npm run format`, `npm run format:check`, `npm run check`, `npm run lint` and `npm test` for relevant changes. Verify release or packaging changes with `npm run build`. Report actual outcomes, assumptions, skipped checks and unresolved issues.

## UI design and audits

Use the project-local [carbon-ui skill](.agents/skills/carbon-ui/SKILL.md) for every new page, UI change and UI audit. Before designing a page or choosing controls, open the [Carbon Components Svelte index](https://svelte.carbondesignsystem.com/llms.txt), read the relevant component docs and verify the API against the installed version.

Use the most specific built-in component and its public options. Reuse existing project bindings. Keep CSS to layout and spacing. Only customize for a concrete unmet need, explain the gap and keep the change local. Check long values, narrow windows, keyboard access and both themes.

## Tables and record lists

Use the project-local [records-ui skill](.agents/skills/records-ui/SKILL.md) whenever creating, changing or reviewing a table or record list, including embedded lists, history and report views. Start from **Log Aktivitas** and its component tests. Adapt the controls to the user's task, data and permissions.

- For each view, decide how users identify, find, compare and act on records. Consider search, dependent filters, sorting, date ranges and presets, column visibility, pagination, details and row actions. Prioritize speed and clarity, then refine spacing and visual hierarchy.
- Keep internal IDs and UUIDs out of visible rows and columns. Use meaningful labels and offer copy or details when users need an exact ID.

## Form validation

Apply these rules to every form and all important inputs, including standalone controls, dialogs and multi-step flows.

- Validate as soon as the client can evaluate a rule. Use `oninput` while typing and `onchange` for selections or committed values. Recheck dependent fields and clear resolved errors immediately.
- Show a clear Indonesian message beside each invalid field. Name the field, explain what is wrong and how to fix it. Use Carbon's invalid state and associate the message with the input for screen readers. Map field-specific Rust errors to the same controls.
- When a change fails validation, keep or return focus to the affected input. On a failed submission, step transition or backend validation, reveal and automatically focus the first invalid input in form order. Never trap focus or interrupt typing by moving to another field.
- When the client can fully validate a form or step, disable Submit or Next until all applicable fields are valid. Explain what is missing or invalid inline before submission. Guard keyboard submission too, and always revalidate in Rust.
- Cover live feedback, focus, disabled actions and recovery after correction in component tests.
