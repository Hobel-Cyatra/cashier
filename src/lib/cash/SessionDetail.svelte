<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Chart from '../ui/Chart.svelte';
  import { units } from '../ui/money.js';
  import {
    accountName,
    dateTime,
    focusAfterUpdate,
    localTime,
    payments,
    rp,
    type Account,
    type Session,
    type Payment,
  } from './model.js';
  import { contribution, hours, revenue, sources } from './reports.js';
  import Balances from './Balances.svelte';

  let { session, accounts }: { session: Session; accounts: Account[] } = $props();
  const name = (id: string) => accountName(accounts, id);
  const components = {
    principal: 'Dana pokok',
    fee: 'Biaya jasa toko',
    platform: 'Biaya platform',
    sale: 'Penjualan',
    voucher: 'Voucher Wi-Fi',
    custom: 'Kustom',
  };
  const directions = { in: 'Dana masuk', out: 'Dana keluar' };
  const bars = $derived(
    session.accounts.flatMap((a) => [
      { label: name(a.account), group: directions.in, value: units(a.incoming) },
      { label: name(a.account), group: directions.out, value: units(a.outgoing) },
    ]),
  );
  const income = $derived(revenue(session));
  const principal = $derived(
    session.transactions.reduce(
      (n, t) => n + (['transfer', 'topup', 'withdrawal'].includes(t.kind) ? units(t.amount) : 0n),
      0n,
    ),
  );
  const platform = $derived(session.transactions.reduce((n, t) => n + units(t.platformFee), 0n));
  let now = $state(localTime());
  onMount(() => {
    if (session.closed) return;
    const timer = setInterval(() => (now = localTime()), 60000);
    return () => clearInterval(timer);
  });
  const hourly = $derived(hours(session, now));
  type Filter =
    { type: 'account'; label: string; group: string } | { type: 'source' | 'hour'; label: string };
  let filter = $state<Filter>();
  let selected = $state<string>();
  let origin: HTMLElement | null;
  function apply(value: Filter) {
    origin = document.activeElement as HTMLElement;
    filter = value;
    selected = undefined;
    void focusAfterUpdate('clear-filter');
  }
  async function clear() {
    filter = undefined;
    selected = undefined;
    await tick();
    origin?.focus();
  }
  function lines(t: Payment) {
    return filter?.type === 'account'
      ? t.lines.filter(
          (l) =>
            filter?.type === 'account' &&
            name(l.account) === filter.label &&
            directions[l.direction] === filter.group,
        )
      : t.lines;
  }
  const rows = $derived(
    session.transactions.filter((t) => {
      if (!filter) return true;
      if (filter.type === 'hour')
        return hourly.find((h) => h.label === filter?.label)?.key === t.created.slice(0, 13);
      if (filter.type === 'source') return t.kind !== 'custom' && sources[t.kind] === filter.label;
      return lines(t).length > 0;
    }),
  );
</script>

<section class="panel stack">
  <h2>Saldo per akun</h2>
  <p>
    Uang aktual di laci saat dibuka · {rp(session.actual)}{session.closing !== null
      ? ' · Saat ditutup · ' + rp(session.closing)
      : ''}
  </p>
  <Balances {session} {accounts} />
  <Chart
    title="Dana masuk dan keluar per akun"
    kind="grouped"
    axis="Akun"
    data={bars}
    onselect={(label, group) => apply({ type: 'account', label, group })}
  />
</section>

<section class="panel stack">
  <h2>Pendapatan · {rp(income.reduce((sum, p) => sum + p.value, 0n))}</h2>
  <Chart
    title="Pendapatan per sumber"
    kind="horizontal"
    axis="Sumber"
    data={income}
    onselect={(label) => apply({ type: 'source', label })}
  />
  <div class="fields">
    {#each income as point (point.label)}
      <p>{point.label} · <strong>{rp(point.value)}</strong></p>
    {/each}
  </div>
  <p class="muted">
    Di luar pendapatan toko · Pokok diteruskan {rp(principal)} · Biaya platform {rp(platform)}
  </p>
</section>

<section class="panel stack">
  <h2>Daftar transaksi</h2>
  <Chart
    title="Jumlah transaksi per jam"
    kind="bar"
    axis="Jam"
    money={false}
    unit="Transaksi"
    data={hourly}
    onselect={(label) => apply({ type: 'hour', label })}
  />
  {#if filter}
    <div class="row">
      <strong>{filter.label}{filter.type === 'account' ? ' · ' + filter.group : ''}</strong>
      <Button id="clear-filter" kind="ghost" onclick={clear}>Kembali ke grafik</Button>
    </div>
  {/if}
  {#if !rows.length}<p>Tidak ada data yang sesuai.</p>
  {:else}
    <div class="table-scroll">
      <table class="records wide" aria-label="Daftar transaksi sesi">
        <thead>
          <tr>
            <th>Transaksi</th><th>Waktu</th><th>Jenis</th><th>Kasir</th><th class="amount">
              Nominal
            </th>{#if filter?.type === 'source'}<th class="amount">
                Pendapatan
              </th>{:else if filter?.type === 'account'}<th>Komponen</th>{/if}
          </tr>
        </thead>
        <tbody>
          {#each rows as payment (payment.id)}
            <tr>
              <th scope="row">
                <Button
                  kind="ghost"
                  size="small"
                  aria-expanded={payment.id === selected}
                  onclick={() => (selected = payment.id === selected ? undefined : payment.id)}
                >
                  #{payment.id}
                </Button>
              </th>
              <td>{dateTime(payment.created)}</td><td>{payments[payment.kind]}</td><td>
                {payment.cashier}
              </td><td class="amount">{rp(payment.total)}</td>
              {#if filter?.type === 'source'}<td class="amount">{rp(contribution(payment))}</td>
              {:else if filter?.type === 'account'}
                <td>
                  {#each lines(payment) as line (line)}<p>
                      {components[line.component]} · {rp(line.amount)}
                    </p>{/each}
                </td>
              {/if}
            </tr>
            {#if payment.id === selected}
              <tr>
                <td colspan={filter && filter.type !== 'hour' ? 6 : 5}>
                  <div class="stack panel">
                    <h3>{payments[payment.kind]} #{payment.id}</h3>
                    <p>
                      {payment.kind === 'custom' ? 'Dana masuk' : 'Total pembayaran pelanggan'}
                      {rp(payment.total)} · Biaya jasa toko {rp(payment.fee)} · Biaya platform {rp(
                        payment.platformFee,
                      )}
                    </p>
                    {#if payment.notes}<p>{payment.notes}</p>{/if}
                    <table class="records" aria-label="Rincian transaksi">
                      <thead>
                        <tr>
                          <th>Komponen</th><th>Arus</th><th>Akun</th><th class="amount">Nominal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {#each payment.lines as line (line)}
                          <tr>
                            <td>{components[line.component]}</td><td>
                              {directions[line.direction]}
                            </td><td>{name(line.account)}</td><td class="amount">
                              {rp(line.amount)}
                            </td>
                          </tr>
                        {/each}
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>
