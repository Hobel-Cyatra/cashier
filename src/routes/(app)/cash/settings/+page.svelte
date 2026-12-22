<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import TrashCan from 'carbon-icons-svelte/lib/TrashCan.svelte';
  import { can, allowLeave } from '#lib/app.svelte.js';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import { parseMoney, units } from '#lib/ui/money.js';
  import {
    accountName,
    amountError,
    canonical,
    choices,
    focusAfterUpdate,
    limit,
    localized,
    payments,
    rp,
    services,
    type Settings,
    type Service,
    type Tariff,
  } from '#lib/cash/model.js';

  import { useCash } from '#lib/cash/context.js';
  const workspace = useCash();
  const data = $derived(workspace.data);
  const { save } = workspace;
  const editable = $derived(can('cash.setting.update'));
  const options = $derived(choices(data.accounts, true));
  const cash = $derived(
    choices(
      data.accounts.filter((a) => a.kind === 'cash'),
      true,
    ),
  );
  const name = (id: string | null) => (id ? accountName(data.accounts, id) : 'Belum diatur');
  let settings = $state<Settings>();
  const current = $derived(settings ?? data.settings);
  let platformFee = $state('');
  const settingsErrors = $derived({
    platformFee: amountError(platformFee, 'biaya platform'),
    platformSource:
      (parseMoney(platformFee) ?? 0n) > 0n && !settings?.platformSource
        ? 'Pilih akun sumber untuk membayar biaya platform.'
        : '',
  });
  async function updateSettings() {
    await save({
      action: 'settings',
      settings: { ...settings!, platformFee: canonical(platformFee) },
    });
    closeEditor();
  }
  let tariff = $state<Tariff | null>();
  let removing = $state(false);
  let kind = $state<Service>('withdrawal');
  let lower = $state('');
  let upper = $state('');
  let fee = $state('');
  const low = $derived(parseMoney(lower));
  const high = $derived(parseMoney(upper));
  const overlap = $derived(
    low !== null &&
      high !== null &&
      data.tariffs.some(
        (t) =>
          t.id !== tariff?.id && t.kind === kind && low! < units(t.upper) && high! > units(t.lower),
      ),
  );
  const errors = $derived({
    lower:
      amountError(lower, 'batas bawah') ||
      (low !== null && low >= limit ? 'Isi batas bawah kurang dari Rp10.000.000.' : ''),
    upper:
      amountError(upper, 'batas atas', 'positive') ||
      (high !== null && high > limit
        ? 'Isi batas atas maksimal Rp10.000.000.'
        : low !== null && high !== null && high <= low
          ? 'Isi batas atas lebih besar dari batas bawah.'
          : overlap
            ? 'Rentang tumpang tindih. Ubah batas agar tidak mencakup nominal pada tarif lain.'
            : ''),
    fee: amountError(fee, 'biaya jasa toko'),
  });
  function editTariff(t: Tariff | null, remove = false) {
    tariff = t;
    removing = remove;
    kind = t?.kind ?? 'withdrawal';
    lower = t ? localized(t.lower) : '';
    upper = t ? localized(t.upper) : '';
    fee = t ? localized(t.fee) : '';
    void focusAfterUpdate(remove ? 'delete-title' : 'kind');
  }
  async function updateTariff() {
    if (removing && tariff) await save({ action: 'removeTariff', id: tariff.id });
    else
      await save({
        action: 'tariff',
        id: tariff?.id,
        kind,
        lower: canonical(lower),
        upper: canonical(upper),
        fee: canonical(fee),
      });
    closeEditor(removing);
  }

  function closeEditor(deleted = false) {
    const target = settings
      ? 'edit-settings'
      : tariff && !deleted
        ? (removing ? 'remove-' : 'edit-') + tariff.id
        : 'add-tariff';
    settings = undefined;
    tariff = undefined;
    void focusAfterUpdate(target);
  }
</script>

{#snippet cancel()}
  <Button
    kind="ghost"
    type="button"
    onclick={async () => {
      if (await allowLeave()) closeEditor();
    }}
  >
    Batal
  </Button>
{/snippet}

{#snippet account(
  id: string,
  label: string,
  value: string | null,
  change: (value: string | null) => void,
  items = options,
)}
  {#if settings}
    <Field
      name={id}
      {label}
      type="select"
      options={items}
      value={value ?? ''}
      oninput={(v) => change(v || null)}
    />
  {:else}
    <dl>
      <dt class="eyebrow">{label}</dt>
      <dd class={{ muted: !value }}>{name(value)}</dd>
    </dl>
  {/if}
{/snippet}

{#snippet defaults()}
  <div class={{ editing: !!settings }}>
    <section class="group" aria-labelledby="sales-title">
      <h3 id="sales-title">Penjualan dan voucher</h3>
      <div class="fields">
        {@render account(
          'sale',
          'Akun tunai penjualan',
          current.sale,
          (v) => (settings!.sale = v),
          cash,
        )}
        {@render account(
          'voucher',
          'Akun voucher Wi-Fi',
          current.voucher,
          (v) => (settings!.voucher = v),
        )}
      </div>
    </section>
    {#each services as service (service)}
      <section class="group" aria-labelledby={service + '-title'}>
        <h3 id={service + '-title'}>{payments[service]}</h3>
        <div class="fields service">
          {@render account(
            service + 'Receiver',
            'Penerima pokok',
            current[service].receiver,
            (v) => (settings![service].receiver = v),
          )}
          {@render account(
            service + 'FeeAccount',
            'Penerima biaya jasa',
            current[service].feeAccount,
            (v) => (settings![service].feeAccount = v),
          )}
          {@render account(
            service + 'Source',
            'Sumber dana',
            current[service].source,
            (v) => (settings![service].source = v),
            service === 'withdrawal' ? cash : options,
          )}
        </div>
      </section>
    {/each}
    <section class="group" aria-labelledby="platform-title">
      <div>
        <h3 id="platform-title">Biaya platform</h3>
        <span class="muted">Transfer dan top up</span>
      </div>
      <div class="fields">
        {#if settings}
          <Field name="platformFee" label="Nominal biaya" type="money" bind:value={platformFee} />
        {:else}
          <dl>
            <dt class="eyebrow">Nominal biaya</dt>
            <dd>{rp(current.platformFee)}</dd>
          </dl>
        {/if}
        {@render account(
          'platformSource',
          'Akun sumber biaya platform',
          current.platformSource,
          (v) => (settings!.platformSource = v),
        )}
      </div>
    </section>
  </div>
{/snippet}

<section class="panel stack">
  <div class="row">
    <h2>Akun bawaan dan biaya platform</h2>
    {#if editable && !settings && tariff === undefined}
      <Button
        id="edit-settings"
        kind="tertiary"
        icon={Edit}
        onclick={() => {
          settings = structuredClone(data.settings);
          platformFee = localized(data.settings.platformFee);
          void focusAfterUpdate('sale');
        }}
      >
        Edit akun
      </Button>
    {/if}
  </div>
  <p class="muted">Akun bawaan perlu diaktifkan secara terpisah di Kas Cepat → Pengaturan Akun.</p>
  {#if settings}
    <Form
      errors={settingsErrors}
      submit={updateSettings}
      confirm="Simpan akun bawaan dan biaya platform Kas Cepat?"
      actions={cancel}
    >
      {@render defaults()}
    </Form>
  {:else}
    {@render defaults()}
  {/if}
</section>

<section class="panel stack">
  <div class="row">
    <h2>Tarif biaya jasa toko</h2>
    {#if editable && tariff === undefined && !settings}
      <Button id="add-tariff" icon={Add} onclick={() => editTariff(null)}>Tambah tarif</Button>
    {/if}
  </div>
  <p class="muted">
    Tarif berlaku di atas batas bawah sampai dengan batas atas. Nominal pokok maksimal Rp10.000.000.
  </p>
  {#if tariff !== undefined}
    {#if removing && tariff}
      <Form
        danger
        label="Hapus"
        confirm={'Hapus tarif ' +
          payments[kind].toLowerCase() +
          ' untuk rentang Rp' +
          lower +
          '–Rp' +
          upper +
          '?'}
        submit={updateTariff}
        actions={cancel}
      >
        <h3 id="delete-title" tabindex="-1">Hapus tarif {payments[kind]} · Rp{lower}–Rp{upper}</h3>
      </Form>
    {:else}
      <Form
        {errors}
        label="Simpan tarif"
        confirm={'Simpan tarif ' +
          payments[kind].toLowerCase() +
          ' sebesar ' +
          rp(parseMoney(fee) ?? 0n) +
          '?'}
        submit={updateTariff}
        actions={cancel}
      >
        <h3>{tariff ? 'Edit tarif' : 'Tambah tarif'}</h3>
        <div class="fields tariff">
          <Field
            name="kind"
            label="Layanan"
            type="select"
            options={services.map((value) => ({ value, label: payments[value] }))}
            bind:value={kind}
          />
          <Field name="lower" label="Batas bawah" type="money" bind:value={lower} />
          <Field name="upper" label="Batas atas" type="money" bind:value={upper} />
          <Field name="fee" label="Biaya jasa toko" type="money" bind:value={fee} />
        </div>
      </Form>
    {/if}
  {/if}
  {#if data.tariffs.length}
    <div class="table-scroll">
      <table class="records" aria-label="Tarif biaya jasa toko">
        <thead>
          <tr>
            <th>Layanan</th>
            <th class="amount">Batas bawah</th>
            <th class="amount">Batas atas</th>
            <th class="amount">Biaya jasa toko</th>
            {#if editable}<th>Tindakan</th>{/if}
          </tr>
        </thead>
        <tbody>
          {#each data.tariffs as row (row.id)}
            <tr>
              <th scope="row">{payments[row.kind]}</th>
              <td class="amount">{rp(row.lower)}</td>
              <td class="amount">{rp(row.upper)}</td>
              <td class="amount">{rp(row.fee)}</td>
              {#if editable}
                <td>
                  <div class="actions">
                    <Button
                      id={'edit-' + row.id}
                      kind="ghost"
                      icon={Edit}
                      size="small"
                      iconDescription={'Edit tarif ' +
                        payments[row.kind] +
                        ' hingga ' +
                        rp(row.upper)}
                      portalTooltip
                      disabled={tariff !== undefined || !!settings}
                      onclick={() => editTariff(row)}
                    />
                    <Button
                      id={'remove-' + row.id}
                      kind="danger-ghost"
                      icon={TrashCan}
                      size="small"
                      iconDescription={'Hapus tarif ' +
                        payments[row.kind] +
                        ' hingga ' +
                        rp(row.upper)}
                      portalTooltip
                      disabled={tariff !== undefined || !!settings}
                      onclick={() => editTariff(row, true)}
                    />
                  </div>
                </td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else if tariff === undefined}
    <p>
      Belum ada tarif.{editable
        ? ' Pilih Tambah tarif untuk menentukan biaya jasa per layanan.'
        : ''}
    </p>
  {/if}
</section>

<style>
  .panel {
    container-type: inline-size;
  }
  .group {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--cds-spacing-03);
    border-top: 1px solid var(--cds-border-subtle-01);
    padding-block: var(--cds-spacing-05);
  }
  .group:last-child {
    padding-block-end: 0;
  }
  .group .fields,
  .tariff {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .group .service {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  dd {
    margin-block-start: var(--cds-spacing-02);
    font-size: 1rem;
  }
  @container (min-width: 56rem) {
    .group {
      grid-template-columns: 11rem minmax(0, 1fr);
      gap: var(--cds-spacing-05);
    }
  }
  @container (max-width: 40rem) {
    .editing .group .service {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @container (max-width: 28rem) {
    .group .fields,
    .tariff {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @container (min-width: 64rem) {
    .tariff {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
</style>
