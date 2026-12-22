import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import type { Session, Snapshot } from '#lib/cash/model.js';
import Payment from './Payment.svelte';

const cash = '0194038a-b000-7001-a000-000000000001';
const bank = '0194038a-b000-7001-a000-000000000002';
const sessionId = '0194038a-b000-7001-a000-000000000003';
const active: Session = {
  id: sessionId,
  status: 'active',
  opened: '2026-05-11T23:30:00',
  closed: null,
  cashier: 'owner',
  closer: null,
  drawer: cash,
  actual: '100',
  closing: null,
  discrepancy: '0',
  accounts: [cash, bank].map((account) => ({
    account,
    opening: '100',
    adjustment: '0',
    incoming: '0',
    outgoing: '0',
    balance: '100',
  })),
  transactions: [],
};
const defaults = { receiver: cash, source: bank, feeAccount: cash };
const data: Snapshot = {
  accounts: [
    { id: cash, kind: 'cash', name: 'Laci', balance: '100', active: true },
    { id: bank, kind: 'bank', name: 'Bank', balance: '100', active: true },
  ],
  active,
  sessions: [],
  rules: {},
  transactions: [],
  blockers: [],
  settings: {
    sale: cash,
    voucher: bank,
    withdrawal: { ...defaults, source: cash },
    transfer: defaults,
    topup: defaults,
    platformFee: '0',
    platformSource: bank,
  },
  tariffs: [
    {
      id: '0194038a-b000-7001-a000-000000000004',
      kind: 'transfer',
      lower: '0',
      upper: '100000',
      fee: '3000',
    },
    {
      id: '0194038a-b000-7001-a000-000000000005',
      kind: 'transfer',
      lower: '100000',
      upper: '200000',
      fee: '5000',
    },
  ],
};

let page: ReturnType<typeof mount>;
const save = vi.fn().mockResolvedValue(undefined);
const field = (name: string) => document.getElementById(name) as HTMLInputElement;
async function type(name: string, value: string) {
  const input = field(name);
  input.focus();
  input.value = value;
  input.dispatchEvent(
    new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await tick();
}
const button = (label: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;

beforeEach(() => {
  app.user = {
    id: cash,
    owner: true,
    permissions: [],
    pins: [],
    username: 'owner',
    name: 'Owner',
    address: '',
    mobile: '',
    phone: '',
    email: '',
    npwp: '',
  };
  page = mount(Payment, {
    target: document.body,
    props: { data, session: active, kind: 'transfer', digit: '', save },
  });
});
afterEach(async () => {
  await unmount(page);
  document.body.replaceChildren();
  app.user = null;
  vi.resetAllMocks();
});

it('previews exact tariffs immediately and resets just the service fee across ranges', async () => {
  await type('amount', '100000');
  expect(field('fee').value).toBe('3.000');
  await type('platformFee', '2500');
  expect(document.body.textContent).toContain('Rp105.500');
  await type('fee', '4000');
  await type('receiver', bank);
  await type('amount', '100000,000001');
  expect(field('fee').value).toBe('5.000');
  expect(field('receiver').value).toBe(bank);
  expect(document.body.textContent).toContain('Rp107.500,000001');
  await type('amount', '200001');
  expect(field('fee').value).toBe('');
  expect(document.body.textContent).toContain('Belum ada tarif transfer');
  expect(button('Simpan').disabled).toBe(true);
  await type('amount', '100000');
  expect(button('Simpan').disabled).toBe(false);
  button('Simpan').click();
  await tick();
  expect(document.querySelector('.bx--modal.is-visible')?.textContent).toContain('Rp105.500');
});
