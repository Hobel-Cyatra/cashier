<script lang="ts">
  import PermissionTree from '#lib/admin/PermissionTree.svelte';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
</script>

<PermissionTree items={admin.data.permissions ?? []} />
