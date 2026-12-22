import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import { carbonTheme, loadPreferences, selectTheme, settings } from './preferences.svelte.js';
import Page from './ThemePicker.svelte';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));

beforeEach(async () => {
  await loadPreferences('');
  Object.assign(settings, { ready: false, saving: false, error: '', theme: 'system' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('ignores late preference reads after switching users or signing out', async () => {
  const old = Promise.withResolvers<{ theme: string }>();
  vi.mocked(invoke).mockReturnValueOnce(old.promise).mockResolvedValueOnce({ theme: 'light' });
  const pending = loadPreferences('first');
  await loadPreferences('second');
  old.resolve({ theme: 'dark' });
  await pending;
  expect(settings.theme).toBe('light');
  await loadPreferences('');
  await selectTheme('dark');
  expect(settings.theme).toBe('system');
  expect(invoke).toHaveBeenCalledTimes(2);
});

it('does not roll back the next user’s theme on a late save failure', async () => {
  const pending = Promise.withResolvers<void>();
  vi.mocked(invoke)
    .mockResolvedValueOnce({ theme: 'dark' })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ theme: 'light' });
  await loadPreferences('first');
  const saving = selectTheme('system');
  await loadPreferences('second');
  pending.reject(new Error('stale write'));
  await saving;
  expect(settings.theme).toBe('light');
  expect(settings.error).toBe('');
});

it('follows the OS only for the system preference', () => {
  expect(carbonTheme('system', false)).toBe('g10');
  expect(carbonTheme('system', true)).toBe('g80');
  expect(carbonTheme('dark', false)).toBe('g80');
  expect(carbonTheme('light', true)).toBe('g10');
});

it('uses a safe Indonesian message when startup fails', async () => {
  vi.mocked(invoke).mockRejectedValueOnce(new Error('sensitive database path'));
  await loadPreferences('first');
  expect(settings.ready).toBe(false);
  expect(settings.error).toMatch(/^Pengaturan tidak dapat dimuat/);
  expect(settings.error).not.toContain('sensitive');
});

it('restores the saved tile, saves a selection and rolls back a failed change', async () => {
  vi.mocked(invoke)
    .mockResolvedValueOnce({ theme: 'dark' })
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('technical details'));
  await loadPreferences('first');
  const target = document.body.appendChild(document.createElement('div'));
  const page = mount(Page, { target });
  const tile = (value: string) =>
    target.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
  try {
    await tick();
    expect(tile('dark').checked).toBe(true);
    tile('light').click();
    await tick();
    await vi.waitFor(() => expect(settings.saving).toBe(false));
    await tick();
    expect(invoke).toHaveBeenCalledWith('set_theme', {
      ticket: 'first',
      request: { theme: 'light' },
    });
    expect(settings.theme).toBe('light');
    tile('system').click();
    await tick();
    expect(invoke).toHaveBeenCalledTimes(3);
    await vi.waitFor(() => expect(target.textContent).toContain('Tema gagal disimpan'));
    expect(tile('light').checked).toBe(true);
    expect(target.textContent).not.toContain('technical details');
  } finally {
    await unmount(page);
    target.remove();
  }
});
