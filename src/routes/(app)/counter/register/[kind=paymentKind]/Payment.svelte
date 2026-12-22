<script lang="ts">
  import { untrack } from 'svelte';
  import { can } from '#lib/app.svelte.js';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import { units, parseMoney } from '#lib/ui/money.js';
  import {
    accountName,
    amountError,
    canonical,
    choices,
    limit,
    localized,
    payments,
    rp,
    type Snapshot,
    type Session,
    type Kind,
    type Save,
  } from '#lib/cash/model.js';

  let {
    data,
    session,
    kind,
    digit,
    save,
  }: { data: Snapshot; session: Session; kind: Kind; digit: string; save: Save } = $props();
  const accounts = $derived(
    data.accounts.filter((a) => session.accounts.some((b) => b.account === a.id)),
  );
  const service = $derived(
    kind === 'sale' || kind === 'voucher' || kind === 'custom' ? null : kind,
  );
  const platform = $derived(kind === 'transfer' || kind === 'topup');
  const custom = $derived(kind === 'custom');
  const needsSource = $derived(!!service || custom);
  const amountLabel = $derived(service ? 'Nominal pokok' : custom ? 'Dana masuk' : 'Nominal');
  const sourceAccounts = $derived(
    kind === 'withdrawal' ? accounts.filter((a) => a.kind === 'cash') : accounts,
  );
  const select = (id: string | null | undefined) =>
    id && accounts.some((a) => a.id === id) ? id : '';
  const defaults = untrack(() => (service ? data.settings[service] : null));
  let receiver = $state(
    untrack(() =>
      select(kind === 'sale' || kind === 'voucher' ? data.settings[kind] : defaults?.receiver),
    ),
  );
  let source = $state(untrack(() => select(defaults?.source)));
  let feeAccount = $state(untrack(() => select(defaults?.feeAccount)));
  let platformSource = $state(untrack(() => select(data.settings.platformSource)));
  let platformFee = $state(untrack(() => localized(data.settings.platformFee)));
  let amount = $state(untrack(() => digit));
  let outgoing = $state('');
  let notes = $state('');
  const principal = $derived(parseMoney(amount));
  const tariff = $derived(
    principal !== null
      ? data.tariffs.find(
          (t) => t.kind === kind && principal! > units(t.lower) && principal! <= units(t.upper),
        )
      : undefined,
  );
  let fee = $derived(tariff ? localized(tariff.fee) : '');
  const store = $derived(service ? parseMoney(fee) : 0n);
  const provider = $derived(platform ? parseMoney(platformFee) : 0n);
  const sum = $derived(
    principal !== null &&
      principal > 0n &&
      store !== null &&
      store >= 0n &&
      provider !== null &&
      provider >= 0n &&
      (!service || tariff)
      ? principal + store + provider
      : null,
  );
  const errors = $derived({
    amount:
      amountError(amount, amountLabel.toLowerCase(), 'positive') ||
      (service && principal !== null && principal > limit
        ? 'Kurangi nominal pokok hingga maksimal Rp10.000.000.'
        : service && !tariff && principal !== null
          ? 'Belum ada tarif ' +
            payments[kind].toLowerCase() +
            ' untuk ' +
            rp(principal) +
            '. Periksa nominal atau atur rentang tarif di Modul Kas.'
          : sum !== null && sum !== BigInt.asIntN(64, sum)
            ? 'Total terlalu besar. Kurangi nominal atau biaya.'
            : ''),
    receiver: !select(receiver) ? 'Pilih akun penerima yang aktif.' : '',
    source:
      needsSource && !sourceAccounts.some((a) => a.id === source)
        ? 'Pilih akun sumber yang aktif' + (kind === 'withdrawal' ? ' dan bertipe Tunai.' : '.')
        : '',
    outgoing: custom ? amountError(outgoing, 'dana keluar', 'positive') : '',
    feeAccount: service && !select(feeAccount) ? 'Pilih akun penerima biaya jasa yang aktif.' : '',
    fee: service && tariff ? amountError(fee, 'biaya jasa toko') : '',
    platformFee: platform ? amountError(platformFee, 'biaya platform') : '',
    platformSource:
      provider !== null && provider > 0n && !select(platformSource)
        ? 'Pilih akun sumber biaya platform yang aktif.'
        : '',
  });
  const name = (value: string) => accountName(accounts, value);
  const summary = $derived(
    payments[kind] +
      ' ' +
      rp(principal ?? 0n) +
      ' ke ' +
      name(receiver) +
      (needsSource
        ? '. Dana keluar ' +
          rp(custom ? (parseMoney(outgoing) ?? 0n) : (principal ?? 0n)) +
          ' dari ' +
          name(source)
        : '') +
      (service ? '. Biaya jasa toko ' + rp(store ?? 0n) + ' ke ' + name(feeAccount) : '') +
      (platform
        ? '. Biaya platform ' +
          rp(provider ?? 0n) +
          (platformSource ? ' dari ' + name(platformSource) : '')
        : '') +
      (service ? '. Total pembayaran pelanggan ' + rp(sum ?? 0n) : ''),
  );
  function submit() {
    return save({
      action: 'payment',
      session: session.id,
      kind,
      amount: canonical(amount),
      receiver: receiver,
      ...(needsSource ? { source: source } : {}),
      ...(service ? { feeAccount: feeAccount, fee: canonical(fee) } : {}),
      ...(platform
        ? { platformFee: canonical(platformFee), platformSource: platformSource || null }
        : {}),
      ...(custom ? { notes, outgoing: canonical(outgoing) } : {}),
    });
  }
</script>

<section class="panel stack">
  <h2>{payments[kind]}</h2>
  <Form {errors} {submit} confirm={'Simpan transaksi ini? ' + summary + '.'}>
    <div class="fields pairs">
      <Field name="amount" label={amountLabel} type="money" bind:value={amount} autofocus />
      <Field
        name="receiver"
        label={service ? 'Akun penerima pokok' : 'Akun penerima'}
        type="select"
        options={choices(accounts)}
        bind:value={receiver}
      />
      {#if custom}
        <Field name="outgoing" label="Dana keluar" type="money" bind:value={outgoing} />
      {/if}
      {#if needsSource}
        <Field
          name="source"
          label={kind === 'withdrawal' ? 'Akun sumber tunai' : 'Akun sumber'}
          type="select"
          options={choices(sourceAccounts)}
          bind:value={source}
        />
      {/if}
    </div>
    {#if service}
      <div class="fields pairs">
        <Field
          name="fee"
          label="Biaya jasa toko"
          type="money"
          readonly={!can('counter.transaction.fee') || !tariff}
          bind:value={fee}
        />
        <Field
          name="feeAccount"
          label="Akun penerima biaya jasa"
          type="select"
          options={choices(accounts)}
          bind:value={feeAccount}
        />
      </div>
    {/if}
    {#if platform}
      <div class="fields pairs">
        <Field name="platformFee" label="Biaya platform" type="money" bind:value={platformFee} />
        <Field
          name="platformSource"
          label="Akun sumber biaya platform"
          type="select"
          options={choices(accounts)}
          bind:value={platformSource}
        />
      </div>
    {/if}
    {#if custom}<Field name="notes" label="Catatan (opsional)" bind:value={notes} />{/if}
    {#if service}
      <div aria-live="polite">
        <p class="muted">Total pembayaran pelanggan</p>
        <strong class="bx--type-heading-05">
          {sum !== null && !errors.amount ? rp(sum) : '—'}
        </strong>
      </div>
    {/if}
    {#snippet actions()}
      <Button kind="ghost" href="/counter/register">Batal · Esc</Button>
    {/snippet}
  </Form>
</section>
