<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Menu from 'carbon-icons-svelte/lib/Menu.svelte';
  import Home from 'carbon-icons-svelte/lib/Home.svelte';
  import Wallet from 'carbon-icons-svelte/lib/Wallet.svelte';
  import History from 'carbon-icons-svelte/lib/History.svelte';
  import Receipt from 'carbon-icons-svelte/lib/Receipt.svelte';
  import Settings from 'carbon-icons-svelte/lib/Settings.svelte';
  import Renew from 'carbon-icons-svelte/lib/Renew.svelte';
  import { app, call, can, allowLeave, go, issue } from '../app.svelte.js';
  import { paymentKinds, type Snapshot, type Kind, type Request } from './model.js';
  import Accounts from './Accounts.svelte';
  import Ledger from './Ledger.svelte';
  import Rates from './Rates.svelte';
  import Sessions from './Sessions.svelte';
  import Counter from './Counter.svelte';

  let { counter, initial }: { counter: boolean; initial: string } = $props();
  const menus = $derived(
    (counter
      ? [
          {
            key: 'counter',
            label: 'Kas Cepat',
            icon: Receipt,
            show: can('counter.session.read') || can('counter.transaction.read'),
          },
          {
            key: 'activate',
            label: 'Pengaturan Akun',
            icon: Settings,
            show: can('counter.account.read'),
          },
          {
            key: 'history',
            label: 'Riwayat · F7',
            icon: History,
            show: can('counter.history.read'),
          },
        ]
      : [
          { key: 'accounts', label: 'Akun Kas', icon: Wallet, show: can('cash.account.read') },
          {
            key: 'transactions',
            label: 'Transaksi Kas',
            icon: Receipt,
            show: can('cash.transaction.read'),
          },
          { key: 'sessions', label: 'Kas Cepat', icon: History, show: can('cash.session.read') },
          {
            key: 'settings',
            label: 'Pengaturan Kas Cepat',
            icon: Settings,
            show: can('cash.setting.read'),
          },
        ]
    ).filter((m) => m.show),
  );
  let current = $derived(initial);
  const page = $derived(menus.find((m) => m.key === current) ?? menus[0]);
  let expanded = $state(true);
  let data = $state.raw<Snapshot>();
  let busy = $state(false);
  let error = $state('');
  let notice = $state('');
  let entry = $state<{ kind: Kind; digit: string }>();
  let version = 0;
  async function refresh() {
    const id = ++version;
    busy = true;
    error = '';
    try {
      const next = await call<Snapshot>('cash_snapshot', { counter });
      if (id !== version) return;
      if (next.active?.id !== data?.active?.id) entry = undefined;
      data = next;
    } catch (e) {
      if (id === version) error = issue(e).message;
    } finally {
      if (id === version) busy = false;
    }
  }
  $effect(() => {
    void app.revision;
    untrack(refresh);
  });
  $effect(() => {
    if (page) app.title = page.label.split(' · ')[0]!;
  });
  async function save(request: Request) {
    if (busy) throw { field: '', message: 'Tunggu sampai data selesai dimuat.' };
    busy = true;
    notice = '';
    try {
      await call('cash_execute', { request });
      entry = undefined;
      notice =
        request.action === 'close'
          ? 'Menunggu pembukuan'
          : request.action === 'payment'
            ? 'Transaksi tersimpan.'
            : 'Perubahan tersimpan.';
      await refresh();
    } finally {
      busy = false;
    }
  }
  async function navigate(key: string, kind?: Kind, digit = '') {
    if (busy || !(await allowLeave())) return;
    current = key;
    entry = kind ? { kind, digit } : undefined;
    if (digit) app.dirty = true;
    notice = '';
    await tick();
    document.getElementById(kind ? 'amount' : 'cash-title')?.focus();
  }
  const canRecord = $derived(can('counter.transaction.read') && can('counter.transaction.create'));
  function shortcut(event: KeyboardEvent) {
    if (
      !counter ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.isComposing
    )
      return;
    const key = event.key;
    const fn = /^F[1-7]$/.test(key);
    if (fn) event.preventDefault();
    if (busy || document.querySelector('.bx--modal.is-visible,dialog[open]') || app.leaving) return;
    const target = event.target;
    const typing =
      target instanceof HTMLElement && target.matches('input,select,textarea,[contenteditable]');
    if (key === 'F7' && can('counter.history.read')) {
      void navigate('history');
      return;
    }
    if (!data?.active || !canRecord) return;
    if (fn) {
      const kind = paymentKinds[Number(key.slice(1)) - 1];
      if (kind && (kind !== 'custom' || can('counter.transaction.custom')))
        void navigate('counter', kind);
    } else if (page?.key === 'counter' && !typing && /^\d$/.test(key)) {
      event.preventDefault();
      void navigate('counter', 'sale', key);
    } else if (key === 'Escape' && entry && !(target instanceof HTMLSelectElement)) {
      void navigate('counter');
    } else if (key.startsWith('Arrow') && target instanceof HTMLButtonElement) {
      const group = target.closest('.sidenav,.choices');
      if (!group) return;
      const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>('button:enabled'));
      const delta = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
      buttons[(buttons.indexOf(target) + delta + buttons.length) % buttons.length]?.focus();
      event.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={shortcut} />
<div class="workspace" aria-busy={busy}>
  {#if expanded}
    <nav class="sidenav" aria-label={counter ? 'Kas Cepat' : 'Kas'}>
      <Button kind="ghost" icon={Home} onclick={() => go('home')}>Beranda</Button>
      {#each menus as item (item.key)}
        <Button
          kind={page?.key === item.key ? 'secondary' : 'ghost'}
          aria-current={page?.key === item.key ? 'page' : undefined}
          icon={item.icon}
          onclick={() => navigate(item.key)}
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
      <h1 id="cash-title" tabindex="-1">{page?.label.split(' · ')[0]}</h1>
      <Button kind="ghost" icon={Renew} disabled={busy} onclick={refresh}>Perbarui</Button>
      {#if busy}<span role="status">Memuat…</span>{:else if notice}<span role="status">
          {notice}
        </span>{/if}
    </div>
    {#if error}<p class="error" role="alert">{error}</p>
      <Button onclick={refresh}>Coba lagi</Button>{/if}
    {#if data}
      {#if page?.key === 'accounts'}<Accounts {data} {save} />
      {:else if page?.key === 'transactions'}<Ledger {data} {save} />
      {:else if page?.key === 'settings'}<Rates {data} {save} />
      {:else if page?.key === 'history' || page?.key === 'sessions'}<Sessions
          {counter}
          {data}
          {save}
        />
      {:else if page}
        {#key data.active?.id}
          <Counter
            {data}
            {save}
            {entry}
            {canRecord}
            {navigate}
            activate={page.key === 'activate'}
          />
        {/key}
      {/if}
    {/if}
  </section>
</div>
