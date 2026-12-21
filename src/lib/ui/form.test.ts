import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '../app.svelte.js';
import FormFixture from './FormFixture.svelte';

let page: ReturnType<typeof mount>;
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
});

async function setup(
  submit: () => Promise<void>,
  confirm?: string,
  alternate?: () => Promise<void>,
) {
  page = mount(FormFixture, { target: document.body, props: { submit, confirm, alternate } });
  await tick();
  const form = document.querySelector('form')!;
  return {
    form,
    name: document.querySelector<HTMLInputElement>('#name')!,
    category: document.querySelector<HTMLSelectElement>('#category')!,
    amount: document.querySelector<HTMLInputElement>('#amount')!,
    button: form.querySelector<HTMLButtonElement>('button[type=submit]')!,
  };
}

async function change(input: HTMLInputElement | HTMLSelectElement, value: string) {
  input.focus();
  input.value = value;
  input.dispatchEvent(
    new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
  );
  await tick();
}

it('disables invalid forms, respects field order, and refreshes dependent errors on change', async () => {
  const submit = vi.fn(async () => {});
  const { form, name, category, amount, button } = await setup(submit);
  expect(button.disabled).toBe(true);
  expect(form.textContent).toContain('Isi nama.');
  category.focus();
  form.requestSubmit();
  await tick();
  await vi.waitFor(() => expect(document.activeElement).toBe(name));
  await change(name, 'Ayu');
  expect(form.textContent).not.toContain('Isi nama.');
  expect(app.dirty).toBe(true);
  name.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
  await tick();
  await vi.waitFor(() => expect(document.activeElement).toBe(category));
  expect(submit).not.toHaveBeenCalled();
  await change(category, 'a');
  expect(form.textContent).toContain('Isi jumlah.');
  expect(document.activeElement).toBe(category);
  await change(amount, '100,0000001');
  expect(button.disabled).toBe(true);
  await change(amount, '1,500');
  expect(button.disabled).toBe(false);
  button.click();
  await tick();
  expect(submit).toHaveBeenCalledOnce();
  expect(app.dirty).toBe(false);
});

it('focuses backend field failures, allows a corrected retry, and hides technical failures', async () => {
  const submit = vi
    .fn()
    .mockRejectedValueOnce({ field: 'name', message: 'Nama sudah ada.' })
    .mockRejectedValueOnce(new Error('sensitive details'));
  const { form, name, category, button } = await setup(submit);
  await change(name, 'Ayu');
  await change(category, 'b');
  button.click();
  await tick();
  await vi.waitFor(() => expect(document.activeElement).toBe(name));
  expect(name.getAttribute('aria-invalid')).toBe('true');
  expect(form.textContent).toContain('Nama sudah ada.');
  expect(button.disabled).toBe(true);
  await change(name, 'Ayu 2');
  expect(button.disabled).toBe(false);
  expect(form.textContent).not.toContain('Nama sudah ada.');
  button.click();
  await tick();
  await vi.waitFor(() => expect(form.textContent).toContain('coba lagi'));
  expect(form.textContent).not.toContain('sensitive');
  expect(app.dirty).toBe(true);
});

it('confirms the chosen action and prevents duplicate submission while pending', async () => {
  let resolve!: () => void;
  const submit = vi.fn(() => new Promise<void>((done) => (resolve = done)));
  const alternate = vi.fn(async () => {});
  const { form, name, category, button } = await setup(submit, 'Simpan sekarang?', alternate);
  await change(name, 'Ayu');
  await change(category, 'b');
  form.querySelector<HTMLButtonElement>('button[type=button]')!.click();
  await tick();
  expect(alternate).toHaveBeenCalledOnce();
  await vi.waitFor(() => expect(button.disabled).toBe(false));
  button.click();
  await tick();
  expect(submit).not.toHaveBeenCalled();
  const dialog = document.querySelector('[role=dialog]')!;
  expect(dialog.textContent).toContain('Simpan sekarang?');
  dialog.querySelector<HTMLButtonElement>('.bx--btn--primary')!.click();
  await tick();
  expect(name.matches(':disabled')).toBe(true);
  form.requestSubmit();
  expect(submit).toHaveBeenCalledOnce();
  resolve();
  await tick();
  await vi.waitFor(() => expect(button.disabled).toBe(false));
});

it('reflects edits normalized to the same value and clears stale dependent failures', async () => {
  const submit = vi.fn().mockRejectedValueOnce({ field: 'name', message: 'Nama sudah ada.' });
  const { name, category, button } = await setup(submit);
  await change(name, 'Ayu');
  await change(name, 'Ayu!');
  expect(name.value).toBe('Ayu');
  await change(category, 'b');
  button.click();
  await vi.waitFor(() => expect(document.activeElement).toBe(name));
  await change(category, 'a');
  expect(name.hasAttribute('aria-invalid')).toBe(false);
});

it('waits for controls to re-enable before focusing a delayed backend error', async () => {
  let reject!: (e: unknown) => void;
  const submit = () => new Promise<void>((_, fail) => (reject = fail));
  const { name, category, button } = await setup(submit, 'Simpan data?');
  await change(name, 'Ayu');
  await change(category, 'b');
  button.click();
  await tick();
  document.querySelector<HTMLButtonElement>('[role=dialog] .bx--btn--primary')!.click();
  await vi.waitFor(() => expect(name.disabled).toBe(true));
  reject({ field: 'name', message: 'Nama sudah ada.' });
  await vi.waitFor(() => expect(document.activeElement).toBe(name));
  expect(name.getAttribute('aria-invalid')).toBe('true');
});
