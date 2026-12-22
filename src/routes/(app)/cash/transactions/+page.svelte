<script lang="ts">
  import Ledger from '#lib/cash/Ledger.svelte';
  import { useCash } from '#lib/cash/context.js';
  const cash = useCash();
</script>

<Ledger data={cash.data} save={cash.save} />
