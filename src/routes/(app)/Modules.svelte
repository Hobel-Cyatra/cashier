<script lang="ts">
  import Wallet from 'carbon-icons-svelte/lib/Wallet.svelte';
  import Lightning from 'carbon-icons-svelte/lib/Lightning.svelte';
  import UserAvatar from 'carbon-icons-svelte/lib/UserAvatar.svelte';
  import Settings from 'carbon-icons-svelte/lib/Settings.svelte';
  import UserMultiple from 'carbon-icons-svelte/lib/UserMultiple.svelte';
  import Pin from 'carbon-icons-svelte/lib/Pin.svelte';
  import { resolve } from '$app/paths';
  import { app, action, call, hasModule, issue, titles } from '#lib/app.svelte.js';
  const modules = [
    { key: 'cash', href: '/cash', icon: Wallet },
    { key: 'counter', href: '', icon: Lightning },
    { key: 'me', href: '/me', icon: UserAvatar },
    { key: 'system', href: '/system', icon: Settings },
    { key: 'user', href: '/users', icon: UserMultiple },
  ];
  const pins = $derived(app.user?.pins.filter(hasModule) ?? []);
  const available = $derived(
    modules
      .filter((m) => hasModule(m.key))
      .sort((a, b) => Number(pins.includes(b.key)) - Number(pins.includes(a.key))),
  );
  let busy = $state(false);
  async function pin(key: string) {
    if (busy) return;
    busy = true;
    const next = pins.includes(key) ? pins.filter((x) => x !== key) : [...pins, key];
    try {
      await action({ action: 'pins', pins: next });
      if (app.user) app.user.pins = next;
    } catch (e) {
      app.error = issue(e).message;
    } finally {
      busy = false;
    }
  }
  async function openCounter() {
    try {
      app.blocked = await call<[string, string][]>('open_counter');
    } catch (error) {
      app.error = issue(error).message;
    }
  }
  function arrows(e: KeyboardEvent) {
    if (
      !(e.target instanceof HTMLElement) ||
      !['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key)
    )
      return;
    const buttons = Array.from(document.querySelectorAll<HTMLElement>('.tile-main'));
    const current = buttons.indexOf(e.target);
    if (current === -1) return;
    e.preventDefault();
    buttons[current + (['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 1)]?.focus();
  }
</script>

<svelte:window onkeydown={arrows} />
<main class="dashboard">
  <div class="stack">
    <div>
      <span class="eyebrow">Hobel Cyatra</span>
      <h1>{app.store}</h1>
    </div>
    <p class="muted">Selamat datang, {app.user?.name}.</p>
  </div>
  <div class="modules">
    {#each available as item (item.key)}
      {const Icon = $derived(item.icon)}
      {const pinned = $derived(pins.includes(item.key))}
      <div class="tile">
        {#if item.key === 'counter'}
          <button class="tile-main" onclick={openCounter}>
            <Icon size={48} /><span>{titles[item.key]}</span>
          </button>
        {:else}
          <a class="tile-main" href={resolve(item.href as '')}>
            <Icon size={48} /><span>{titles[item.key]}</span>
          </a>
        {/if}
        <button
          class="pin"
          aria-pressed={pinned}
          disabled={busy}
          onclick={() => pin(item.key)}
          title={(pinned ? 'Lepas sematan ' : 'Sematkan ') + titles[item.key]}
          aria-label={(pinned ? 'Lepas sematan ' : 'Sematkan ') + titles[item.key]}
        >
          <Pin size={16} />
        </button>
      </div>
    {/each}
  </div>
</main>

<style>
  .dashboard {
    max-width: 80rem;
    margin: auto;
    padding: clamp(1.5rem, 5vw, 4rem);
  }
  .modules {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
    gap: 1rem;
    margin-top: 2.5rem;
  }
  .tile {
    position: relative;
    aspect-ratio: 1;
  }
  button {
    border: 0;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  :is(button, a):focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: -2px;
  }
  .tile-main {
    text-decoration: none;
    box-sizing: border-box;
    display: grid;
    width: 100%;
    height: 100%;
    padding: 1rem;
    justify-items: center;
    align-content: center;
    gap: 1.25rem;
    background: var(--cds-layer-01);
    color: var(--cds-link-primary);
    border-bottom: 2px solid var(--cds-border-subtle-01);
  }
  .tile-main span {
    color: var(--cds-text-primary);
    font-weight: 500;
  }
  .tile-main:hover,
  .pin:hover {
    background: var(--cds-layer-hover-01);
  }
  .tile-main:hover {
    border-color: var(--cds-interactive);
  }
  .pin {
    position: absolute;
    top: 0;
    right: 0;
    background: transparent;
    padding: 0.625rem;
    color: var(--cds-text-secondary);
  }
  .pin[aria-pressed='true'] {
    background: var(--cds-interactive);
    color: var(--cds-text-on-color);
  }
</style>
