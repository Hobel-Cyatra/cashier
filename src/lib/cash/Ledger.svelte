<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import PaginationNav from 'carbon-components-svelte/src/PaginationNav/PaginationNav.svelte';
  import Select from 'carbon-components-svelte/src/Select/Select.svelte';
  import SelectItem from 'carbon-components-svelte/src/Select/SelectItem.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import ArrowDown from 'carbon-icons-svelte/lib/ArrowDown.svelte';
  import ArrowUp from 'carbon-icons-svelte/lib/ArrowUp.svelte';
  import { can, allowLeave } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import Chart from '../ui/Chart.svelte';
  import { parseMoney, units } from '../ui/money.js';
  import { dailyBalances } from './reports.js';
  import {
    accountName,
    amountError,
    canonical,
    choices,
    dateTime,
    descriptionError,
    entryKinds,
    focusAfterUpdate,
    localTime,
    rp,
    type Snapshot,
    type Save,
  } from './model.js';

  let { data, save, initial }: { data: Snapshot; save: Save; initial?: string } = $props();
  const options = $derived(choices(data.accounts));
  const active = $derived(data.active);
  const name = (account: string) => accountName(data.accounts, account);
  const locked = (accounts: string[]) => active?.accounts.some((a) => accounts.includes(a.account));
  const restriction = $derived(
    'Akun digunakan oleh sesi #' +
      active?.id +
      '. Simpan sebagai draf dan bukukan setelah sesi ditutup.',
  );
  const originals = $derived(
    data.transactions.filter(
      (e) =>
        e.status === 'posted' &&
        !e.session &&
        !['session', 'reversal', 'opening'].includes(e.kind) &&
        !data.transactions.some((r) => r.reversal === e.id),
    ),
  );
  const today = $derived.by(() => {
    void data;
    return localTime().slice(0, 10);
  });
  let start = $state(localTime().slice(0, 8) + '01');
  let end = $state(localTime().slice(0, 10));
  let filter = $derived(initial ?? '');
  let ascending = $state(false);
  let pageNumber = $state(1);
  let pageSize = $state(10);
  let day = $state('');
  let trigger: HTMLElement | null;
  const dateError = $derived(
    !end || !start
      ? 'Isi tanggal awal dan akhir.'
      : end < start
        ? 'Pilih tanggal akhir pada atau setelah tanggal awal.'
        : end > today
          ? 'Pilih tanggal akhir hingga hari ini.'
          : '',
  );
  const points = $derived(
    filter && !dateError ? dailyBalances(data.transactions, filter, start, end) : [],
  );
  const entries = $derived.by(() => {
    const filtered = data.transactions.filter((e) => {
      if (!filter) return true;
      const date = (e.posted ?? e.created).slice(0, 10);
      return (
        !dateError &&
        e.lines.some((l) => l.account === filter) &&
        (day ? e.posted?.slice(0, 10) === day : date >= start && date <= end)
      );
    });
    return filtered.sort((a, b) => {
      const order =
        (a.posted ?? a.created).localeCompare(b.posted ?? b.created) || a.id.localeCompare(b.id);
      return ascending ? order : -order;
    });
  });
  const pageCount = $derived(Math.max(1, Math.ceil(entries.length / pageSize)));
  const currentPage = $derived(Math.min(pageNumber, pageCount));
  const rows = $derived(entries.slice((currentPage - 1) * pageSize, currentPage * pageSize));
  let creating = $state(false);
  let kind = $state('income');
  let account = $state('');
  let destination = $state('');
  let amount = $state('');
  let reversal = $state('');
  let description = $state('');
  let adjustment = $state('');
  const transfer = $derived(kind === 'transfer');
  const reverse = $derived(kind === 'reversal');
  const original = $derived(originals.find((e) => e.id === reversal));
  const blocked = $derived(
    locked(
      reverse
        ? (original?.lines.map((l) => l.account) ?? [])
        : transfer
          ? [account, destination]
          : [account],
    ),
  );
  const errors = $derived({
    account: !reverse && !account ? 'Pilih akun kas untuk transaksi ini.' : '',
    destination:
      transfer && (!destination || destination === account)
        ? 'Pilih akun tujuan yang berbeda dari akun sumber.'
        : '',
    amount: reverse
      ? ''
      : amountError(amount, 'nominal', kind === 'adjustment' ? 'signed' : 'positive'),
    reversal: reverse && !original ? 'Pilih transaksi yang sudah dibukukan dan belum dibalik.' : '',
    description: descriptionError(data, kind, description),
  });
  const detail = $derived(
    reverse
      ? 'pembalikan transaksi #' + reversal
      : entryKinds[kind as keyof typeof entryKinds].toLowerCase() +
          ' ' +
          rp(parseMoney(amount) ?? 0n) +
          ' · ' +
          name(account) +
          (transfer ? ' → ' + name(destination) : ''),
  );
  function reset() {
    creating = false;
    amount = description = reversal = destination = '';
    kind = 'income';
  }
  async function submit(post: boolean) {
    await save({
      action: 'transaction',
      kind,
      description,
      post,
      ...(reverse
        ? { reversal: reversal }
        : {
            account: account,
            amount: canonical(amount),
            ...(transfer ? { destination: destination } : {}),
          }),
    });
    reset();
  }
  function selectDay(label: string) {
    trigger = document.activeElement as HTMLElement;
    day = points.find((p) => p.label === label)?.key ?? '';
    pageNumber = 1;
    void focusAfterUpdate('clear-day');
  }
  function sortByTime() {
    ascending = !ascending;
    pageNumber = 1;
  }
  function resetFilters() {
    filter = initial ?? '';
    start = localTime().slice(0, 8) + '01';
    end = localTime().slice(0, 10);
    day = '';
    ascending = false;
    pageNumber = 1;
  }
</script>

{#if active && units(active.discrepancy) !== 0n}
  <section class="panel stack">
    <h2>Selisih pembukaan sesi #{active.id}</h2>
    <p>{name(active.drawer)} · Aktual {rp(active.actual)} · Selisih {rp(active.discrepancy)}</p>
    {#if can('cash.transaction.adjust')}
      <Form
        errors={{ adjustmentDescription: descriptionError(data, 'adjustment', adjustment) }}
        label="Bukukan penyesuaian"
        confirm={'Sesuaikan saldo awal ' +
          name(active.drawer) +
          ' sebesar ' +
          rp(active.discrepancy) +
          ' untuk sesi #' +
          active.id +
          '?'}
        submit={() => save({ action: 'adjust', session: active!.id, description: adjustment })}
      >
        <Field
          name="adjustmentDescription"
          label="Keterangan penyesuaian"
          type="textarea"
          bind:value={adjustment}
        />
      </Form>
    {/if}
  </section>
{/if}
{#if can('cash.transaction.create')}
  {#if creating}
    <section class="panel stack">
      <h2>Transaksi baru</h2>
      <Form
        {errors}
        label="Simpan Draf"
        confirm={'Simpan draf ' + detail + '?'}
        submit={() => submit(false)}
        alternate={can('cash.transaction.post')
          ? {
              label: 'Bukukan',
              confirm: 'Bukukan ' + detail + '?',
              submit: () => submit(true),
              disabled: blocked,
            }
          : undefined}
      >
        <div class="fields pairs">
          <Field
            name="kind"
            label="Jenis transaksi"
            type="select"
            bind:value={kind}
            options={Object.entries(entryKinds)
              .filter(([value]) => !['opening', 'session'].includes(value))
              .map(([value, label]) => ({ value, label }))}
            autofocus
          />
          {#if reverse}
            <Field
              name="reversal"
              label="Transaksi asal"
              type="select"
              bind:value={reversal}
              options={[
                { value: '', label: 'Pilih transaksi' },
                ...originals.map((e) => ({
                  value: e.id,
                  label: '#' + e.id + ' · ' + entryKinds[e.kind] + ' · ' + e.description,
                })),
              ]}
            />
            {#each original?.lines ?? [] as line (line.account)}
              <p>{name(line.account)} · {rp(-units(line.amount))}</p>
            {/each}
          {:else}
            <Field
              name="account"
              label={transfer ? 'Akun sumber' : 'Akun'}
              type="select"
              bind:value={account}
              {options}
            />
            {#if transfer}<Field
                name="destination"
                label="Akun tujuan"
                type="select"
                bind:value={destination}
                {options}
              />{/if}
            <Field
              name="amount"
              label={kind === 'adjustment' ? 'Nominal perubahan (+/−)' : 'Nominal'}
              type="money"
              bind:value={amount}
            />
          {/if}
        </div>
        <Field name="description" label="Keterangan" type="textarea" bind:value={description} />
        {#if blocked}<p class="error" role="status">{restriction}</p>{/if}
        {#snippet actions()}
          <Button
            kind="ghost"
            onclick={async () => {
              if (await allowLeave()) reset();
            }}
          >
            Batal
          </Button>
        {/snippet}
      </Form>
    </section>
  {:else}
    <Button
      icon={Add}
      onclick={() => {
        account = filter;
        creating = true;
      }}
    >
      Tambah transaksi
    </Button>
  {/if}
{/if}
<div class="row">
  <h3>Filter transaksi</h3>
  <Button size="sm" kind="ghost" onclick={resetFilters}>Reset filter</Button>
</div>
<div class="fields">
  <Field
    name="filterAccount"
    label="Riwayat akun"
    type="select"
    bind:value={filter}
    oninput={() => {
      day = '';
      pageNumber = 1;
    }}
    options={[{ value: '', label: 'Semua akun' }, ...options.slice(1)]}
  />
  {#if filter}
    <Field
      name="start"
      label="Dari tanggal"
      type="date"
      bind:value={start}
      oninput={() => {
        day = '';
        pageNumber = 1;
      }}
      error={start ? '' : 'Isi tanggal awal.'}
    />
    <Field
      name="end"
      label="Sampai tanggal"
      type="date"
      bind:value={end}
      oninput={() => {
        day = '';
        pageNumber = 1;
      }}
      error={dateError}
    />
  {/if}
</div>
{#if filter && !dateError}
  <Chart
    title={'Tren saldo harian · ' + name(filter)}
    axis="Tanggal pembukuan"
    kind="line"
    data={points}
    onselect={selectDay}
  />
{/if}
<section class="panel stack">
  <h2>
    {day
      ? 'Pembukuan pada ' +
        new Date(day + 'T00:00:00').toLocaleDateString('id-ID', { dateStyle: 'long' })
      : 'Daftar transaksi'}
  </h2>
  {#if day}<Button
      id="clear-day"
      kind="ghost"
      onclick={() => {
        day = '';
        trigger?.focus();
      }}
    >
      Kembali ke tren saldo
    </Button>{/if}
  {#if !entries.length}<p>Tidak ada data yang sesuai.</p>
  {:else}
    <div class="row paging">
      <!-- svelte-ignore event_directive_deprecated (Carbon dispatches select events) -->
      <Select
        id="ledger-page-size"
        size="sm"
        inline
        labelText="Baris per halaman"
        bind:selected={pageSize}
        on:update={() => (pageNumber = 1)}
      >
        {#each [10, 25, 50, 100] as size (size)}
          <SelectItem value={size} text={String(size)} />
        {/each}
      </Select>
      <span class="muted" aria-live="polite">
        {(currentPage - 1) * pageSize + 1}–
        {Math.min(currentPage * pageSize, entries.length)} dari
        {entries.length.toLocaleString('id-ID')} transaksi
      </span>
      <!-- svelte-ignore event_directive_deprecated (Carbon dispatches pagination events) -->
      <PaginationNav
        aria-label="Halaman transaksi"
        page={currentPage}
        total={pageCount}
        shown={5}
        forwardText="Halaman berikutnya"
        backwardText="Halaman sebelumnya"
        pageText={(p) => 'Halaman ' + p.toLocaleString('id-ID')}
        pageRangeText={(_, total) => 'dari ' + total.toLocaleString('id-ID')}
        pageSelectLabelText={() => 'Pilih nomor halaman'}
        on:change={(event) => (pageNumber = event.detail.page)}
      />
    </div>
    <div class="table-scroll">
      <table class="records wide" aria-label="Daftar transaksi">
        <thead>
          <tr>
            <th>Transaksi</th>
            <th aria-sort={ascending ? 'ascending' : 'descending'}>
              <button type="button" class="sort" onclick={sortByTime}>
                Waktu
                {#if ascending}<ArrowUp size={16} />{:else}<ArrowDown size={16} />{/if}
              </button>
            </th>
            <th>Akun dan perubahan</th><th>Keterangan</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as entry (entry.id)}
            <tr>
              <th scope="row">
                #{entry.id} · {entryKinds[entry.kind]}{entry.session
                  ? ' #' + entry.session
                  : ''}{entry.reversal ? ' #' + entry.reversal : ''}
              </th>
              <td>{dateTime(entry.posted ?? entry.created)}</td>
              <td>
                {#each entry.lines as line (line.account)}<div>
                    {name(line.account)} · {rp(line.amount)}
                  </div>{/each}
              </td>
              <td class="description">{entry.description}</td>
              <td>
                {entry.status === 'posted' ? 'Dibukukan' : 'Draf'}
                {#if entry.status === 'draft' && entry.kind !== 'session' && can('cash.transaction.post')}
                  {const blockedDraft = $derived(locked(entry.lines.map((l) => l.account)))}
                  {#if blockedDraft}<p class="error">{restriction}</p>{/if}
                  <Form
                    dirty={false}
                    disabled={blockedDraft}
                    label="Bukukan"
                    confirm={'Bukukan transaksi #' + entry.id + '?'}
                    submit={() => save({ action: 'post', id: entry.id })}
                  />
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>

<style>
  .paging :global(.bx--form-item) {
    flex: none;
  }
  .paging span {
    margin-inline-end: auto;
  }
  .sort {
    display: inline-flex;
    align-items: center;
    gap: var(--cds-spacing-02);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .sort:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 2px;
  }
</style>
