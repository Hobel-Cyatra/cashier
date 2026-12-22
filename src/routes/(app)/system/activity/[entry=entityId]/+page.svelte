<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import ArrowLeft from 'carbon-icons-svelte/lib/ArrowLeft.svelte';
  import { titles } from '#lib/app.svelte.js';
  import { dateTime } from '#lib/cash/model.js';
  import { getAdminSection } from '#lib/admin/section.js';
  import { entities, operations } from '#lib/admin/activity.js';
  const admin = getAdminSection();
  const entry = $derived((admin.data.entries ?? []).find((e) => e.id === page.params.entry));
</script>

<div>
  <Button kind="ghost" icon={ArrowLeft} href={resolve('/system/activity' as '')}>
    Kembali ke daftar aktivitas
  </Button>
</div>
{#if entry}
  <section class="panel stack">
    <h2 id="detail-log" tabindex="-1">Detail aktivitas</h2>
    <dl>
      <dt>Waktu</dt>
      <dd>{dateTime(entry.time)}</dd>
      <dt>Modul</dt>
      <dd>{titles[entry.module] ?? entry.module}</dd>
      <dt>Entitas</dt>
      <dd>{entities[entry.entity] ?? entry.entity}</dd>
      <dt>Operasi</dt>
      <dd>{operations[entry.operation] ?? entry.operation}</dd>
      <dt>Pelaku</dt>
      <dd>{entry.actor}</dd>
      <dt>ID entitas</dt>
      <dd><code>{entry.entityId}</code></dd>
      <dt>ID entri</dt>
      <dd><code>{entry.id}</code></dd>
      <dt>Catatan</dt>
      <dd>{entry.notes || '—'}</dd>
    </dl>
  </section>
{:else}
  <p role="status">Entri aktivitas tidak ditemukan.</p>
{/if}

<style>
  dl {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: var(--cds-spacing-03) var(--cds-spacing-05);
    font-size: 0.875rem;
  }
  dt {
    font-weight: 600;
  }
  dd {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  @media (max-width: 760px) {
    dl {
      grid-template-columns: 1fr;
    }
    dd {
      margin: 0 0 var(--cds-spacing-03);
    }
  }
</style>
