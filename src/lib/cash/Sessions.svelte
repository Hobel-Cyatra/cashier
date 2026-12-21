<script lang="ts">
  import { flushSync } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import ArrowLeft from 'carbon-icons-svelte/lib/ArrowLeft.svelte';
  import { can } from '../app.svelte.js';
  import Chart from '../ui/Chart.svelte';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import { units } from '../ui/money.js';
  import {
    dateTime,
    focusAfterUpdate,
    rp,
    status,
    type Snapshot,
    type Session,
    type Save,
  } from './model.js';
  import { revenue } from './reports.js';
  import SessionDetail from './SessionDetail.svelte';

  let { counter, data, save }: { counter: boolean; data: Snapshot; save: Save } = $props();
  let start = $state('');
  let end = $state('');
  let filter = $state('');
  let selected = $state<number>();
  let origin: HTMLElement | null;
  const all = $derived(counter && data.active ? [...data.sessions, data.active] : data.sessions);
  const session = $derived(all.find((s) => s.id === selected));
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
      .sort((a, b) => (a.closed ?? 'z').localeCompare(b.closed ?? 'z') || a.id - b.id),
  );
  const label = (s: Session) => '#' + s.id + ' · ' + status[s.status];
  const comparison = $derived(
    sessions.flatMap((s) =>
      revenue(s).map((p) => ({ label: label(s), group: p.label, value: p.value })),
    ),
  );
  const sum = (s: Session, key: 'incoming' | 'outgoing') =>
    s.accounts.reduce((n, a) => n + units(a[key]), 0n);
  function open(id?: number) {
    origin = document.activeElement as HTMLElement;
    selected = id;
    void focusAfterUpdate('back-sessions');
  }
  function back() {
    flushSync(() => {
      selected = undefined;
    });
    if (origin?.isConnected) origin.focus();
    else document.getElementById('status')?.focus();
  }
</script>

<div hidden={!!session}>
  <div class="stack">
    {#if !counter}
      <div class="fields">
        <Field name="start" label="Ditutup mulai" type="date" bind:value={start} />
        <Field name="end" label="Ditutup hingga" type="date" bind:value={end} error={invalid} />
        <Field
          name="status"
          label="Status pembukuan"
          type="select"
          bind:value={filter}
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
        onselect={(value) => open(sessions.find((s) => label(s) === value)?.id)}
      />
    {/if}
    <div class="panel stack">
      <h2>Daftar sesi</h2>
      {#if !sessions.length}<p>Tidak ada data yang sesuai.</p>
      {:else}
        <div style="overflow:auto">
          <table>
            <thead>
              <tr>
                <th>Sesi</th><th>Dibuka</th><th>Ditutup</th><th>Kasir</th><th>Dana masuk</th><th>
                  Dana keluar
                </th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {#each sessions.toReversed() as s (s.id)}
                <tr>
                  <th scope="row">
                    <Button kind="ghost" size="small" onclick={() => open(s.id)}>#{s.id}</Button>
                  </th>
                  <td>{dateTime(s.opened)}</td><td>{s.closed ? dateTime(s.closed) : '—'}</td><td>
                    {s.cashier}
                  </td>
                  <td>{rp(sum(s, 'incoming'))}</td><td>{rp(sum(s, 'outgoing'))}</td><td>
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
</div>

{#if session}
  <div class="row">
    <Button id="back-sessions" kind="ghost" icon={ArrowLeft} onclick={back}>
      Kembali ke daftar sesi
    </Button>
    <h2>{label(session)}</h2>
  </div>
  <p>
    Dibuka {dateTime(session.opened)} oleh {session.cashier}{session.closed
      ? ' · Ditutup ' + dateTime(session.closed) + ' oleh ' + session.closer
      : ''}
  </p>
  <SessionDetail {session} accounts={data.accounts} />
  {#if !counter && session.status === 'draft' && can('cash.session.post')}
    <section class="panel stack">
      <Form
        label="Bukukan"
        confirm={'Bukukan perubahan bersih semua akun pada sesi #' + session.id + '?'}
        submit={() => save({ action: 'postSession', session: session!.id })}
      >
        <p>
          Pastikan saldo akhir setiap akun dan rincian transaksi sudah benar sebelum membukukan
          hasil sesi.
        </p>
      </Form>
    </section>
  {/if}
{/if}
