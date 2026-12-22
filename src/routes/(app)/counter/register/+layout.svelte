<script lang="ts">
  import { useCash } from '#lib/cash/context.js';
  import Register from './Register.svelte';
  const cash = useCash();
  let { children } = $props();
</script>

{#key cash.data.active?.id}
  <Register>{@render children()}</Register>
{/key}
