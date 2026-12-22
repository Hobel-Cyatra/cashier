import { afterEach, expect, it } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import Field from './Field.svelte';

let field: ReturnType<typeof mount>;
let value = '';
afterEach(async () => {
  await unmount(field);
  document.body.replaceChildren();
});

async function amount(initial = '') {
  value = initial;
  field = mount(Field, {
    target: document.body,
    props: {
      name: 'amount',
      label: 'Jumlah',
      type: 'money',
      value: initial,
      autofocus: true,
      oninput: (next: string) => (value = next),
    },
  });
  await tick();
  return document.querySelector('input')!;
}

async function edit(
  input: HTMLInputElement,
  raw: string,
  caret = raw.length,
  inputType = 'insertText',
  data: string | null = null,
) {
  input.value = raw;
  input.setSelectionRange(caret, caret);
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data }));
  await tick();
  expect(input.value).toBe(value);
}

it('exposes the complete selected label even when the closed select has little room', async () => {
  const label = 'Rekening ' + 'A'.repeat(120) + ' · Bank';
  field = mount(Field, {
    target: document.body,
    props: {
      name: 'account',
      label: 'Akun',
      type: 'select',
      value: 'bank',
      options: [
        { value: 'bank', label },
        { value: 'cash', label: 'Laci' },
      ],
    },
  });
  await tick();
  const select = document.querySelector('select')!;
  expect(select.title).toBe(label);
  expect(select.selectedOptions[0]?.textContent).toBe(label);
  select.value = 'cash';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await tick();
  expect(select.title).toBe('Laci');
});

it('groups digits immediately and retains the caret on middle insertion and deletion', async () => {
  const input = await amount();
  expect(document.activeElement).toBe(input);
  for (const next of ['1', '10', '100', '1.000', '10.000']) {
    await edit(input, input.value + next.at(-1));
    expect(value).toBe(next);
    expect(input.selectionStart).toBe(next.length);
  }
  await edit(input, '10.0200', 5);
  expect(value).toBe('100.200');
  expect(input.selectionStart).toBe(5);
  await edit(input, '100.00', 4, 'deleteContentBackward');
  expect(value).toBe('10.000');
  expect(input.selectionStart).toBe(4);
  await edit(input, '', 0, 'deleteContentBackward');
  expect(value).toBe('');
});

it('keeps the comma and significant typing zeros, normalizing only on blur', async () => {
  const input = await amount();
  await edit(input, '10000,');
  expect(value).toBe('10.000,');
  await edit(input, '10.000,00');
  expect(value).toBe('10.000,00');
  await edit(input, '10.000,000001');
  expect(value).toBe('10.000,000001');
  await edit(input, '10.000,010020');
  input.blur();
  await tick();
  expect(input.value).toBe('10.000,01002');
  expect(value).toBe(input.value);
});

it('keeps invalid pasted grouping and excess digits visible until corrected', async () => {
  const input = await amount('5.000');
  for (const raw of ['12.34', '1.000,0100202']) {
    await edit(input, raw, raw.length, 'insertFromPaste', raw);
    expect(value).toBe(raw);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const alert = document.getElementById(input.getAttribute('aria-errormessage')!)!;
    expect(alert.textContent).toContain(
      raw.includes(',')
        ? 'Masukkan maksimal 6 angka setelah koma. Hapus angka selebihnya.'
        : 'titik',
    );
    expect(document.activeElement).toBe(input);
  }
  await edit(input, '1000,010020', 11, 'insertFromPaste', '1000,010020');
  expect(value).toBe('1.000,010020');
  expect(input.hasAttribute('aria-invalid')).toBe(false);
});

it('moves the caret past a deleted thousands separator without deleting digits', async () => {
  const input = await amount('10.000');
  await edit(input, '10000', 2, 'deleteContentBackward');
  expect(input.value).toBe('10.000');
  expect(input.selectionStart).toBe(2);
  await edit(input, '10000', 2, 'deleteContentForward');
  expect(input.selectionStart).toBe(3);
});

it('rejects malformed grouping on a paste lacking InputEvent.data', async () => {
  const input = await amount('10.000');
  input.dispatchEvent(new Event('paste', { bubbles: true }));
  input.value = '1.00';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
  expect(value).toBe('1.00');
  expect(input.getAttribute('aria-invalid')).toBe('true');
});
