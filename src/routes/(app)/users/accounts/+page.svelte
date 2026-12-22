<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import RoleSelect from './RoleSelect.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import TrashCan from 'carbon-icons-svelte/lib/TrashCan.svelte';
  import Renew from 'carbon-icons-svelte/lib/Renew.svelte';
  import { can, allowLeave } from '#lib/app.svelte.js';
  import Form from '#lib/ui/Form.svelte';
  import PersonFields from '#lib/admin/PersonFields.svelte';
  import { profileOf, profileErrors, emptyProfile } from '#lib/admin/validation.js';
  import type { Account } from '#lib/admin/types.js';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
  const data = $derived(admin.data);
  const states = { active: 'Aktif', disabled: 'Nonaktif' };
  let selected = $state<string | null>();
  let person = $state(emptyProfile());
  let roles = $state<string[]>([]);
  const validRoles = $derived((data.roles ?? []).filter((r) => !r.archived && r.manageable));
  const editing = $derived((data.accounts ?? []).find((a) => a.id === selected));
  async function open(user?: Account) {
    if (!(await allowLeave())) return;
    person = user ? profileOf(user) : emptyProfile();
    selected = user?.id ?? null;
    roles = validRoles.filter((r) => user?.roles.includes(r.id)).map((r) => r.id);
  }
  async function submit() {
    await admin.save({ action: 'user', id: selected, profile: person, roles });
    selected = undefined;
  }
</script>

{#if selected !== undefined}
  <div class="panel stack">
    <div class="row">
      <h2>{selected ? 'Edit pengguna' : 'Tambah pengguna'}</h2>
      <div class="end row">
        {#if selected && can('user.account.reset')}
          <Form
            dirty={false}
            label="Reset Password"
            danger
            confirm={'Buat password baru untuk ' +
              (editing?.username ?? person.username) +
              '? Password lama tidak dapat digunakan lagi.'}
            submit={() => admin.save({ action: 'reset', id: selected })}
          />
        {/if}
        <Button
          kind="ghost"
          onclick={async () => {
            if (await allowLeave()) selected = undefined;
          }}
        >
          Batal
        </Button>
      </div>
    </div>
    <Form
      errors={{
        ...profileErrors(person),
        roles: !validRoles.length
          ? 'Minta pemilik sistem membuat peran yang dapat Anda berikan.'
          : roles.length && roles.every((id) => validRoles.some((r) => r.id === id))
            ? ''
            : 'Pilih minimal satu peran aktif.',
      }}
      {submit}
      confirm={'Simpan akun ' + person.username + ' dengan peran yang dipilih?'}
    >
      <PersonFields bind:profile={person} creating={!selected} />
      <RoleSelect items={validRoles.map((r) => ({ id: r.id, text: r.name }))} bind:roles />
    </Form>
  </div>
{:else}
  {#if can('user.account.create')}<div>
      <Button icon={Add} onclick={() => open()}>Tambah pengguna</Button>
    </div>{/if}
  {#if !(data.accounts ?? []).length}
    <p>Belum ada pengguna.</p>
  {:else}
    <div class="table-scroll panel">
      <table class="records" aria-label="Daftar pengguna">
        <thead>
          <tr><th>Username</th><th>Nama</th><th>Status</th><th>Peran</th><th>Tindakan</th></tr>
        </thead>
        <tbody>
          {#each data.accounts ?? [] as user (user.id)}
            <tr>
              {#if user.owner}
                <td>{user.username}</td><td>{user.name || 'Pemilik sistem'}</td><td>
                  {user.state ? states[user.state] : 'Aktif'}
                </td><td>Pemilik sistem</td><td></td>
              {:else}
                <td>{user.username}</td><td>{user.name}</td><td>{states[user.state]}</td>
                <td>
                  {user.roles
                    .map((id) => {
                      const role = data.roles?.find((r) => r.id === id);
                      return role ? role.name + (role.archived ? ' (diarsipkan)' : '') : '—';
                    })
                    .join(', ')}
                </td>
                <td>
                  <div class="actions">
                    {#if user.manageable && can('user.account.update')}<Button
                        size="sm"
                        kind="ghost"
                        icon={Edit}
                        iconDescription={'Edit ' + user.username}
                        portalTooltip
                        onclick={() => open(user)}
                      />{/if}
                    {#if can('user.account.status') && user.manageable}
                      {const state = $derived(user.state === 'active' ? 'disabled' : 'active')}
                      {const label = $derived(state === 'active' ? 'Aktifkan' : 'Nonaktifkan')}
                      <Form
                        dirty={false}
                        {label}
                        size="sm"
                        icon={state === 'active' ? Renew : TrashCan}
                        iconDescription={label + ' ' + user.username}
                        danger={state === 'disabled'}
                        confirm={label + ' akun ' + user.username + '?'}
                        submit={() => admin.save({ action: 'status', id: user.id, state })}
                      />
                    {/if}
                  </div>
                </td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}

<style>
  .end {
    margin-inline-start: auto;
  }
  .records tbody tr {
    height: 3.25rem;
  }
</style>
