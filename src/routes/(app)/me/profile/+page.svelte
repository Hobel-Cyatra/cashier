<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import { app, allowLeave, type Profile } from '#lib/app.svelte.js';
  import Form from '#lib/ui/Form.svelte';
  import PersonFields from '#lib/admin/PersonFields.svelte';
  import { profileOf, profileErrors, emptyProfile } from '#lib/admin/validation.js';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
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
  async function edit() {
    await admin.save({ action: 'profile', profile: draft });
    editing = false;
  }
</script>

{#if app.user}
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
