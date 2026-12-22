<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import ToolbarColumnVisibility from 'carbon-components-svelte/src/DataTable/ToolbarColumnVisibility.svelte';
  import {
    applyColumnSettings,
    type ColumnSettings,
  } from 'carbon-components-svelte/src/utils/column-settings.js';
  import DatePicker from 'carbon-components-svelte/src/DatePicker/DatePicker.svelte';
  import DatePickerInput from 'carbon-components-svelte/src/DatePicker/DatePickerInput.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import PaginationNav from 'carbon-components-svelte/src/PaginationNav/PaginationNav.svelte';
  import PaginationSkeleton from 'carbon-components-svelte/src/Pagination/PaginationSkeleton.svelte';
  import Tag from 'carbon-components-svelte/src/Tag/Tag.svelte';
  import Search from 'carbon-components-svelte/src/Search/Search.svelte';
  import Select from 'carbon-components-svelte/src/Select/Select.svelte';
  import SelectItem from 'carbon-components-svelte/src/Select/SelectItem.svelte';
  import ArrowDown from 'carbon-icons-svelte/lib/ArrowDown.svelte';
  import ArrowUp from 'carbon-icons-svelte/lib/ArrowUp.svelte';
  import Copy from 'carbon-icons-svelte/lib/Copy.svelte';
  import TrashCan from 'carbon-icons-svelte/lib/TrashCan.svelte';
  import View from 'carbon-icons-svelte/lib/View.svelte';
  import { app, can, issue, titles } from '#lib/app.svelte.js';
  import { dateTime } from '#lib/cash/model.js';
  import { getAdminSection } from '#lib/admin/section.js';
  import { entities, operations } from '#lib/admin/activity.js';
  const admin = getAdminSection();
  const data = $derived(admin.data);
  const filterUrl = $derived(page.shallow?.url ?? page.url);
  const start = $derived(filterUrl.searchParams.get('start') ?? '');
  const end = $derived(filterUrl.searchParams.get('end') ?? '');
  let remove = $state<string>(),
    failure = $state(''),
    busy = $state(false);
  const dateError = $derived(
    start && end && start > end ? 'Pilih tanggal akhir yang sama atau setelah tanggal awal.' : '',
  );
  let search = $state(''),
    module = $state(''),
    entity = $state(''),
    ascending = $state(false),
    pageNumber = $state(1),
    pageSize = $state(10);
  const columns = [
    { key: 'module', value: 'Modul' },
    { key: 'entity', value: 'Entitas' },
    { key: 'operation', value: 'Operasi' },
    { key: 'actor', value: 'Pelaku' },
    { key: 'notes', value: 'Catatan' },
  ];
  const toggleableKeys = columns.map((column) => column.key);
  const defaults = [{ key: 'time', value: 'Waktu' }, ...columns];
  const storageKey = 'activity.columns.' + app.user?.id;
  let headers =
    $state.raw<readonly { key: string; value: string; columnHidden?: boolean }[]>(defaults);
  let columnError = $state('');
  onMount(() => {
    try {
      const hidden = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      if (Array.isArray(hidden))
        headers = applyColumnSettings(defaults, {
          order: [],
          hidden: toggleableKeys.filter((key) => hidden.includes(key)),
        });
    } catch {
      columnError = 'Pilihan kolom tidak dapat dimuat.';
    }
  });
  function saveColumns(event: CustomEvent<{ settings: ColumnSettings }>) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(event.detail.settings.hidden));
      columnError = '';
    } catch {
      columnError = 'Pilihan kolom hanya berlaku selama halaman ini terbuka.';
    }
  }
  const visible = $derived(new Set(headers.filter((h) => !h.columnHidden).map((h) => h.key)));
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  function shift(date: string, days: number) {
    const [year, month, day] = date.split('-').map(Number) as [number, number, number];
    const next = new Date(year, month - 1, day + days);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  }
  function setRange(from: string, to: string) {
    const url = new URL(filterUrl.href);
    for (const [key, value] of [
      ['start', from],
      ['end', to],
    ] as const) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    pageNumber = 1;
    void goto(resolve((url.pathname + url.search) as ''), {
      shallow: true,
      replace: true,
      state: page.state,
    });
  }
  const ranges = [
    { label: 'Semua tanggal', from: '', to: '' },
    { label: 'Hari ini', from: today, to: today },
    { label: '7 hari terakhir', from: shift(today, -6), to: today },
    { label: '30 hari terakhir', from: shift(today, -29), to: today },
    { label: 'Bulan ini', from: today.slice(0, 8) + '01', to: today },
  ];
  // A month-to-date range can coincide with another shortcut.
  let preferred = $state('');
  const matching = $derived(ranges.filter((r) => r.from === start && r.to === end));
  const activeRange = $derived(matching.find((r) => r.label === preferred) ?? matching[0]);
  function resetFilters() {
    search = '';
    module = '';
    entity = '';
    setRange('', '');
  }
  const moduleEntities = $derived(
    [
      ...new Set(
        (data.entries ?? [])
          .filter((entry) => entry.module === module)
          .map((entry) => entry.entity),
      ),
    ].sort((a, b) => (entities[a] ?? a).localeCompare(entities[b] ?? b, 'id-ID')),
  );
  function chooseModule() {
    entity = '';
    pageNumber = 1;
  }
  const isoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  const cap = (value: string) => (isoDate(value) ? (value > today ? today : value) : '');
  function rangeChange(
    event: CustomEvent<
      | string
      | {
          selectedDates: [dateFrom: Date, dateTo?: Date];
          dateStr: string | { from: string; to: string };
        }
    >,
  ) {
    const detail = event.detail;
    const value = typeof detail === 'string' ? undefined : detail?.dateStr;
    if (value && typeof value === 'object') return setRange(cap(value.from), cap(value.to));
    const input = (id: string) =>
      (document.getElementById(id) as HTMLInputElement | null)?.value ?? '';
    setRange(cap(input('start')), cap(input('end')));
  }
  const filtered = $derived.by(() => {
    const term = search.trim().toLowerCase();
    return (data.entries ?? [])
      .filter(
        (e) =>
          (!start || e.time.slice(0, 10) >= start) &&
          (!end || e.time.slice(0, 10) <= end) &&
          (!module || e.module === module) &&
          (!entity || e.entity === entity) &&
          (!term ||
            [
              e.id,
              e.entityId,
              e.actor,
              e.notes,
              titles[e.module] ?? e.module,
              entities[e.entity] ?? e.entity,
              operations[e.operation] ?? e.operation,
            ]
              .join(' ')
              .toLowerCase()
              .includes(term)),
      )
      .sort((a, b) => (ascending ? 1 : -1) * a.time.localeCompare(b.time));
  });
  const pageCount = $derived(Math.max(1, Math.ceil(filtered.length / pageSize)));
  const currentPage = $derived(Math.min(pageNumber, pageCount));
  // Only the rows of the current page reach the table.
  const rows = $derived(filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize));
  function sortByTime() {
    ascending = !ascending;
    pageNumber = 1;
  }
  let copied = $state('');
  const detail = (id: string) => resolve(('/system/activity/' + id) as '');
  async function copyId(id: string) {
    copied = '';
    try {
      await navigator.clipboard.writeText(id);
      copied = 'ID entri disalin.';
    } catch {
      copied = 'ID entri gagal disalin.';
    }
  }
  async function erase() {
    if (busy) return;
    busy = true;
    try {
      await admin.save({ action: 'delete', id: remove });
      remove = undefined;
    } catch (e) {
      failure = issue(e).message;
    } finally {
      busy = false;
    }
  }
</script>

<div class="panel stack">
  <div class="row">
    <h2>Filter aktivitas</h2>
    <Button size="sm" kind="ghost" onclick={resetFilters}>Reset filter</Button>
  </div>
  <div class="dates">
    <!-- svelte-ignore event_directive_deprecated (Carbon dispatches date picker events) -->
    <DatePicker
      datePickerType="range"
      dateFormat="Y-m-d"
      maxDate={today}
      valueFrom={start}
      valueTo={end}
      on:change={rangeChange}
    >
      <DatePickerInput
        id="start"
        size="sm"
        labelText="Tanggal awal"
        placeholder="yyyy-mm-dd"
        max={today}
      />
      <DatePickerInput
        id="end"
        size="sm"
        labelText="Tanggal akhir"
        placeholder="yyyy-mm-dd"
        max={today}
        invalid={!!dateError}
        invalidText={dateError}
      />
    </DatePicker>
    <fieldset>
      <legend class="bx--label">Rentang cepat</legend>
      <div class="row">
        {#each ranges as range (range.label)}
          <Tag
            interactive
            size="lg"
            type={activeRange === range ? 'high-contrast' : 'gray'}
            aria-pressed={activeRange === range}
            onclick={() => {
              preferred = range.label;
              setRange(range.from, range.to);
            }}
          >
            {range.label}
          </Tag>
        {/each}
      </div>
    </fieldset>
  </div>
  <div class="fields">
    <!-- svelte-ignore event_directive_deprecated (Carbon dispatches search events) -->
    <Search
      size="sm"
      labelText="Cari aktivitas"
      hideLabel
      placeholder="Cari aktivitas…"
      bind:value={search}
      on:search={() => (pageNumber = 1)}
    />
    <!-- svelte-ignore event_directive_deprecated (Carbon dispatches select events) -->
    <Select
      id="module-filter"
      size="sm"
      labelText="Modul"
      hideLabel
      bind:selected={module}
      on:update={chooseModule}
    >
      <SelectItem value="" text="Semua modul" />
      {#each Object.entries(titles) as [key, label] (key)}
        <SelectItem value={key} text={label} />
      {/each}
    </Select>
    <!-- svelte-ignore event_directive_deprecated (Carbon dispatches select events) -->
    <Select
      id="entity-filter"
      size="sm"
      labelText="Entitas"
      hideLabel
      disabled={!module}
      bind:selected={entity}
      on:update={() => (pageNumber = 1)}
    >
      <SelectItem value="" text={module ? 'Semua entitas' : 'Pilih modul dulu'} />
      {#each moduleEntities as key (key)}
        <SelectItem value={key} text={entities[key] ?? key} />
      {/each}
    </Select>
  </div>
</div>
<div class="panel stack">
  <div class="row">
    <h2 id="list-log" tabindex="-1">Daftar aktivitas</h2>
    {#if copied}<span class="muted" role="status">{copied}</span>{/if}
    <!-- svelte-ignore event_directive_deprecated (Carbon dispatches column settings.) -->
    <ToolbarColumnVisibility
      bind:headers
      {toggleableKeys}
      labelText="Pilih kolom"
      on:change={saveColumns}
    />
  </div>
  {#if columnError}<p role="status">{columnError}</p>{/if}
  {#if !data.entries}
    <PaginationSkeleton />
  {:else}
    <div class="row paging">
      <!-- svelte-ignore event_directive_deprecated (Carbon dispatches select events) -->
      <Select
        id="page-size"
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
        {filtered.length
          ? ((currentPage - 1) * pageSize + 1).toLocaleString('id-ID') +
            '–' +
            Math.min(currentPage * pageSize, filtered.length).toLocaleString('id-ID') +
            ' dari '
          : ''}{filtered.length.toLocaleString('id-ID')} entri
      </span>
      <!-- svelte-ignore event_directive_deprecated (Carbon dispatches pagination events) -->
      <PaginationNav
        aria-label="Halaman aktivitas"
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
  {/if}
  <div class="table-scroll">
    <table class="records wide">
      <thead>
        <tr>
          <th class="copy"><span class="bx--visually-hidden">Salin ID</span></th>
          <th class="time" aria-sort={ascending ? 'ascending' : 'descending'}>
            <button type="button" class="sort" onclick={sortByTime}>
              Waktu
              {#if ascending}<ArrowUp size={16} />{:else}<ArrowDown size={16} />{/if}
            </button>
          </th>
          {#if visible.has('module')}<th class="module">Modul</th>{/if}
          {#if visible.has('entity')}<th class="entity">Entitas</th>{/if}
          {#if visible.has('operation')}<th class="operation">Operasi</th>{/if}
          {#if visible.has('actor')}<th class="actor">Pelaku</th>{/if}
          {#if visible.has('notes')}<th class="notes">Catatan</th>{/if}
          <th class="actions">Tindakan</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as entry (entry.id)}
          <tr>
            <td class="copy">
              <Button
                kind="ghost"
                icon={Copy}
                iconDescription={'Salin ID entri ' + entry.id}
                portalTooltip
                size="small"
                onclick={() => copyId(entry.id)}
              />
            </td>
            <td class="time" title={dateTime(entry.time)}>{dateTime(entry.time)}</td>
            {#if visible.has('module')}<td
                class="module"
                title={titles[entry.module] ?? entry.module}
              >
                {titles[entry.module] ?? entry.module}
              </td>{/if}
            {#if visible.has('entity')}<td
                class="entity"
                title={entities[entry.entity] ?? entry.entity}
              >
                {entities[entry.entity] ?? entry.entity}
              </td>{/if}
            {#if visible.has('operation')}<td
                class="operation"
                title={operations[entry.operation] ?? entry.operation}
              >
                {operations[entry.operation] ?? entry.operation}
              </td>{/if}
            {#if visible.has('actor')}<td class="actor" title={entry.actor}>{entry.actor}</td>{/if}
            {#if visible.has('notes')}<td class="notes description" title={entry.notes}>
                {entry.notes || '—'}
              </td>{/if}
            <td class="actions">
              <Button
                kind="ghost"
                icon={View}
                iconDescription={'Lihat detail entri ' + entry.id}
                portalTooltip
                size="small"
                href={detail(entry.id)}
              />
              {#if can('system.activity.delete')}<Button
                  kind="danger"
                  icon={TrashCan}
                  iconDescription={'Hapus entri ' + entry.id}
                  portalTooltip
                  size="small"
                  onclick={() => {
                    failure = '';
                    remove = entry.id;
                  }}
                />{/if}
            </td>
          </tr>
        {:else}<tr><td colspan={2 + visible.size}>Tidak ada data yang sesuai.</td></tr>{/each}
      </tbody>
    </table>
  </div>
</div>
{#if remove !== undefined}
  <!-- svelte-ignore event_directive_deprecated (Carbon dispatches modal events) -->
  <Modal
    open
    danger
    modalHeading={'Hapus entri log #' + remove + '?'}
    iconDescription="Tutup"
    primaryButtonText="Hapus"
    secondaryButtonText="Batal"
    primaryButtonDisabled={busy}
    on:submit={erase}
    on:close={() => (remove = undefined)}
    on:click:button--secondary={() => (remove = undefined)}
  >
    <p>Entri yang dihapus tidak dapat dipulihkan.</p>
    {#if failure}<p class="error" role="alert">{failure}</p>{/if}
  </Modal>
{/if}

<style>
  .dates {
    display: flex;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: var(--cds-spacing-05) var(--cds-spacing-06);
  }
  fieldset {
    min-width: 0;
    max-width: 100%;
  }
  fieldset :global(button[aria-pressed='true']) {
    font-weight: 600;
  }
  .paging :global(.bx--form-item) {
    flex: none;
  }
  .paging span {
    margin-inline-end: auto;
  }
  /* Fixed column widths: every record stays on one line and long values are
     cut with an ellipsis. The action cells keep their full width. */
  table {
    table-layout: fixed;
  }
  table :is(th, td) {
    white-space: nowrap;
  }
  table :is(th, td):not(.copy, .actions) {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  th.copy {
    width: 3.5rem;
  }
  th.time {
    width: 11rem;
  }
  th.module,
  th.entity {
    width: 9rem;
  }
  th.operation {
    width: 8.5rem;
  }
  th.actor {
    width: 8rem;
  }
  table .actions {
    display: table-cell;
  }
  th.actions {
    width: 7rem;
  }
  /* Notes stay on one line too, overriding the global pre-line rule. */
  .records td.description {
    min-width: 0;
    white-space: nowrap;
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
