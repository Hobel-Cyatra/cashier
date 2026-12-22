import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { active, ids, snapshot } from '#lib/cash/fixtures.js';
import type { Entry } from '#lib/cash/model.js';
import Page from './+page.svelte';

const save = vi.fn().mockResolvedValue(undefined);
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
    id: ids.cash,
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
  page = mount(ContextFixture, {
    target: document.body,
    props: {
      data: snapshot({ active: { ...active, accounts: active.accounts.slice(0, 1) } }),
      save,
      component: Page,
    },
  });
});
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
  app.user = null;
  vi.resetAllMocks();
});

it('allows only a draft if either side of a transfer is locked', async () => {
  button('Tambah transaksi').click();
  await tick();
  await type('kind', 'transfer');
  await type('account', ids.bank);
  await type('destination', ids.cash);
  await type('amount', '1');
  expect(button('Simpan Draf').disabled).toBe(false);
  expect(button('Bukukan').disabled).toBe(true);
  expect(document.body.textContent).toContain('sesi #' + ids.session);
  await type('kind', 'income');
  expect(button('Bukukan').disabled).toBe(false);
});

it('lists the newest entries first, sorts by time and pages the history', async () => {
  const entry = (index: number): Entry => ({
    id: '0194038a-b000-7001-a000-' + String(index).padStart(12, '0'),
    kind: 'income',
    description: 'Entri ' + index,
    status: 'posted',
    created: `2026-05-${String(index).padStart(2, '0')}T10:00:00`,
    posted: `2026-05-${String(index).padStart(2, '0')}T10:00:00`,
    session: null,
    reversal: null,
    lines: [{ account: ids.cash, amount: '1000' }],
  });
  await unmount(page);
  page = mount(ContextFixture, {
    target: document.body,
    props: {
      data: snapshot({
        active: null,
        transactions: Array.from({ length: 12 }, (_, index) => entry(index + 1)),
      }),
      save,
      component: Page,
    },
  });
  await tick();
  const table = () =>
    document.querySelector<HTMLTableElement>('table[aria-label="Daftar transaksi"]')!;
  const descriptions = () =>
    [...table().querySelectorAll('tbody td.description')].map((td) => td.textContent?.trim());
  expect(descriptions()).toHaveLength(10);
  expect(descriptions()[0]).toBe('Entri 12');
  table().querySelector<HTMLButtonElement>('thead button')!.click();
  await tick();
  expect(descriptions()[0]).toBe('Entri 1');
  table().querySelector<HTMLButtonElement>('thead button')!.click();
  await tick();
  const nav = document.querySelector('nav[aria-label="Halaman transaksi"]')!;
  Array.from(nav.querySelectorAll('button')).at(-1)!.click();
  await vi.waitFor(() => expect(descriptions()).toEqual(['Entri 2', 'Entri 1']));
  const size = document.querySelector<HTMLSelectElement>('#ledger-page-size')!;
  size.value = '25';
  size.dispatchEvent(new Event('change', { bubbles: true }));
  await tick();
  expect(descriptions()).toHaveLength(12);
});
