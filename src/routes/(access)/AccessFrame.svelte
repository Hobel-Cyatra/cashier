<script lang="ts">
  import type { Snippet } from 'svelte';
  import type Locked from 'carbon-icons-svelte/lib/Locked.svelte';
  import { app } from '#lib/app.svelte.js';
  let {
    icon: Icon,
    title,
    step,
    children,
  }: { icon: typeof Locked; title: string; step?: 1 | 2; children: Snippet } = $props();
</script>

<main class={['welcome', { login: !step }]}>
  <section class="panel stack">
    <div class="row">
      <Icon size={32} />
      <div>
        <span class="eyebrow">
          {step ? 'Pengaturan awal · Langkah ' + step + ' dari 2' : app.store}
        </span>
        <h1>{title}</h1>
      </div>
    </div>
    {#if step}<div class="steps" aria-hidden="true">
        <span></span><span class={step === 1 ? 'pending' : ''}></span>
      </div>{/if}
    {@render children()}
  </section>
</main>

<style>
  .welcome {
    width: min(100%, 48rem);
    margin: clamp(1rem, 5vh, 4rem) auto;
    padding-inline: 1rem;
  }
  .welcome.login {
    max-width: 31rem;
    margin-block-start: 12vh;
  }
  .panel {
    padding: clamp(1rem, 3.5vw, 2.5rem);
    border-top: 4px solid var(--cds-interactive);
  }
  .row > div {
    flex: 1;
    min-width: 0;
  }
  .steps {
    display: flex;
    gap: 0.5rem;
  }
  .steps span {
    flex: 1;
    height: 2px;
    background: var(--cds-interactive);
  }
  .steps .pending {
    background: var(--cds-border-subtle-01);
  }
</style>
