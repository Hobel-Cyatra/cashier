<script lang="ts">
  import { isTauri } from '@tauri-apps/api/core';
  import TileGroup from 'carbon-components-svelte/src/Tile/TileGroup.svelte';
  import RadioTile from 'carbon-components-svelte/src/Tile/RadioTile.svelte';
  import InlineNotification from 'carbon-components-svelte/src/Notification/InlineNotification.svelte';
  import Laptop from 'carbon-icons-svelte/lib/Laptop.svelte';
  import Sun from 'carbon-icons-svelte/lib/Sun.svelte';
  import Moon from 'carbon-icons-svelte/lib/Moon.svelte';
  import { settings, selectTheme, type ThemePreference } from '#lib/preferences.svelte.js';

  const themes = [
    { value: 'system', label: 'Ikuti sistem', icon: Laptop },
    { value: 'light', label: 'Terang', icon: Sun },
    { value: 'dark', label: 'Gelap', icon: Moon },
  ] as const;
</script>

<svelte:head>
  <title>Tampilan | Hobel Cyatra</title>
</svelte:head>

<div class="stack">
  <p class="bx--type-body-02">
    {isTauri()
      ? 'Pilih tema aplikasi. Perubahan tersimpan otomatis untuk pengguna Anda.'
      : 'Pilih tema aplikasi.'}
  </p>
  <TileGroup
    name="theme"
    legendText="Tema aplikasi"
    bind:selected={
      () => settings.theme, (value: ThemePreference | undefined) => value && selectTheme(value)
    }
    disabled={!settings.ready || settings.saving}
  >
    <div class="themes">
      {#each themes as theme (theme.value)}
        <RadioTile value={theme.value} iconDescription="Dipilih">
          <span class="choice bx--type-heading-02">
            <theme.icon size={32} aria-hidden="true" />
            {theme.label}
          </span>
        </RadioTile>
      {/each}
    </div>
  </TileGroup>
  {#if settings.error}
    <InlineNotification
      kind="error"
      title={settings.error}
      statusIconDescription="Kesalahan"
      hideCloseButton
    />
  {/if}
</div>

<style>
  p {
    color: var(--cds-text-secondary);
  }

  .themes {
    display: grid;
    max-width: 48rem;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
    gap: var(--cds-spacing-05);
  }

  .choice {
    display: grid;
    gap: var(--cds-spacing-07);
  }
</style>
