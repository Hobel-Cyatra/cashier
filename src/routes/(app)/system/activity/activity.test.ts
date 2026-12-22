import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRawSnippet, mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import AdminSection from '#lib/admin/AdminSection.svelte';
import { systemMenu } from '#lib/admin/menus.js';
import Activity from './+page.svelte';
import Entry from './[entry=entityId]/+page.svelte';
import { SvelteURL } from 'svelte/reactivity';
import { app } from '#lib/app.svelte.js';
import type { Data } from '#lib/admin/types.js';

let data: Data;
const url = new SvelteURL('http://localhost/system/activity');
const original = new URL(url.href);
const params: Record<string, string> = {};
vi.mock('$app/state', () => ({
  page: {
    get url() {
      return original;
    },
    get shallow() {
      return { url };
    },
    get params() {
      return params;
    },
    state: {},
  },
}));
vi.mock('$app/navigation', () => ({
  goto: (next: string | URL) => {
    url.href = new URL(next, 'http://localhost').href;
  },
}));
vi.mock('#lib/admin/section.js', () => ({
  setAdminSection: vi.fn(),
  getAdminSection: () => ({ data, save: vi.fn() }),
}));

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
  localStorage.clear();
  url.search = '';
  for (const key of Object.keys(params)) delete params[key];
  page = mount(Activity, { target });
  await tick();
});

afterEach(async () => {
  await unmount(page);
  target.remove();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  app.user = null;
});

function button(label: string) {
  return [...target.querySelectorAll<HTMLButtonElement>('button')].find(
    (node) => node.textContent?.trim() === label,
  )!;
}

function copyButton() {
  return target.querySelector<HTMLButtonElement>('[aria-label="Salin lokasi log kritis"]')!;
}

async function mountHeader(section: string) {
  await unmount(page);
  page = mount(AdminSection, {
    target,
    props: {
      item: systemMenu.find((item) => item.section === section)!,
      children: createRawSnippet(() => ({ render: () => '<div></div>' })),
    },
  });
  await tick();
}

it('copies the critical log location only on demand from the page heading', async () => {
  await mountHeader('activity');
  expect(target.querySelector('h1')?.parentElement?.contains(copyButton())).toBe(true);
  expect(vi.mocked(invoke).mock.calls.some(([command]) => command === 'log_path')).toBe(false);
  copy.mockResolvedValue(undefined);
  copyButton().click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain('Lokasi log disalin.'),
  );
  expect(copy).toHaveBeenCalledExactlyOnceWith(path);
  expect(target.textContent).not.toContain(path);
  expect(target.querySelector('.is-visible')).toBeNull();
});

it('keeps the location and copy control out of the table panel', async () => {
  expect(copyButton()).toBeNull();
  expect(target.textContent).not.toContain(path);
  expect(target.textContent).toContain('Daftar aktivitas');
  expect(target.textContent).not.toContain('Aktivitas per hari');
  expect(target.querySelector('svg.chart')).toBeNull();
});

it('keeps the path hidden on failure and allows retrying', async () => {
  await mountHeader('activity');
  copy
    .mockRejectedValueOnce(new Error('private clipboard details'))
    .mockResolvedValueOnce(undefined);
  copyButton().click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain(
      'Lokasi log gagal disalin.',
    ),
  );
  expect(target.textContent).not.toContain(path);
  expect(target.textContent).not.toContain('private clipboard details');
  copyButton().click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain('Lokasi log disalin.'),
  );
  expect(copy).toHaveBeenCalledTimes(2);
});

it('keeps filtering entries by the dates in the url', async () => {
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
  url.search = '?start=2026-12-21';
  page = mount(Activity, { target });
  await tick();
  expect(target.textContent).toContain('Entry 2026-12-21');
  expect(target.textContent).not.toContain('Entry 2026-12-20');
});

const entryId = '019d1000-4000-7000-8000-000000000001';
const entry = {
  id: entryId,
  time: '2026-12-20T09:00:00',
  module: 'system',
  entity: 'rule',
  operation: 'update',
  actor: 'admin',
  entityId: '019d1000-4000-7000-8000-000000000002',
  notes: 'Mengubah aturan',
};

function log(index: number, notes = 'Entry ' + index) {
  return {
    id: '019d1000-4000-7000-8000-' + String(index).padStart(12, '0'),
    time: `2026-12-${String(index).padStart(2, '0')}T09:00:00`,
    module: index % 2 ? 'cash' : 'system',
    entity: index % 2 ? 'account' : 'rule',
    operation: 'update',
    actor: 'admin',
    entityId: '019d1000-4000-7000-8000-' + String(index + 500).padStart(12, '0'),
    notes,
  };
}

it('hides entry ids in the list and copies them from the leftmost action', async () => {
  await unmount(page);
  data = { entries: [entry] };
  page = mount(Activity, { target });
  await tick();
  // The id stays available to screen readers and links, but is not shown in the record.
  expect(target.querySelector('thead')!.textContent).not.toContain('ID entitas');
  const table = target.querySelector('table')!.cloneNode(true) as Element;
  for (const hidden of table.querySelectorAll('.bx--visually-hidden, .bx--assistive-text'))
    hidden.remove();
  expect(table.textContent).not.toContain(entryId);
  expect(table.textContent).toContain('Mengubah aturan');
  target.querySelector<HTMLButtonElement>('td.copy button')!.click();
  await vi.waitFor(() =>
    expect(target.querySelector('[role="status"]')?.textContent).toContain('ID entri disalin.'),
  );
  expect(copy).toHaveBeenCalledExactlyOnceWith(entryId);
  expect(target.querySelector(`a[href="/system/activity/${entryId}"]`)).not.toBeNull();
});

it('renders one page at a time and pages through the rows', async () => {
  await unmount(page);
  data = { entries: Array.from({ length: 12 }, (_, index) => log(index + 1)) };
  page = mount(Activity, { target });
  await tick();
  expect(target.querySelectorAll('tbody tr')).toHaveLength(10);
  expect(target.textContent).toContain('Entry 12');
  expect(target.textContent).not.toContain('Entry 2');
  const nav = target.querySelector('nav[aria-label="Halaman aktivitas"]')!;
  expect(
    nav.compareDocumentPosition(target.querySelector('table')!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  Array.from(nav.querySelectorAll('button')).at(-1)!.click();
  await vi.waitFor(() => expect(target.querySelectorAll('tbody tr')).toHaveLength(2));
  expect(target.textContent).toContain('Entry 2');
  expect(target.textContent).toContain('Entry 1');
  const size = target.querySelector<HTMLSelectElement>('#page-size')!;
  size.value = '25';
  size.dispatchEvent(new Event('change', { bubbles: true }));
  await tick();
  expect(target.querySelectorAll('tbody tr')).toHaveLength(12);
});

it('searches rows across labels and notes', async () => {
  await unmount(page);
  data = {
    entries: [log(1, 'Alpha'), log(2, 'Beta'), log(3, 'Gamma')],
  };
  page = mount(Activity, { target });
  await tick();
  const search = target.querySelector<HTMLInputElement>('input[type="search"]')!;
  search.value = 'beta';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.waitFor(() => expect(target.querySelectorAll('tbody tr')).toHaveLength(1));
  expect(target.textContent).toContain('Beta');
});

it('filters rows by module and enables the entity filter only with a module', async () => {
  await unmount(page);
  data = { entries: [log(1), log(2), { ...log(3), entity: 'transaction' }] };
  page = mount(Activity, { target });
  await tick();
  const moduleSelect = target.querySelector<HTMLSelectElement>('#module-filter')!;
  const entitySelect = target.querySelector<HTMLSelectElement>('#entity-filter')!;
  const options = () => Array.from(entitySelect.options, (option) => option.text);
  expect(entitySelect.disabled).toBe(true);
  expect(options()).toEqual(['Pilih modul dulu']);
  moduleSelect.value = 'cash';
  moduleSelect.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(target.querySelectorAll('tbody tr')).toHaveLength(2));
  expect(entitySelect.disabled).toBe(false);
  expect(options()).toEqual(['Semua entitas', 'Akun', 'Transaksi']);
  entitySelect.value = 'transaction';
  entitySelect.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(target.querySelectorAll('tbody tr')).toHaveLength(1));
  expect(target.textContent).toContain('Entry 3');
  moduleSelect.value = 'system';
  moduleSelect.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(options()).toEqual(['Semua entitas', 'Aturan keterangan']));
  expect(entitySelect.value).toBe('');
  expect(target.textContent).toContain('Entry 2');
  moduleSelect.value = '';
  moduleSelect.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(entitySelect.disabled).toBe(true));
  expect(target.querySelectorAll('tbody tr')).toHaveLength(3);
});

it('resets every filter at once', async () => {
  await unmount(page);
  data = { entries: [log(1), log(2)] };
  url.search = '?start=2026-12-01&end=2026-12-31';
  page = mount(Activity, { target });
  await tick();
  const search = target.querySelector<HTMLInputElement>('input[type="search"]')!;
  search.value = 'entry';
  search.dispatchEvent(new Event('input', { bubbles: true }));
  const moduleSelect = target.querySelector<HTMLSelectElement>('#module-filter')!;
  moduleSelect.value = 'cash';
  moduleSelect.dispatchEvent(new Event('change', { bubbles: true }));
  await tick();
  button('Reset filter').click();
  await vi.waitFor(() => expect(url.search).toBe(''));
  expect(search.value).toBe('');
  expect(moduleSelect.value).toBe('');
  expect(target.querySelector<HTMLSelectElement>('#entity-filter')!.disabled).toBe(true);
  expect(target.querySelectorAll('tbody tr')).toHaveLength(2);
});

it('hides optional columns but never time or actions', async () => {
  await unmount(page);
  data = { entries: [entry] };
  page = mount(Activity, { target });
  await tick();
  expect(target.querySelector('th.module')).not.toBeNull();
  const trigger = target.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!;
  expect(trigger.querySelector('svg')).not.toBeNull();
  trigger.click();
  await tick();
  const items = [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')];
  expect(items.map((item) => item.textContent?.trim())).toEqual([
    'Modul',
    'Entitas',
    'Operasi',
    'Pelaku',
    'Catatan',
  ]);
  items[0]!.click();
  await vi.waitFor(() => expect(target.querySelector('th.module')).toBeNull());
  await unmount(page);
  page = mount(Activity, { target });
  await tick();
  expect(target.querySelector('th.module')).toBeNull();
  expect(target.querySelector('th.time')).not.toBeNull();
  expect(target.querySelector('th.actions')).not.toBeNull();
});

it('sorts rows by time and offers custom page sizes', async () => {
  await unmount(page);
  data = { entries: [log(1), log(2), log(3)] };
  page = mount(Activity, { target });
  await tick();
  expect(target.querySelector('tbody tr')!.textContent).toContain('Entry 3');
  target.querySelector<HTMLButtonElement>('.sort')!.click();
  await tick();
  expect(target.querySelector('tbody tr')!.textContent).toContain('Entry 1');
  expect(
    [...target.querySelectorAll('#page-size option')].map((o) => o.textContent?.trim()),
  ).toEqual(['10', '25', '50', '100']);
});

it('applies date range presets and caps dates at today', async () => {
  const startInput = target.querySelector<HTMLInputElement>('#start')!;
  const endInput = target.querySelector<HTMLInputElement>('#end')!;
  expect(startInput.max).toBe(endInput.max);
  expect(startInput.max).not.toBe('');
  expect(button('Semua tanggal').getAttribute('aria-pressed')).toBe('true');
  button('7 hari terakhir').click();
  await vi.waitFor(() => expect(url.searchParams.get('start')).toBeTruthy());
  expect(url.searchParams.get('end')).toBe(startInput.max);
  expect(startInput.value).toBe(url.searchParams.get('start'));
  expect(endInput.value).toBe(url.searchParams.get('end'));
  expect(button('7 hari terakhir').getAttribute('aria-pressed')).toBe('true');
  expect(button('Semua tanggal').getAttribute('aria-pressed')).toBe('false');
  [...target.querySelectorAll<HTMLButtonElement>('button')]
    .find((node) => node.textContent?.trim() === 'Semua tanggal')!
    .click();
  await vi.waitFor(() => expect(url.searchParams.get('start')).toBeNull());
  expect(startInput.value).toBe('');
  expect(endInput.value).toBe('');
  button('Hari ini').click();
  await tick();
  expect(startInput.value).toBe(startInput.max);
  expect(endInput.value).toBe(endInput.max);
  expect(button('Hari ini').getAttribute('aria-pressed')).toBe('true');
  button('Bulan ini').click();
  await tick();
  expect(button('Bulan ini').getAttribute('aria-pressed')).toBe('true');
  expect(target.querySelectorAll('fieldset [aria-pressed="true"]')).toHaveLength(1);
  button('Reset filter').click();
  await tick();
  expect(button('Semua tanggal').getAttribute('aria-pressed')).toBe('true');
  expect(startInput.value).toBe('');
  expect(endInput.value).toBe('');
});

it('keeps both row actions visible for an owner', async () => {
  await unmount(page);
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
  data = { entries: [entry] };
  page = mount(Activity, { target });
  await tick();
  expect(target.querySelectorAll('td.actions :is(button, a)')).toHaveLength(2);
  expect(target.querySelector(`td.actions a[href="/system/activity/${entryId}"]`)).not.toBeNull();
});

it('shows one entry by id on the detail page', async () => {
  await unmount(page);
  data = { entries: [entry] };
  params.entry = entryId;
  page = mount(Entry, { target });
  await tick();
  expect(target.textContent).toContain('Detail aktivitas');
  expect(target.textContent).toContain(entryId);
  expect(target.textContent).toContain('Mengubah aturan');
});

it('reports a missing entry on the detail page', async () => {
  await unmount(page);
  data = { entries: [] };
  params.entry = entryId;
  page = mount(Entry, { target });
  await tick();
  expect(target.textContent).toContain('Entri aktivitas tidak ditemukan.');
});

it('does not show the log-location action on the transaction rules page', async () => {
  await mountHeader('rules');
  expect(copyButton()).toBeNull();
});
