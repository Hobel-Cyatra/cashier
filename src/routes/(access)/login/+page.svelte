<script lang="ts">
  import AccessFrame from '../AccessFrame.svelte';
  import Locked from 'carbon-icons-svelte/lib/Locked.svelte';
  import { call, refresh } from '#lib/app.svelte.js';
  import Field from '#lib/ui/Field.svelte';
  import Form from '#lib/ui/Form.svelte';
  import { minimum } from '#lib/admin/validation.js';
  let identifier = $state(''),
    password = $state('');
  const errors = $derived({
    identifier: minimum(identifier, 3, 'username, nomor HP, atau email'),
    password: password ? '' : 'Masukkan password Anda.',
  });
  async function submit() {
    await call('login', { identifier: identifier.trim(), password });
    password = '';
    await refresh();
  }
</script>

<AccessFrame icon={Locked} title="Masuk">
  <Form {errors} {submit} label="Masuk" dirty={false}>
    <Field
      name="identifier"
      label="Username, nomor HP, atau email"
      bind:value={identifier}
      autofocus
    />
    <Field name="password" label="Password" type="password" bind:value={password} />
  </Form>
</AccessFrame>
