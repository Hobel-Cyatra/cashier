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

export async function loadPreferences() {
  try {
    if (isTauri()) {
      const preferences = await invoke<Preferences>('get_preferences');
      settings.theme = preferences.theme;
    }
    settings.ready = true;
  } catch {
    settings.error = 'Pengaturan tidak dapat dimuat. Tutup aplikasi lalu coba lagi.';
  }
}

export async function selectTheme(theme: ThemePreference) {
  if (!settings.ready || settings.saving || theme === settings.theme) return;

  const previous = settings.theme;
  settings.theme = theme;
  settings.saving = true;
  settings.error = '';
  try {
    if (isTauri()) {
      const request: Preferences = { theme };
      await invoke<void>('set_theme', { request });
    }
  } catch {
    settings.theme = previous;
    settings.error = 'Tema gagal disimpan. Silakan pilih lagi.';
  } finally {
    settings.saving = false;
  }
}
