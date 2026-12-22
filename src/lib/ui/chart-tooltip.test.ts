import { afterEach, expect, it, vi } from 'vitest';
import { fitChartTooltips } from './chart-tooltip.js';

let destroy: (() => void) | undefined;
afterEach(() => {
  destroy?.();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it.each([
  [-30, 100, 8, 100],
  [750, 100, 592, 100],
  [100, -30, 100, 8],
  [100, 580, 100, 512],
  [-30, -30, 8, 8],
  [750, 580, 592, 512],
  [100, 100, 100, 100],
  [7.75, 7.75, 7.75, 7.75],
])('keeps a chart tooltip at (%i, %i) within the viewport', async (left, top, x, y) => {
  const width = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(800);
  const height = vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(600);
  const holder = document.createElement('div');
  document.body.append(holder);
  destroy = fitChartTooltips(holder);
  const tooltip = document.createElement('div');
  tooltip.setAttribute('role', 'tooltip');
  tooltip.style.left = `${left! - 100}px`;
  tooltip.style.top = `${top! - 50}px`;
  const rect = () =>
    new DOMRect(100 + parseFloat(tooltip.style.left), 50 + parseFloat(tooltip.style.top), 200, 80);
  vi.spyOn(tooltip, 'getBoundingClientRect').mockImplementation(rect);
  holder.append(tooltip);
  await vi.waitFor(() => expect(rect().left).toBe(x));
  expect(rect().top).toBe(y);

  // Chart positioning and viewport changes must not accumulate the correction.
  tooltip.style.left = `${left! - 100}px`;
  window.dispatchEvent(new Event('resize'));
  await Promise.resolve();
  expect(rect().left).toBe(x);
  expect(rect().top).toBe(y);
  width.mockReturnValue(250);
  height.mockReturnValue(200);
  window.dispatchEvent(new Event('resize'));
  expect(rect().left).toBe(Math.min(x!, 42));
  expect(rect().top).toBe(Math.min(y!, 112));
  destroy();
  destroy = undefined;
  tooltip.style.left = `${left! - 100}px`;
  window.dispatchEvent(new Event('scroll'));
  await Promise.resolve();
  expect(tooltip.style.left).toBe(`${left! - 100}px`);
});
