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
    settings = undefined;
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
    tariff = undefined;
  }
</script>

<section class="panel stack">
  <div class="row">
    <h2>Akun bawaan dan biaya platform</h2>
    {#if editable && !settings && tariff === undefined}
      <Button
        kind="tertiary"
        icon={Edit}
        onclick={() => {
          settings = structuredClone(data.settings);
          platformFee = localized(data.settings.platformFee);
          void focusAfterUpdate('sale');
        }}
      >
        Edit
      </Button>
    {/if}
  </div>
  <p class="muted">
    Pemilihan akun bawaan tidak mengaktifkan akun. Aktifkan akun di Kas Cepat → Pengaturan Akun.
  </p>
  {#if settings}
    <Form
      errors={settingsErrors}
      submit={updateSettings}
      confirm="Simpan akun bawaan dan biaya platform Kas Cepat?"
    >
      <div class="fields">
        <Field
          name="sale"
          label="Akun tunai penjualan"
          type="select"
          options={cash}
          value={String(settings.sale ?? '')}
          oninput={(v) => (settings!.sale = v || null)}
        />
        <Field
          name="voucher"
          label="Akun voucher Wi-Fi"
          type="select"
          {options}
          value={String(settings.voucher ?? '')}
          oninput={(v) => (settings!.voucher = v || null)}
        />
      </div>
      {#each services as service (service)}
        <h3>{payments[service]}</h3>
        <div class="fields">
          <Field
            name={service + 'Receiver'}
            label="Penerima pokok"
            type="select"
            {options}
            value={String(settings[service].receiver ?? '')}
            oninput={(v) => (settings![service].receiver = v || null)}
          />
          <Field
            name={service + 'FeeAccount'}
            label="Penerima biaya jasa"
            type="select"
            {options}
            value={String(settings[service].feeAccount ?? '')}
            oninput={(v) => (settings![service].feeAccount = v || null)}
          />
          <Field
            name={service + 'Source'}
            label="Sumber dana"
            type="select"
            options={service === 'withdrawal' ? cash : options}
            value={String(settings[service].source ?? '')}
            oninput={(v) => (settings![service].source = v || null)}
          />
        </div>
      {/each}
      <h3>Transfer dan top up</h3>
      <div class="fields">
        <Field name="platformFee" label="Biaya platform" type="money" bind:value={platformFee} />
        <Field
          name="platformSource"
          label="Akun sumber biaya platform"
          type="select"
          {options}
          value={String(settings.platformSource ?? '')}
          oninput={(v) => (settings!.platformSource = v || null)}
        />
      </div>
    </Form>
    <Button
      kind="ghost"
      onclick={async () => {
        if (await allowLeave()) settings = undefined;
      }}
    >
      Batal
    </Button>
  {:else}
    <div class="fields">
      <p>Penjualan · <strong>{name(data.settings.sale)}</strong></p>
      <p>Voucher Wi-Fi · <strong>{name(data.settings.voucher)}</strong></p>
    </div>
    <table>
      <thead>
        <tr>
          <th>Layanan</th><th>Penerima pokok</th><th>Penerima biaya jasa</th><th>Sumber dana</th>
        </tr>
      </thead>
      <tbody>
        {#each services as service (service)}
          <tr>
            <th scope="row">{payments[service]}</th><td>
              {name(data.settings[service].receiver)}
            </td><td>{name(data.settings[service].feeAccount)}</td><td>
              {name(data.settings[service].source)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p>
      Biaya platform transfer dan top up · <strong>{rp(data.settings.platformFee)}</strong> · {name(
        data.settings.platformSource,
      )}
    </p>
  {/if}
</section>
<section class="panel stack">
  <div class="row">
    <h2>Tarif biaya jasa toko</h2>
    {#if editable && tariff === undefined && !settings}<Button
        icon={Add}
        onclick={() => editTariff(null)}
      >
        Tambah tarif
      </Button>{/if}
  </div>
  <p class="muted">
    Tarif berlaku untuk nominal pokok di atas batas bawah hingga dan termasuk batas atas. Maksimal
    Rp10.000.000.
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
      >
        <div class="fields">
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
    <Button
      kind="ghost"
      onclick={async () => {
        if (await allowLeave()) tariff = undefined;
      }}
    >
      Batal
    </Button>
  {/if}
  <table>
    <thead>
      <tr>
        <th>Layanan</th><th>Batas bawah</th><th>Batas atas</th><th>
          Biaya jasa toko
        </th>{#if editable}<th>Tindakan</th>{/if}
      </tr>
    </thead>
    <tbody>
      {#each data.tariffs as row (row.id)}
        <tr>
          <th scope="row">{payments[row.kind]}</th>
          <td>{rp(row.lower)}</td><td>{rp(row.upper)}</td><td>{rp(row.fee)}</td>
          {#if editable}
            <td>
              <Button
                kind="ghost"
                icon={Edit}
                size="small"
                iconDescription={'Edit tarif ' + payments[row.kind] + ' hingga ' + rp(row.upper)}
                portalTooltip
                disabled={tariff !== undefined || !!settings}
                onclick={() => editTariff(row)}
              />
              <Button
                kind="danger"
                icon={TrashCan}
                size="small"
                iconDescription={'Hapus tarif ' + payments[row.kind] + ' hingga ' + rp(row.upper)}
                portalTooltip
                disabled={tariff !== undefined || !!settings}
                onclick={() => editTariff(row, true)}
              />
            </td>
          {/if}
        </tr>
      {:else}
        <tr><td colspan={editable ? 5 : 4}>Belum ada tarif.</td></tr>
      {/each}
    </tbody>
  </table>
</section>

<style>
  h2 {
    flex: 1;
  }
</style>
