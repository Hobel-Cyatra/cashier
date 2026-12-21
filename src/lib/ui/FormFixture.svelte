<script lang="ts">
  import Field from './Field.svelte';
  import Form from './Form.svelte';

  let {
    submit,
    confirm,
    alternate,
  }: { submit: () => Promise<void>; confirm?: string; alternate?: () => Promise<void> } = $props();
  let name = $state('');
  let category = $state('');
  let amount = $state('');
  const errors = $derived({
    category: category ? '' : 'Pilih kategori.',
    name: name.trim() ? '' : 'Isi nama.',
    amount: category === 'a' && !amount ? 'Isi jumlah.' : '',
  });
</script>

<Form
  {errors}
  {submit}
  {confirm}
  alternate={alternate && { label: 'Simpan Draf', submit: alternate }}
>
  <div>
    <Field
      name="name"
      label="Nama"
      bind:value={name}
      oninput={(v) => (name = v.replaceAll('!', ''))}
    />
    <Field
      name="category"
      type="select"
      label="Kategori"
      bind:value={category}
      options={[
        { value: '', label: 'Pilih' },
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ]}
    />
  </div>
  <Field name="amount" label="Jumlah" type="money" bind:value={amount} />
</Form>
