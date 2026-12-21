<script lang="ts">
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import Modal from 'carbon-components-svelte/src/Modal/Modal.svelte';
  import TrashCan from 'carbon-icons-svelte/lib/TrashCan.svelte';
  import Edit from 'carbon-icons-svelte/lib/Edit.svelte';
  import { allowLeave, call, can, issue, titles } from '../app.svelte.js';
  import { entryKinds, dateTime } from '../cash/model.js';
  import { digits } from './validation.js';
  import Form from '../ui/Form.svelte';
  import Field from '../ui/Field.svelte';
  import type { Data, Rule, Save } from './types.js';
  import { tick } from 'svelte';
  let { data, save }: { data: Data; save: Save } = $props();
  let draft = $state<Rule>(),
    minimum = $state('');
  let start = $state(''),
    end = $state(''),
    remove = $state<number>(),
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
    showPath = $state(false),
    copyResult = $state(''),
    copying = $state(false),
    pathError = $state('');
  let logTrigger = $state<HTMLButtonElement | null>(null);
  async function logLocation() {
    pathError = '';
    try {
      path = await call<string>('log_path');
      copyResult = '';
      showPath = true;
    } catch (e) {
      pathError = issue(e).message;
    }
  }
  async function copyLogLocation() {
    if (copying) return;
    copying = true;
    copyResult = '';
    try {
      await navigator.clipboard.writeText(path);
      showPath = false;
      await tick();
      logTrigger?.focus();
    } catch {
      copyResult = 'Lokasi log gagal disalin. Coba lagi atau salin lokasi secara manual.';
    } finally {
      copying = false;
    }
  }
  const ruleName = (kind: string) => entryKinds[kind as keyof typeof entryKinds] ?? kind;
  const minimumError = $derived(
    !minimum ||
      !/^\d+$/.test(minimum) ||
      Number(minimum) > 2147483647 ||
      (draft?.enabled && Number(minimum) === 0)
      ? 'Masukkan jumlah karakter yang valid. Gunakan minimal 1 jika aturan aktif.'
      : '',
  );
  async function update() {
    if (!draft) return;
    await save({
      action: 'rule',
      kind: draft.kind,
      enabled: draft.enabled,
      minimum: Number(minimum),
    });
    draft = undefined;
  }
  async function erase() {
    if (busy) return;
    busy = true;
    try {
      await save({ action: 'delete', id: remove });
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

{#if data.rules}
  {#if draft}
    <section class="panel stack">
      <div class="row">
        <h2>{ruleName(draft.kind)}</h2>
        <Button
          kind="ghost"
          onclick={async () => {
            if (await allowLeave()) draft = undefined;
          }}
        >
          Batal
        </Button>
      </div>
      <Form
        errors={{ minimum: minimumError }}
        submit={update}
        confirm={'Simpan pengaturan keterangan untuk ' + ruleName(draft.kind) + '?'}
      >
        <Checkbox labelText="Wajib isi keterangan" bind:checked={draft.enabled} />
        <Field
          name="minimum"
          label="Jumlah karakter minimal"
          bind:value={minimum}
          oninput={(v) => (minimum = digits(v))}
        />
      </Form>
    </section>
  {/if}
  <div class="panel table-scroll">
    <table class="records">
      <thead>
        <tr><th>Jenis transaksi</th><th>Validasi</th><th>Karakter minimal</th><th>Tindakan</th></tr>
      </thead>
      <tbody>
        {#each data.rules as rule (rule.kind)}
          <tr>
            <td>{ruleName(rule.kind)}</td><td>{rule.enabled ? 'Aktif' : 'Nonaktif'}</td><td>
              {rule.minimum.toLocaleString('id-ID')}
            </td>
            <td>
              {#if can('system.rule.update')}<Button
                  size="small"
                  kind="ghost"
                  icon={Edit}
                  iconDescription={'Edit ' + ruleName(rule.kind)}
                  onclick={async () => {
                    if (await allowLeave()) {
                      draft = { ...rule };
                      minimum = String(rule.minimum);
                    }
                  }}
                />{/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{:else}
  <div class="panel stack">
    <div class="fields">
      <Field type="date" name="start" label="Tanggal awal" bind:value={start} />
      <Field type="date" name="end" label="Tanggal akhir" bind:value={end} error={dateError} />
    </div>
  </div>
  <div class="panel stack">
    <div class="row">
      <h2 id="list-log" tabindex="-1">Daftar aktivitas</h2>
      <Button bind:ref={logTrigger} size="small" kind="ghost" onclick={logLocation}>
        Lokasi log kritis
      </Button>
    </div>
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
  <Modal
    bind:open={showPath}
    passiveModal
    modalHeading="Lokasi log kritis"
    iconDescription="Tutup"
    lazy
  >
    <div class="stack">
      <p class="path">{path}</p>
      <Button disabled={copying} onclick={copyLogLocation}>
        {copyResult ? 'Coba lagi' : 'Salin lokasi'}
      </Button>
      {#if copyResult}<p role="alert">{copyResult}</p>{/if}
    </div>
  </Modal>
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
{/if}

<style>
  .path {
    overflow-wrap: anywhere;
    user-select: text;
  }
</style>
