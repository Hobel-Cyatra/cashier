<script lang="ts">
  import Checkbox from 'carbon-components-svelte/src/Checkbox/Checkbox.svelte';
  import { can } from '#lib/app.svelte.js';
  import Form from '#lib/ui/Form.svelte';
  import { accountKinds } from '#lib/cash/model.js';
  import { useCash } from '#lib/cash/context.js';
  const cash = useCash();
  const data = $derived(cash.data);
  const { save } = cash;
  let selection = $derived(data.accounts.filter((a) => a.active).map((a) => a.id));
</script>

<section class="panel stack">
  <h2>Akun aktif untuk sesi berikutnya</h2>
  <p>Hanya akun yang dicentang akan tersedia saat sesi baru dibuka.</p>
  {#if !data.accounts.length}<p>Belum ada akun. Buat akun di modul Kas.</p>
  {:else if can('counter.account.update')}
    <Form
      errors={{}}
      confirm="Simpan pilihan akun untuk sesi berikutnya?"
      submit={() => save({ action: 'activate', accounts: selection })}
    >
      <div class="fields accounts">
        {#each data.accounts as account (account.id)}
          <Checkbox
            noMargin
            value={account.id}
            labelText={account.name + ' · ' + accountKinds[account.kind]}
            bind:group={selection}
          />
        {/each}
      </div>
    </Form>
  {:else}
    <div class="fields">
      {#each data.accounts as account (account.id)}
        <p>{account.name} · {account.active ? 'Aktif' : 'Tidak aktif'}</p>
      {/each}
    </div>
  {/if}
</section>

<style>
  .accounts {
    max-height: 50vh;
    overflow: auto;
    padding: var(--cds-spacing-02);
  }
</style>
