import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { invoke } from '@tauri-apps/api/core';
import Page from './+page.svelte';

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
  page = mount(Page, { target });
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
  const trigger = button('Lokasi log');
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
