import { afterEach, expect, it, vi } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import { app } from '#lib/app.svelte.js';
import PermissionTree from './PermissionTree.svelte';
import PermissionTreeFixture from './PermissionTreeFixture.svelte';
import type { Permission } from './types.js';

const items: Permission[] = [
  {
    code: 'cash.sale.create',
    label: 'Buat penjualan',
    entity: 'Transaksi',
    description: 'Membuat transaksi penjualan.',
  },
  {
    code: 'cash.sale.read',
    label: 'Baca penjualan',
    entity: 'Transaksi',
    description: 'Melihat transaksi penjualan.',
  },
  {
    code: 'user.role.update',
    label: 'Ubah peran',
    entity: 'Peran',
    description: 'Mengubah peran.',
  },
  {
    code: 'user.account.read',
    label: 'Baca pengguna',
    entity: 'Akun',
    description: 'Melihat akun pengguna.',
  },
];

let instance: ReturnType<typeof mount>;
afterEach(async () => {
  await unmount(instance);
  document.body.replaceChildren();
  app.user = null;
});

function checkbox(code: string) {
  return (
    document.querySelector<HTMLInputElement>(
      `[data-tree-row-id="${code}"] input[type="checkbox"]`,
    ) ?? undefined
  );
}

it('groups permissions into module and entity tree levels', async () => {
  instance = mount(PermissionTree, {
    target: document.body,
    props: { items, permissions: ['cash.sale.create'] },
  });
  await tick();
  // Module rows and their permission leaves render; no checkboxes outside editing.
  expect(document.body.textContent).toContain('Kas');
  expect(document.body.textContent).toContain('Transaksi');
  expect(document.body.textContent).toContain('Diizinkan');
  expect(document.body.textContent).toContain('Buat penjualan');
  expect(document.body.textContent).not.toContain('1/2');
  expect(checkbox('cash.sale.create')).toBeUndefined();
});

it('keeps checkboxes in edit mode and saves only permission codes', async () => {
  app.user = {
    id: '019d1000-4000-7000-8000-000000000001',
    owner: true,
    name: 'Admin',
    username: 'admin',
    email: '',
    phone: '',
    mobile: '',
    npwp: '',
    address: '',
    permissions: [],
    pins: [],
  };
  instance = mount(PermissionTreeFixture, { target: document.body, props: { items } });
  await tick();
  for (const item of items) expect(checkbox(item.code)).not.toBeUndefined();
  document.querySelector<HTMLLabelElement>(`label[for="${checkbox('cash')!.id}"]`)!.click();
  await vi.waitFor(() => {
    const saved = JSON.parse(
      document.querySelector('[data-testid="permissions"]')!.textContent!,
    ) as string[];
    expect(saved.sort()).toEqual(['cash.sale.create', 'cash.sale.read']);
  });
});
