import { expect, it } from 'vitest';
import { dailyBalances, hours, revenue } from './reports.js';
import type { Entry, Session } from './model.js';

const account = '0194038a-b000-7001-a000-000000000001';
const sessionId = '0194038a-b000-7001-a000-000000000002';

it('carries postings forward without counting drafts or pre-opening dates', () => {
  const entry: Entry = {
    id: '0194038a-b000-7001-a000-000000000011',
    kind: 'opening',
    description: '',
    status: 'posted',
    session: null,
    reversal: null,
    created: '2026-05-01T08:00:00',
    posted: '2026-05-02T08:00:00',
    lines: [{ account, amount: '123' }],
  };
  const entries: Entry[] = [
    entry,
    { ...entry, id: '0194038a-b000-7001-a000-000000000012', status: 'draft', posted: null },
    {
      ...entry,
      id: '0194038a-b000-7001-a000-000000000013',
      kind: 'session',
      session: sessionId,
      posted: '2026-05-04T08:00:00',
      lines: [{ account, amount: '-123.000001' }],
    },
  ];
  expect(
    dailyBalances(entries, account, '2026-05-01', '2026-05-05').map((point) => point.value),
  ).toEqual([123000000n, 123000000n, -1n, -1n]);
  expect(dailyBalances(entries, account, '2026-05-03', '2026-05-03')[0]?.value).toBe(123000000n);
});

it('counts the transfer once across midnight and excludes principal and platform from revenue', () => {
  const session: Session = {
    id: sessionId,
    status: 'draft',
    opened: '2026-05-11T23:30:00',
    closed: '2026-05-12T01:15:00',
    cashier: 'owner',
    closer: null,
    drawer: account,
    actual: '100',
    closing: null,
    discrepancy: '0',
    accounts: [],
    transactions: [
      {
        id: '0194038a-b000-7001-a000-000000000021',
        kind: 'transfer',
        created: '2026-05-12T00:11:00',
        cashier: 'owner',
        amount: '100000',
        fee: '3000',
        platformFee: '2500',
        total: '105500',
        notes: '',
        lines: [],
      },
    ],
  };
  expect(hours(session).map((point) => point.value)).toEqual([0n, 1n, 0n]);
  expect(revenue(session).map((point) => point.value)).toEqual([0n, 0n, 0n, 3000000000n, 0n]);
});
