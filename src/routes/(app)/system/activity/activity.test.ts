import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import Activity from './+page.svelte';
import Rules from '../rules/+page.svelte';
import { SvelteURL } from 'svelte/reactivity';
import type { Data } from '#lib/admin/types.js';

let data: Data;
const url = new SvelteURL('http://localhost/system/activity');
vi.mock('$app/state', () => ({
  page: {
    get url() {
      return url;
    },
    state: {},
  },
}));
vi.mock('$app/navigation', () => ({
  replaceState: (next: string | URL) => {
    url.href = new URL(next, 'http://localhost').href;
  },
}));
vi.mock('#lib/admin/section.js', () => ({ getAdminSection: () => ({ data, save: vi.fn() }) }));

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }));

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
  data = { entries: [] };
  url.search = '';
  page = mount(Activity, { target });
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

function copyButton() {
  return target.querySelector<HTMLButtonElement>('[aria-label="Salin lokasi log"]')!;
}

it('copies the location inline and reports success', async () => {
  copy.mockResolvedValue(undefined);
  copyButton().click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain('Lokasi log disalin.'),
  );
  expect(copy).toHaveBeenCalledExactlyOnceWith(path);
  expect(target.textContent).toContain(path);
  expect(target.querySelector('.is-visible')).toBeNull();
});

it('shows the location inline in the activity list without a chart', async () => {
  expect(copyButton()).not.toBeNull();
  expect(target.textContent).toContain(path);
  expect(target.textContent).toContain('Daftar aktivitas');
  expect(target.textContent).not.toContain('Aktivitas per hari');
  expect(target.querySelector('svg.chart')).toBeNull();
});

it('keeps the path visible on failure and allows retrying without exposing technical errors', async () => {
  copy
    .mockRejectedValueOnce(new Error('private clipboard details'))
    .mockResolvedValueOnce(undefined);
  copyButton().click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain(
      'Lokasi log gagal disalin.',
    ),
  );
  expect(target.textContent).toContain(path);
  expect(target.textContent).not.toContain('private clipboard details');
  copyButton().click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain('Lokasi log disalin.'),
  );
  expect(copy).toHaveBeenCalledTimes(2);
});

it('preserves date filtering after removing the activity chart', async () => {
  await unmount(page);
  data = {
    entries: ['2026-12-20', '2026-12-21'].map((day, index) => ({
      id: '019d1000-4000-7000-8000-00000000000' + index,
      time: day + 'T09:00:00',
      module: 'system',
      entity: 'rule',
      operation: 'update',
      actor: 'admin',
      entityId: '019d1000-4000-7000-8000-00000000000' + index,
      notes: 'Entry ' + day,
    })),
  };
  page = mount(Activity, { target });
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
  data = { rules: [] };
  page = mount(Rules, { target });
  await tick();
  expect(button('Lokasi log kritis')).toBeUndefined();
});
