<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { isTauri } from '@tauri-apps/api/core';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import type { UnlistenFn } from '@tauri-apps/api/event';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import ComposedModal from 'carbon-components-svelte/src/ComposedModal/ComposedModal.svelte';
  import ModalHeader from 'carbon-components-svelte/src/ComposedModal/ModalHeader.svelte';
  import ModalBody from 'carbon-components-svelte/src/ComposedModal/ModalBody.svelte';
  import ModalFooter from 'carbon-components-svelte/src/ComposedModal/ModalFooter.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import Logout from 'carbon-icons-svelte/lib/Logout.svelte';
  import Sun from 'carbon-icons-svelte/lib/Sun.svelte';
  import Moon from 'carbon-icons-svelte/lib/Moon.svelte';
  import Home from 'carbon-icons-svelte/lib/Home.svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import {
    app,
    allowLeave,
    requestLogout,
    finishLeave,
    refresh,
    go,
    call,
    can,
    hasModule,
    issue,
  } from '#lib/app.svelte.js';
  import { settings, loadPreferences, selectTheme, carbonTheme } from '#lib/preferences.svelte.js';
  import Access from '#lib/admin/Access.svelte';
  import Modules from '#lib/Modules.svelte';
  import Administration from '#lib/admin/Administration.svelte';
  import Cash from '#lib/cash/Cash.svelte';
  import ThemePicker from '#lib/ThemePicker.svelte';
  import logo from '../../wbl-logo.png';

  const systemDark = new MediaQuery('(prefers-color-scheme: dark)');
  const dark = $derived(carbonTheme(settings.theme, systemDark.current) === 'g80');
  const desktop = isTauri();
  let checked = $state(false),
    path = $state(''),
    showPath = $state(false),
    copyResult = $state('');
  let copying = $state(false);
  let logTrigger = $state<HTMLButtonElement | null>(null);
  const header = $derived(app.stage === 'home' ? app.title : 'Hobel Cyatra');
  const when = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' });
  function fail(e: unknown) {
    app.error = issue(e).message;
  }
  async function signOut(peerChecked = false) {
    try {
      if (await requestLogout(peerChecked)) await sync();
    } catch (e) {
      fail(e);
    }
  }
  async function sync() {
    await refresh();
    if (app.error) return;
    if (app.counter && (!app.user || !hasModule('counter'))) {
      await call('close_counter');
      return;
    }
    if (app.page !== 'home' && !hasModule(app.page)) await go('home');
  }
  async function logLocation() {
    try {
      path = await call<string>('log_path');
      copyResult = '';
      showPath = true;
    } catch (e) {
      fail(e);
    }
  }
  async function copyLogLocation() {
    if (copying) return;
    copying = true;
    copyResult = '';
    try {
      await navigator.clipboard.writeText(path);
      showPath = false;
      await tick();
      logTrigger?.focus();
    } catch {
      copyResult = 'Lokasi log gagal disalin. Coba lagi atau salin lokasi secara manual.';
    } finally {
      copying = false;
    }
  }
  async function toggleFullScreen(e: KeyboardEvent) {
    if (e.key !== 'F11' || e.altKey || e.ctrlKey || e.metaKey || !desktop) return;
    e.preventDefault();
    if (e.repeat) return;
    const win = getCurrentWindow();
    try {
      await win.setFullscreen(!(await win.isFullscreen()));
    } catch {
      app.error = 'Mode layar penuh tidak dapat diubah.';
    }
  }
  onMount(() => {
    if (!desktop) return;
    const win = getCurrentWindow();
    app.counter = win.label === 'counter';
    const off: UnlistenFn[] = [];
    let disposed = false;
    function attach(promise: Promise<UnlistenFn>) {
      void promise
        .then((fn) => {
          if (disposed) fn();
          else off.push(fn);
        })
        .catch(fail);
    }
    attach(
      win.onCloseRequested(async (e) => {
        e.preventDefault();
        try {
          if (!app.counter && (await call<boolean>('counter_open'))) {
            app.error = 'Tutup jendela Kas Cepat terlebih dahulu. Sesi kasir tetap tersimpan.';
            return;
          }
          if (await allowLeave()) await win.destroy();
        } catch (err) {
          fail(err);
        }
      }),
    );
    attach(
      win.listen('session-changed', async () => {
        await sync();
        app.revision++;
      }),
    );
    attach(
      win.listen('ledger-changed', () => {
        app.revision++;
        app.blocked = [];
      }),
    );
    attach(win.listen('theme-changed', loadPreferences));
    attach(win.listen<string>('show-cash', (e) => go('cash', e.payload)));
    attach(
      win.listen<number>('confirm-logout', (e) => {
        if (app.user?.id === e.payload) void signOut(true);
      }),
    );
    void sync().catch(fail);
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(
        () => {
          void sync().catch(fail);
          schedule();
        },
        Math.min(30000, midnight.getTime() - now.getTime() + 50),
      );
    }
    schedule();
    const resume = () => {
      void sync().catch(fail);
    };
    window.addEventListener('focus', resume);
    return () => {
      disposed = true;
      off.forEach((fn) => fn());
      clearTimeout(timer);
      window.removeEventListener('focus', resume);
    };
  });
</script>

<svelte:head>
  <title>{header === 'Hobel Cyatra' ? header : header + ' | Hobel Cyatra'}</title>
</svelte:head>
<svelte:window onkeydown={toggleFullScreen} />
<header class="topbar">
  {#if app.user}
    <Button
      kind="ghost"
      size="sm"
      icon={Home}
      iconDescription="Beranda"
      onclick={() => go('home')}
    />
  {:else}<img src={logo} alt="" width="32" height="32" />{/if}
  <strong>{header}</strong>
  <span class="flex-space"></span>
  {#if desktop}<Button bind:ref={logTrigger} kind="ghost" size="sm" onclick={logLocation}>
      Lokasi log
    </Button>{/if}
  <Button
    kind="ghost"
    size="sm"
    icon={dark ? Sun : Moon}
    iconDescription={dark ? 'Gunakan tema terang' : 'Gunakan tema gelap'}
    disabled={!settings.ready || settings.saving}
    onclick={() => selectTheme(dark ? 'light' : 'dark')}
  />
  {#if app.user}<Button kind="danger" icon={Logout} size="sm" onclick={() => signOut()}>
      Keluar
    </Button>{/if}
</header>
{#if settings.error}<p role="alert" class="error banner">{settings.error}</p>{/if}
{#if app.error}<div class="row banner">
    <p class="error" role="alert">{app.error}</p>
    <Button
      kind="ghost"
      size="sm"
      onclick={() => {
        app.error = '';
        void sync().catch(fail);
      }}
    >
      Perbarui
    </Button>
  </div>{/if}
{#if !desktop}
  <div class="body stack">
    <p>Jalankan aplikasi desktop Hobel Cyatra untuk masuk dan mengelola kas.</p>
    <ThemePicker />
  </div>
{:else if app.stage === 'loading'}
  {#if !app.error}<p role="status" class="body">Memuat Hobel Cyatra…</p>{/if}
{:else if !app.user}
  {#key app.stage}<Access />{/key}
{:else}
  {#key app.ticket}
    {#if app.page === 'home'}<Modules />
    {:else if app.page === 'cash' || app.page === 'counter'}
      {#key app.initial}<Cash counter={app.counter} initial={app.initial} />{/key}
    {:else}<Administration />{/if}
  {/key}
{/if}

{#if app.leaving}
  <!-- svelte-ignore event_directive_deprecated (Carbon dispatches modal events) -->
  <ComposedModal
    open
    danger
    preventCloseOnClickOutside
    on:close={() => {
      checked = false;
      finishLeave(false);
    }}
    on:submit={() => {
      if (checked) {
        checked = false;
        finishLeave(true);
      }
    }}
  >
    <ModalHeader title="Apakah Anda yakin ingin keluar?" iconDescription="Tutup" />
    <ModalBody>
      <p>Perubahan yang belum disimpan akan hilang.</p>
      <Checkbox bind:checked labelText="Saya yakin ingin keluar." />
    </ModalBody>
    <ModalFooter
      danger
      primaryButtonDisabled={!checked}
      primaryButtonText="Keluar"
      secondaryButtonText="Batal"
    />
  </ComposedModal>
{/if}
{#if app.blocked.length}
  <!-- svelte-ignore event_directive_deprecated (Carbon dispatches modal events) -->
  <Modal
    open
    passiveModal
    modalHeading="Kas Cepat belum bisa dibuka"
    iconDescription="Tutup"
    on:close={() => (app.blocked = [])}
  >
    <div class="stack">
      {#each app.blocked as [id, time] (id)}
        <p>Sesi #{id} yang ditutup pada {when.format(new Date(time))} belum dibukukan.</p>
      {/each}
      {#if !can('cash.session.post')}<p>
          Hubungi petugas yang berwenang untuk membukukan sesi.
        </p>{/if}
      {#if can('cash.session.read')}<Button onclick={() => go('cash', 'sessions')}>
          Lihat sesi
        </Button>{/if}
    </div>
  </Modal>
{/if}
<Modal
  bind:open={showPath}
  passiveModal
  modalHeading="Lokasi log kesalahan"
  iconDescription="Tutup"
  lazy
>
  <div class="stack">
    <p class="path">{path}</p>
    <Button disabled={copying} onclick={copyLogLocation}>
      {copyResult ? 'Coba lagi' : 'Salin lokasi'}
    </Button>
    {#if copyResult}<p role="alert">{copyResult}</p>{/if}
  </div>
</Modal>

<style>
  .topbar {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding-inline: 0.75rem 0;
    min-height: 2.5rem;
    background: var(--cds-layer-01);
    border-bottom: 1px solid var(--cds-border-subtle-01);
    z-index: 10;
  }
  .topbar strong {
    font-size: 0.925rem;
    font-weight: 600;
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
  }
  .flex-space {
    flex: 1;
  }
  img {
    object-fit: contain;
  }
  :global(html[theme='g80']) img {
    filter: brightness(0) invert(1);
  }
  .path {
    overflow-wrap: anywhere;
    user-select: text;
  }
  .banner {
    padding: 0.75rem 1rem;
    background: var(--cds-layer-01);
  }
</style>
