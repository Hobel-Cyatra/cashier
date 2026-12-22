<script lang="ts">
  import { goto, snapshot } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import PaginationNav from 'carbon-components-svelte/src/PaginationNav/PaginationNav.svelte';
  import Select from 'carbon-components-svelte/src/Select/Select.svelte';
  import SelectItem from 'carbon-components-svelte/src/Select/SelectItem.svelte';
  import Chart from '../ui/Chart.svelte';
  import Field from '../ui/Field.svelte';
  import { units } from '../ui/money.js';
  import { dateTime, focusAfterUpdate, localTime, rp, status, type Session } from './model.js';
  import { revenue } from './reports.js';
  import { useCash } from './context.js';

  let { counter }: { counter: boolean } = $props();
  const cash = useCash();
  const all = $derived(
    counter && cash.data.active ? [...cash.data.sessions, cash.data.active] : cash.data.sessions,
  );
  const start = $derived(page.url.searchParams.get('start') ?? '');
  const end = $derived(page.url.searchParams.get('end') ?? '');
  const today = localTime().slice(0, 10);
  const filter = $derived(page.url.searchParams.get('status') ?? '');
  let pageNumber = $state(1);
  let pageSize = $state(10);
  function navigate(url: URL) {
    pageNumber = 1;
    void goto(resolve((url.pathname + url.search) as ''), {
      replace: true,
      shallow: true,
      state: page.state,
    });
  }
  function changeFilter(key: string, value: string) {
    const url = new URL(page.url.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    navigate(url);
  }
  function resetFilters() {
    const url = new URL(page.url.href);
    for (const key of ['start', 'end', 'status']) url.searchParams.delete(key);
    navigate(url);
  }
  let table = $state(false);
  let series = $state('');
  let index = $state(0);
  let origin = '';
  snapshot({
    capture: () => ({ table, series, index, origin }),
    restore: (saved) => {
      ({ table, series, index, origin } = saved);
      if (origin) void focusAfterUpdate(origin);
    },
  });
  const link = (id: string) => page.url.pathname + '/' + id + page.url.search;
  const invalid = $derived(
    start && end && start > end ? 'Pilih tanggal akhir pada atau setelah tanggal awal.' : '',
  );
  const sessions = $derived(
    all
      .filter((s) => {
        if (counter) return true;
        const date = s.closed?.slice(0, 10) ?? '';
        return (
          !invalid && (!filter || filter === s.status) && date >= start && (!end || date <= end)
        );
      })
      .sort(
        (a, b) =>
          (a.closed ?? 'z').localeCompare(b.closed ?? 'z') ||
          a.opened.localeCompare(b.opened) ||
          a.id.localeCompare(b.id),
      ),
  );
  const label = (s: Session) => '#' + s.id + ' · ' + status[s.status];
  const pageCount = $derived(Math.max(1, Math.ceil(sessions.length / pageSize)));
  const currentPage = $derived(Math.min(pageNumber, pageCount));
  // Only the rows of the current page reach the table.
  const rows = $derived(
    sessions.toReversed().slice((currentPage - 1) * pageSize, currentPage * pageSize),
  );
  const comparison = $derived(
    sessions.flatMap((s) =>
      revenue(s).map((p) => ({ label: label(s), group: p.label, value: p.value })),
    ),
  );
  const sum = (s: Session, key: 'incoming' | 'outgoing') =>
    s.accounts.reduce((n, a) => n + units(a[key]), 0n);
  function chartDetail(value: string) {
    const id = sessions.find((s) => label(s) === value)?.id;
    if (!id) return;
    origin = document.activeElement?.id || 'session-' + id;
    void goto(resolve(link(id) as ''));
  }
</script>

<div class="stack">
  {#if !counter}
    <div class="row">
      <h3>Filter sesi</h3>
      <Button size="sm" kind="ghost" onclick={resetFilters}>Reset filter</Button>
    </div>
    <div class="fields">
      <Field
        name="start"
        label="Ditutup mulai"
        type="date"
        max={today}
        value={start}
        oninput={(v) => changeFilter('start', v)}
      />
      <Field
        name="end"
        label="Ditutup hingga"
        type="date"
        max={today}
        value={end}
        oninput={(v) => changeFilter('end', v)}
        error={invalid}
      />
      <Field
        name="status"
        label="Status pembukuan"
        type="select"
        value={filter}
        oninput={(v) => changeFilter('status', v)}
        options={[
          { value: '', label: 'Semua status' },
          { value: 'draft', label: status.draft },
          { value: 'posted', label: status.posted },
        ]}
      />
    </div>
    <Chart
      title="Pendapatan per sesi"
      kind="stacked"
      axis="Sesi menurut waktu tutup"
      data={comparison}
      id="session-revenue"
      bind:table
      bind:series
      bind:index
      onselect={chartDetail}
    />
  {/if}
  <div class="panel stack">
    <h2>Daftar sesi</h2>
    {#if !sessions.length}<p>Tidak ada data yang sesuai.</p>
    {:else}
      <div class="row paging">
        <!-- svelte-ignore event_directive_deprecated (Carbon dispatches select events) -->
        <Select
          id="session-page-size"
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
          {Math.min(currentPage * pageSize, sessions.length)} dari
          {sessions.length.toLocaleString('id-ID')} sesi
        </span>
        <!-- svelte-ignore event_directive_deprecated (Carbon dispatches pagination events) -->
        <PaginationNav
          aria-label="Halaman sesi"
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
        <table class="records wide" aria-label="Daftar sesi">
          <thead>
            <tr>
              <th>Sesi</th><th>Dibuka</th><th>Ditutup</th><th>Kasir</th><th class="amount">
                Dana masuk
              </th><th class="amount"> Dana keluar </th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as s (s.id)}
              <tr>
                <th scope="row">
                  <Button
                    kind="ghost"
                    size="small"
                    id={'session-' + s.id}
                    href={link(s.id)}
                    onclick={() => {
                      origin = 'session-' + s.id;
                    }}
                  >
                    #{s.id}
                  </Button>
                </th>
                <td>{dateTime(s.opened)}</td><td>{s.closed ? dateTime(s.closed) : '—'}</td><td>
                  {s.cashier}
                </td>
                <td class="amount">{rp(sum(s, 'incoming'))}</td><td class="amount">
                  {rp(sum(s, 'outgoing'))}
                </td><td>
                  {status[s.status]}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</div>

<style>
  .paging :global(.bx--form-item) {
    flex: none;
  }
  .paging span {
    margin-inline-end: auto;
  }
</style>
