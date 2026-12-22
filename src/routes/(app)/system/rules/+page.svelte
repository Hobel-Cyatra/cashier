<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import { allowLeave, can } from '#lib/app.svelte.js';
  import { entryKinds } from '#lib/cash/model.js';
  import { digits } from '#lib/admin/validation.js';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import type { Rule } from '#lib/admin/types.js';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
  const data = $derived(admin.data);
  let draft = $state<Rule>(),
    minimum = $state('');
  const ruleName = (kind: string) => entryKinds[kind as keyof typeof entryKinds] ?? kind;
  const minimumError = $derived(
    !minimum ||
      !/^\d+$/.test(minimum) ||
      Number(minimum) > 2147483647 ||
      (draft?.enabled && Number(minimum) === 0)
      ? 'Masukkan jumlah karakter yang valid. Gunakan minimal 1 jika aturan aktif.'
      : '',
  );
  async function update() {
    if (!draft) return;
    await admin.save({
      action: 'rule',
      kind: draft.kind,
      enabled: draft.enabled,
      minimum: Number(minimum),
    });
    draft = undefined;
  }
</script>

{#if draft}
  <section class="panel stack">
    <div class="row">
      <h2>{ruleName(draft.kind)}</h2>
      <Button
        kind="ghost"
        onclick={async () => {
          if (await allowLeave()) draft = undefined;
        }}
      >
        Batal
      </Button>
    </div>
    <Form
      errors={{ minimum: minimumError }}
      submit={update}
      confirm={'Simpan pengaturan keterangan untuk ' + ruleName(draft.kind) + '?'}
    >
      <Checkbox labelText="Wajib isi keterangan" bind:checked={draft.enabled} />
      <Field
        name="minimum"
        label="Jumlah karakter minimal"
        bind:value={minimum}
        oninput={(v) => (minimum = digits(v))}
      />
    </Form>
  </section>
{/if}
{#if !(data.rules ?? []).length}
  <p>Belum ada aturan keterangan.</p>
{:else}
  <div class="panel table-scroll">
    <table class="records" aria-label="Aturan keterangan transaksi">
      <thead>
        <tr>
          <th>Jenis transaksi</th><th>Validasi</th><th class="amount">Karakter minimal</th><th>
            Tindakan
          </th>
        </tr>
      </thead>
      <tbody>
        {#each data.rules ?? [] as rule (rule.kind)}
          <tr>
            <td>{ruleName(rule.kind)}</td><td>{rule.enabled ? 'Aktif' : 'Nonaktif'}</td><td
              class="amount"
            >
              {rule.minimum.toLocaleString('id-ID')}
            </td>
            <td>
              {#if can('system.rule.update')}<Button
                  size="small"
                  kind="ghost"
                  icon={Edit}
                  iconDescription={'Edit ' + ruleName(rule.kind)}
                  portalTooltip
                  onclick={async () => {
                    if (await allowLeave()) {
                      draft = { ...rule };
                      minimum = String(rule.minimum);
                    }
                  }}
                />{/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}
