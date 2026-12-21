import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import type { Snapshot, Session, Entry } from './model.js';
import { dailyBalances, hours, revenue } from './reports.js';

const denied = vi.hoisted(() => new Set<string>());
const call = vi.hoisted(() => vi.fn());
vi.mock('../app.svelte.js', () => ({
  app: { user: { id: 1, username: 'owner' }, revision: 0, dirty: false, title: '' },
  call,
  go: vi.fn(),
  can: (code: string) => !denied.has(code),
  issue: (error: unknown) => error,
  allowLeave: async () => true,
}));

const defaults = { receiver: 1, source: 2, feeAccount: 1 };
const active: Session = {
  id: 42,
  status: 'active',
  opened: '2026-05-11T23:30:00',
  closed: null,
  cashier: 'owner',
  closer: null,
  drawer: 1,
  actual: '100',
  closing: null,
  discrepancy: '0',
  accounts: [1, 2].map((account) => ({
    account,
    opening: '100',
    adjustment: '0',
    incoming: '0',
    outgoing: '0',
    balance: '100',
  })),
  transactions: [],
};
const data: Snapshot = {
  accounts: [
    { id: 1, kind: 'cash', name: 'Laci', balance: '100', active: true },
    { id: 2, kind: 'bank', name: 'Bank', balance: '100', active: true },
  ],
  active,
  sessions: [],
  rules: {},
  transactions: [],
  blockers: [],
  settings: {
    sale: 1,
    voucher: 2,
    withdrawal: { ...defaults, source: 1 },
    transfer: defaults,
    topup: defaults,
    platformFee: '0',
    platformSource: 2,
  },
  tariffs: [
    { id: 1, kind: 'transfer', lower: '0', upper: '100000', fee: '3000' },
    { id: 2, kind: 'transfer', lower: '100000', upper: '200000', fee: '5000' },
  ],
};

let page: ReturnType<typeof mount> | undefined;
const field = (name: string) => document.getElementById(name) as HTMLInputElement;
async function render(snapshot = data, counter = true, initial = '', text = 'Laci') {
  const { default: Cash } = await import('./Cash.svelte');
  vi.mocked(call).mockResolvedValue(snapshot);
  page = mount(Cash, { target: document.body, props: { counter, initial } });
  await vi.waitFor(() => expect(document.body.textContent).toContain(text));
}
async function type(name: string, value: string) {
  const input = field(name);
  input.focus();
  input.value = value;
  input.dispatchEvent(
    new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
  );
  await tick();
}
async function key(key: string, altKey = false) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, altKey });
  document.activeElement!.dispatchEvent(event);
  await tick();
  return event.defaultPrevented;
}
const button = (label: string) =>
  Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;
afterEach(async () => {
  denied.clear();
  vi.resetAllMocks();
  if (page) await unmount(page);
  page = undefined;
});

it('previews exact tariffs immediately and resets just the service fee across ranges', async () => {
  await render();
  await key('F4');
  expect(document.activeElement?.id).toBe('amount');
  await type('amount', '100000');
  expect(field('fee').value).toBe('3.000');
  await type('platformFee', '2500');
  expect(document.body.textContent).toContain('Rp105.500');
  await type('fee', '4000');
  await type('receiver', '2');
  await type('amount', '100000,000001');
  expect(field('fee').value).toBe('5.000');
  expect(field('receiver').value).toBe('2');
  expect(document.body.textContent).toContain('Rp107.500,000001');
  await type('amount', '200001');
  expect(field('fee').value).toBe('');
  expect(document.body.textContent).toContain('Belum ada tarif transfer');
  expect(button('Simpan').disabled).toBe(true);
  await key('Enter');
  expect(document.activeElement?.id).toBe('amount');
  await type('amount', '100000');
  expect(button('Simpan').disabled).toBe(false);
  await key('Enter');
  expect(document.querySelector('.bx--modal.is-visible')?.textContent).toContain('Rp105.500');
  await key('F5');
  expect(field('amount').value).toBe('100.000');
});

it('enforces denied shortcuts, keeps native Alt+F4 and accepts the first sale digit', async () => {
  denied.add('counter.transaction.custom');
  denied.add('counter.transaction.fee');
  await render();
  expect(await key('F4', true)).toBe(false);
  expect(await key('F6')).toBe(true);
  expect(field('amount')).toBeNull();
  await key('8');
  expect(field('amount').value).toBe('8');
  expect(await key('2')).toBe(false);
  await key('F4');
  expect(field('fee').readOnly || field('fee').disabled).toBe(true);
});

it('compares only the drawer at opening and requires an exact deferral decision', async () => {
  await render({ ...data, active: null });
  await type('actual', '99,999999');
  await key('Enter');
  expect(document.body.textContent).toContain('Rp-0,000001');
  expect(button('Sesuaikan nanti').disabled).toBe(true);
  await type('confirmation', 'Saya memutuskan selesaikan nanti');
  expect(button('Sesuaikan nanti').disabled).toBe(false);
  button('Sesuaikan sekarang').click();
  await vi.waitFor(() => expect(document.activeElement?.id).toBe('actual'));
  expect(field('actual').value).toBe('99,999999');
});

it('carries postings forward without counting drafts or pre-opening dates', () => {
  const entry: Entry = {
    id: 1,
    kind: 'opening',
    description: '',
    status: 'posted',
    session: null,
    reversal: null,
    created: '2026-05-01T08:00:00',
    posted: '2026-05-02T08:00:00',
    lines: [{ account: 1, amount: '123' }],
  };
  const entries: Entry[] = [
    entry,
    { ...entry, id: 2, status: 'draft', posted: null },
    {
      ...entry,
      id: 3,
      kind: 'session',
      session: 1,
      posted: '2026-05-04T08:00:00',
      lines: [{ account: 1, amount: '-123.000001' }],
    },
  ];
  expect(dailyBalances(entries, 1, '2026-05-01', '2026-05-05').map((point) => point.value)).toEqual(
    [123000000n, 123000000n, -1n, -1n],
  );
  expect(dailyBalances(entries, 1, '2026-05-03', '2026-05-03')[0]?.value).toBe(123000000n);
});

it('counts the transfer once across midnight and excludes principal and platform from revenue', () => {
  const session: Session = {
    ...active,
    status: 'draft',
    closed: '2026-05-12T01:15:00',
    transactions: [
      {
        id: 1,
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

it('permits contiguous tariff bounds and rejects overlap at single-unit precision', async () => {
  await render(data, false, 'settings', 'Tambah tarif');
  button('Tambah tarif').click();
  await tick();
  await type('kind', 'transfer');
  await type('lower', '199999,999999');
  await type('upper', '300000');
  await type('fee', '0');
  expect(button('Simpan tarif').disabled).toBe(true);
  expect(document.body.textContent).toContain('tumpang tindih');
  await type('lower', '200000');
  expect(button('Simpan tarif').disabled).toBe(false);
});

it('allows only a draft if either side of a transfer is locked', async () => {
  await render(
    { ...data, active: { ...active, accounts: active.accounts.slice(0, 1) } },
    false,
    'transactions',
    'Tambah transaksi',
  );
  button('Tambah transaksi').click();
  await tick();
  await type('kind', 'transfer');
  await type('account', '2');
  await type('destination', '1');
  await type('amount', '1');
  expect(button('Simpan Draf').disabled).toBe(false);
  expect(button('Bukukan').disabled).toBe(true);
  expect(document.body.textContent).toContain('sesi #42');
  await type('kind', 'income');
  expect(button('Bukukan').disabled).toBe(false);
});

it('keeps same-day sessions separate and restores filtered chart focus after drill-down', async () => {
  const first: Session = {
    ...active,
    status: 'posted',
    closed: '2026-05-12T01:15:00',
    closing: '100',
    closer: 'owner',
  };
  const second: Session = { ...first, id: 43, status: 'draft', closed: '2026-05-12T11:05:00' };
  await render(
    { ...data, active: null, sessions: [second, first] },
    false,
    'sessions',
    'Pendapatan per sesi',
  );
  button('Lihat data').click();
  await tick();
  const rows = () => document.querySelectorAll('table[aria-label="Pendapatan per sesi"] tbody tr');
  expect(rows()).toHaveLength(10);
  expect(rows()[0]?.textContent).toContain('#42');
  await type('status', 'draft');
  expect(rows()).toHaveLength(5);
  const opener = rows()[0]!.querySelector('button')!;
  opener.focus();
  opener.click();
  await tick();
  expect(button('Bukukan')).toBeTruthy();
  expect(document.body.textContent).toContain('Saldo per akun');
  button('Kembali ke daftar sesi').click();
  await tick();
  expect(rows()).toHaveLength(5);
  expect(document.activeElement).toBe(opener);
});
