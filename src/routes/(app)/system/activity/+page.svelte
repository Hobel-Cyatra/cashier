<script lang="ts">
  import { page } from '$app/state';
  import { replaceState } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import CopyText from 'carbon-components-svelte/src/CopyText/CopyText.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import TrashCan from 'carbon-icons-svelte/lib/TrashCan.svelte';
  import { can, call, issue, titles } from '#lib/app.svelte.js';
  import { dateTime } from '#lib/cash/model.js';
  import Field from '#lib/ui/Field.svelte';
  import { getAdminSection } from '#lib/admin/section.js';
  const admin = getAdminSection();
  const data = $derived(admin.data);
  const start = $derived(page.url.searchParams.get('start') ?? '');
  const end = $derived(page.url.searchParams.get('end') ?? '');
  function filter(name: string, value: string) {
    const url = new URL(page.url.href);
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
    replaceState(resolve((url.pathname + url.search) as ''), page.state);
  }
  let remove = $state<string>(),
    failure = $state(''),
    busy = $state(false);
  const dateError = $derived(
    start && end && start > end ? 'Pilih tanggal akhir yang sama atau setelah tanggal awal.' : '',
  );
  const entries = $derived(
    (data.entries ?? []).filter(
      (e) => (!start || e.time.slice(0, 10) >= start) && (!end || e.time.slice(0, 10) <= end),
    ),
  );
  let path = $state(''),
    pathError = $state('');
  async function logLocation() {
    pathError = '';
    try {
      path = await call<string>('log_path');
    } catch (e) {
      pathError = issue(e).message;
    }
  }
  onMount(() => {
    void logLocation();
  });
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
  const entities: Record<string, string> = {
    account: 'Akun',
    transaction: 'Transaksi',
    rule: 'Aturan keterangan',
    session: 'Sesi',
    role: 'Peran',
    password: 'Password',
    profile: 'Profil',
    login: 'Login',
    store: 'Toko',
    setting: 'Pengaturan',
    activity: 'Aktivitas',
    tariff: 'Tarif',
    payment: 'Pembayaran',
    error: 'Kesalahan sistem',
  };
  const operations: Record<string, string> = {
    update: 'Edit',
    create: 'Tambah',
    activate: 'Aktifkan',
    post: 'Bukukan',
    open: 'Buka',
    close: 'Tutup',
    adjust: 'Sesuaikan',
    status: 'Ubah status',
    reset: 'Reset',
    archive: 'Arsipkan',
    delete: 'Hapus',
    custom: 'Kustom',
    fee: 'Ubah biaya jasa',
    record: 'Catat insiden',
  };
</script>

<div class="panel stack">
  <div class="fields">
    <Field
      type="date"
      name="start"
      label="Tanggal awal"
      value={start}
      oninput={(value) => filter('start', value)}
    />
    <Field
      type="date"
      name="end"
      label="Tanggal akhir"
      value={end}
      oninput={(value) => filter('end', value)}
      error={dateError}
    />
  </div>
</div>
<div class="panel stack">
  <div class="row">
    <h2 id="list-log" tabindex="-1">Daftar aktivitas</h2>
  </div>
  {#if path}<div class="location">
      <CopyText
        text={path}
        iconDescription="Salin lokasi log"
        portalTooltip
        feedback="Lokasi log disalin."
        errorFeedback="Lokasi log gagal disalin."
      />
    </div>{/if}
  {#if pathError}<p role="alert">{pathError}</p>{/if}
  <div class="table-scroll">
    <table class="records">
      <thead>
        <tr>
          <th>Waktu</th><th>Modul</th><th>Entitas</th><th>Operasi</th><th>Pelaku</th><th>
            ID entitas
          </th><th>Catatan</th><th>Tindakan</th>
        </tr>
      </thead>
      <tbody>
        {#each entries as entry (entry.id)}
          <tr>
            <td>{dateTime(entry.time)}</td><td>{titles[entry.module] ?? entry.module}</td><td>
              {entities[entry.entity] ?? entry.entity}
            </td><td>{operations[entry.operation] ?? entry.operation}</td><td>
              {entry.actor}
            </td><td>{entry.entityId}</td><td>{entry.notes || '—'}</td>
            <td>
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
        {:else}<tr><td colspan="8">Tidak ada data yang sesuai.</td></tr>{/each}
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
  .location {
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
</style>
