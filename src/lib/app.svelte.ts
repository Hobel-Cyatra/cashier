import { invoke } from '@tauri-apps/api/core';
import { loadPreferences } from './preferences.svelte.js';

export type Profile = {
  username: string;
  name: string;
  address: string;
  mobile: string;
  phone: string;
  email: string;
  npwp: string;
};
export type Launch = {
  stage: 'owner' | 'store' | 'login' | 'home';
  ticket?: string;
  store?: string;
  user?: (Profile & { id: string; owner: boolean; permissions: string[]; pins: string[] }) | null;
};
export type Issue = { field: string; message: string };
export const app = $state({
  user: null as NonNullable<Launch['user']> | null,
  stage: 'loading' as Launch['stage'] | 'loading',
  ticket: '',
  store: '',
  counter: false,
  dirty: false,
  revision: 0,
  error: '',
  notice: '',
  leaving: false,
  blocked: [] as [string, string][],
});

export function can(code: string) {
  return !!app.user && (app.user.owner || app.user.permissions.includes(code));
}
export function hasModule(name: string) {
  return (
    !!app.user &&
    (name === 'me' ||
      app.user.owner ||
      app.user.permissions.some((code) => code.startsWith(name + '.') && code.endsWith('.read')))
  );
}

export function issue(error: unknown): Issue {
  if (
    error &&
    typeof error === 'object' &&
    'field' in error &&
    typeof error.field === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  )
    return { field: error.field, message: error.message };
  return { field: '', message: 'Permintaan gagal diproses. Silakan coba lagi.' };
}

export async function call<T>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  try {
    return await invoke<T>(command, { ...args, ticket: app.ticket });
  } catch (e) {
    const failure = issue(e);
    if (failure.field === 'sessionExpired') await refresh();
    throw failure;
  }
}

let generation = 0;
export async function refresh() {
  const id = ++generation;
  try {
    const result = await invoke<Launch>('launch');
    if (id !== generation) return;
    const changed = app.ticket !== (result.ticket ?? '') || app.stage !== result.stage;
    app.user = result.user ?? null;
    app.ticket = result.ticket ?? '';
    app.stage = result.stage;
    app.store = result.store ?? '';
    app.error = '';
    if (changed) {
      app.blocked = [];
      app.notice = '';
      app.dirty = false;
      finishLeave(false);
      await loadPreferences(app.ticket);
    }
  } catch (error) {
    if (id === generation) app.error = issue(error).message;
  }
}
export async function action<T = void>(request: Record<string, unknown>) {
  return call<T>('admin_action', { request });
}
let resolveLeave: ((ok: boolean) => void) | undefined;
export function allowLeave(): Promise<boolean> {
  if (!app.dirty) return Promise.resolve(true);
  if (resolveLeave) return Promise.resolve(false);
  app.leaving = true;
  return new Promise((resolve) => {
    resolveLeave = resolve;
  });
}
export function finishLeave(accept: boolean) {
  if (accept) app.dirty = false;
  app.leaving = false;
  resolveLeave?.(accept);
  resolveLeave = undefined;
}

export async function requestLogout(peerChecked = false) {
  const dirty = app.dirty;
  const ticket = app.ticket;
  if (!app.user || !(await allowLeave()) || ticket !== app.ticket) return false;
  // Keep protecting local edits if the other window cancels the request.
  app.dirty = dirty;
  await call('logout', { peerChecked });
  return true;
}

export const titles: Record<string, string> = {
  home: 'Beranda',
  cash: 'Kas',
  counter: 'Kas Cepat',
  me: 'Saya',
  user: 'Pengguna',
  system: 'Pengaturan Sistem',
};
