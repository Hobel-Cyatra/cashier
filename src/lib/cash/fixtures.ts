import type { Session, Snapshot } from './model.js';

export const ids = {
  cash: '0194038a-b000-7001-a000-000000000001',
  bank: '0194038a-b000-7001-a000-000000000002',
  session: '0194038a-b000-7001-a000-000000000003',
  tariffLow: '0194038a-b000-7001-a000-000000000004',
  tariffHigh: '0194038a-b000-7001-a000-000000000005',
};

export const active: Session = {
  id: ids.session,
  status: 'active',
  opened: '2026-05-11T23:30:00',
  closed: null,
  cashier: 'owner',
  closer: null,
  drawer: ids.cash,
  actual: '100',
  closing: null,
  discrepancy: '0',
  accounts: [ids.cash, ids.bank].map((account) => ({
    account,
    opening: '100',
    adjustment: '0',
    incoming: '0',
    outgoing: '0',
    balance: '100',
  })),
  transactions: [],
};

const defaults = { receiver: ids.cash, source: ids.bank, feeAccount: ids.cash };

export function snapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    accounts: [
      { id: ids.cash, kind: 'cash', name: 'Laci', balance: '100', active: true },
      { id: ids.bank, kind: 'bank', name: 'Bank', balance: '100', active: true },
    ],
    active,
    sessions: [],
    rules: {},
    transactions: [],
    blockers: [],
    settings: {
      sale: ids.cash,
      voucher: ids.bank,
      withdrawal: { ...defaults, source: ids.cash },
      transfer: defaults,
      topup: defaults,
      platformFee: '0',
      platformSource: ids.bank,
    },
    tariffs: [
      { id: ids.tariffLow, kind: 'transfer', lower: '0', upper: '100000', fee: '3000' },
      { id: ids.tariffHigh, kind: 'transfer', lower: '100000', upper: '200000', fee: '5000' },
    ],
    ...overrides,
  };
}
