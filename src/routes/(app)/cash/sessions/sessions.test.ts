import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { SvelteURL } from 'svelte/reactivity';
import { app } from '#lib/app.svelte.js';
import ContextFixture from '#lib/cash/ContextFixture.svelte';
import { active, ids, snapshot } from '#lib/cash/fixtures.js';
import type { Session } from '#lib/cash/model.js';
import Sessions from '#lib/cash/Sessions.svelte';

const url = new SvelteURL('http://localhost/cash/sessions');
const goto = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('$app/state', () => ({
  page: {
    get url() {
      return url;
    },
    state: {},
  },
}));
vi.mock('$app/navigation', () => ({ goto, snapshot: vi.fn() }));

const save = vi.fn().mockResolvedValue(undefined);
let page: ReturnType<typeof mount>;
const field = (name: string) => document.getElementById(name) as HTMLInputElement;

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
  const first: Session = {
    ...active,
    status: 'posted',
    closed: '2026-05-12T01:15:00',
    closing: '100',
    closer: 'owner',
  };
  const second: Session = {
    ...first,
    id: '0194038a-b000-7001-a000-000000000006',
    status: 'draft',
    closed: '2026-05-12T11:05:00',
  };
  page = mount(ContextFixture, {
    target: document.body,
    props: {
      data: snapshot({ active: null, sessions: [second, first] }),
      save,
      component: Sessions,
      pageProps: { counter: false },
    },
  });
});
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
  app.user = null;
  url.search = '';
  vi.resetAllMocks();
});

it('keeps same-day sessions separate and opens a filtered chart row by URL', async () => {
  await vi.waitFor(() =>
    [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Lihat data'),
  );
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent?.trim() === 'Lihat data')!
    .click();
  await tick();
  const rows = () => document.querySelectorAll('table[aria-label="Pendapatan per sesi"] tbody tr');
  expect(rows()).toHaveLength(10);
  expect(rows()[0]?.textContent).toContain('#0194038a-b000-7001-a000-000000000003');
  const status = field('status');
  status.value = 'draft';
  status.dispatchEvent(new Event('change', { bubbles: true }));
  await tick();
  url.search = '?status=draft';
  await tick();
  expect(rows()).toHaveLength(5);
  rows()[0]!.querySelector('button')!.click();
  expect(goto).toHaveBeenCalledWith(
    '/cash/sessions/0194038a-b000-7001-a000-000000000006' + url.search,
  );
});

it('clears every filter at once', async () => {
  url.search = '?start=2026-05-01&end=2026-05-12&status=draft';
  await tick();
  [...document.querySelectorAll('button')]
    .find((b) => b.textContent?.trim() === 'Reset filter')!
    .click();
  expect(goto).toHaveBeenCalledWith('/cash/sessions', {
    replace: true,
    shallow: true,
    state: {},
  });
});

it('pages a long session history', async () => {
  await unmount(page);
  const sessions = Array.from({ length: 12 }, (_, index) => ({
    ...active,
    id: '0194038a-b000-7001-a000-' + String(index + 1).padStart(12, '0'),
    status: 'posted' as const,
    closed: `2026-05-${String(index + 1).padStart(2, '0')}T10:00:00`,
    closing: '100',
    closer: 'owner',
  }));
  page = mount(ContextFixture, {
    target: document.body,
    props: {
      data: snapshot({ active: null, sessions }),
      save,
      component: Sessions,
      pageProps: { counter: false },
    },
  });
  await tick();
  const table = () => document.querySelector('table[aria-label="Daftar sesi"]')!;
  expect(table().querySelectorAll('tbody tr')).toHaveLength(10);
  const nav = document.querySelector('nav[aria-label="Halaman sesi"]')!;
  Array.from(nav.querySelectorAll('button')).at(-1)!.click();
  await vi.waitFor(() => expect(table().querySelectorAll('tbody tr')).toHaveLength(2));
});
