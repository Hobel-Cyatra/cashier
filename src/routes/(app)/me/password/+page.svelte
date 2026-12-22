<script lang="ts">
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import { passwordErrors } from '#lib/admin/validation.js';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
  let current = $state(''),
    password = $state(''),
    confirm = $state('');
  async function change() {
    await admin.save({ action: 'password', current, password, confirm });
    current = '';
    password = '';
    confirm = '';
  }
</script>

<div class="panel stack">
  <Form
    errors={{
      current: current ? '' : 'Masukkan password saat ini.',
      ...passwordErrors(password, confirm),
    }}
    submit={change}
    label="Ubah Password"
    confirm="Simpan password baru untuk akun Anda?"
  >
    <Field
      name="current"
      label="Password saat ini"
      type="password"
      bind:value={current}
      autofocus
    />
    <div class="fields">
      <Field name="password" label="Password baru" type="password" bind:value={password} />
      <Field name="confirm" label="Konfirmasi password" type="password" bind:value={confirm} />
    </div>
  </Form>
</div>
