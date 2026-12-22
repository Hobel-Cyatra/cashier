<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import { can, allowLeave } from '#lib/app.svelte.js';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import type { Role } from '#lib/admin/types.js';
  import PermissionTree from '#lib/admin/PermissionTree.svelte';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
  const data = $derived(admin.data);
  let selected = $state<string | null>(),
    editing = $state(false);
  let name = $state(''),
    permissions = $state<string[]>([]);
  function edit(role?: Role, readonly = false) {
    selected = role?.id ?? null;
    name = role?.name ?? '';
    permissions = role?.permissions?.slice() ?? [];
    editing = !readonly;
  }
  async function submit() {
    await admin.save({ action: 'role', id: selected, name, permissions });
    selected = undefined;
  }
  const nameError = $derived(
    !name.trim()
      ? 'Masukkan nama peran.'
      : data.roles?.some(
            (r) => r.id !== selected && r.name.toLowerCase() === name.trim().toLowerCase(),
          )
        ? 'Nama peran sudah digunakan. Masukkan nama lain.'
        : '',
  );
</script>

{#if selected !== undefined}
  <div class="row">
    <h2>{editing ? (selected ? 'Edit peran' : 'Tambah peran') : name}</h2>
    <Button
      kind="ghost"
      onclick={async () => {
        if (await allowLeave()) selected = undefined;
      }}
    >
      Kembali
    </Button>
  </div>
  {#if editing}
    <Form
      {submit}
      errors={{ name: nameError }}
      confirm={'Simpan peran ' + name + ' dengan ' + permissions.length + ' izin?'}
    >
      <Field name="name" label="Nama peran" bind:value={name} autofocus />
      <PermissionTree items={data.permissions ?? []} {editing} bind:permissions />
    </Form>
  {:else}<PermissionTree items={data.permissions ?? []} {editing} bind:permissions />{/if}
{:else}
  {#if can('user.role.create') && can('user.permission.read')}<div>
      <Button icon={Add} onclick={() => edit()}>Tambah peran</Button>
    </div>{/if}
  {#if !(data.roles ?? []).length}
    <p>Belum ada peran.</p>
  {:else}
    <div class="panel table-scroll">
      <table class="records" aria-label="Daftar peran">
        <thead><tr><th>Peran</th><th>Status</th><th>Tindakan</th></tr></thead>
        <tbody>
          {#each data.roles ?? [] as role (role.id)}
            <tr>
              <td>{role.name}</td><td>
                {role.archived ? 'Diarsipkan' : role.builtin ? 'Bawaan sistem' : 'Aktif'}
              </td>
              <td>
                <div class="row">
                  {#if can('user.permission.read')}<Button
                      size="small"
                      kind="ghost"
                      onclick={() => edit(role, true)}
                    >
                      Lihat izin
                    </Button>{/if}
                  {#if !role.builtin && !role.archived && role.manageable}
                    {#if can('user.role.update') && can('user.permission.read')}<Button
                        kind="ghost"
                        icon={Edit}
                        iconDescription={'Edit ' + role.name}
                        portalTooltip
                        onclick={() => edit(role)}
                      />{/if}
                    {#if can('user.role.archive')}
                      <Form
                        danger
                        dirty={false}
                        label="Arsipkan"
                        confirm={'Arsipkan peran ' +
                          role.name +
                          '? Pengguna dengan peran ini tidak dapat masuk sampai perannya diganti.'}
                        submit={() => admin.save({ action: 'archive', id: role.id })}
                      />
                    {/if}
                  {/if}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{/if}
