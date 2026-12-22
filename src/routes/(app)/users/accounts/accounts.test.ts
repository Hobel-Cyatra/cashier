import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import { app } from '#lib/app.svelte.js';
import Accounts from './AccountsFixture.svelte';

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
  app.ticket = 'local-test';
  app.user = {
    id: '019d1000-4000-7000-8000-000000000001',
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
    accounts: [{ id: '019d1000-4000-7000-8000-000000000001', username: 'admin', owner: true }],
    roles: [
      {
        id: '019d1000-4000-7000-8000-000000000001',
        name: 'Kas Admin',
        archived: null,
        builtin: true,
        manageable: true,
      },
      {
        id: '019d1000-4000-7000-8000-000000000003',
        name: 'Kasir',
        archived: null,
        builtin: false,
        manageable: true,
      },
      {
        id: '019d1000-4000-7000-8000-000000000004',
        name: 'Kas Lama',
        archived: '2026-01-11',
        builtin: false,
        manageable: true,
      },
      {
        id: '019d1000-4000-7000-8000-000000000002',
        name: 'System Admin',
        archived: null,
        builtin: true,
        manageable: false,
      },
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
  instance = mount(Accounts, { target: document.body });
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
  const search = document.querySelector<HTMLInputElement>('[role=combobox]')!;
  expect(search.getAttribute('aria-invalid')).toBe('true');
  expect(document.getElementById(search.getAttribute('aria-describedby')!)?.textContent).toContain(
    'Pilih minimal satu peran aktif.',
  );
  document
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await tick();
  await vi.waitFor(() => expect(document.activeElement).toBe(search));
  search.click();
  await tick();
  const options = () => [...document.querySelectorAll<HTMLElement>('[role=option]')];
  expect(document.querySelector('form')!.contains(options()[0]!)).toBe(false);
  expect(options().map((option) => option.textContent?.trim())).toEqual(['Kas Admin', 'Kasir']);
  search.value = 'kasir';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
  expect(options().map((option) => option.textContent?.trim())).toEqual(['Kasir']);
  options()[0]!.click();
  await tick();
  expect(save.disabled).toBe(false);
  document.querySelector<HTMLButtonElement>('[aria-label="Hapus peran"]')!.click();
  await tick();
  expect(save.disabled).toBe(true);
  await vi.waitFor(() => expect(document.activeElement).toBe(search));
  search.value = '';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  search.click();
  await tick();
  for (const role of ['Kas Admin', 'Kasir']) {
    options()
      .find((option) => option.textContent?.trim() === role)!
      .click();
    await tick();
  }
  expect(save.disabled).toBe(false);
  save.click();
  await tick();
  expect(created).not.toHaveBeenCalled();
  document.querySelector<HTMLButtonElement>('.bx--modal.is-visible .bx--btn--primary')!.click();
  await vi.waitFor(() => expect(document.body.textContent).toContain('OneTimeTest1'));
  expect(created).toHaveBeenCalledWith(
    expect.objectContaining({
      request: expect.objectContaining({
        action: 'user',
        roles: ['019d1000-4000-7000-8000-000000000001', '019d1000-4000-7000-8000-000000000003'],
        id: null,
      }),
    }),
  );
  document.querySelector<HTMLButtonElement>('.bx--modal.is-visible .bx--modal-close')!.click();
  await vi.waitFor(() => expect(document.body.textContent).not.toContain('OneTimeTest1'));
});

it('keeps row actions icon-only and resets a password from the edit panel', async () => {
  app.stage = 'home';
  app.ticket = 'local-test';
  app.user = {
    id: '019d1000-4000-7000-8000-000000000001',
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
  const role = '019d1000-4000-7000-8000-000000000002';
  const account = {
    id: '019d1000-4000-7000-8000-000000000003',
    username: 'sari',
    name: 'Sari',
    address: '',
    mobile: '',
    phone: '',
    email: '',
    npwp: '',
    owner: false,
    manageable: true,
    state: 'active' as const,
    roles: [role],
  };
  const snapshot = {
    accounts: [
      {
        id: '019d1000-4000-7000-8000-000000000001',
        username: 'admin',
        name: 'Admin',
        owner: true,
        manageable: false,
        state: 'active' as const,
        roles: [],
      },
      account,
    ],
    roles: [{ id: role, name: 'Kasir', archived: null, builtin: false, manageable: true }],
  };
  const saved = vi.fn();
  vi.mocked(invoke).mockImplementation(async (command, args) => {
    if (command === 'admin_snapshot') return snapshot;
    if (command === 'admin_action') {
      saved(args);
      return null;
    }
    if (command === 'launch') return { user: app.user, stage: 'home', ticket: 'local-test' };
    throw new Error('Unexpected IPC');
  });
  instance = mount(Accounts, { target: document.body });
  await vi.waitFor(() => expect(button('Edit sari')).toBeTruthy());
  expect(button('Nonaktifkan sari')).toBeTruthy();
  expect(button('Reset Password')).toBeUndefined();
  button('Edit sari').click();
  await vi.waitFor(() => expect(button('Reset Password')).toBeTruthy());
  button('Reset Password').click();
  await tick();
  Array.from(document.querySelectorAll<HTMLButtonElement>('.bx--modal.is-visible button'))
    .find((b) => b.textContent?.trim() === 'Reset Password')!
    .click();
  await vi.waitFor(() =>
    expect(saved).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({ action: 'reset', id: account.id }),
      }),
    ),
  );
});
