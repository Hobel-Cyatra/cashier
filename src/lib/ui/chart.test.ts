import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import Chart from './Chart.svelte';
import { plotAxis, plotIndex } from './plot.js';

const data = [
  { label: 'Hari ini', group: 'Masuk', value: 9223372036854775807n },
  { label: 'Hari ini', group: 'Keluar', value: 9223372036854775806n },
  { label: 'Kemarin', group: 'Masuk', value: 0n },
  { label: 'Kemarin', group: 'Keluar', value: -1n },
];
let chart: ReturnType<typeof mount> | undefined;
afterEach(async () => {
  if (chart) await unmount(chart);
  chart = undefined;
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

it('uses exact record identity for stacked and plain points sharing a drawing coordinate', () => {
  expect(plotIndex(data, { group: 'Masuk', data: { sharedStackKey: 'Hari ini' } })).toBe(0);
  expect(plotIndex(data, { group: 'Keluar', label: 'Hari ini' })).toBe(1);
  expect(plotIndex(data, { group: 'Keluar', label: 'Lusa' })).toBe(-1);
});

it('bounds stacked sums on either side of zero, including tiny values', () => {
  const axis = plotAxis(data, true, true);
  expect(axis.domain[0]).toBeLessThan(0);
  expect(axis.domain[1]).toBeGreaterThanOrEqual(1.8446744073709552e19);
  expect(axis.ticks.formatter(0)).toBe('0');
  const small = plotAxis(data.slice(2), false, true);
  expect(small.ticks.formatter(-1)).toBe('-0,000001');
});

it('keeps exact values and selection accessible on chart failure and retry', async () => {
  const onselect = vi.fn();
  chart = mount(Chart, {
    target: document.body,
    props: { title: 'Pendapatan', kind: 'stacked', data, onselect },
  });
  await tick();
  const button = (text: string) =>
    Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === text)!;
  await vi.waitFor(() => expect(document.body.textContent).toContain('Grafik gagal dimuat.'));
  button('Coba lagi').click();
  button('Lihat data').click();
  await tick();
  const rows = () => document.querySelectorAll('tbody tr');
  expect(rows()).toHaveLength(4);
  expect(rows()[0]!.textContent).toContain('9.223.372.036.854,775807');
  expect(rows()[1]!.textContent).toContain('9.223.372.036.854,775806');
  expect(rows()[2]!.textContent).toContain('0');
  rows()[1]!.querySelector('button')!.click();
  expect(onselect).toHaveBeenCalledWith('Hari ini', 'Keluar');
  const group = document.querySelector('select')!;
  group.value = 'Masuk';
  group.dispatchEvent(new Event('change', { bubbles: true }));
  await tick();
  expect(rows()).toHaveLength(2);
  expect(rows()[1]!.textContent).toContain('Kemarin');
});

it('shows the empty state only when records are absent', async () => {
  chart = mount(Chart, {
    target: document.body,
    props: { title: 'Aktivitas', kind: 'bar', data: [], money: false },
  });
  await tick();
  expect(document.body.textContent).toContain('Tidak ada data yang sesuai.');
  expect(document.querySelector('table')).toBeNull();
});

it.each(['stacked', 'bar', 'grouped', 'horizontal', 'line'] as const)(
  'connects Carbon %s clicks to the matching source record',
  async (kind) => {
    // jsdom has no layout engine. d3 queries SVG transform lists during transitions.
    Object.defineProperty(SVGElement.prototype, 'transform', {
      configurable: true,
      value: { baseVal: { consolidate: () => null } },
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
    const onselect = vi.fn();
    const rows =
      kind === 'stacked' || kind === 'grouped' ? data : data.filter((p) => p.group === 'Masuk');
    chart = mount(Chart, {
      target: document.body,
      props: { title: 'Aktivitas', kind, data: rows, onselect },
    });
    const marks = () => document.querySelectorAll(kind === 'line' ? 'circle.dot' : 'path.bar');
    await vi.waitFor(() => expect(marks()).toHaveLength(rows.length), { timeout: 5000 });
    marks()[0]!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(document.querySelector('.content-box')?.textContent).toContain(
      '9.223.372.036.854,775807',
    );
    marks()[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('Hari ini', 'Masuk');
  },
  8000,
);
