<script lang="ts">
  import { app, call, refresh } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import PersonFields from './PersonFields.svelte';
  import {
    contactErrors,
    digits,
    emptyProfile,
    minimum,
    passwordErrors,
    profileErrors,
  } from './validation.js';
  import Locked from 'carbon-icons-svelte/lib/Locked.svelte';
  import Store from 'carbon-icons-svelte/lib/Store.svelte';
  import UserAvatar from 'carbon-icons-svelte/lib/UserAvatar.svelte';
  let person = $state(emptyProfile());
  let store = $state({ name: '', address: '', company: '', phone: '', mobile: '', npwp: '' });
  let identifier = $state(''),
    password = $state(''),
    confirm = $state('');
  const owner = $derived(app.stage === 'owner');
  const login = $derived(app.stage === 'login');
  const errors = $derived.by((): Record<string, string> => {
    if (login)
      return {
        identifier: minimum(identifier, 3, 'username, nomor HP, atau email'),
        password: password ? '' : 'Masukkan password Anda.',
      };
    if (owner) return { ...profileErrors(person), ...passwordErrors(password, confirm) };
    return {
      name: minimum(store.name, 3, 'nama toko'),
      address: minimum(store.address, 10, 'alamat toko'),
      company: store.company ? minimum(store.company, 3, 'nama perusahaan') : '',
      mobile: store.mobile ? contactErrors(store).mobile : 'Masukkan nomor HP toko.',
    };
  });
  async function submit() {
    if (login) await call('login', { identifier: identifier.trim(), password });
    else if (owner) {
      const { name, username, mobile, email, phone } = person;
      await call('register_owner', {
        request: { name, username, mobile, email, phone, password, confirm },
      });
    } else await call('finish_setup', { request: store });
    password = '';
    confirm = '';
    await refresh();
  }
</script>

<main class={['welcome', { login }]}>
  <section class="panel stack">
    <div class="row">
      {#if login}<Locked size={32} />{:else if owner}<UserAvatar size={32} />{:else}<Store
          size={32}
        />{/if}
      <div>
        <span class="eyebrow">
          {login ? app.store : 'Pengaturan awal · Langkah ' + (owner ? '1' : '2') + ' dari 2'}
        </span>
        <h1>{login ? 'Masuk' : owner ? 'Buat akun pemilik sistem' : 'Informasi toko'}</h1>
      </div>
    </div>
    {#if !login}
      <div class="steps" aria-hidden="true">
        <span></span><span class={{ pending: owner }}></span>
      </div>
    {/if}
    <Form
      {errors}
      {submit}
      dirty={!login}
      label={login ? 'Masuk' : owner ? 'Lanjutkan' : 'Selesaikan pengaturan'}
      confirm={login
        ? undefined
        : owner
          ? 'Buat akun pemilik sistem dengan username ' + person.username + '?'
          : 'Simpan data toko ' + store.name + ' dan lanjutkan ke halaman masuk?'}
    >
      {#if login}
        <Field
          name="identifier"
          label="Username, nomor HP, atau email"
          bind:value={identifier}
          autofocus
        />
        <Field name="password" label="Password" type="password" bind:value={password} />
      {:else if owner}
        <PersonFields bind:profile={person} owner creating />
        <div class="fields">
          <Field name="password" label="Password" type="password" bind:value={password} />
          <Field name="confirm" label="Konfirmasi password" type="password" bind:value={confirm} />
        </div>
      {:else}
        <Field name="name" label="Nama toko" bind:value={store.name} autofocus />
        <Field name="address" label="Alamat toko" type="textarea" bind:value={store.address} />
        <div class="fields">
          <Field name="company" label="Nama perusahaan (opsional)" bind:value={store.company} />
          <Field
            name="phone"
            label="Nomor telepon (opsional)"
            type="tel"
            bind:value={store.phone}
          />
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
      {/if}
    </Form>
  </section>
</main>

<style>
  .welcome {
    width: min(100%, 48rem);
    margin: clamp(1rem, 5vh, 4rem) auto;
    padding-inline: 1rem;
  }
  .welcome.login {
    max-width: 31rem;
    margin-block-start: 12vh;
  }
  .panel {
    padding: clamp(1rem, 3.5vw, 2.5rem);
    border-top: 4px solid var(--cds-interactive);
  }
  .steps {
    display: flex;
    gap: 0.5rem;
  }
  .steps span {
    flex: 1;
    height: 2px;
    background: var(--cds-interactive);
  }
  .steps .pending {
    background: var(--cds-border-subtle-01);
  }
</style>
