import { isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { redirect } from '@sveltejs/kit';
import { app, refresh } from '#lib/app.svelte.js';
import { sessionRedirect } from '#lib/session-route.js';
import { loadPreferences } from '#lib/preferences.svelte.js';
import type { LayoutLoad } from './$types';

export const ssr = false;
let startup: Promise<void> | undefined;
export const load: LayoutLoad = async ({ url }) => {
  if (!startup) {
    if (isTauri()) {
      app.counter = getCurrentWindow().label === 'counter';
      startup = refresh();
    } else {
      startup = loadPreferences('');
    }
  }
  await startup;
  const destination = isTauri() && sessionRedirect(url.pathname);
  if (destination) redirect(307, destination);
};
