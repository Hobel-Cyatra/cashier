<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Table from 'carbon-icons-svelte/lib/Table.svelte';
  import Renew from 'carbon-icons-svelte/lib/Renew.svelte';
  import Field from './Field.svelte';
  import { displayValue, type Point, type Kind } from './plot.js';

  const uid = $props.id();
  let {
    title,
    kind,
    data,
    money = true,
    axis = 'Kategori',
    unit = money ? 'Rupiah' : 'Jumlah',
    id = uid,
    onselect,
    table = $bindable(false),
    series = $bindable(''),
    index = $bindable(0),
  }: {
    title: string;
    kind: Kind;
    data: Point[];
    money?: boolean;
    axis?: string;
    unit?: string;
    id?: string;
    table?: boolean;
    series?: string;
    index?: number;
    onselect?: (label: string, group: string) => void;
  } = $props();
  let attempt = $state(0);
  let failed = $state(false);
  const groups = $derived([...new Set(data.map((p) => p.group))]);
  const rows = $derived(
    series && groups.includes(series) ? data.filter((p) => p.group === series) : data,
  );
  const point = $derived(rows[index] ?? rows[0]);

  function choose(i: number) {
    index = i;
    const row = rows[i];
    if (row) onselect?.(row.label, row.group);
  }
</script>

{#snippet retry()}
  <div class="row">
    <p role="alert">Grafik gagal dimuat.</p>
    <Button
      kind="ghost"
      size="sm"
      icon={Renew}
      onclick={() => {
        failed = false;
        attempt++;
      }}
    >
      Coba lagi
    </Button>
  </div>
{/snippet}

<section class="stack" aria-label={title} {id}>
  <div class="row">
    <h3>{title}</h3>
    {#if data.length}
      <Button
        kind="ghost"
        size="sm"
        icon={Table}
        aria-expanded={table}
        onclick={() => (table = !table)}
      >
        {table ? 'Tutup data' : 'Lihat data'}
      </Button>
    {/if}
  </div>
  {#if !point}
    <p>Tidak ada data yang sesuai.</p>
  {:else}
    {#if kind === 'stacked' && groups.length > 1}
      <Field
        name={id + '-series'}
        label="Seri"
        type="select"
        value={groups.includes(series) ? series : ''}
        oninput={(v) => {
          series = v;
          index = 0;
        }}
        options={[
          { label: 'Semua seri', value: '' },
          ...groups.map((value) => ({ value, label: value })),
        ]}
      />
    {/if}
    {#key attempt}
      {#if failed || typeof ResizeObserver === 'undefined'}
        {@render retry()}
      {:else}
        <svelte:boundary onerror={() => (failed = true)}>
          {#await import('./Plot.svelte')}
            <p role="status">Memuat grafik…</p>
          {:then plot}
            <plot.default
              data={rows}
              {title}
              {kind}
              {axis}
              {unit}
              {money}
              select={choose}
              failed={() => (failed = true)}
            />
          {:catch}
            {@render retry()}
          {/await}
        </svelte:boundary>
      {/if}
    {/key}
    <div class="row">
      <Button size="sm" kind="ghost" disabled={index <= 0} onclick={() => index--}>
        Sebelumnya
      </Button>
      <Button size="sm" kind="ghost" disabled={index >= rows.length - 1} onclick={() => index++}>
        Berikutnya
      </Button>
      <span aria-live="polite">
        {point.label} · {point.group} · {money ? 'Rp' : ''}{displayValue(point.value, money)}
      </span>
      {#if onselect}
        <Button
          id={id + '-detail'}
          size="sm"
          kind="tertiary"
          onclick={() => choose(rows[index] ? index : 0)}
        >
          Lihat rincian
        </Button>
      {/if}
    </div>
    {#if table}
      <div class="table-scroll data">
        <table class="records" aria-label={title}>
          <thead>
            <tr>
              <th>{axis}</th><th>Seri</th><th class="amount">{unit}</th>{#if onselect}<th>
                  Tindakan
                </th>{/if}
            </tr>
          </thead>
          <tbody>
            {#each rows as row, i (row)}
              <tr>
                <td>{row.label}</td><td>{row.group}</td><td class="amount">
                  {displayValue(row.value, money)}
                </td>
                {#if onselect}
                  <td>
                    <Button
                      kind="ghost"
                      size="sm"
                      id={id + '-row-' + i}
                      aria-label={'Lihat rincian ' + row.label + ' ' + row.group}
                      onclick={() => choose(i)}
                    >
                      Lihat rincian
                    </Button>
                  </td>
                {/if}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
</section>

<style>
  span {
    min-width: 0;
    flex: 1 1 12rem;
  }
  .data {
    max-height: 24rem;
  }
  thead {
    position: sticky;
    top: 0;
    z-index: 1;
  }
</style>
