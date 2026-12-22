<script module lang="ts">
  import { SvelteSet } from 'svelte/reactivity';
  const drafts = new SvelteSet<symbol>();
</script>

<script lang="ts">
  import { onDestroy, setContext, tick, type Snippet } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import type { IconComponent } from 'carbon-components-svelte/src/utils/icon-component.js';
  import { app, issue, type Issue } from '../app.svelte.js';
  import { formKey, type Validation } from './Field.svelte';

  type Action = {
    label?: string;
    confirm?: string;
    disabled?: boolean;
    submit: () => Promise<void>;
    icon?: IconComponent;
    iconDescription?: string;
    size?: 'sm';
  };
  let {
    children,
    actions,
    errors = {},
    submit,
    label = 'Simpan',
    confirm,
    disabled = false,
    dirty = true,
    danger = false,
    alternate,
    icon,
    iconDescription,
    size,
  }: Action & {
    children?: Snippet;
    actions?: Snippet;
    errors?: Record<string, string>;
    dirty?: boolean;
    danger?: boolean;
    alternate?: Action;
  } = $props();

  let form: HTMLFormElement;
  let failure = $state<Issue>();
  let busy = $state(false);
  let open = $state(false);
  let secondary = $state(false);
  const selected = $derived(
    secondary && alternate
      ? alternate
      : { submit, label, confirm, disabled, icon, iconDescription, size },
  );
  const fields = new SvelteMap<string, boolean>();
  const serverField = $derived(failure && fields.has(failure.field));
  const invalid = $derived(
    serverField || Object.values(errors).some(Boolean) || [...fields.values()].some(Boolean),
  );
  const otherError = $derived(
    failure && !serverField
      ? failure.message
      : Object.entries(errors).find(([name, message]) => message && !fields.has(name))?.[1],
  );

  setContext<Validation>(formKey, {
    message(name) {
      return errors[name] || (failure?.field === name ? failure.message : '');
    },
    register(name, invalid) {
      fields.set(name, invalid);
      return () => fields.delete(name);
    },
  });

  const draft = Symbol();
  function edited() {
    failure = undefined;
    if (dirty) {
      drafts.add(draft);
      app.dirty = true;
    }
  }
  function reset() {
    if (drafts.delete(draft)) app.dirty = drafts.size > 0;
  }
  onDestroy(reset);

  async function focusError() {
    await tick();
    const input = form?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not(:disabled),[role="alert"][tabindex]',
    );
    if (!input) return;
    for (let p = input.parentElement; p && p !== form; p = p.parentElement) {
      if (p instanceof HTMLDetailsElement) p.open = true;
    }
    input.focus();
  }

  async function save(confirmed = false) {
    if (busy || (open && !confirmed)) return;
    open = false;
    if (invalid) return focusError();
    if (selected.disabled) return;
    if (selected.confirm && !confirmed) {
      open = true;
      return;
    }
    busy = true;
    failure = undefined;
    try {
      await selected.submit();
      reset();
    } catch (error) {
      failure = issue(error);
    } finally {
      busy = false;
    }
    if (failure) await focusError();
  }
</script>

<form
  bind:this={form}
  novalidate
  aria-busy={busy}
  oninput={edited}
  onchange={edited}
  onsubmit={(event) => {
    event.preventDefault();
    if (!open) {
      secondary = false;
      void save();
    }
  }}
>
  <fieldset disabled={busy} class="stack">
    {@render children?.()}
    {#if otherError}
      <p class="error" role="alert" tabindex="-1">{otherError}</p>
    {/if}
    <div class="row">
      <Button
        kind={danger ? 'danger' : 'primary'}
        type="submit"
        disabled={busy || invalid || disabled}
        icon={selected.icon}
        iconDescription={selected.iconDescription}
        portalTooltip
        iconOnly={Boolean(selected.icon)}
        size={selected.size}
      >
        {#if !selected.icon}{busy && !secondary ? 'Memproses…' : label}{/if}
      </Button>
      {#if alternate}
        <Button
          kind="secondary"
          type="button"
          disabled={busy || invalid || alternate.disabled}
          onclick={() => {
            secondary = true;
            void save();
          }}
        >
          {busy && secondary ? 'Memproses…' : alternate.label}
        </Button>
      {/if}
      {@render actions?.()}
    </div>
  </fieldset>
</form>

{#if confirm || alternate?.confirm}
  <!-- svelte-ignore event_directive_deprecated (Carbon Modal dispatches component events.) -->
  <Modal
    lazy
    bind:open
    {danger}
    modalHeading="Konfirmasi"
    iconDescription="Tutup"
    primaryButtonText={selected.label}
    secondaryButtonText="Batal"
    primaryButtonDisabled={busy || invalid || selected.disabled}
    on:submit={() => save(true)}
    on:click:button--secondary={() => (open = false)}
  >
    <p>{selected.confirm}</p>
  </Modal>
{/if}

<style>
  fieldset {
    min-inline-size: 0;
  }
  form {
    min-width: 0;
  }
  p {
    white-space: pre-line;
  }
</style>
