import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import { app } from '../app.svelte.js';
import Administration from './Administration.svelte';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));
const button = (label: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;
let instance: ReturnType<typeof mount>;
afterEach(async () => {
  await unmount(instance);
  document.body.replaceChildren();
  app.stage = 'loading';
  app.ticket = '';
  app.user = null;
  app.page = 'home';
  vi.resetAllMocks();
});
async function fill(key: string, value: string) {
  const field = document.getElementById(key) as HTMLInputElement;
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
}
it('requires an assigned role, confirms creation and only reveals the generated password once', async () => {
  app.stage = 'home';
  app.page = 'user';
  app.ticket = 'local-test';
  app.user = {
    id: 1,
    owner: true,
    name: 'Admin',
    username: 'admin',
    email: '',
    phone: '',
    mobile: '',
    npwp: '',
    address: '',
    permissions: [],
    pins: [],
  };
  const snapshot = {
    accounts: [{ id: 1, username: 'admin', owner: true }],
    roles: [
      { id: 1, name: 'Kas Admin', archived: null, builtin: true, manageable: true },
      { id: 2, name: 'System Admin', archived: null, builtin: true, manageable: false },
    ],
  };
  const created = vi.fn();
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    if (command === 'admin_snapshot') return snapshot;
    if (command === 'admin_action') {
      created(args);
      return 'OneTimeTest1';
    }
    if (command === 'launch') return { user: app.user, stage: 'home', ticket: 'local-test' };
    throw new Error('Unexpected IPC');
  });
  instance = mount(Administration, { target: document.body });
  await vi.waitFor(() => expect(button('Tambah pengguna')).toBeDefined());
  expect(button('Reset Password')).toBeUndefined();
  button('Tambah pengguna').click();
  await vi.waitFor(() => expect(document.getElementById('username')).toBeTruthy());
  await fill('name', 'Ananda');
  await fill('username', 'ananda');
  const save = document.querySelector<HTMLButtonElement>('button[type=submit]')!;
  expect(save.disabled).toBe(true);
  expect(document.body.textContent).toContain('Pilih minimal satu peran aktif.');
  expect(document.body.textContent).not.toContain('System Admin');
  document.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
  await tick();
  expect(save.disabled).toBe(false);
  save.click();
  await tick();
  expect(created).not.toHaveBeenCalled();
  document.querySelector<HTMLButtonElement>('.bx--modal.is-visible .bx--btn--primary')!.click();
  await vi.waitFor(() => expect(document.body.textContent).toContain('OneTimeTest1'));
  expect(created).toHaveBeenCalledWith(
    expect.objectContaining({
      request: expect.objectContaining({ action: 'user', roles: [1], id: null }),
    }),
  );
  document.querySelector<HTMLButtonElement>('.bx--modal.is-visible .bx--modal-close')!.click();
  await vi.waitFor(() => expect(document.body.textContent).not.toContain('OneTimeTest1'));
});
