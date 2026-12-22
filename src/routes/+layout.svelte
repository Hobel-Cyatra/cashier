<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { beforeNavigate, afterNavigate, goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { sessionRedirect } from '#lib/session-route.js';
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
    call,
    can,
    hasModule,
    issue,
  } from '#lib/app.svelte.js';
  import { settings, loadPreferences, selectTheme, carbonTheme } from '#lib/preferences.svelte.js';
  import 'carbon-components-svelte/css/all.css';
  import '@carbon/charts-svelte/styles.css';
  import '@fontsource/ibm-plex-sans/latin-300.css';
  import '@fontsource/ibm-plex-sans/latin-400.css';
  import '@fontsource/ibm-plex-sans/latin-600.css';
  import Theme from 'carbon-components-svelte/src/Theme/Theme.svelte';
  import './app.css';
  import icon from '../../src-tauri/icons/icon.ico';
  import ThemePicker from '#lib/ThemePicker.svelte';
  import logo from '../../wbl-logo.png';

  let { children } = $props();
  const systemDark = new MediaQuery('(prefers-color-scheme: dark)');
  const dark = $derived(carbonTheme(settings.theme, systemDark.current) === 'g80');
  const desktop = isTauri();
  let checked = $state(false);
  let confirmHome = $state(false);
  const header = $derived(app.user ? (page.data.title ?? 'Beranda') : 'Hobel Cyatra');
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
  const destination = $derived(desktop && sessionRedirect(page.url.pathname));
  $effect(() => {
    if (destination) void goto(resolve(destination as ''), { replace: true }).catch(fail);
  });

  beforeNavigate((navigation) => {
    if (!app.dirty) return;
    navigation.cancel();
    if (navigation.willUnload || !navigation.to) return;
    const target = navigation.to.url;
    const ticket = app.ticket;
    void allowLeave().then((accepted) => {
      if (!accepted || ticket !== app.ticket) return;
      // SvelteKit restores the cancelled history entry. Replay its original traversal.
      if (navigation.type === 'popstate') history.go(navigation.delta);
      else void goto(resolve((target.pathname + target.search + target.hash) as '')).catch(fail);
    });
  });
  afterNavigate(({ type }) => {
    if (type !== 'enter') {
      app.blocked = [];
      app.notice = '';
    }
  });
  async function checkCounter() {
    if (app.counter && app.stage !== 'loading' && (!app.user || !hasModule('counter')))
      await call('close_counter');
  }
  async function sync() {
    await refresh();
    if (!app.error) await checkCounter();
  }
  async function closeCounter() {
    try {
      if (await allowLeave()) await call('close_counter');
    } catch (error) {
      fail(error);
    }
  }
  function goHome() {
    if (!app.counter && page.url.pathname === '/') return;
    confirmHome = true;
  }
  async function leaveHome() {
    confirmHome = false;
    if (app.counter) await closeCounter();
    else await goto(resolve('/' as '')).catch(fail);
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
    void tick()
      .then(() => win.show())
      .catch(fail);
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
    attach(win.listen('theme-changed', () => loadPreferences(app.ticket)));
    attach(
      win.listen<string>('show-cash', ({ payload }) => {
        if (app.counter || !app.user) return;
        if (payload === 'sessions' && can('cash.session.read'))
          void goto(resolve('cash/sessions')).catch(fail);
        if (payload === 'settings' && can('cash.setting.read'))
          void goto(resolve('cash/settings')).catch(fail);
      }),
    );
    attach(
      win.listen<string>('confirm-logout', (e) => {
        if (app.user?.id === e.payload) void signOut(true);
      }),
    );
    void checkCounter().catch(fail);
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
  <link rel="icon" href={icon} />
  <title>{header === 'Hobel Cyatra' ? header : header + ' | Hobel Cyatra'}</title>
</svelte:head>
<Theme theme={carbonTheme(settings.theme, systemDark.current)} />
<svelte:window onkeydown={toggleFullScreen} />
<header class="topbar">
  {#if app.user}
    <Button
      kind="ghost"
      size="sm"
      icon={Home}
      iconDescription="Beranda"
      portalTooltip
      onclick={goHome}
    />
  {:else}<img src={logo} alt="" width="32" height="32" />{/if}
  <strong>{header}</strong>
  <span class="flex-space"></span>
  {#if app.user || !desktop}<Button
      kind="ghost"
      size="sm"
      icon={dark ? Sun : Moon}
      iconDescription={dark ? 'Gunakan tema terang' : 'Gunakan tema gelap'}
      portalTooltip
      disabled={!settings.ready || settings.saving}
      onclick={() => selectTheme(dark ? 'light' : 'dark')}
    />{/if}
  {#if app.user && page.url.pathname === '/'}<Button
      kind="danger"
      icon={Logout}
      size="sm"
      onclick={() => signOut()}
    >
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
{:else if !destination}
  {@render children()}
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
    <ModalHeader title="Buang perubahan yang belum disimpan?" iconDescription="Tutup" />
    <ModalBody>
      <div class="stack">
        <p>Perubahan akan hilang jika Anda melanjutkan.</p>
        <Checkbox noMargin bind:checked labelText="Saya yakin ingin membuang perubahan." />
      </div>
    </ModalBody>
    <ModalFooter
      danger
      primaryButtonDisabled={!checked}
      primaryButtonText="Buang perubahan"
      secondaryButtonText="Kembali"
    />
  </ComposedModal>
{/if}
{#if confirmHome}
  <!-- svelte-ignore event_directive_deprecated (Carbon dispatches modal events) -->
  <ComposedModal
    open
    preventCloseOnClickOutside
    on:close={() => (confirmHome = false)}
    on:submit={() => void leaveHome()}
  >
    <ModalHeader title="Kembali ke beranda?" iconDescription="Tutup" />
    <ModalBody>
      <p>Apa anda yakin kembali ke beranda?</p>
    </ModalBody>
    <ModalFooter primaryButtonText="Ya" secondaryButtonText="Batal" />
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
      {#if can('cash.session.read')}<Button href="/cash/sessions">Lihat sesi</Button>{/if}
    </div>
  </Modal>
{/if}

<style>
  .topbar {
    position: sticky;
    top: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding-inline: 0.75rem;
    min-height: 2.5rem;
    background: var(--cds-layer-01);
    border-bottom: 1px solid var(--cds-border-subtle-01);
    z-index: 10;
  }
  .topbar strong {
    min-width: 0;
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
  .banner {
    padding: 0.75rem 1rem;
    background: var(--cds-layer-01);
  }
</style>
