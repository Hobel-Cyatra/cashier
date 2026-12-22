import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRawSnippet, mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import { app, finishLeave } from '#lib/app.svelte.js';
import { loadPreferences } from '#lib/preferences.svelte.js';
import { sessionRedirect } from '#lib/session-route.js';
import { isEntityId as match } from '../params.js';
import Layout from './+layout.svelte';
import Sidebar from '#lib/ui/ModuleSidebar.svelte';

const kit = vi.hoisted(() => ({
  beforeNavigate: vi.fn(),
  afterNavigate: vi.fn(),
  goto: vi.fn().mockResolvedValue(undefined),
}));
const win = vi.hoisted(() => ({
  show: vi.fn(),
  onCloseRequested: vi.fn(),
  listen: vi.fn(),
  destroy: vi.fn(),
}));
const shell = vi.hoisted(() => ({
  page: { url: new URL('http://localhost/cash/accounts'), data: { title: 'Akun Kas' } },
}));
vi.mock('$app/navigation', () => kit);
vi.mock('$app/state', () => ({ page: shell.page }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => win }));

const user = {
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
const children = createRawSnippet(() => ({ render: () => '<p>Private content</p>' }));
let mounted: ReturnType<typeof mount> | undefined;
const query = () => Object.assign(new EventTarget(), { matches: true });

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal('matchMedia', query);
  Object.assign(app, {
    user,
    ticket: 'ticket',
    stage: 'home',
    dirty: false,
    error: '',
    blocked: [],
    counter: false,
  });
  await loadPreferences('');
  win.onCloseRequested.mockResolvedValue(vi.fn());
  win.listen.mockResolvedValue(vi.fn());
});
afterEach(async () => {
  if (mounted) await unmount(mounted);
  finishLeave(false);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('reveals the window with the system theme and responds to an OS theme change', async () => {
  const media = query();
  vi.stubGlobal('matchMedia', () => media);
  const root = document.documentElement;
  win.show.mockImplementation(() => root.getAttribute('theme'));
  mounted = mount(Layout, { target: document.body, props: { children } });
  await vi.waitFor(() => expect(win.show).toHaveReturnedWith('g80'));
  media.matches = false;
  media.dispatchEvent(new Event('change'));
  await tick();
  expect(root.getAttribute('theme')).toBe('g10');
  expect(document.querySelector('header')?.textContent).toContain('Akun Kas');
  expect(document.body.textContent).not.toContain('Lokasi log kritis');
});

it.each(['hover', 'focus'])(
  'opens the theme tooltip in a portal on %s and dismisses it',
  async (trigger) => {
    mounted = mount(Layout, { target: document.body, props: { children } });
    await tick();
    const button = [...document.querySelectorAll<HTMLButtonElement>('header button')].find((node) =>
      node.textContent?.includes('Gunakan tema terang'),
    )!;
    expect(button.classList.contains('bx--tooltip__trigger')).toBe(false);
    if (trigger === 'hover') button.dispatchEvent(new MouseEvent('mouseenter'));
    else button.focus();
    await vi.waitFor(() => {
      expect(document.querySelector('[data-floating-portal]')?.textContent).toContain(
        'Gunakan tema terang',
      );
    });
    expect(button.querySelector('[data-floating-portal]')).toBeNull();
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[data-floating-portal]')).toBeNull());
    button.blur();
    button.dispatchEvent(new MouseEvent('mouseleave'));
    button.focus();
    await vi.waitFor(() => expect(document.querySelector('[data-floating-portal]')).not.toBeNull());
    await unmount(mounted);
    mounted = undefined;
    expect(document.querySelector('[data-floating-portal]')).toBeNull();
  },
);

it.each([-1, 1])(
  'replays an accepted history traversal (delta %i) once, and ignores duplicate requests',
  async (delta) => {
    mounted = mount(Layout, { target: document.body, props: { children } });
    const guard = kit.beforeNavigate.mock.calls[0]![0];
    const historyGo = vi.spyOn(history, 'go').mockImplementation(() => {});
    const event = {
      type: 'popstate',
      delta,
      to: { url: new URL('http://localhost/me/theme') },
      cancel: vi.fn(),
    };
    app.dirty = true;
    guard(event);
    expect(event.cancel).toHaveBeenCalledOnce();
    finishLeave(false);
    await tick();
    expect(historyGo).not.toHaveBeenCalled();
    expect(app.dirty).toBe(true);
    guard(event);
    guard(event);
    finishLeave(true);
    await tick();
    expect(historyGo).toHaveBeenCalledExactlyOnceWith(delta);
    expect(kit.goto).not.toHaveBeenCalled();
  },
);

it('keeps private screens hidden when launch requires setup or login', async () => {
  Object.assign(app, { user: null, stage: 'store', ticket: '' });
  mounted = mount(Layout, { target: document.body, props: { children } });
  await tick();
  expect(document.body.textContent).not.toContain('Private content');
  expect(kit.goto).toHaveBeenCalledWith('/setup/store', { replace: true });
  app.stage = 'login';
  expect(sessionRedirect('/cash/accounts')).toBe('/login');
  Object.assign(app, { user, stage: 'home', counter: true });
  expect(sessionRedirect('/')).toBe('/counter');
  expect(sessionRedirect('/counter/history')).toBeUndefined();
});

it('opens cross-window cash requests only for the allowed payload and permission', async () => {
  mounted = mount(Layout, { target: document.body, props: { children } });
  await tick();
  const listener = win.listen.mock.calls.find(([event]) => event === 'show-cash')![1];
  listener({ payload: 'sessions' });
  listener({ payload: 'unrecognized' });
  app.user = { ...user, owner: false };
  listener({ payload: 'settings' });
  expect(kit.goto).toHaveBeenCalledExactlyOnceWith('/cash/sessions');
  expect(invoke).not.toHaveBeenCalled();
});

it('asks before going home from a module and leaves only after confirmation', async () => {
  mounted = mount(Layout, { target: document.body, props: { children } });
  await tick();
  const home = [...document.querySelectorAll<HTMLButtonElement>('header button')].find((node) =>
    node.textContent?.includes('Beranda'),
  )!;
  home.click();
  await tick();
  expect(document.body.textContent).toContain('Kembali ke beranda?');
  expect(kit.goto).not.toHaveBeenCalled();
  [...document.querySelectorAll<HTMLButtonElement>('button')]
    .find((node) => node.textContent?.trim() === 'Batal')!
    .click();
  await tick();
  expect(document.body.textContent).not.toContain('Kembali ke beranda?');
  expect(kit.goto).not.toHaveBeenCalled();
  home.click();
  await tick();
  document.querySelector<HTMLButtonElement>('.bx--modal-footer .bx--btn--secondary')!.click();
  await tick();
  expect(document.body.textContent).not.toContain('Kembali ke beranda?');
  expect(kit.goto).not.toHaveBeenCalled();
  home.click();
  await tick();
  document.querySelector<HTMLButtonElement>('.bx--modal-footer .bx--btn--primary')!.click();
  await vi.waitFor(() => expect(kit.goto).toHaveBeenCalledExactlyOnceWith('/'));
});

it('ignores the home button when already on the home page', async () => {
  shell.page.url.pathname = '/';
  try {
    mounted = mount(Layout, { target: document.body, props: { children } });
    await tick();
    [...document.querySelectorAll<HTMLButtonElement>('header button')]
      .find((node) => node.textContent?.includes('Beranda'))!
      .click();
    await tick();
    expect(document.body.textContent).not.toContain('Kembali ke beranda?');
    expect(kit.goto).not.toHaveBeenCalled();
  } finally {
    shell.page.url.pathname = '/cash/accounts';
  }
});

it('confirms before closing the quick sale window from its home button', async () => {
  shell.page.url.pathname = '/counter/register/sale';
  app.counter = true;
  try {
    mounted = mount(Layout, { target: document.body, props: { children } });
    await tick();
    const home = [...document.querySelectorAll<HTMLButtonElement>('header button')].find((node) =>
      node.textContent?.includes('Beranda'),
    )!;
    home.click();
    await tick();
    expect(document.body.textContent).toContain('Kembali ke beranda?');
    expect(invoke).not.toHaveBeenCalledWith('close_counter', expect.anything());
    document.querySelector<HTMLButtonElement>('.bx--modal-footer .bx--btn--primary')!.click();
    await vi.waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('close_counter', { ticket: 'ticket' }),
    );
  } finally {
    app.counter = false;
    shell.page.url.pathname = '/cash/accounts';
  }
});

it('keeps the sidebar toggle focused in both directions', async () => {
  mounted = mount(Sidebar, {
    target: document.body,
    props: { items: [{ href: '/cash/accounts', label: 'Akun Kas' }] },
  });
  const button = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
  expect(document.querySelector('nav')?.contains(button())).toBe(true);
  expect(document.querySelector('nav [aria-current="page"]')?.textContent).toContain('Akun Kas');
  expect(document.querySelector('nav')?.textContent).not.toContain('Beranda');
  for (const expanded of ['false', 'true']) {
    button().click();
    await vi.waitFor(() => expect(button().getAttribute('aria-expanded')).toBe(expanded));
    expect(document.activeElement).toBe(button());
    expect(button().classList.contains('bx--tooltip__trigger')).toBe(false);
  }
});

it('matches only canonical UUIDv7 session paths', () => {
  expect(match(user.id)).toBe(true);
  for (const value of [
    '1',
    user.id.toUpperCase(),
    user.id.replace('-7001', '-4001'),
    user.id.replace('-a000', '-1000'),
  ])
    expect(match(value)).toBe(false);
});
