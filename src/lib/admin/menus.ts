import { can } from '#lib/app.svelte.js';
export type MenuItem = { href: string; label: string; permission?: string; section?: string };
export const personalMenu: MenuItem[] = [
  { href: '/me/profile', label: 'Profil saya' },
  { href: '/me/password', label: 'Ubah Password' },
  { href: '/me/theme', label: 'Tampilan' },
];
export const userMenu: MenuItem[] = [
  {
    href: '/users/accounts',
    label: 'Daftar pengguna',
    section: 'accounts',
    permission: 'user.account.read',
  },
  { href: '/users/roles', label: 'Peran', section: 'roles', permission: 'user.role.read' },
  {
    href: '/users/permissions',
    label: 'Daftar izin',
    section: 'permissions',
    permission: 'user.permission.read',
  },
];
export const systemMenu: MenuItem[] = [
  {
    href: '/system/rules',
    label: 'Keterangan Transaksi',
    section: 'rules',
    permission: 'system.rule.read',
  },
  {
    href: '/system/activity',
    label: 'Log aktivitas',
    section: 'activity',
    permission: 'system.activity.read',
  },
];
export function permitted(items: MenuItem[]) {
  return items.filter((item) => !item.permission || can(item.permission));
}
