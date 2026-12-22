<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { type Snippet } from 'svelte';
  import ModuleSidebar from '#lib/ui/ModuleSidebar.svelte';
  import { app } from '#lib/app.svelte.js';
  import { permitted, type MenuItem } from './menus.js';
  import AdminSection from './AdminSection.svelte';
  let { menu, children }: { menu: MenuItem[]; children: Snippet } = $props();
  const items = $derived(permitted(menu));
  const item = $derived(
    items.find((i) => page.url.pathname === i.href || page.url.pathname.startsWith(i.href + '/')),
  );
  const access = $derived(JSON.stringify([app.ticket, app.user?.owner, app.user?.permissions]));
  $effect(() => {
    if (app.stage === 'home' && !item && menu.some((i) => i.href === page.url.pathname))
      void goto(resolve((items[0]?.href ?? '/') as ''), { replaceState: true });
  });
</script>

<div class="workspace">
  <ModuleSidebar {items} />
  {#if app.stage === 'home' && app.user && item}
    {#key item.href + access}<AdminSection {item}>{@render children()}</AdminSection>{/key}
  {/if}
</div>
