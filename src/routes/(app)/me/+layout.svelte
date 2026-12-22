<script lang="ts">
  import type { Snippet } from 'svelte';
  import AdminLayout from '#lib/admin/AdminLayout.svelte';
  import { personalMenu } from '#lib/admin/menus.js';
  let { children }: { children: Snippet } = $props();
</script>

<AdminLayout menu={personalMenu} {children} />
