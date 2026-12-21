<script lang="ts">
  import Field from '../ui/Field.svelte';
  import type { Profile } from '../app.svelte.js';
  import { digits } from './validation.js';
  let {
    profile = $bindable(),
    owner = false,
    creating = false,
  }: { profile: Profile; owner?: boolean; creating?: boolean } = $props();
</script>

<div class="fields">
  <Field
    name="name"
    label="Nama"
    bind:value={profile.name}
    oninput={(v) => (profile.name = v.replace(/[^\p{L} ]/gu, ''))}
    autofocus
  />
  <Field
    name="username"
    label="Username"
    bind:value={profile.username}
    readonly={!creating}
    oninput={(v) => (profile.username = v.toLowerCase().replace(/[^a-z0-9]/g, ''))}
  />
  <Field
    name="mobile"
    label="Nomor HP (opsional)"
    type="tel"
    bind:value={profile.mobile}
    oninput={(v) => (profile.mobile = digits(v))}
    placeholder="081…"
  />
  <Field name="email" label="Email (opsional)" type="email" bind:value={profile.email} />
  <Field
    name="phone"
    label="Nomor telepon (opsional)"
    type="tel"
    bind:value={profile.phone}
    oninput={(v) => (profile.phone = digits(v))}
  />
  {#if !owner}
    <Field name="address" label="Alamat (opsional)" bind:value={profile.address} />
    <Field name="npwp" label="NPWP (opsional)" bind:value={profile.npwp} />
  {/if}
</div>
