<script lang="ts">
  import { getContext, tick } from 'svelte';
  import MultiSelect from 'carbon-components-svelte/src/MultiSelect/MultiSelect.svelte';
  import { formKey, type Validation } from '#lib/ui/Field.svelte';
  let { items, roles = $bindable() }: { items: { id: string; text: string }[]; roles: string[] } =
    $props();
  const form = getContext<Validation>(formKey);
  const error = $derived(form.message('roles'));
  let input = $state<HTMLInputElement | null>(null);
  $effect(() => form.register('roles', false));
  function select(next: string[]) {
    if (next.length === roles.length && next.every((id) => roles.includes(id))) return;
    roles = next;
    input?.dispatchEvent(new Event('change', { bubbles: true }));
    if (!roles.length) void tick().then(() => input?.focus());
  }
</script>

<!-- svelte-ignore event_directive_deprecated (Carbon dispatches selection events) -->
<MultiSelect
  id="roles"
  name="roles"
  labelText="Peran aktif"
  placeholder="Cari peran"
  filterable
  portalMenu
  locale="id-ID"
  selectionDisplay="tags"
  {items}
  selectedIds={roles}
  on:select={(event) => select(event.detail.selectedIds)}
  bind:inputRef={input}
  invalid={!!error}
  invalidText={error}
  removeTagText="Hapus peran"
  translateWithId={(id) => (id === 'open' ? 'Buka pilihan peran' : 'Tutup pilihan peran')}
  translateWithIdSelection={() => 'Hapus pilihan'}
  clearSelectionText="Tekan Delete atau Backspace untuk menghapus pilihan."
  selectionCountText={(count) => count.toLocaleString('id-ID') + ' peran dipilih'}
  selectionClearedText="Pilihan peran dihapus."
  filterResultsText={(count) => count.toLocaleString('id-ID') + ' peran ditemukan.'}
  emptyText="Tidak ada peran yang sesuai."
/>
