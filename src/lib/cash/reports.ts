import { units } from '../ui/money.js';
import { localTime, type Entry, type Payment, type Session } from './model.js';

const day = (key: string) =>
  new Date(key + 'T00:00:00').toLocaleDateString('id-ID', { dateStyle: 'medium' });
export function dailyBalances(entries: Entry[], account: number, start: string, end: string) {
  const changes = new Map<string, bigint>();
  let first = '';
  for (const entry of entries) {
    if (entry.status !== 'posted' || !entry.posted) continue;
    const key = entry.posted.slice(0, 10);
    for (const line of entry.lines) {
      if (line.account !== account) continue;
      if (!first || key < first) first = key;
      changes.set(key, (changes.get(key) ?? 0n) + units(line.amount));
    }
  }
  const points = [];
  if (!first || !start || !end) return [];
  const from = first > start ? first : start;
  const today = localTime().slice(0, 10);
  let value = 0n;
  for (const [key, amount] of changes) if (key < from) value += amount;
  for (let time = Date.parse(from); time <= Date.parse(end); time += 86400000) {
    const key = new Date(time).toISOString().slice(0, 10);
    value += changes.get(key) ?? 0n;
    points.push({ key, label: key === today ? 'Saldo saat ini' : day(key), group: 'Saldo', value });
  }
  return points;
}

export const sources = {
  sale: 'Penjualan',
  voucher: 'Voucher Wi-Fi',
  withdrawal: 'Jasa tarik tunai',
  transfer: 'Jasa transfer',
  topup: 'Jasa top up',
};
export function contribution(payment: Payment) {
  return units(['sale', 'voucher'].includes(payment.kind) ? payment.amount : payment.fee);
}
export function revenue(session: Session) {
  return Object.entries(sources).map(([kind, label]) => ({
    label,
    group: 'Pendapatan',
    value: session.transactions.reduce((n, p) => (p.kind === kind ? n + contribution(p) : n), 0n),
  }));
}
export function hours(session: Session, now = localTime()) {
  const counts = new Map<string, bigint>();
  for (const payment of session.transactions) {
    const key = payment.created.slice(0, 13);
    counts.set(key, (counts.get(key) ?? 0n) + 1n);
  }
  const end = session.closed ?? now;
  const overnight = end.slice(0, 10) !== session.opened.slice(0, 10);
  const start = Date.parse(session.opened.slice(0, 13) + ':00:00Z');
  const points = [];
  for (let time = start; time <= Date.parse(end + 'Z'); time += 3600000) {
    const key = new Date(time).toISOString().slice(0, 13);
    const label = (overnight ? day(key.slice(0, 10)) + ' ' : '') + key.slice(11) + '.00';
    points.push({ key, label, group: 'Transaksi', value: counts.get(key) ?? 0n });
  }
  return points;
}
