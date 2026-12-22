import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { active, ids, snapshot } from '#lib/cash/fixtures.js';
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
