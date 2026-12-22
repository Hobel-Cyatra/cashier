<script lang="ts">
  import CashWorkspace from '#lib/cash/CashWorkspace.svelte';

  let { children } = $props();
</script>

<CashWorkspace counter={false}>
  {@render children()}
</CashWorkspace>
