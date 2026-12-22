import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app, finishLeave } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { ids, snapshot } from '#lib/cash/fixtures.js';
import Page from './+page.svelte';

const save = vi.fn().mockResolvedValue(undefined);
const bankName = 'Bank ' + 'A'.repeat(120);
let page: ReturnType<typeof mount>;
const field = (name: string) => document.getElementById(name) as HTMLInputElement;
async function type(name: string, value: string) {
  const input = field(name);
  input.focus();
  input.value = value;
  input.dispatchEvent(
    new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await tick();
}
const button = (label: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;

beforeEach(() => {
  app.user = {
    id: '0194038a-b000-7001-a000-000000000001',
    owner: true,
    permissions: [],
    pins: [],
    username: 'owner',
    name: 'Owner',
    address: '',
    mobile: '',
    phone: '',
    email: '',
    npwp: '',
  };
  const data = snapshot();
  data.accounts[1]!.name = bankName;
  page = mount(ContextFixture, {
    target: document.body,
    props: { data, save, component: Page },
  });
});
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
  app.user = null;
  finishLeave(false);
  vi.resetAllMocks();
});

it('keeps service groups in order and identifies the platform account error while editing', async () => {
  const groups = () => Array.from(document.querySelectorAll('h3'), (h) => h.textContent);
  const before = groups();
  expect(before).toEqual([
    'Penjualan dan voucher',
    'Tarik tunai',
    'Transfer',
    'Top up',
    'Biaya platform',
  ]);
  button('Edit akun').click();
  await tick();
  expect(groups()).toEqual(before);
  expect(document.activeElement).toBe(field('sale'));
  expect(field('withdrawalSource').querySelectorAll('option')).toHaveLength(2);
  await type('platformSource', '');
  await type('platformFee', '2500');
  expect(document.activeElement).toBe(field('platformFee'));
  expect(button('Simpan').disabled).toBe(true);
  const source = field('platformSource');
  expect(document.getElementById(source.getAttribute('aria-describedby')!)?.textContent).toContain(
    'Pilih akun sumber',
  );
  document.querySelector('form')!.requestSubmit();
  await vi.waitFor(() => expect(document.activeElement).toBe(source));
  await type('platformSource', ids.bank);
  expect(button('Simpan').disabled).toBe(false);
  expect(source.hasAttribute('aria-invalid')).toBe(false);
  button('Batal').click();
  expect(app.leaving).toBe(true);
  finishLeave(true);
  await vi.waitFor(() => expect(document.activeElement).toBe(button('Edit akun')));
  expect(save).not.toHaveBeenCalled();
});

it('keeps tariff actions together and returns focus after cancelling an edit', async () => {
  const edit = document.querySelector<HTMLButtonElement>('tbody button')!;
  edit.click();
  await tick();
  expect(document.activeElement).toBe(field('kind'));
  expect(field('upper').value).toBe('100.000');
  expect(button('Batal').parentElement).toBe(button('Simpan tarif').parentElement);
  button('Batal').click();
  await vi.waitFor(() => expect(document.activeElement).toBe(edit));
});

it('keeps long account names readable and saves the ID for the intended service only', async () => {
  expect(document.querySelector('[aria-labelledby="sales-title"]')?.textContent).toContain(
    bankName,
  );
  button('Edit akun').click();
  await tick();
  await type('withdrawalReceiver', ids.bank);
  expect(field('withdrawalReceiver').title).toBe(bankName + ' · Bank');
  button('Simpan').click();
  await tick();
  document.querySelector<HTMLButtonElement>('[role=dialog] .bx--btn--primary')!.click();
  const expected = snapshot().settings;
  expected.withdrawal.receiver = ids.bank;
  await vi.waitFor(() =>
    expect(save).toHaveBeenCalledExactlyOnceWith({ action: 'settings', settings: expected }),
  );
  await vi.waitFor(() => expect(document.activeElement).toBe(button('Edit akun')));
});

it('permits contiguous tariff bounds and rejects overlap at single-unit precision', async () => {
  button('Tambah tarif').click();
  await tick();
  await type('kind', 'transfer');
  await type('lower', '199999,999999');
  await type('upper', '300000');
  await type('fee', '0');
  expect(button('Simpan tarif').disabled).toBe(true);
  expect(document.body.textContent).toContain('tumpang tindih');
  await type('lower', '200000');
  expect(button('Simpan tarif').disabled).toBe(false);
});
