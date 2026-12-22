<script lang="ts">
  import { app, can, call, issue } from '#lib/app.svelte.js';
  import { canRecord } from '#lib/cash/menus.js';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import ComposedModal from 'carbon-components-svelte/src/ComposedModal/ComposedModal.svelte';
  import ModalHeader from 'carbon-components-svelte/src/ComposedModal/ModalHeader.svelte';
  import ModalBody from 'carbon-components-svelte/src/ComposedModal/ModalBody.svelte';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import { units, parseMoney } from '#lib/ui/money.js';
  import { amountError, canonical, dateTime, focusAfterUpdate, rp } from '#lib/cash/model.js';
  import { useCash } from '#lib/cash/context.js';
  const cash = useCash();
  const data = $derived(cash.data);
  const { save } = cash;
  const phrase = 'Saya memutuskan selesaikan nanti';
  const active = $derived(data.active);
  const drawer = $derived(data.accounts.find((a) => a.id === data.settings.sale));
  const enabled = $derived(data.accounts.filter((a) => a.active));
  let actual = $state('');
  let confirmation = $state('');
  let closed = $state(false);
  let defer = $state(false);
  const missing = $derived(
    !drawer &&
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
  async function showCash(initial: 'sessions' | 'settings') {
    try {
      await call('show_cash', { initial });
    } catch (e) {
      app.error = issue(e).message;
    }
  }
</script>

{#if active}
  {#if canRecord()}<p class="muted">
      Ketik angka untuk memulai penjualan. Pilih jenis transaksi dengan tombol atau pintasan.
    </p>{/if}
{:else if data.blockers.length}
  <section class="panel stack">
    <h2>Menunggu pembukuan</h2>
    {#each data.blockers as [id, stamp] (id)}
      <p>Sesi #{id} yang ditutup pada {dateTime(stamp)} belum dibukukan.</p>
    {/each}
    {#if can('cash.session.read')}<Button onclick={() => showCash('sessions')}>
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
        {#if can('cash.setting.read')}<Button onclick={() => showCash('settings')}>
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
      {#if can('counter.account.read')}<Button href="/counter/accounts">
          Pengaturan Akun
        </Button>{/if}
      {#if !can('counter.account.update') || !can('counter.account.read')}<p>
          Hubungi administrator sistem untuk mengaktifkan akun.
        </p>{/if}
    {:else}
      {#if !enabled.length}
        <p>Tidak ada akun aktif.</p>
      {:else}
        <div class="table-scroll">
          <table class="records" aria-label="Akun aktif">
            <thead><tr><th>Akun aktif</th><th class="amount">Saldo awal</th></tr></thead>
            <tbody>
              {#each enabled as account (account.id)}
                <tr>
                  <th scope="row">{account.name}{account.id === drawer?.id ? ' · Laci' : ''}</th><td
                    class="amount"
                  >
                    {rp(account.balance)}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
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
