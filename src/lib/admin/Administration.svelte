<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import Home from 'carbon-icons-svelte/lib/Home.svelte';
  import Copy from 'carbon-icons-svelte/lib/Copy.svelte';
  import Menu from 'carbon-icons-svelte/lib/Menu.svelte';
  import Renew from 'carbon-icons-svelte/lib/Renew.svelte';
  import { app, go, allowLeave, action, call, can, refresh, issue } from '../app.svelte.js';
  import ThemePicker from '../ThemePicker.svelte';
  import Personal from './Personal.svelte';
  import Users from './Users.svelte';
  import Roles from './Roles.svelte';
  import System from './System.svelte';
  import type { Data } from './types.js';
  const menus = $derived(
    (app.page === 'me'
      ? [
          ['profile', 'Profil saya'],
          ['password', 'Ubah Password'],
          ['theme', 'Tampilan'],
        ]
      : app.page === 'user'
        ? [
            ['accounts', 'Daftar pengguna', 'user.account.read'],
            ['roles', 'Peran', 'user.role.read'],
            ['permissions', 'Daftar izin', 'user.permission.read'],
          ]
        : [
            ['rules', 'Keterangan Transaksi', 'system.rule.read'],
            ['activity', 'Log aktivitas', 'system.activity.read'],
          ]
    )
      .filter(([, , code]) => !code || can(code))
      .map(([key, label]) => ({ key: key!, label: label! })),
  );
  let active = $state('');
  const menu = $derived(menus.find((item) => item.key === active) ?? menus[0]);
  let expanded = $state(true);
  let data = $state.raw<Data>();
  let busy = $state(false),
    error = $state(''),
    notice = $state(''),
    secret = $state(''),
    copied = $state('');
  let version = 0;
  async function reload() {
    const id = ++version;
    if (!menu || app.page === 'me') return;
    busy = true;
    error = '';
    try {
      const result = await call<Data>('admin_snapshot', { section: menu.key });
      if (id === version) data = result;
    } catch (e) {
      if (id === version) error = issue(e).message;
    } finally {
      if (id === version) busy = false;
    }
  }
  $effect(() => {
    const key = menu?.key;
    void app.revision;
    untrack(() => {
      if (key) {
        app.title = menu!.label;
        void reload();
      }
    });
  });
  async function select(key: string) {
    if (!(await allowLeave())) return;
    if (key === menu?.key) {
      await reload();
      return;
    }
    data = undefined;
    active = key;
    notice = '';
    error = '';
    await tick();
    document.getElementById('admin-title')?.focus();
  }
  async function save(request: Record<string, unknown>) {
    const password = await action<string | null>(request);
    if (password) {
      copied = '';
      secret = password;
    }
    notice = request.action === 'delete' ? 'Entri log dihapus.' : 'Perubahan tersimpan.';
    await refresh();
    await reload();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      copied = 'Password disalin.';
    } catch {
      copied = 'Salin password secara manual.';
    }
  }
</script>

<div class="workspace">
  {#if expanded}
    <nav class="sidenav" aria-label="Menu modul">
      <Button kind="ghost" icon={Home} onclick={() => go('home')}>Beranda</Button>
      {#each menus as item (item.key)}
        <Button
          kind={menu?.key === item.key ? 'secondary' : 'ghost'}
          aria-current={menu?.key === item.key ? 'page' : undefined}
          onclick={() => select(item.key)}
        >
          {item.label}
        </Button>
      {/each}
    </nav>
  {/if}
  <section class="body stack">
    <div class="row">
      <Button
        kind="ghost"
        icon={Menu}
        iconDescription={expanded ? 'Sembunyikan menu' : 'Tampilkan menu'}
        aria-expanded={expanded}
        onclick={() => (expanded = !expanded)}
      />
      <h1 tabindex="-1" id="admin-title">{menu?.label}</h1>
      {#if app.page !== 'me'}<Button kind="ghost" icon={Renew} disabled={busy} onclick={reload}>
          Perbarui
        </Button>{/if}
      {#if busy}<span role="status">Memuat…</span>{:else if notice}<span role="status">
          {notice}
        </span>{/if}
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    {#key menu?.key}
      {#if menu?.key === 'theme'}<ThemePicker />
      {:else if menu?.key === 'profile' || menu?.key === 'password'}<Personal
          {save}
          passwordMode={menu.key === 'password'}
        />
      {:else if data}
        {#if menu?.key === 'accounts'}<Users {data} {save} />
        {:else if menu?.key === 'roles' || menu?.key === 'permissions'}<Roles
            {data}
            {save}
            listOnly={menu.key === 'permissions'}
          />
        {:else if menu}<System {data} {save} />{/if}
      {/if}
    {/key}
  </section>
</div>
{#if secret}
  <!-- svelte-ignore event_directive_deprecated (Carbon dispatches modal events) -->
  <Modal
    open
    passiveModal
    preventCloseOnClickOutside
    modalHeading="Password baru"
    iconDescription="Tutup"
    on:close={() => (secret = '')}
  >
    <div class="stack">
      <p>Password ini hanya ditampilkan sekali. Salin dan serahkan kepada pemilik akun.</p>
      <div class="row">
        <code>{secret}</code><Button icon={Copy} onclick={copy}>Salin password</Button>
      </div>
      <span role="status">{copied}</span>
    </div>
  </Modal>
{/if}

<style>
  code {
    font-size: 1.35rem;
    user-select: all;
  }
</style>
