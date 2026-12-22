import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { ids, snapshot } from '#lib/cash/fixtures.js';
import Shortcuts from './Shortcuts.svelte';

const page = vi.hoisted(() => ({
  url: new URL('http://localhost/counter/register'),
  params: {} as Record<string, string>,
}));
const goto = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('$app/state', () => ({ page }));
vi.mock('$app/navigation', () => ({ goto }));

let mounted: ReturnType<typeof mount>;

beforeEach(() => {
  page.url = new URL('http://localhost/counter/register');
  page.params = {};
  app.user = {
    id: ids.cash,
    owner: false,
    permissions: ['counter.transaction.read', 'counter.transaction.create'],
    pins: [],
    username: 'cashier',
    name: 'Kasir',
    address: '',
    mobile: '',
    phone: '',
    email: '',
    npwp: '',
  };
  mounted = mount(ContextFixture, {
    target: document.body,
    props: { data: snapshot(), save: vi.fn(), component: Shortcuts },
  });
});
afterEach(async () => {
  await unmount(mounted);
  document.body.replaceChildren();
  app.user = null;
  app.dirty = false;
  vi.resetAllMocks();
});

async function key(name: string, altKey = false) {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    altKey,
  });
  document.body.dispatchEvent(event);
  await tick();
  return event;
}

it('enforces denied shortcuts, keeps native Alt+F4 and accepts the first sale digit', async () => {
  expect((await key('F4', true)).defaultPrevented).toBe(false);
  expect((await key('F6')).defaultPrevented).toBe(true);
  expect(goto).not.toHaveBeenCalled();
  await key('F5');
  await vi.waitFor(() =>
    expect(goto).toHaveBeenCalledWith('/counter/register/topup', { state: {} }),
  );
  goto.mockClear();
  await key('8');
  await vi.waitFor(() =>
    expect(goto).toHaveBeenCalledWith('/counter/register/sale', { state: { digit: '8' } }),
  );
  expect(app.dirty).toBe(true);
  app.dirty = false;
  page.url = new URL('http://localhost/counter/register/sale');
  page.params = { kind: 'sale' };
  await key('Escape');
  await vi.waitFor(() => expect(goto).toHaveBeenCalledWith('/counter/register', { state: {} }));
});
