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
  id: number;
  name: string;
  kind: keyof typeof accountKinds;
  balance: string;
  active: boolean;
};
export type Entry = {
  id: number;
  kind: keyof typeof entryKinds;
  description: string;
  status: 'draft' | 'posted';
  created: string;
  posted: string | null;
  session: number | null;
  reversal: number | null;
  lines: { account: number; amount: string }[];
};
type Defaults = { receiver: number | null; source: number | null; feeAccount: number | null };
export type Settings = Record<Service, Defaults> & {
  sale: number | null;
  voucher: number | null;
  platformFee: string;
  platformSource: number | null;
};
export type Tariff = { id: number; kind: Service; lower: string; upper: string; fee: string };
export type Balance = {
  account: number;
  opening: string;
  adjustment: string;
  incoming: string;
  outgoing: string;
  balance: string;
};
export type Payment = {
  id: number;
  kind: Kind;
  created: string;
  cashier: string;
  amount: string;
  fee: string;
  platformFee: string;
  total: string;
  notes: string;
  lines: {
    account: number;
    direction: 'in' | 'out';
    component: 'principal' | 'fee' | 'platform' | 'sale' | 'voucher' | 'custom';
    amount: string;
  }[];
};
export type Session = {
  id: number;
  status: keyof typeof status;
  opened: string;
  closed: string | null;
  cashier: string;
  closer: string | null;
  drawer: number;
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
  blockers: [number, string][];
};
export type Request =
  | { action: 'account'; name: string; kind: string; amount: string; description: string }
  | {
      action: 'transaction';
      kind: string;
      account?: number;
      destination?: number;
      amount?: string;
      description: string;
      post: boolean;
      reversal?: number;
    }
  | { action: 'post' | 'removeTariff'; id: number }
  | { action: 'adjust'; session: number; description: string }
  | { action: 'settings'; settings: Settings }
  | { action: 'tariff'; id?: number; kind: Service; lower: string; upper: string; fee: string }
  | { action: 'activate'; accounts: number[] }
  | { action: 'open'; actual: string; confirmation: string }
  | {
      action: 'payment';
      session: number;
      kind: Kind;
      amount: string;
      receiver: number;
      source?: number;
      feeAccount?: number;
      fee?: string;
      platformFee?: string;
      platformSource?: number | null;
      outgoing?: string;
      notes?: string;
    }
  | { action: 'close'; session: number; closing: string }
  | { action: 'postSession'; session: number };
export type Save = (request: Request) => Promise<void>;

export function accountName(accounts: Account[], id: number) {
  return accounts.find((a) => a.id === id)?.name ?? 'Akun #' + id;
}
export function choices(accounts: Account[], optional = false) {
  return [
    { value: '', label: optional ? 'Belum diatur' : 'Pilih akun' },
    ...accounts.map((a) => ({ value: String(a.id), label: a.name + ' · ' + accountKinds[a.kind] })),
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
