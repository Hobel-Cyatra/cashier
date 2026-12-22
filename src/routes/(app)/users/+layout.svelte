<script lang="ts">
  import type { Snippet } from 'svelte';
  import AdminLayout from '#lib/admin/AdminLayout.svelte';
  import { userMenu } from '#lib/admin/menus.js';
  let { children }: { children: Snippet } = $props();
</script>

<AdminLayout menu={userMenu} {children} />
