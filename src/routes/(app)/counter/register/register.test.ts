import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { ids, snapshot } from '#lib/cash/fixtures.js';
import Page from './+page.svelte';

const save = vi.fn().mockResolvedValue(undefined);
let page: ReturnType<typeof mount>;
const field = (name: string) => document.getElementById(name) as HTMLInputElement;
async function type(name: string, value: string) {
  const input = field(name);
  input.focus();
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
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
    props: { data: snapshot({ active: null }), save, component: Page },
  });
});
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
  app.user = null;
  app.dirty = false;
  vi.resetAllMocks();
});

it('compares only the drawer at opening and requires an exact deferral decision', async () => {
  await type('actual', '99,999999');
  field('actual').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await tick();
  expect(document.body.textContent).toContain('Rp-0,000001');
  expect(button('Sesuaikan nanti').disabled).toBe(true);
  await type('confirmation', 'Saya memutuskan selesaikan nanti');
  expect(button('Sesuaikan nanti').disabled).toBe(false);
  button('Sesuaikan sekarang').click();
  await vi.waitFor(() => expect(document.activeElement?.id).toBe('actual'));
  expect(field('actual').value).toBe('99,999999');
});
