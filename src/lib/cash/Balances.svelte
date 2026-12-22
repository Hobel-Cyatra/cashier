<script lang="ts">
  import { units } from '../ui/money.js';
  import { accountName, rp, type Account, type Session } from './model.js';
  let {
    accounts,
    session,
    closing = false,
  }: { accounts: Account[]; session: Session; closing?: boolean } = $props();
</script>

<div class="table-scroll">
  <table class="records" aria-label="Saldo per akun">
    <thead>
      <tr>
        <th>Akun</th><th>Saldo awal</th><th>Penyesuaian</th><th>Dana masuk</th><th>
          Dana keluar
        </th><th>Perubahan bersih</th><th>
          {session.closed || closing ? 'Saldo akhir' : 'Saldo berjalan'}
        </th>
      </tr>
    </thead>
    <tbody>
      {#each session.accounts as balance (balance.account)}
        <tr>
          <th scope="row">
            {accountName(accounts, balance.account)}{session.drawer === balance.account
              ? ' · Laci'
              : ''}
          </th>
          <td>{rp(balance.opening)}</td><td>{rp(balance.adjustment)}</td><td>
            {rp(balance.incoming)}
          </td><td>{rp(balance.outgoing)}</td>
          <td>{rp(units(balance.incoming) - units(balance.outgoing))}</td><td>
            <strong>{rp(balance.balance)}</strong>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  th:first-child {
    min-width: 9rem;
  }
  th:not(:first-child),
  td {
    text-align: right;
    white-space: nowrap;
  }
</style>
