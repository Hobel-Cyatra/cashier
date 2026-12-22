<script lang="ts">
  import Page from './+page.svelte';
  import AdminSection from '#lib/admin/AdminSection.svelte';
  import { userMenu } from '#lib/admin/menus.js';
</script>

<AdminSection item={userMenu[0]!}><Page /></AdminSection>
