<script lang="ts">
  import { tick } from 'svelte';
  import { page } from '$app/state';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import type { IconComponent } from 'carbon-components-svelte/src/utils/icon-component.js';
  import ChevronRight from 'carbon-icons-svelte/lib/ChevronRight.svelte';
  import Menu from 'carbon-icons-svelte/lib/Menu.svelte';

  let {
    items,
    label = 'Menu modul',
    disabled = false,
  }: {
    items: { href: string; label: string; icon?: IconComponent }[];
    label?: string;
    disabled?: boolean;
  } = $props();
  const id = $props.id();
  let expanded = $state(true);
  let toggle: HTMLAnchorElement | HTMLButtonElement | null = $state(null);

  async function toggleMenu() {
    expanded = !expanded;
    await tick();
    toggle?.focus();
  }
  function arrows(event: KeyboardEvent) {
    if (!expanded || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key))
      return;
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.closest('nav')?.id !== id) return;
    const controls = Array.from(
      document.getElementById(id)!.querySelectorAll<HTMLElement>('a[href],button:enabled'),
    );
    const index = controls.indexOf(target);
    if (index < 0) return;
    event.preventDefault();
    const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
    controls[(index + delta + controls.length) % controls.length]?.focus();
  }
</script>

<svelte:window onkeydown={arrows} />
{#if expanded}
  <nav {id} class="sidenav" aria-label={label}>
    <Button
      kind="ghost"
      size="sm"
      icon={Menu}
      iconDescription="Sembunyikan menu"
      portalTooltip
      aria-expanded="true"
      bind:ref={toggle}
      onclick={toggleMenu}
    />
    {#each items as item (item.href)}
      {const active = $derived(
        page.url.pathname === item.href || page.url.pathname.startsWith(item.href + '/'),
      )}
      <Button
        href={item.href}
        icon={item.icon}
        {disabled}
        kind={active ? 'secondary' : 'ghost'}
        aria-current={active ? 'page' : undefined}
      >
        {item.label}
      </Button>
    {/each}
  </nav>
{:else}
  <div class="sidebar-edge">
    <Button
      kind="ghost"
      size="xs"
      icon={ChevronRight}
      iconDescription="Tampilkan menu"
      portalTooltip
      aria-expanded="false"
      bind:ref={toggle}
      onclick={toggleMenu}
    />
  </div>
{/if}

<style>
  .sidebar-edge {
    flex: 0 0 auto;
    position: sticky;
    top: 2.5rem;
  }
  @media (max-width: 760px) {
    .sidebar-edge {
      position: static;
    }
  }
</style>
