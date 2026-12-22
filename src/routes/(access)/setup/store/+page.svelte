<script lang="ts">
  import AccessFrame from '../../AccessFrame.svelte';
  import Store from 'carbon-icons-svelte/lib/Store.svelte';
  import { call, refresh } from '#lib/app.svelte.js';
  import Field from '#lib/ui/Field.svelte';
  import Form from '#lib/ui/Form.svelte';
  import { contactErrors, digits, minimum } from '#lib/admin/validation.js';
  let store = $state({ name: '', address: '', company: '', phone: '', mobile: '', npwp: '' });

  const errors = $derived({
    name: minimum(store.name, 3, 'nama toko'),
    address: minimum(store.address, 10, 'alamat toko'),
    company: store.company ? minimum(store.company, 3, 'nama perusahaan') : '',
    mobile: store.mobile ? contactErrors(store).mobile : 'Masukkan nomor HP toko.',
  });
  async function submit() {
    await call('finish_setup', { request: store });
    await refresh();
  }
</script>

<AccessFrame icon={Store} title="Informasi toko" step={2}>
  <Form
    {errors}
    {submit}
    label="Selesaikan pengaturan"
    confirm={'Simpan data toko ' + store.name + ' dan lanjutkan ke halaman masuk?'}
  >
    <Field name="name" label="Nama toko" bind:value={store.name} autofocus />
    <Field name="address" label="Alamat toko" type="textarea" bind:value={store.address} />
    <div class="fields">
      <Field name="company" label="Nama perusahaan (opsional)" bind:value={store.company} />
      <Field name="phone" label="Nomor telepon (opsional)" type="tel" bind:value={store.phone} />
      <Field
        name="mobile"
        label="Nomor HP"
        type="tel"
        bind:value={store.mobile}
        oninput={(v) => (store.mobile = digits(v))}
        placeholder="081…"
      />
      <Field name="npwp" label="NPWP (opsional)" bind:value={store.npwp} />
    </div>
  </Form>
</AccessFrame>
