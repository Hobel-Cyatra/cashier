---
name: records-ui
description: Design, implement or audit Hobel Cyatra tables and record lists with Carbon Components Svelte. Use for record views, search, filters, date pickers, sorting, column visibility, pagination, row actions and list-to-detail navigation.
---

# Tables and record lists

## Choose features for the task

Read the target view, its data source, permissions and tests. For each list, identify the user's most frequent task, how they recognize the right row, how many records they scan and what they do next. Consider every capability in the table below. Include the controls that make those tasks faster or prevent mistakes. Keep unrelated views unchanged.

Use **Log Aktivitas** as the starting point. Read `src/routes/(app)/system/activity/+page.svelte` and the relevant cases in `activity.test.ts` beside it. Check `src/routes/app.css` for shared layout. Adapt the choices to the data.

- **Activity history** benefits from newest first, date shortcuts, search across labels and notes, dependent module and entity filters, optional columns and paging.
- **Cash transactions** need a clear distinction between creation and posting dates. Keep the selected account, ledger rows and chart scope consistent. Compare amounts using exact money values.
- **A short tariff list** is easiest to compare by service and numeric boundaries. Keep adjacent ranges together. A date picker adds no value to undated fees, and pagination can hide the next boundary.

## Look up Carbon before choosing controls

Always open [Carbon Components Svelte llms.txt](https://svelte.carbondesignsystem.com/llms.txt) and follow the linked component Markdown for the interaction. Search by the task, including related components under the parent entry, such as column visibility under [DataTable](https://svelte.carbondesignsystem.com/components/DataTable.md). Send only public documentation requests.

Confirm exports in `node_modules/carbon-components-svelte/src/index.d.ts` and props, events, bindings and accessibility labels in the installed component's `.svelte.d.ts`. If documentation is unavailable, inspect the installed source and existing usage, and report the lookup limitation. Prefer the specific built-in control. Reuse project bindings and keep CSS for layout. Avoid custom replicas, wrappers and new dependencies when Carbon covers the interaction.

## Decide per view

| Decision | Starting point and behavior |
| --- | --- |
| Structure and identity | Consider `DataTable` for comparing fields, `ContainedList` for scanning items or `StructuredList` for simple aligned values. Keep internal IDs out of visible rows, columns and headings. Key rows and actions by stable ID. Show meaningful names, business references and dates. If needed, offer an icon-only copy action with feedback or an authorized detail view. |
| Search and filters | Put related filters above the records with **Reset filter** at the top right. Search the fields users recognize with `Search` or `ToolbarSearch`. Choose `Select` for short choices, `ComboBox` for long searchable sets and `MultiSelect` for genuine multiple selection. Combine filters and reset them together without losing column preferences. |
| Dependent choices | Disable the child until its parent is selected. Derive unique, localized options from the full authorized parent group. In Log Aktivitas, **Entitas** comes from the selected **Modul** across all pages, independently of search and dates. Clear the child when the parent changes or the choice disappears. |
| Dates | Name the date being filtered and define inclusive local-day bounds. Use a range `DatePicker` with two `DatePickerInput` controls. For history, cap at today and consider **Semua tanggal**, **Hari ini**, **7 hari terakhir**, **30 hari terakhir** and **Bulan ini**. Include today in rolling windows. Allow future dates when the workflow needs them. |
| Sorting | Pick a useful default and expose sortable headers for meaningful comparisons. Sort raw timestamps, exact amounts and localized names with stable tie handling. Show direction visually and through `aria-sort`. |
| Columns | Keep identification and essential actions visible. Use the icon-only `ToolbarColumnVisibility` menu for optional fields. Opening it must leave the table in place. Scope saved preferences by user and view. Restore only allowed keys with `applyColumnSettings`. Keep defaults usable if storage fails. |
| Pagination | For large sets, place controls above the table. Start with `PaginationNav`, a page-size `Select` (10, 25, 50, 100) and the visible range of the filtered total. Consider `Pagination` when its integrated controls fit better. Keep short comparison lists together. |

## Keep interactions consistent

- Filter the full authorized result, then sort, then paginate. Return to page one after a filter, sort or page-size change. Clamp the page after refresh or deletion. Keep totals and charts scoped to the intended result.
- Keep both date inputs, calendar, results and reset in sync. Place interactive `Tag` shortcuts beside the picker and wrap below on narrow screens. Use `aria-pressed` for one matching shortcut, or none for a custom range. When ranges coincide, honor the last choice. For SvelteKit shallow navigation read `page.shallow?.url ?? page.url`.
- Preserve list context and keyboard focus on return from detail. Give icon actions Indonesian accessible names and feedback. Respect permissions and confirm destructive actions. Distinguish loading, no records, no matches and recoverable errors.
- Use Carbon spacing and clear hierarchy. Check long names, notes, large amounts, the 560 px minimum window and both sidebar states. Let controls wrap, keep actions reachable and contain wide tables in `.table-scroll`. Make truncated text available by keyboard. Right-align exact, unbroken monetary values. Use `id-ID` formatting and check both themes.

## Verify the chosen behavior

Follow `AGENTS.md` for validation and checks. Use Vitest with synthetic records to cover the interactions changed. Exercise combined filters, changing a parent, invalid and corrected dates, preset and reset synchronization, sorting across page boundaries, the last page shrinking, hidden IDs and action permissions as applicable. Report what was verified and any remaining layout uncertainty. jsdom cannot establish visual fit.
