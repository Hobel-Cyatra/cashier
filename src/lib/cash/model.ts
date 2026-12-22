import { tick } from 'svelte';
import { decimal, formatMoney, parseMoney, units } from '../ui/money.js';

export const accountKinds = { cash: 'Tunai', bank: 'Bank', wallet: 'E-wallet' };
export const entryKinds = {
  opening: 'Saldo awal',
  income: 'Pemasukan',
  expense: 'Pengeluaran',
  transfer: 'Transfer',
  adjustment: 'Penyesuaian',
  reversal: 'Pembalikan',
  session: 'Hasil sesi',
};
export const services = ['withdrawal', 'transfer', 'topup'] as const;
export const paymentKinds = ['sale', 'voucher', ...services, 'custom'] as const;
export const payments = {
  sale: 'Penjualan',
  voucher: 'Voucher Wi-Fi',
  withdrawal: 'Tarik tunai',
  transfer: 'Transfer',
  topup: 'Top up',
  custom: 'Kustom',
};
export const status = { active: 'Sesi berjalan', draft: 'Menunggu pembukuan', posted: 'Dibukukan' };
export type Service = (typeof services)[number];
export type Kind = (typeof paymentKinds)[number];
export type Account = {
  id: string;
  name: string;
  kind: keyof typeof accountKinds;
  balance: string;
  active: boolean;
};
export type Entry = {
  id: string;
  kind: keyof typeof entryKinds;
  description: string;
  status: 'draft' | 'posted';
  created: string;
  posted: string | null;
  session: string | null;
  reversal: string | null;
  lines: { account: string; amount: string }[];
};
type Defaults = { receiver: string | null; source: string | null; feeAccount: string | null };
export type Settings = Record<Service, Defaults> & {
  sale: string | null;
  voucher: string | null;
  platformFee: string;
  platformSource: string | null;
};
export type Tariff = { id: string; kind: Service; lower: string; upper: string; fee: string };
export type Balance = {
  account: string;
  opening: string;
  adjustment: string;
  incoming: string;
  outgoing: string;
  balance: string;
};
export type Payment = {
  id: string;
  kind: Kind;
  created: string;
  cashier: string;
  amount: string;
  fee: string;
  platformFee: string;
  total: string;
  notes: string;
  lines: {
    account: string;
    direction: 'in' | 'out';
    component: 'principal' | 'fee' | 'platform' | 'sale' | 'voucher' | 'custom';
    amount: string;
  }[];
};
export type Session = {
  id: string;
  status: keyof typeof status;
  opened: string;
  closed: string | null;
  cashier: string;
  closer: string | null;
  drawer: string;
  actual: string;
  closing: string | null;
  discrepancy: string;
  accounts: Balance[];
  transactions: Payment[];
};
export type Snapshot = {
  accounts: Account[];
  transactions: Entry[];
  rules: Record<string, { enabled: boolean; minimum: number }>;
  settings: Settings;
  tariffs: Tariff[];
  sessions: Session[];
  active: Session | null;
  blockers: [string, string][];
};
export type Request =
  | { action: 'account'; name: string; kind: string; amount: string; description: string }
  | {
      action: 'transaction';
      kind: string;
      account?: string;
      destination?: string;
      amount?: string;
      description: string;
      post: boolean;
      reversal?: string;
    }
  | { action: 'post' | 'removeTariff'; id: string }
  | { action: 'adjust'; session: string; description: string }
  | { action: 'settings'; settings: Settings }
  | { action: 'tariff'; id?: string; kind: Service; lower: string; upper: string; fee: string }
  | { action: 'activate'; accounts: string[] }
  | { action: 'open'; actual: string; confirmation: string }
  | {
      action: 'payment';
      session: string;
      kind: Kind;
      amount: string;
      receiver: string;
      source?: string;
      feeAccount?: string;
      fee?: string;
      platformFee?: string;
      platformSource?: string | null;
      outgoing?: string;
      notes?: string;
    }
  | { action: 'close'; session: string; closing: string }
  | { action: 'postSession'; session: string };
export type Save = (request: Request) => Promise<void>;

export function accountName(accounts: Account[], id: string) {
  return accounts.find((a) => a.id === id)?.name ?? 'Akun #' + id;
}
export function choices(accounts: Account[], optional = false) {
  return [
    { value: '', label: optional ? 'Belum diatur' : 'Pilih akun' },
    ...accounts.map((a) => ({ value: a.id, label: a.name + ' · ' + accountKinds[a.kind] })),
  ];
}
export const localized = (value: string) => formatMoney(units(value));
export const rp = (value: bigint | string) =>
  'Rp' + (typeof value === 'string' ? localized(value) : formatMoney(value));
export const canonical = (value: string) => decimal(parseMoney(value)!);
export const limit = 10_000_000_000_000n;
export function amountError(
  input: string,
  label: string,
  rule: 'positive' | 'signed' | 'nonnegative' = 'nonnegative',
) {
  const amount = parseMoney(input);
  if (amount === null) return 'Isi ' + label + ' dengan nominal yang valid.';
  if (rule === 'signed') return amount === 0n ? 'Isi ' + label + ' dengan nilai selain nol.' : '';
  if (rule === 'positive') return amount <= 0n ? 'Isi ' + label + ' lebih dari Rp0.' : '';
  return amount < 0n ? 'Isi ' + label + ' minimal Rp0.' : '';
}
export function descriptionError(data: Snapshot, kind: string, value: string) {
  const rule = data.rules[kind];
  return rule?.enabled && Array.from(value.trim()).length < rule.minimum
    ? 'Isi keterangan minimal ' + rule.minimum + ' karakter.'
    : '';
}
export function localTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19);
}
export function dateTime(timestamp: string) {
  return new Date(timestamp).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}
export async function focusAfterUpdate(id: string) {
  await tick();
  document.getElementById(id)?.focus();
}
