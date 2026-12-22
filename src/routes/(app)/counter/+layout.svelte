<script lang="ts">
  import CashWorkspace from '#lib/cash/CashWorkspace.svelte';
  import Shortcuts from './Shortcuts.svelte';
  let { children } = $props();
</script>

<CashWorkspace counter={true}>
  <Shortcuts />
  {@render children()}
</CashWorkspace>
