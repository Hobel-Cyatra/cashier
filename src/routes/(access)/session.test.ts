import { afterEach, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { app, can, hasModule, refresh, requestLogout, finishLeave } from '#lib/app.svelte.js';
import { sessionRedirect } from '#lib/session-route.js';
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));
afterEach(() => {
  vi.resetAllMocks();
  app.stage = 'loading';
  app.ticket = '';
  app.user = null;
  app.dirty = false;
});

it('guards both drafts before logout and preserves them if the second window cancels', async () => {
  vi.mocked(invoke).mockResolvedValueOnce({
    stage: 'home',
    ticket: 'local',
    user: { id: '019d1000-4000-7000-8000-000000000001', owner: true, permissions: [], pins: [] },
  });
  await refresh();
  app.dirty = true;
  const first = requestLogout();
  expect(app.leaving).toBe(true);
  finishLeave(true);
  expect(await first).toBe(true);
  expect(app.dirty).toBe(true);
  const other = requestLogout(true);
  expect(app.leaving).toBe(true);
  finishLeave(false);
  expect(await other).toBe(false);
  expect(app.dirty).toBe(true);
  expect(vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd === 'logout')).toEqual([
    ['logout', { peerChecked: false, ticket: 'local' }],
  ]);
});

it('clears stale permissions and private views after expiration', async () => {
  vi.mocked(invoke)
    .mockResolvedValueOnce({
      stage: 'home',
      ticket: '1',
      user: { owner: false, permissions: ['cash.account.read', 'user.role.update'], pins: [] },
    })
    .mockResolvedValueOnce({ theme: 'system' })
    .mockResolvedValueOnce({ stage: 'login' });
  await refresh();
  expect(hasModule('cash')).toBe(true);
  expect(hasModule('user')).toBe(false);
  expect(can('cash.transaction.post')).toBe(false);
  await refresh();
  expect(app.user).toBeNull();
  expect(sessionRedirect('/cash/accounts')).toBe('/login');
  expect(app.ticket).toBe('');
});

it('keeps unsaved setup data protected during a session check', async () => {
  app.stage = 'store';
  app.dirty = true;
  vi.mocked(invoke).mockResolvedValueOnce({ stage: 'store' });
  await refresh();
  expect(app.dirty).toBe(true);
  app.dirty = false;
});
