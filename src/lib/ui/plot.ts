import { formatMoney } from './money.js';

export type Point = { label: string; group: string; value: bigint };
export type Kind = 'horizontal' | 'line' | 'grouped' | 'stacked' | 'bar';
export type Datum = { label?: string; group: string; data?: { sharedStackKey: string } };

export function plotIndex(data: Point[], datum: Datum) {
  const label = datum.label ?? datum.data?.sharedStackKey;
  return data.findIndex((p) => p.label === label && p.group === datum.group);
}

export function displayValue(value: bigint, money: boolean) {
  return money ? formatMoney(value) : value.toLocaleString('id-ID');
}

// Generate exact tick labels before projecting their positions to SVG coordinates.
export function plotAxis(data: Point[], stacked: boolean, money: boolean) {
  let low = 0n,
    high = 0n;
  const sums = new Map<string, bigint>();
  for (const { label, value } of data) {
    const key = (value < 0n ? '-' : '+') + label;
    const total = stacked ? (sums.get(key) ?? 0n) + value : value;
    if (stacked) sums.set(key, total);
    if (total < low) low = total;
    if (total > high) high = total;
  }
  if (low === high) high = money ? 1000000n : 1n;
  let step = 1n;
  while (step * 10n < high - low) step *= 10n;
  if (step * 5n < high - low) step *= 2n;
  const start = -((-low + step - 1n) / step) * step;
  const end = ((high + step - 1n) / step) * step;
  const labels = new Map<number, string>();
  for (let n = start; n <= end; n += step) labels.set(Number(n), displayValue(n, money));
  return {
    domain: [Number(start), Number(end)],
    ticks: {
      values: [...labels.keys()],
      formatter: (n: number | Date) => (typeof n === 'number' ? (labels.get(n) ?? '') : ''),
    },
    stacked,
    includeZero: true,
    mapsTo: 'value',
  };
}
