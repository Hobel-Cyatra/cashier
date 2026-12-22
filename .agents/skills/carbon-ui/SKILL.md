---
name: carbon-ui
description: Audit UI and UX or design, build and revise Hobel Cyatra pages, forms, dialogs and shared Svelte controls. Use for new routes with UI, Carbon component selection, layout, spacing, overflow, accessibility and reducing custom styling.
---

# Design and audit Hobel Cyatra UI

## Look up Carbon first

Before designing a new page, editing UI or recommending an audit fix, open the [Carbon Components Svelte index](https://svelte.carbondesignsystem.com/llms.txt). Follow the linked Markdown for the relevant interactions, including variants and subcomponents. Send only public documentation requests. Keep application code and data local.

- Identify the user's most frequent action and constraints. Compare controls by behavior, keyboard support, data volume and feedback. For example, consider `Select` for a short fixed list, `ComboBox` for finding one account by typing and `MultiSelect` when several choices can apply. Keep frequent actions visible and consider `OverflowMenu` for less frequent ones.
- Check exports in `node_modules/carbon-components-svelte/src/index.d.ts` and the chosen component's `.svelte.d.ts` for supported props, bindings, events and accessible labels. If online docs fail, use the installed types, source and existing usage. Report the lookup limitation.
- Read the target route, parent layouts, adjacent tests and shared styles. For tables or record lists, also follow [records-ui](../records-ui/SKILL.md). Reuse the same catalog lookup.

## Build with minimal customization

- Start with the page title, primary action and the information needed for the next decision. Group related fields in task order. Reuse the nearest working route pattern and existing navigation, permission and unsaved-change handling.
- Use the most specific built-in Carbon component. Try its public sizes, variants, icons, labels, slots and composition before adding CSS. Keep Carbon's typography, control heights, colors, borders, focus and interaction states.
- Reuse `src/lib/ui/Form.svelte` and `src/lib/ui/Field.svelte` where they fit, particularly for validation, focus and money entry. Preserve these behaviors when using a specialized control. Follow the form rules in `AGENTS.md`.
- Use `.stack`, `.row`, `.fields`, `.fields.pairs` and `.panel` in `src/routes/app.css` where appropriate. Prefer Carbon spacing tokens and container gaps. Fix available space at the parent before styling a control.
- Avoid cosmetic wrappers, replicas of Carbon controls, global overrides of Carbon internals and new UI dependencies. If a required interaction still cannot be expressed, explain the missing behavior, isolate the smallest local change and test it.

## Audit a page or the whole project

For a project-wide audit, inventory pages and layouts under `src/routes`, shared controls under `src/lib/ui` and shared styles. Track which flows were checked. Trace shared issues to their callers before suggesting a global fix. For a focused audit, stay within the requested flow and its dependencies.

1. Walk through entry, completion, correction, cancellation and return. Check that primary actions are easy to find and safe to repeat. Cover applicable loading, empty, disabled, read-only, failure and success states.
2. Check the main window at its 560 × 480 minimum and 1024 × 720 default, using `src-tauri/tauri.conf.json` as the source of truth. Check both sides of the navigation breakpoint in `src/routes/app.css`. Inspect padding, gaps, alignment and scroll boundaries. Avoid stacked margins and clipped actions.
3. Stress fields with long Indonesian labels, unbroken names, large amounts, many selections and multiline errors. Allow grid and flex children to shrink and action groups to wrap. Keep full values accessible by keyboard. Opening menus and pickers must leave surrounding content in place. Contain overflow at the affected region.
4. Check tab order, visible focus, icon names, dialog focus return, error correction and both Gray 10 and Gray 80. Use Indonesian copy and `id-ID` formatting. Check whether existing CSS or custom controls can be removed safely in favor of public Carbon options.

For an audit alone, report findings by user impact with the file and location, trigger, consequence and smallest practical fix. Separate confirmed defects from risks requiring visual inspection. State coverage and gaps. When implementation is requested, fix the cause and recheck affected flows.

Follow `AGENTS.md` for verification. Use Vitest with synthetic data for changed behavior. See `src/lib/ui/form.test.ts` for focus and recovery and `src/routes/(app)/cash/settings/settings.test.ts` for long labels. Code review and jsdom cannot prove visual fit. Report unverified layout checks and respect the project's testing limits.
