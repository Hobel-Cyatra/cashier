<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import { can, titles, allowLeave } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import type { Data, Save, Role } from './types.js';
  let { data, save, listOnly }: { data: Data; save: Save; listOnly: boolean } = $props();
  let selected = $state<number>(),
    editing = $state(false);
  let name = $state(''),
    permissions = $state<string[]>([]);
  const groups = $derived.by(() => {
    const items = data.permissions ?? [];
    return ['cash', 'counter', 'system', 'user'].map((module) => {
      const entries = items.filter((p) => p.code.startsWith(module + '.'));
      return {
        module,
        entities: [...new Set(entries.map((e) => e.entity))].map((label) => ({
          label,
          items: entries.filter((p) => p.entity === label),
        })),
      };
    });
  });
  function edit(role?: Role, readonly = false) {
    selected = role?.id ?? 0;
    name = role?.name ?? '';
    permissions = role?.permissions?.slice() ?? [];
    editing = !readonly;
  }
  async function submit() {
    await save({ action: 'role', id: selected || null, name, permissions });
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

{#snippet tree()}
  {#each groups as group (group.module)}
    <section class="panel stack">
      <h2>{titles[group.module]}</h2>
      {#each group.entities as entity (entity.label)}
        <h3>{entity.label}</h3>
        {#each entity.items as item (item.code)}
          <div class="permission">
            {#if editing}
              <Checkbox
                labelText={item.label}
                value={item.code}
                disabled={!can(item.code)}
                bind:group={permissions}
                name="permissions"
              />
            {:else}<span>
                {item.label}{!listOnly
                  ? permissions.includes(item.code)
                    ? ' · Diizinkan'
                    : ' · Tidak diizinkan'
                  : ''}
              </span>{/if}
            <span class="muted">{item.description}</span><code>{item.code}</code>
          </div>
        {/each}
      {/each}
    </section>
  {/each}
{/snippet}
{#if listOnly}
  {@render tree()}
{:else if selected !== undefined}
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
      {@render tree()}
    </Form>
  {:else}{@render tree()}{/if}
{:else}
  {#if can('user.role.create') && can('user.permission.read')}<div>
      <Button icon={Add} onclick={() => edit()}>Tambah peran</Button>
    </div>{/if}
  <div class="panel table-scroll">
    <table class="records">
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
                      submit={() => save({ action: 'archive', id: role.id })}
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

<style>
  .permission {
    display: grid;
    gap: 0.5rem;
    grid-template-columns: 1fr 2fr minmax(12rem, 1fr);
    align-items: center;
    font-size: 0.875rem;
    line-height: 1.5;
  }
  code {
    overflow-wrap: anywhere;
  }
  @media (max-width: 960px) {
    .permission {
      grid-template-columns: 1fr;
    }
  }
</style>
