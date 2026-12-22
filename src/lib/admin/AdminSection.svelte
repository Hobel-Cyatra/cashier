<script lang="ts">
  import { untrack, onDestroy, type Snippet } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import CopyButton from 'carbon-components-svelte/src/CopyButton/CopyButton.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import Copy from 'carbon-icons-svelte/lib/Copy.svelte';
  import Renew from 'carbon-icons-svelte/lib/Renew.svelte';
  import { app, action, call, refresh, issue } from '../app.svelte.js';
  import type { Data } from './types.js';
  import type { MenuItem } from './menus.js';
  import { setAdminSection } from './section.js';
  let { item, children }: { item: MenuItem; children: Snippet } = $props();
  let data = $state.raw<Data>();
  let busy = $state(false),
    error = $state(''),
    notice = $state(''),
    secret = $state(''),
    copied = $state('');
  let version = 0;
  let mounted = true;
  onDestroy(() => {
    mounted = false;
    version++;
  });
  async function reload() {
    const id = ++version;
    if (!item.section) return;
    busy = true;
    error = '';
    try {
      const result = await call<Data>('admin_snapshot', { section: item.section });
      if (id === version) data = result;
    } catch (e) {
      if (id === version) error = issue(e).message;
    } finally {
      if (id === version) busy = false;
    }
  }
  $effect(() => {
    void app.revision;
    untrack(() => void reload());
  });
  setAdminSection({
    get data() {
      return data ?? {};
    },
    save,
  });
  async function save(request: Record<string, unknown>) {
    const password = await action<string | null>(request);
    if (!mounted) return;
    if (password) {
      copied = '';
      secret = password;
    }
    notice = request.action === 'delete' ? 'Entri log dihapus.' : 'Perubahan tersimpan.';
    await refresh();
    if (mounted) await reload();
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

<section class="body stack">
  <div class="row">
    <div class="heading">
      <h1 tabindex="-1" id="admin-title">{item.label}</h1>
      {#if item.section === 'activity'}
        <CopyButton
          kind="ghost"
          size="sm"
          iconDescription="Salin lokasi log kritis"
          portalTooltip
          copy={async () => navigator.clipboard.writeText(await call<string>('log_path'))}
          feedback="Lokasi log disalin."
          errorFeedback="Lokasi log gagal disalin."
        />
      {/if}
    </div>
    {#if item.section}<Button kind="ghost" icon={Renew} disabled={busy} onclick={reload}>
        Perbarui
      </Button>{/if}
    {#if busy}<span role="status">Memuat…</span>{:else if notice}<span role="status">
        {notice}
      </span>{/if}
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if !item.section || data}{@render children()}{/if}
</section>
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
  .heading {
    display: flex;
    flex: 1 1 14rem;
    align-items: center;
    gap: var(--cds-spacing-03);
  }
  code {
    font-size: 1.35rem;
    user-select: all;
  }
</style>
