import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import Page from './+page.svelte';
import System from '../lib/admin/System.svelte';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));
vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    label: 'main',
    onCloseRequested: async () => () => {},
    listen: async () => () => {},
  }),
}));

const path = 'C:\\test-data\\critical.log';
let page: ReturnType<typeof mount>;
let target: HTMLDivElement;
const copy = vi.fn();

beforeEach(async () => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } });
  vi.mocked(invoke).mockImplementation(async (command) =>
    command === 'log_path' ? path : { stage: 'login' },
  );
  target = document.body.appendChild(document.createElement('div'));
  page = mount(System, { target, props: { data: { entries: [] }, save: vi.fn() } });
  await tick();
});

afterEach(async () => {
  await unmount(page);
  target.remove();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function button(label: string) {
  return [...target.querySelectorAll<HTMLButtonElement>('button')].find(
    (node) => node.textContent?.trim() === label,
  )!;
}

async function open() {
  const trigger = button('Lokasi log kritis');
  trigger.focus();
  trigger.click();
  await vi.waitFor(() => expect(target.querySelector('.is-visible')).not.toBeNull());
  return trigger;
}

it('waits for clipboard success before closing and restores focus to the trigger', async () => {
  let finish!: () => void;
  copy.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
  const trigger = await open();
  button('Salin lokasi').click();
  await tick();
  expect(copy).toHaveBeenCalledExactlyOnceWith(path);
  expect(target.querySelector('.is-visible')).not.toBeNull();
  expect(button('Salin lokasi').disabled).toBe(true);
  finish();
  await vi.waitFor(() => expect(target.querySelector('.is-visible')).toBeNull());
  expect(document.activeElement).toBe(trigger);
});

it('shows the small location action in the activity list without a chart or global action', async () => {
  expect(button('Lokasi log kritis').classList.contains('bx--btn--sm')).toBe(true);
  expect(target.textContent).toContain('Daftar aktivitas');
  expect(target.textContent).not.toContain('Aktivitas per hari');
  expect(target.querySelector('svg.chart')).toBeNull();
  const shell = mount(Page, { target });
  try {
    await tick();
    expect(target.querySelector('header')?.textContent).not.toContain('Lokasi log');
  } finally {
    await unmount(shell);
  }
});

it('keeps the path visible on failure and allows retrying without exposing technical errors', async () => {
  copy
    .mockRejectedValueOnce(new Error('private clipboard details'))
    .mockResolvedValueOnce(undefined);
  const trigger = await open();
  button('Salin lokasi').click();
  await vi.waitFor(() =>
    expect(target.querySelector('.is-visible [role="alert"]')?.textContent).toContain('Coba lagi'),
  );
  expect(target.querySelector('.is-visible')).not.toBeNull();
  expect(target.querySelector('.path')?.textContent).toBe(path);
  expect(target.textContent).not.toContain('private clipboard details');
  button('Coba lagi').click();
  await vi.waitFor(() => expect(target.querySelector('.is-visible')).toBeNull());
  expect(copy).toHaveBeenCalledTimes(2);
  expect(document.activeElement).toBe(trigger);
});

it('preserves date filtering after removing the activity chart', async () => {
  await unmount(page);
  page = mount(System, {
    target,
    props: {
      save: vi.fn(),
      data: {
        entries: ['2026-12-20', '2026-12-21'].map((day, index) => ({
          id: index + 1,
          time: day + 'T09:00:00',
          module: 'system',
          entity: 'rule',
          operation: 'update',
          actor: 'admin',
          entityId: index + 1,
          notes: 'Entry ' + day,
        })),
      },
    },
  });
  await tick();
  const start = target.querySelector<HTMLInputElement>('#start')!;
  start.value = '2026-12-21';
  start.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
  expect(target.textContent).toContain('Entry 2026-12-21');
  expect(target.textContent).not.toContain('Entry 2026-12-20');
  start.value = '';
  start.dispatchEvent(new Event('input', { bubbles: true }));
  await tick();
  expect(target.textContent).toContain('Entry 2026-12-20');
});

it('does not show the log-location action on the transaction rules page', async () => {
  await unmount(page);
  page = mount(System, { target, props: { data: { rules: [] }, save: vi.fn() } });
  await tick();
  expect(button('Lokasi log kritis')).toBeUndefined();
});
