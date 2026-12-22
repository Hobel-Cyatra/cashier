<script lang="ts">
  import { page } from '$app/state';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import { can } from '#lib/app.svelte.js';
  import { canRecord } from '#lib/cash/menus.js';
  import { useCash } from '#lib/cash/context.js';
  import Payment from './Payment.svelte';

  const cash = useCash();
  const kind = $derived(page.params.kind!);
  const digit = $derived((page.state as { digit?: string }).digit ?? '');
  const allowed = $derived(
    !!cash.data.active && canRecord() && (kind !== 'custom' || can('counter.transaction.custom')),
  );
</script>

{#if allowed}
  {#key kind + digit}
    <Payment data={cash.data} session={cash.data.active!} {kind} {digit} save={cash.save} />
  {/key}
  <Button kind="ghost" href="/counter/register">Batal · Esc</Button>
{/if}
