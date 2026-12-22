<script lang="ts">
  import { page } from '$app/state';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import { can, allowLeave } from '#lib/app.svelte.js';
  import { canRecord } from '#lib/cash/menus.js';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import { units, parseMoney } from '#lib/ui/money.js';
  import {
    accountName,
    amountError,
    canonical,
    dateTime,
    focusAfterUpdate,
    paymentKinds,
    payments,
    rp,
  } from '#lib/cash/model.js';
  import Balances from '#lib/cash/Balances.svelte';
  import ShoppingCart from 'carbon-icons-svelte/lib/ShoppingCart.svelte';
  import Wifi from 'carbon-icons-svelte/lib/Wifi.svelte';
  import Money from 'carbon-icons-svelte/lib/Money.svelte';
  import ArrowsHorizontal from 'carbon-icons-svelte/lib/ArrowsHorizontal.svelte';
  import Mobile from 'carbon-icons-svelte/lib/Mobile.svelte';
  import Calculator from 'carbon-icons-svelte/lib/Calculator.svelte';
  import History from 'carbon-icons-svelte/lib/History.svelte';
  import { useCash } from '#lib/cash/context.js';
  const cash = useCash();
  const data = $derived(cash.data);
  const { save } = cash;
  let { children } = $props();
  const active = $derived(data.active);
  const payment = $derived(page.url.pathname.startsWith('/counter/register/'));
  let closing = $state('');
  let review = $state(false);
  const icons = {
    sale: ShoppingCart,
    voucher: Wifi,
    withdrawal: Money,
    transfer: ArrowsHorizontal,
    topup: Mobile,
    custom: Calculator,
  };
</script>

{#if active}
  <div class="row">
    <div class="session">
      <h2>Sesi berjalan</h2>
      <p class="muted">{dateTime(active.opened)} · {active.cashier}</p>
      <p class="eyebrow">#{active.id}</p>
    </div>
    {#if can('counter.session.read') && can('counter.session.close') && !payment && !review}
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
  {#if review && !payment}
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
        {#snippet actions()}
          <Button
            kind="ghost"
            onclick={async () => {
              if (await allowLeave()) {
                review = false;
                closing = '';
              }
            }}
          >
            Kembali
          </Button>
        {/snippet}
      </Form>
    </section>
  {:else}
    {#if canRecord()}
      <div class="choices">
        {#each paymentKinds as kind, index (kind)}
          {#if kind !== 'custom' || can('counter.transaction.custom')}
            <Button
              size="lg"
              fullWidth
              icon={icons[kind]}
              kind={page.url.pathname === '/counter/register/' + kind ? 'primary' : 'tertiary'}
              aria-keyshortcuts={'F' + (index + 1)}
              href={'/counter/register/' + kind}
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
            href="/counter/history"
          >
            Riwayat · F7
          </Button>
        {/if}
      </div>
    {/if}
    {@render children()}
    {#if can('counter.session.read')}
      <section class="panel stack">
        <h2>Saldo per akun</h2>
        <Balances accounts={data.accounts} session={active} />
      </section>
    {/if}
  {/if}
{:else}
  {@render children()}
{/if}

<style>
  .session {
    flex: 1 1 16rem;
    min-width: 0;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
    gap: var(--cds-spacing-03);
  }
</style>
