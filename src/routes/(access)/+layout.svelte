<script lang="ts">
  import { app } from '#lib/app.svelte.js';
  let { children } = $props();
</script>

{#if !app.user}{@render children()}{/if}
