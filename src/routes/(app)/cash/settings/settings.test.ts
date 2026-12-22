import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { snapshot } from '#lib/cash/fixtures.js';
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
  page = mount(ContextFixture, {
    target: document.body,
    props: { data: snapshot(), save, component: Page },
  });
});
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
  app.user = null;
  vi.resetAllMocks();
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
