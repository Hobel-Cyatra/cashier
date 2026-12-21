import { describe, expect, it } from 'vitest';
import { decimal, formatMoney, parseMoney, units } from './money.js';

describe('exact six-place money', () => {
  it.each([
    ['2600000,897650', '2.600.000,89765', '2600000.89765', 2600000897650n],
    ['9256009,220000', '9.256.009,22', '9256009.22', 9256009220000n],
    ['10000,000000', '10.000', '10000', 10000000000n],
    ['10000,000001', '10.000,000001', '10000.000001', 10000000001n],
    ['0,010020', '0,01002', '0.01002', 10020n],
    ['-0,000001', '-0,000001', '-0.000001', -1n],
    ['-0,', '0', '0', 0n],
    [
      '9.223.372.036.854,775807',
      '9.223.372.036.854,775807',
      '9223372036854.775807',
      9223372036854775807n,
    ],
    [
      '-9223372036854,775808',
      '-9.223.372.036.854,775808',
      '-9223372036854.775808',
      -9223372036854775808n,
    ],
  ] as const)('preserves %s in storage, preview and IPC', (raw, localized, canonical, exact) => {
    expect(parseMoney(raw)).toBe(exact);
    expect(parseMoney(localized)).toBe(exact);
    expect(formatMoney(exact)).toBe(localized);
    expect(decimal(exact)).toBe(canonical);
    expect(units(canonical)).toBe(exact);
  });

  it.each([
    '',
    '-',
    '1,2345678',
    '10.00',
    '1.0.000',
    '1.2345',
    '1,0.123',
    '12e3',
    ' Rp2',
    '0,5,2',
    '9223372036854,775808',
    '-9223372036854,775809',
  ])('rejects %s without rounding', (raw) => {
    expect(parseMoney(raw)).toBeNull();
  });

  it('never coerces malformed IPC numbers', () => {
    for (const raw of ['1.2345678', '0,5', '1e6', '', '5.', '+2']) {
      expect(() => units(raw)).toThrow();
    }
  });

  it('adds decimal input without floating-point drift', () => {
    expect(formatMoney(parseMoney('0,1')! + parseMoney('0,2')!)).toBe('0,3');
  });
});
