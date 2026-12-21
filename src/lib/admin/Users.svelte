<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import { can, allowLeave } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import PersonFields from './PersonFields.svelte';
  import { profileOf, profileErrors, emptyProfile } from './validation.js';
  import type { Account, Save, Data } from './types.js';
  let { data, save }: { data: Data; save: Save } = $props();
  const states = { active: 'Aktif', disabled: 'Nonaktif', locked: 'Terkunci' };
  let selected = $state<number>();
  let person = $state(emptyProfile());
  let roles = $state<string[]>([]);
  const validRoles = $derived((data.roles ?? []).filter((r) => !r.archived && r.manageable));
  async function open(user?: Account) {
    if (!(await allowLeave())) return;
    person = user ? profileOf(user) : emptyProfile();
    selected = user?.id ?? 0;
    roles = validRoles.filter((r) => user?.roles.includes(r.id)).map((r) => String(r.id));
  }
  async function submit() {
    await save({ action: 'user', id: selected || null, profile: person, roles: roles.map(Number) });
    selected = undefined;
  }
</script>

{#if selected !== undefined}
  <div class="panel stack">
    <div class="row">
      <h2>{selected ? 'Edit pengguna' : 'Tambah pengguna'}</h2>
      <Button
        kind="ghost"
        onclick={async () => {
          if (await allowLeave()) selected = undefined;
        }}
      >
        Batal
      </Button>
    </div>
    <Form
      errors={{
        ...profileErrors(person),
        roles: !validRoles.length
          ? 'Minta pemilik sistem membuat peran yang dapat Anda berikan.'
          : roles.length
            ? ''
            : 'Pilih minimal satu peran aktif.',
      }}
      {submit}
      confirm={'Simpan akun ' + person.username + ' dengan peran yang dipilih?'}
    >
      <PersonFields bind:profile={person} creating={!selected} />
      <fieldset class="stack">
        <legend>Peran aktif</legend>
        {#each validRoles as role (role.id)}
          <Checkbox name="roles" value={String(role.id)} labelText={role.name} bind:group={roles} />
        {/each}
      </fieldset>
    </Form>
  </div>
{:else}
  {#if can('user.account.create')}<div>
      <Button icon={Add} onclick={() => open()}>Tambah pengguna</Button>
    </div>{/if}
  <div class="table-scroll panel">
    <table class="records">
      <thead>
        <tr><th>Username</th><th>Nama</th><th>Status</th><th>Peran</th><th>Tindakan</th></tr>
      </thead>
      <tbody>
        {#each data.accounts ?? [] as user (user.id)}
          <tr>
            {#if user.owner}<td colspan="5">{user.username}</td>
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
                <div class="row">
                  {#if user.manageable && can('user.account.update')}<Button
                      size="sm"
                      kind="ghost"
                      icon={Edit}
                      iconDescription={'Edit ' + user.username}
                      onclick={() => open(user)}
                    />{/if}
                  {#if can('user.account.reset') && user.manageable}
                    <Form
                      dirty={false}
                      label="Reset Password"
                      confirm={'Buat password baru untuk ' +
                        user.username +
                        '? Password lama tidak dapat digunakan lagi.'}
                      submit={() => save({ action: 'reset', id: user.id })}
                    />
                  {/if}
                  {#if can('user.account.status') && user.manageable}
                    {#each user.state === 'active' ? ['disabled', 'locked'] : ['active'] as state (state)}
                      {const label = $derived(
                        state === 'active'
                          ? 'Aktifkan'
                          : state === 'locked'
                            ? 'Kunci'
                            : 'Nonaktifkan',
                      )}
                      <Form
                        dirty={false}
                        {label}
                        danger={state !== 'active'}
                        confirm={label + ' akun ' + user.username + '?'}
                        submit={() => save({ action: 'status', id: user.id, state })}
                      />
                    {/each}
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
