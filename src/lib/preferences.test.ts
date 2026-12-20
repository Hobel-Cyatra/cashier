import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRawSnippet, mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import { carbonTheme, loadPreferences, settings } from './preferences.svelte.js';
import Page from '../routes/+page.svelte';
import Layout from '../routes/+layout.svelte';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));
const show = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => ({ show }) }));

beforeEach(() => {
  Object.assign(settings, { ready: false, saving: false, error: '', theme: 'system' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('applies the system theme before showing the window and follows later OS changes', async () => {
  const query = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal('matchMedia', () => query);
  vi.mocked(invoke).mockResolvedValueOnce({ theme: 'system' });
  const root = document.documentElement;
  show.mockImplementation(() => root.getAttribute('theme'));
  const children = createRawSnippet(() => ({ render: () => '<div></div>' }));
  const layout = mount(Layout, { target: document.body, props: { children } });
  try {
    await vi.waitFor(() => expect(show).toHaveReturnedWith('g80'));
    query.matches = false;
    query.dispatchEvent(new Event('change'));
    await tick();
    expect(root.getAttribute('theme')).toBe('g10');
    expect(invoke).toHaveBeenCalledExactlyOnceWith('get_preferences');
  } finally {
    await unmount(layout);
    root.removeAttribute('theme');
    root.style.removeProperty('color-scheme');
  }
});

it('follows the OS only for the system preference', () => {
  expect(carbonTheme('system', false)).toBe('g10');
  expect(carbonTheme('system', true)).toBe('g80');
  expect(carbonTheme('dark', false)).toBe('g80');
  expect(carbonTheme('light', true)).toBe('g10');
});

it('uses a safe Indonesian message when startup fails', async () => {
  vi.mocked(invoke).mockRejectedValueOnce(new Error('sensitive database path'));
  await loadPreferences();
  expect(settings.ready).toBe(false);
  expect(settings.error).toMatch(/^Pengaturan tidak dapat dimuat/);
  expect(settings.error).not.toContain('sensitive');
});

it('restores the saved tile, saves a selection and rolls back a failed change', async () => {
  vi.mocked(invoke)
    .mockResolvedValueOnce({ theme: 'dark' })
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('technical details'));
  await loadPreferences();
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
    expect(invoke).toHaveBeenCalledWith('set_theme', { request: { theme: 'light' } });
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
