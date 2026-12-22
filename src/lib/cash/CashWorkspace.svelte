<script lang="ts">
  import { setContext, untrack, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Renew from 'carbon-icons-svelte/lib/Renew.svelte';
  import ModuleSidebar from '#lib/ui/ModuleSidebar.svelte';
  import { app, call, issue } from '../app.svelte.js';
  import { cashMenus, currentMenu } from './menus.js';
  import { cashKey, type CashContext } from './context.js';
  import type { Request, Snapshot } from './model.js';

  let { counter, children }: { counter: boolean; children: Snippet } = $props();
  const items = $derived(cashMenus(counter));
  const allowed = $derived(!!currentMenu(counter, page.url.pathname, page.params.kind));
  const scope = $derived(JSON.stringify([app.ticket, app.user?.owner, app.user?.permissions]));
  let loadedScope = $state('');
  let data = $state.raw<Snapshot>();
  let loading = $state(false);
  let saving = $state(false);
  const busy = $derived(loading || saving);
  let error = $state('');
  let notice = $state('');
  let version = 0;

  async function refresh() {
    const id = ++version;
    const requestedScope = scope;
    loading = true;
    error = '';
    try {
      const next = await call<Snapshot>('cash_snapshot', { counter });
      if (version === id && requestedScope === scope) {
        data = next;
        loadedScope = requestedScope;
      }
    } catch (e) {
      if (version === id) error = issue(e).message;
    } finally {
      if (version === id) loading = false;
    }
  }

  $effect(() => {
    void scope;
    void app.revision;
    if (!allowed) {
      if (app.user && app.stage === 'home')
        void goto(counter ? resolve('counter') : resolve('cash'), { replace: true });
      return;
    }
    untrack(refresh);
    return () => {
      version++;
    };
  });

  async function save(request: Request) {
    if (busy) throw { field: '', message: 'Tunggu sampai data selesai dimuat.' };
    saving = true;
    notice = '';
    try {
      await call('cash_execute', { request });
      notice =
        request.action === 'close'
          ? 'Menunggu pembukuan'
          : request.action === 'payment'
            ? 'Transaksi tersimpan.'
            : 'Perubahan tersimpan.';
      await refresh();
    } finally {
      saving = false;
    }
  }
  setContext<CashContext>(cashKey, {
    get data() {
      return data!;
    },
    get busy() {
      return busy;
    },
    save,
  });
</script>

<div class="workspace" aria-busy={busy}>
  <ModuleSidebar {items} label={counter ? 'Kas Cepat' : 'Kas'} disabled={busy} />
  <section class="body stack">
    <div class="row">
      <h1 id="cash-title" tabindex="-1">{page.data.title}</h1>
      <Button kind="ghost" icon={Renew} disabled={busy || !allowed} onclick={refresh}>
        Perbarui
      </Button>
      {#if busy}<span role="status">Memuat…</span>{:else if notice}<span role="status">
          {notice}
        </span>{/if}
    </div>
    {#if error}<p class="error" role="alert">{error}</p>
      <Button onclick={refresh}>Coba lagi</Button>{/if}
    {#if allowed && data && loadedScope === scope}
      {#key scope}{@render children()}{/key}
    {/if}
  </section>
</div>
