<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import ComposedModal from 'carbon-components-svelte/src/ComposedModal/ComposedModal.svelte';
  import ModalHeader from 'carbon-components-svelte/src/ComposedModal/ModalHeader.svelte';
  import ModalBody from 'carbon-components-svelte/src/ComposedModal/ModalBody.svelte';
  import ShoppingCart from 'carbon-icons-svelte/lib/ShoppingCart.svelte';
  import Wifi from 'carbon-icons-svelte/lib/Wifi.svelte';
  import Money from 'carbon-icons-svelte/lib/Money.svelte';
  import ArrowsHorizontal from 'carbon-icons-svelte/lib/ArrowsHorizontal.svelte';
  import Mobile from 'carbon-icons-svelte/lib/Mobile.svelte';
  import Calculator from 'carbon-icons-svelte/lib/Calculator.svelte';
  import History from 'carbon-icons-svelte/lib/History.svelte';
  import { app, can, go } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import { units, parseMoney } from '../ui/money.js';
  import {
    accountName,
    accountKinds,
    amountError,
    canonical,
    dateTime,
    focusAfterUpdate,
    paymentKinds,
    payments,
    rp,
    type Snapshot,
    type Kind,
    type Save,
  } from './model.js';
  import Balances from './Balances.svelte';
  import Payment from './Payment.svelte';

  let {
    data,
    save,
    activate,
    entry,
    canRecord,
    navigate,
  }: {
    data: Snapshot;
    save: Save;
    activate: boolean;
    entry?: { kind: Kind; digit: string };
    canRecord: boolean;
    navigate: (key: string, kind?: Kind) => Promise<void>;
  } = $props();
  const icons = {
    sale: ShoppingCart,
    voucher: Wifi,
    withdrawal: Money,
    transfer: ArrowsHorizontal,
    topup: Mobile,
    custom: Calculator,
  };
  const phrase = 'Saya memutuskan selesaikan nanti';
  const active = $derived(data.active);
  const drawer = $derived(data.accounts.find((a) => a.id === data.settings.sale));
  let selection = $derived(data.accounts.filter((a) => a.active).map((a) => a.id));
  let actual = $state('');
  let confirmation = $state('');
  let closed = $state(false);
  let defer = $state(false);
  let closing = $state('');
  let review = $state(false);
  const missing = $derived(
    !drawer &&
      !activate &&
      !active &&
      !data.blockers.length &&
      can('counter.session.open') &&
      can('counter.session.read'),
  );
  const difference = $derived((parseMoney(actual) ?? 0n) - units(drawer?.balance ?? '0'));
  function correct() {
    defer = false;
    confirmation = '';
    app.dirty = true;
    void focusAfterUpdate('actual');
  }
  async function openSession() {
    if (difference !== 0n) {
      defer = true;
      return;
    }
    await save({ action: 'open', actual: canonical(actual), confirmation: '' });
  }
</script>

{#if activate}
  <section class="panel stack">
    <h2>Akun aktif untuk sesi berikutnya</h2>
    <p>Hanya akun yang dicentang akan tersedia saat sesi baru dibuka.</p>
    {#if !data.accounts.length}<p>Belum ada akun. Buat akun di modul Kas.</p>
    {:else if can('counter.account.update')}
      <Form
        errors={{}}
        confirm="Simpan pilihan akun untuk sesi berikutnya?"
        submit={() => save({ action: 'activate', accounts: selection })}
      >
        {#each data.accounts as account (account.id)}
          <Checkbox
            value={account.id}
            labelText={account.name + ' · ' + accountKinds[account.kind]}
            bind:group={selection}
          />
        {/each}
      </Form>
    {:else}
      {#each data.accounts as account (account.id)}
        <p>{account.name} · {account.active ? 'Aktif' : 'Tidak aktif'}</p>
      {/each}
    {/if}
  </section>
{:else if active}
  <div class="row">
    <h2>Sesi berjalan #{active.id}</h2>
    <span class="muted">{dateTime(active.opened)} · {active.cashier}</span>
    {#if can('counter.session.read') && can('counter.session.close') && !entry && !review}
      <Button
        kind="tertiary"
        disabled={units(active.discrepancy) !== 0n}
        onclick={() => {
          review = true;
          void focusAfterUpdate('closing');
        }}
      >
        Tutup sesi
      </Button>
    {/if}
  </div>
  {#if units(active.discrepancy) !== 0n}
    <p class="error" role="alert">
      Selisih awal laci {accountName(data.accounts, active.drawer)} sebesar {rp(active.discrepancy)} belum
      diselesaikan. Minta petugas berwenang melakukan penyesuaian di Transaksi Kas, lalu pilih Perbarui
      sebelum menutup sesi.
    </p>
  {/if}
  {#if review && !entry}
    <section class="panel stack">
      <h2>Periksa hasil sesi #{active.id}</h2>
      <p>Hanya perubahan bersih yang masuk ke draf. Saldo awal dan penyesuaian sudah dibukukan.</p>
      <Balances accounts={data.accounts} session={active} closing />
      <Form
        label="Tutup sesi"
        disabled={units(active.discrepancy) !== 0n}
        errors={{ closing: amountError(closing, 'nominal aktual di laci') }}
        confirm={'Tutup sesi #' +
          active.id +
          ' dengan uang di laci ' +
          rp(parseMoney(closing) ?? 0n) +
          ' dan buat draf hasil sesi?'}
        submit={() => save({ action: 'close', session: active!.id, closing: canonical(closing) })}
      >
        <Field name="closing" label="Nominal aktual di laci" type="money" bind:value={closing} />
      </Form>
      <Button
        kind="ghost"
        onclick={async () => {
          await navigate('counter');
          if (!app.dirty) {
            review = false;
            closing = '';
          }
        }}
      >
        Kembali
      </Button>
    </section>
  {:else}
    {#if canRecord}
      <div class="choices">
        {#each paymentKinds as kind, index (kind)}
          {#if kind !== 'custom' || can('counter.transaction.custom')}
            <Button
              size="lg"
              fullWidth
              icon={icons[kind]}
              kind={entry?.kind === kind ? 'primary' : 'tertiary'}
              aria-keyshortcuts={'F' + (index + 1)}
              onclick={() => navigate('counter', kind)}
            >
              {payments[kind]} · F{index + 1}
            </Button>
          {/if}
        {/each}
        {#if can('counter.history.read')}
          <Button
            size="lg"
            fullWidth
            icon={History}
            kind="secondary"
            aria-keyshortcuts="F7"
            onclick={() => navigate('history')}
          >
            Riwayat · F7
          </Button>
        {/if}
      </div>
      {#if entry}
        {#key entry}
          <Payment {data} session={active} {save} kind={entry.kind} digit={entry.digit} />
        {/key}
        <Button kind="ghost" onclick={() => navigate('counter')}>Batal · Esc</Button>
      {:else}
        <p class="muted">
          Ketik angka untuk memulai penjualan. Pilih jenis transaksi dengan tombol atau pintasan.
        </p>
      {/if}
    {/if}
    {#if can('counter.session.read')}
      <section class="panel stack">
        <h2>Saldo per akun</h2>
        <Balances accounts={data.accounts} session={active} />
      </section>
    {/if}
  {/if}
{:else if data.blockers.length}
  <section class="panel stack">
    <h2>Menunggu pembukuan</h2>
    {#each data.blockers as [id, stamp] (id)}
      <p>Sesi #{id} yang ditutup pada {dateTime(stamp)} belum dibukukan.</p>
    {/each}
    {#if can('cash.session.read')}<Button onclick={() => go('cash', 'sessions')}>
        Lihat sesi
      </Button>{/if}
    {#if !can('cash.session.post') || !can('cash.session.read')}<p>
        Hubungi petugas yang berwenang untuk membukukan hasil sesi.
      </p>{/if}
  </section>
{:else if can('counter.session.read')}
  <section class="panel stack">
    <h2>Buka sesi</h2>
    {#if missing}
      {#snippet setting()}
        <p>Tentukan akun tunai penjualan di pengaturan Kas Cepat pada modul Kas.</p>
        {#if can('cash.setting.read')}<Button onclick={() => go('cash', 'settings')}>
            Buka pengaturan Kas Cepat
          </Button>{/if}
        {#if !can('cash.setting.read') || !can('cash.setting.update')}<p>
            Hubungi administrator sistem untuk mengatur akun tunai penjualan.
          </p>{/if}
      {/snippet}
      {@render setting()}
      <!-- svelte-ignore event_directive_deprecated (Carbon dispatches a component close event.) -->
      <ComposedModal open={!closed} on:close={() => (closed = true)}>
        <ModalHeader title="Akun tunai penjualan belum diatur" iconDescription="Tutup" />
        <ModalBody><div class="stack">{@render setting()}</div></ModalBody>
      </ComposedModal>
    {:else if drawer && !drawer.active}
      <p>Aktifkan akun tunai penjualan {drawer.name} di Pengaturan Akun sebelum membuka sesi.</p>
      {#if can('counter.account.read')}<Button onclick={() => navigate('activate')}>
          Pengaturan Akun
        </Button>{/if}
      {#if !can('counter.account.update') || !can('counter.account.read')}<p>
          Hubungi administrator sistem untuk mengaktifkan akun.
        </p>{/if}
    {:else}
      <table>
        <thead><tr><th>Akun aktif</th><th>Saldo awal</th></tr></thead>
        <tbody>
          {#each data.accounts.filter((a) => a.active) as account (account.id)}
            <tr>
              <th scope="row">{account.name}{account.id === drawer?.id ? ' · Laci' : ''}</th><td>
                {rp(account.balance)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if can('counter.session.open') && drawer}
        <Form
          label="Buka sesi"
          errors={{
            actual:
              amountError(actual, 'nominal aktual') ||
              (BigInt.asIntN(64, difference) !== difference
                ? 'Selisih terlalu besar. Kurangi nominal aktual.'
                : ''),
          }}
          confirm={difference === 0n
            ? 'Buka sesi dengan saldo laci ' + rp(drawer.balance) + '?'
            : undefined}
          submit={openSession}
        >
          <Field name="actual" label="Nominal aktual" type="money" bind:value={actual} autofocus />
        </Form>
        <!-- svelte-ignore event_directive_deprecated (Carbon dispatches a component close event.) -->
        <ComposedModal
          open={defer}
          danger
          on:close={correct}
          selectorPrimaryFocus="#correct"
          preventCloseOnClickOutside
        >
          <ModalHeader title="Saldo laci berbeda" iconDescription="Tutup" />
          <ModalBody>
            <div class="stack">
              <p>
                Saldo awal {rp(drawer.balance)} · Nominal aktual {rp(parseMoney(actual) ?? 0n)} · Selisih
                {rp(difference)}
              </p>
              <p>Periksa kembali uang di laci atau selesaikan selisih sebelum menutup sesi.</p>
              <Button id="correct" kind="secondary" onclick={correct}>Sesuaikan sekarang</Button>
              <Form
                danger
                label="Sesuaikan nanti"
                errors={{
                  confirmation:
                    confirmation === phrase
                      ? ''
                      : 'Ketik kalimat konfirmasi persis seperti contoh.',
                }}
                submit={() => save({ action: 'open', actual: canonical(actual), confirmation })}
              >
                <p>Ketik “{phrase}” untuk membuka sesi dengan selisih.</p>
                <Field name="confirmation" label="Konfirmasi" bind:value={confirmation} />
              </Form>
            </div>
          </ModalBody>
        </ComposedModal>
      {/if}
    {/if}
  </section>
{:else}
  <p>Belum ada sesi berjalan. Hubungi petugas untuk membuka sesi.</p>
{/if}

<style>
  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
    gap: var(--cds-spacing-03);
  }
</style>
