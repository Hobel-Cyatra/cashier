<script module lang="ts">
  export const formKey = Symbol('form');
  export interface Validation {
    message(name: string): string;
    register(name: string, invalid: boolean): () => void;
  }
</script>

<script lang="ts">
  import { getContext, onMount } from 'svelte';
  import TextInput from 'carbon-components-svelte/src/TextInput/TextInput.svelte';
  import TextArea from 'carbon-components-svelte/src/TextArea/TextArea.svelte';
  import Select from 'carbon-components-svelte/src/Select/Select.svelte';
  import SelectItem from 'carbon-components-svelte/src/Select/SelectItem.svelte';
  import { editMoney, parseMoney, formatMoney, moneyError } from './money.js';

  let {
    name,
    label,
    value = $bindable(''),
    type = 'text',
    options = [],
    error = '',
    disabled = false,
    readonly = false,
    placeholder = '',
    max,
    oninput,
    autofocus = false,
  }: {
    name: string;
    label: string;
    value?: string;
    type?:
      'text' | 'money' | 'password' | 'select' | 'email' | 'date' | 'tel' | 'number' | 'textarea';
    options?: readonly { value: string; label: string }[];
    error?: string;
    disabled?: boolean;
    readonly?: boolean;
    placeholder?: string;
    max?: string;
    oninput?: (value: string) => void;
    autofocus?: boolean;
  } = $props();

  const form = getContext<Validation | undefined>(formKey);
  let element: HTMLDivElement;
  let pasting = false;
  const issue = $derived((type === 'money' ? moneyError(value, label) : '') || error);
  const invalidText = $derived(issue || form?.message(name) || '');
  const attributes = $derived({
    id: name,
    name,
    labelText: label,
    disabled,
    readonly,
    invalid: !!invalidText,
    invalidText,
  });
  $effect(() => form?.register(name, !!issue && !disabled));
  onMount(() => {
    if (autofocus) element.querySelector<HTMLElement>('input,textarea,select')?.focus();
  });

  function update(next: string) {
    value = next;
    oninput?.(value);
  }

  function normalize() {
    if (type !== 'money') return;
    const amount = parseMoney(value);
    if (amount !== null && formatMoney(amount) !== value) update(formatMoney(amount));
  }
</script>

<div
  class="field"
  bind:this={element}
  onpaste={() => {
    pasting = true;
  }}
  oninput={(event) => {
    if (type === 'select') return;
    const input = event.target as HTMLInputElement;
    const previous = pasting ? '' : value;
    pasting = false;
    update(type === 'money' ? editMoney(input, event, previous) : input.value);
  }}
  onchange={(event) => {
    const input = event.target as HTMLInputElement;
    if (type === 'select' || input.value !== value) update(input.value);
  }}
  onfocusout={normalize}
>
  {#if type === 'select'}
    <Select
      {...attributes}
      selected={value}
      title={options.find((option) => option.value === value)?.label}
      readonlyText="Hanya baca"
    >
      {#each options as option (option.value)}
        <SelectItem value={option.value} text={option.label} />
      {/each}
    </Select>
  {:else if type === 'textarea'}
    <TextArea {...attributes} {value} {placeholder} rows={3} />
  {:else}
    <TextInput
      {...attributes}
      {value}
      {placeholder}
      {max}
      type={type === 'money' ? 'text' : type}
      inputmode={type === 'money' ? 'decimal' : undefined}
      onkeydown={(event) => {
        if (form && event.key === 'Enter' && !event.isComposing && !event.defaultPrevented) {
          event.preventDefault();
          normalize();
          if (!event.repeat) event.currentTarget.form?.requestSubmit();
        }
      }}
    />
  {/if}
</div>

<style>
  .field,
  .field :global(:is(input, select, textarea)) {
    min-width: 0;
    width: 100%;
  }
  .field :global(select) {
    text-overflow: ellipsis;
  }
</style>
