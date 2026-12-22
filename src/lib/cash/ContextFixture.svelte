<script lang="ts">
  import { setContext, type Component, type Snippet } from 'svelte';
  import { cashKey } from './context.js';
  import type { Snapshot, Save } from './model.js';
  let {
    data,
    save,
    busy = false,
    component: Page,
    pageProps = {},
    children,
  }: {
    data: Snapshot;
    save: Save;
    busy?: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the fixture hosts components with different props
    component: Component<any>;
    pageProps?: Record<string, unknown>;
    children?: Snippet;
  } = $props();
  setContext(cashKey, {
    get data() {
      return data;
    },
    get busy() {
      return busy;
    },
    get save() {
      return save;
    },
  });
</script>

<Page {...pageProps}>{@render children?.()}</Page>
