<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import { app, allowLeave, type Profile } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import PersonFields from './PersonFields.svelte';
  import { profileOf, profileErrors, passwordErrors, emptyProfile } from './validation.js';
  import type { Save } from './types.js';
  let { save, passwordMode }: { save: Save; passwordMode: boolean } = $props();
  let current = $state(''),
    password = $state(''),
    confirm = $state('');
  let draft = $state(emptyProfile()),
    editing = $state(false);
  const fields: Record<keyof Profile, string> = {
    name: 'Nama',
    username: 'Username',
    email: 'Email',
    address: 'Alamat',
    mobile: 'Nomor HP',
    phone: 'Nomor telepon',
    npwp: 'NPWP',
  };
  async function change() {
    await save({ action: 'password', current, password, confirm });
    current = '';
    password = '';
    confirm = '';
  }
  async function edit() {
    await save({ action: 'profile', profile: draft });
    editing = false;
  }
</script>

{#if passwordMode}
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
{:else if app.user}
  <div class="panel stack">
    <div class="row">
      <h2>{app.user.name}</h2>
      {#if editing}<Button
          kind="ghost"
          onclick={async () => {
            if (await allowLeave()) editing = false;
          }}
        >
          Batal
        </Button>
      {:else}<Button
          kind="ghost"
          icon={Edit}
          onclick={() => {
            draft = profileOf(app.user!);
            editing = true;
          }}
        >
          Edit
        </Button>{/if}
    </div>
    {#if editing}
      <Form errors={profileErrors(draft)} submit={edit} confirm="Simpan perubahan profil Anda?">
        <PersonFields bind:profile={draft} />
      </Form>
    {:else}
      <dl class="fields">
        {#each Object.entries(fields) as [key, label] (key)}
          <div>
            <dt class="eyebrow">{label}</dt>
            <dd>{app.user[key as keyof Profile] || '—'}</dd>
          </div>
        {/each}
      </dl>
    {/if}
  </div>
{/if}

<style>
  .row {
    justify-content: space-between;
  }
  dd {
    overflow-wrap: anywhere;
    line-height: 1.6;
  }
</style>
