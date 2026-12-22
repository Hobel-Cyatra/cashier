<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { app, can, allowLeave } from '#lib/app.svelte.js';
  import { canRecord } from '#lib/cash/menus.js';
  import { paymentKinds, type Kind } from '#lib/cash/model.js';
  import { useCash } from '#lib/cash/context.js';

  const cash = useCash();
  const register = $derived(page.url.pathname.replace(/\/$/, '') === '/counter/register');
  const payment = $derived(page.params.kind as Kind | undefined);

  async function navigate(href: string, digit = '') {
    if (cash.busy || !(await allowLeave())) return;
    if (digit) app.dirty = true;
    await goto(resolve(href as ''), { state: digit ? { digit } : {} });
  }

  function shortcut(event: KeyboardEvent) {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.isComposing)
      return;
    const key = event.key;
    const fn = /^F[1-7]$/.test(key);
    if (fn) event.preventDefault();
    if (cash.busy || document.querySelector('.bx--modal.is-visible,dialog[open]') || app.leaving)
      return;
    const target = event.target;
    const typing =
      target instanceof HTMLElement && target.matches('input,select,textarea,[contenteditable]');
    if (key === 'F7' && can('counter.history.read')) {
      void navigate('/counter/history');
      return;
    }
    if (!cash.data.active || !canRecord()) return;
    if (fn) {
      const kind = paymentKinds[Number(key.slice(1)) - 1];
      if (kind && (kind !== 'custom' || can('counter.transaction.custom')))
        void navigate('/counter/register/' + kind);
    } else if (register && !typing && /^\d$/.test(key)) {
      event.preventDefault();
      void navigate('/counter/register/sale', key);
    } else if (key === 'Escape' && payment && !(target instanceof HTMLSelectElement)) {
      void navigate('/counter/register');
    } else if (key.startsWith('Arrow') && target instanceof HTMLButtonElement) {
      const group = target.closest('.sidenav,.choices');
      if (!group) return;
      const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>('button:enabled'));
      const delta = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
      buttons[(buttons.indexOf(target) + delta + buttons.length) % buttons.length]?.focus();
      event.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={shortcut} />
