<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import Button from 'carbon-components-svelte/src/Button/Button.svelte';
  import ArrowLeft from 'carbon-icons-svelte/lib/ArrowLeft.svelte';
  import { can } from '../app.svelte.js';
  import Form from '../ui/Form.svelte';
  import { useCash } from './context.js';
  import { dateTime, focusAfterUpdate, status } from './model.js';
  import SessionDetail from './SessionDetail.svelte';

  let { counter }: { counter: boolean } = $props();
  const cash = useCash();
  const list = $derived(counter ? '/counter/history' : '/cash/sessions');
  const session = $derived(
    counter && cash.data.active?.id === page.params.session
      ? cash.data.active
      : cash.data.sessions.find((s) => s.id === page.params.session),
  );
  let fromList = false;
  afterNavigate((navigation) => {
    fromList =
      navigation.from?.url.pathname === list &&
      (navigation.type !== 'popstate' || navigation.delta > 0);
    void focusAfterUpdate('back-sessions');
  });
</script>

<div>
  <Button
    id="back-sessions"
    kind="ghost"
    icon={ArrowLeft}
    href={list + page.url.search}
    onclick={(event) => {
      if (!fromList || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.back();
    }}
  >
    Kembali ke daftar sesi
  </Button>
</div>
{#if session}
  <div class="row">
    <h2>#{session.id} · {status[session.status]}</h2>
  </div>
  <p>
    Dibuka {dateTime(session.opened)} oleh {session.cashier}{session.closed
      ? ' · Ditutup ' + dateTime(session.closed) + ' oleh ' + session.closer
      : ''}
  </p>
  <SessionDetail {session} accounts={cash.data.accounts} />
  {#if !counter && session.status === 'draft' && can('cash.session.post')}
    <section class="panel stack">
      <Form
        label="Bukukan"
        confirm={'Bukukan perubahan bersih semua akun pada sesi #' + session.id + '?'}
        submit={() => cash.save({ action: 'postSession', session: session!.id })}
      >
        <p>
          Pastikan saldo akhir setiap akun dan rincian transaksi sudah benar sebelum membukukan
          hasil sesi.
        </p>
      </Form>
    </section>
  {/if}
{:else}
  <p role="status">Sesi tidak ditemukan.</p>
{/if}
