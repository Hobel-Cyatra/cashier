<script lang="ts">
  import PermissionTree from './PermissionTree.svelte';
  import type { Permission } from './types.js';
  let { items }: { items: Permission[] } = $props();
  let permissions = $state<string[]>([]);
</script>

<PermissionTree {items} editing bind:permissions />
<output data-testid="permissions">{JSON.stringify(permissions)}</output>
