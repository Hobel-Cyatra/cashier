import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import Access from './Access.svelte';
import { app, can, hasModule, refresh, requestLogout, finishLeave } from '../app.svelte.js';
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
    user: { id: 1, owner: true, permissions: [], pins: [] },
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

it('prevents submitting an invalid owner and recalculates confirmation immediately', async () => {
  app.stage = 'owner';
  const target = document.body.appendChild(document.createElement('div'));
  const instance = mount(Access, { target });
  const set = async (id: string, text: string) => {
    const input = target.querySelector<HTMLInputElement>('#' + id)!;
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await tick();
    return input;
  };
  try {
    const submit = target.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(submit.disabled).toBe(true);
    expect((await set('name', 'Tika 123!Putri')).value).toBe('Tika Putri');
    expect((await set('username', 'Ad i_1')).value).toBe('adi1');
    await set('password', 'StrongPass');
    await set('confirm', 'StrongPass');
    expect(submit.disabled).toBe(false);
    await set('password', 'StrongPassChanged');
    expect(submit.disabled).toBe(true);
    expect(target.querySelector('#confirm')?.getAttribute('aria-invalid')).toBe('true');
  } finally {
    await unmount(instance);
    target.remove();
  }
});
it('clears stale permissions and private views after expiration', async () => {
  vi.mocked(invoke)
    .mockResolvedValueOnce({
      stage: 'home',
      ticket: '1',
      user: { owner: false, permissions: ['cash.account.read', 'user.role.update'], pins: [] },
    })
    .mockResolvedValueOnce({ stage: 'login' });
  await refresh();
  expect(hasModule('cash')).toBe(true);
  expect(hasModule('user')).toBe(false);
  expect(can('cash.transaction.post')).toBe(false);
  app.page = 'cash';
  await refresh();
  expect(app.user).toBeNull();
  expect(app.page).toBe('home');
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

it('requires a store mobile number and leaves the optional store telephone unrestricted', async () => {
  app.stage = 'store';
  const target = document.body.appendChild(document.createElement('div'));
  const instance = mount(Access, { target });
  const fill = async (key: string, value: string) => {
    const input = target.querySelector<HTMLInputElement>('#' + key)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();
  };
  try {
    await fill('name', 'Toko Kita');
    await fill('address', 'Jalan Panjang 10');
    await fill('phone', '+62 21');
    const submit = target.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(submit.disabled).toBe(true);
    expect(target.querySelector('#mobile')?.getAttribute('aria-invalid')).toBe('true');
    await fill('mobile', '0812345678');
    expect(submit.disabled).toBe(false);
    expect(target.querySelector<HTMLInputElement>('#phone')!.value).toBe('+62 21');
  } finally {
    await unmount(instance);
    target.remove();
  }
});
