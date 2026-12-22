import { error, redirect } from '@sveltejs/kit';
import Wallet from 'carbon-icons-svelte/lib/Wallet.svelte';
import Receipt from 'carbon-icons-svelte/lib/Receipt.svelte';
import History from 'carbon-icons-svelte/lib/History.svelte';
import Settings from 'carbon-icons-svelte/lib/Settings.svelte';
import { can } from '../app.svelte.js';

export const canRecord = () => can('counter.transaction.read') && can('counter.transaction.create');
export function cashMenus(counter: boolean) {
  return (
    counter
      ? [
          {
            href: '/counter/register',
            label: 'Kas Cepat',
            icon: Receipt,
            show: can('counter.session.read') || can('counter.transaction.read'),
          },
          {
            href: '/counter/accounts',
            label: 'Pengaturan Akun',
            icon: Settings,
            show: can('counter.account.read'),
          },
          {
            href: '/counter/history',
            label: 'Riwayat · F7',
            icon: History,
            show: can('counter.history.read'),
          },
        ]
      : [
          {
            href: '/cash/accounts',
            label: 'Akun Kas',
            icon: Wallet,
            show: can('cash.account.read'),
          },
          {
            href: '/cash/transactions',
            label: 'Transaksi Kas',
            icon: Receipt,
            show: can('cash.transaction.read'),
          },
          {
            href: '/cash/sessions',
            label: 'Kas Cepat',
            icon: History,
            show: can('cash.session.read'),
          },
          {
            href: '/cash/settings',
            label: 'Pengaturan Kas Cepat',
            icon: Settings,
            show: can('cash.setting.read'),
          },
        ]
  ).filter((item) => item.show);
}

export function currentMenu(counter: boolean, path: string, kind?: string) {
  if (kind && (!canRecord() || (kind === 'custom' && !can('counter.transaction.custom')))) return;
  return cashMenus(counter).find((item) => path === item.href || path.startsWith(item.href + '/'));
}

export function firstMenu(counter: boolean): never {
  const first = cashMenus(counter)[0];
  if (first) redirect(307, first.href);
  if (counter) error(403, 'Anda tidak memiliki akses ke Kas Cepat.');
  redirect(307, '/');
}
