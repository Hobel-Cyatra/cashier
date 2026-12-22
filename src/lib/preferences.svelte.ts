import { invoke, isTauri } from '@tauri-apps/api/core';

export type ThemePreference = 'system' | 'light' | 'dark';

interface Preferences {
  theme: ThemePreference;
}

export const settings = $state({
  theme: 'system' as ThemePreference,
  ready: false,
  saving: false,
  error: '',
});

export function carbonTheme(theme: ThemePreference, systemDark: boolean) {
  return theme === 'dark' || (theme === 'system' && systemDark) ? 'g80' : 'g10';
}

let accountTicket = '';
let revision = 0;
let saveRevision = 0;

export async function loadPreferences(ticket: string) {
  const read = ++revision;
  if (ticket !== accountTicket || !ticket) {
    accountTicket = ticket;
    ++saveRevision;
    Object.assign(settings, { theme: 'system', ready: false, saving: false, error: '' });
  }
  try {
    const theme =
      ticket && isTauri()
        ? (await invoke<Preferences>('get_preferences', { ticket })).theme
        : 'system';
    if (read === revision) Object.assign(settings, { theme, ready: true, error: '' });
  } catch {
    if (read === revision)
      settings.error = 'Pengaturan tidak dapat dimuat. Tutup aplikasi lalu coba lagi.';
  }
}

export async function selectTheme(theme: ThemePreference) {
  if (
    !settings.ready ||
    settings.saving ||
    theme === settings.theme ||
    (isTauri() && !accountTicket)
  )
    return;
  ++revision;
  const save = ++saveRevision;
  const previous = settings.theme;
  Object.assign(settings, { theme, saving: true, error: '' });
  try {
    if (isTauri()) await invoke<void>('set_theme', { ticket: accountTicket, request: { theme } });
  } catch {
    if (save === saveRevision) {
      settings.theme = previous;
      settings.error = 'Tema gagal disimpan. Silakan pilih lagi.';
    }
  } finally {
    if (save === saveRevision) settings.saving = false;
  }
}
