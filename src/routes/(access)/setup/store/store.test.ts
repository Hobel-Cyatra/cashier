import { expect, it } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import Page from './+page.svelte';

it('requires a store mobile number and leaves the optional store telephone unrestricted', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const instance = mount(Page, { target });
  const fill = async (key: string, value: string) => {
    const input = target.querySelector<HTMLInputElement>('#' + key)!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await tick();
  };
  try {
    await fill('name', 'Toko Kita');
    await fill('address', 'Jalan Panjang 10');
    await fill('phone', '+62 21');
    const submit = target.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(submit.disabled).toBe(true);
    expect(target.querySelector('#mobile')?.getAttribute('aria-invalid')).toBe('true');
    await fill('mobile', '0812345678');
    expect(submit.disabled).toBe(false);
    expect(target.querySelector<HTMLInputElement>('#phone')!.value).toBe('+62 21');
  } finally {
    await unmount(instance);
    target.remove();
  }
});
