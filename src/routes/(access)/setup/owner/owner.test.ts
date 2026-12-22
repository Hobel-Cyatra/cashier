import { expect, it } from 'vitest';
import { mount, tick, unmount } from 'svelte';
import Page from './+page.svelte';

it('prevents submitting an invalid owner and recalculates confirmation immediately', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const instance = mount(Page, { target });
  const set = async (id: string, text: string) => {
    const input = target.querySelector<HTMLInputElement>('#' + id)!;
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await tick();
    return input;
  };
  try {
    const submit = target.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(submit.disabled).toBe(true);
    expect((await set('name', 'Tika 123!Putri')).value).toBe('Tika Putri');
    expect((await set('username', 'Ad i_1')).value).toBe('adi1');
    await set('password', 'StrongPass');
    await set('confirm', 'StrongPass');
    expect(submit.disabled).toBe(false);
    await set('password', 'StrongPassChanged');
    expect(submit.disabled).toBe(true);
    expect(target.querySelector('#confirm')?.getAttribute('aria-invalid')).toBe('true');
  } finally {
    await unmount(instance);
    target.remove();
  }
});
