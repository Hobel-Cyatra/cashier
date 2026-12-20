<script lang="ts">
  import 'carbon-components-svelte/css/all.css';
  import '@carbon/charts-svelte/styles.css';
  import '@fontsource/ibm-plex-sans/latin-300.css';
  import '@fontsource/ibm-plex-sans/latin-400.css';
  import '@fontsource/ibm-plex-sans/latin-600.css';
  import { onMount, tick } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { isTauri } from '@tauri-apps/api/core';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import Theme from 'carbon-components-svelte/src/Theme/Theme.svelte';
  import Header from 'carbon-components-svelte/src/UIShell/Header.svelte';
  import Content from 'carbon-components-svelte/src/UIShell/Content.svelte';
  import { carbonTheme, loadPreferences, settings } from '#lib/preferences.svelte.js';
  import logo from '../../wbl-logo.png';
  import icon from '../../src-tauri/icons/icon.ico';

  let { children } = $props();
  const systemDark = new MediaQuery('prefers-color-scheme: dark');

  onMount(async () => {
    await loadPreferences();
    // Reveal the desktop only after Carbon applies the saved theme, including on read failure.
    await tick();
    if (isTauri()) await getCurrentWindow().show();
  });
</script>

<svelte:head>
  <link rel="icon" href={icon} />
</svelte:head>

<Theme theme={carbonTheme(settings.theme, systemDark.current)} />
<Header platformName="Hobel Cyatra" uiShellAriaLabel="Hobel Cyatra">
  {#snippet company()}<img src={logo} alt="WBL" height="32" />{/snippet}
</Header>
<Content>
  {@render children()}
</Content>

<style>
  :global(html[theme='g80']) img {
    filter: brightness(0) invert(1);
  }
</style>
