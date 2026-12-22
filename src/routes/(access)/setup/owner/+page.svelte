<script lang="ts">
  import AccessFrame from '../../AccessFrame.svelte';
  import UserAvatar from 'carbon-icons-svelte/lib/UserAvatar.svelte';
  import { call, refresh } from '#lib/app.svelte.js';
  import Field from '#lib/ui/Field.svelte';
  import Form from '#lib/ui/Form.svelte';
  import PersonFields from '#lib/admin/PersonFields.svelte';
  import { emptyProfile, profileErrors, passwordErrors } from '#lib/admin/validation.js';
  let person = $state(emptyProfile()),
    password = $state(''),
    confirm = $state('');
  const errors = $derived({ ...profileErrors(person), ...passwordErrors(password, confirm) });
  async function submit() {
    const { name, username, mobile, email, phone } = person;
    await call('register_owner', {
      request: { name, username, mobile, email, phone, password, confirm },
    });

    password = '';
    confirm = '';
    await refresh();
  }
</script>

<AccessFrame icon={UserAvatar} title="Buat akun pemilik sistem" step={1}>
  <Form
    {errors}
    {submit}
    label="Lanjutkan"
    confirm={'Buat akun pemilik sistem dengan username ' + person.username + '?'}
  >
    <PersonFields bind:profile={person} owner creating />
    <div class="fields">
      <Field name="password" label="Password" type="password" bind:value={password} />
      <Field name="confirm" label="Konfirmasi password" type="password" bind:value={confirm} />
    </div>
  </Form>
</AccessFrame>
