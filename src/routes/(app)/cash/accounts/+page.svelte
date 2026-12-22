<script lang="ts">
  import { tick } from 'svelte';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import Add from 'carbon-icons-svelte/lib/Add.svelte';
  import ArrowLeft from 'carbon-icons-svelte/lib/ArrowLeft.svelte';
  import { can, allowLeave } from '#lib/app.svelte.js';
  import Form from '#lib/ui/Form.svelte';
  import Field from '#lib/ui/Field.svelte';
  import Chart from '#lib/ui/Chart.svelte';
  import Ledger from '#lib/cash/Ledger.svelte';
  import { parseMoney, units } from '#lib/ui/money.js';
  import { accountKinds, amountError, canonical, descriptionError, rp } from '#lib/cash/model.js';

  import { useCash } from '#lib/cash/context.js';
  const cash = useCash();
  const data = $derived(cash.data);
  const { save } = cash;
  let selected = $state<string>();
  let origin: HTMLElement | null;
  let creating = $state(false);
  let name = $state('');
  let kind = $state('cash');
  let amount = $state('');
  let description = $state('');
  const errors = $derived({
    name: !name.trim()
      ? 'Isi nama akun kas.'
      : data.accounts.some(
            (a) => a.name.toLocaleLowerCase('id-ID') === name.trim().toLocaleLowerCase('id-ID'),
          )
        ? 'Nama akun sudah digunakan. Masukkan nama lain.'
        : '',
    amount: amountError(amount, 'saldo awal'),
    description: descriptionError(data, 'opening', description),
  });
  async function submit() {
    await save({
      action: 'account',
      name: name.trim(),
      kind,
      amount: canonical(amount),
      description,
    });
    name = '';
    amount = '';
    description = '';
    creating = false;
  }
  async function show(label: string) {
    if (!(await allowLeave())) return;
    origin = document.activeElement as HTMLElement;
    selected = data.accounts.find((a) => a.name === label)?.id;
    await tick();
    document.getElementById('back-accounts')?.focus();
  }
  async function back() {
    if (!(await allowLeave())) return;
    selected = undefined;
    await tick();
    origin?.focus();
  }
</script>

<div hidden={!!selected}>
  <div class="stack">
    {#if can('cash.account.create')}
      {#if creating}
        <section class="panel stack">
          <h2>Akun baru</h2>
          <Form
            {errors}
            {submit}
            confirm={'Buat akun ' +
              name +
              ' dan bukukan saldo awal ' +
              rp(parseMoney(amount) ?? 0n) +
              '?'}
          >
            <div class="fields pairs">
              <Field name="name" label="Nama akun" bind:value={name} autofocus />
              <Field
                name="kind"
                label="Jenis akun"
                type="select"
                options={Object.entries(accountKinds).map(([value, label]) => ({ value, label }))}
                bind:value={kind}
              />
              <Field name="amount" label="Saldo awal" type="money" bind:value={amount} />
              <Field name="description" label="Keterangan saldo awal" bind:value={description} />
            </div>
            {#snippet actions()}
              <Button
                kind="ghost"
                onclick={async () => {
                  if (await allowLeave()) {
                    creating = false;
                    name = amount = description = '';
                  }
                }}
              >
                Batal
              </Button>
            {/snippet}
          </Form>
        </section>
      {:else}
        <div class="row end">
          <Button icon={Add} onclick={() => (creating = true)}>Tambah akun</Button>
        </div>
      {/if}
    {/if}
    <Chart
      title="Saldo per akun"
      axis="Akun"
      kind="horizontal"
      data={data.accounts.map((a) => ({
        label: a.name,
        group: 'Saldo dibukukan',
        value: units(a.balance),
      }))}
    />
    <section class="panel stack">
      <h2>Daftar akun</h2>
      {#if !data.accounts.length}
        <p>Belum ada akun kas.</p>
      {:else}
        <div class="table-scroll">
          <table class="records" aria-label="Daftar akun kas">
            <thead>
              <tr>
                <th>Akun</th><th>Jenis</th><th class="amount">Saldo dibukukan</th><th>Kas Cepat</th>
              </tr>
            </thead>
            <tbody>
              {#each data.accounts as account (account.id)}
                <tr>
                  <th scope="row">
                    {#if can('cash.transaction.read')}<Button
                        kind="ghost"
                        size="small"
                        onclick={() => show(account.name)}
                      >
                        {account.name}
                      </Button>{:else}{account.name}{/if}
                  </th>
                  <td>{accountKinds[account.kind]}</td><td class="amount">
                    {rp(account.balance)}
                  </td><td>
                    {account.active ? 'Aktif' : 'Tidak aktif'}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  </div>
</div>
{#if selected && can('cash.transaction.read')}
  <Button id="back-accounts" kind="ghost" icon={ArrowLeft} onclick={back}>
    Kembali ke daftar akun
  </Button>
  <Ledger {data} {save} initial={selected} />
{/if}

<style>
  .end {
    justify-content: flex-end;
  }
</style>
