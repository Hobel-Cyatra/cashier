<script lang="ts">
  import TreeView, { type TreeNode } from 'carbon-components-svelte/src/TreeView/TreeView.svelte';
  import { can, titles } from '#lib/app.svelte.js';
  import type { Permission } from '#lib/admin/types.js';
  type Node = Omit<TreeNode<string>, 'nodes'> & {
    description?: string;
    nodes?: Node[];
  };
  let {
    items,
    editing = false,
    permissions = $bindable<string[]>(),
  }: { items: Permission[]; editing?: boolean; permissions?: string[] } = $props();

  const modules = ['cash', 'counter', 'system', 'user'] as const;

  const nodes = $derived.by<Node[]>(() => {
    const out: Node[] = [];
    for (const module of modules) {
      const entries = items.filter((p) => p.code.startsWith(module + '.'));
      if (!entries.length) continue;
      const entities: Node[] = [...new Set(entries.map((e) => e.entity))].map((label) => {
        const list = entries.filter((p) => p.entity === label);
        return {
          id: `${module}:${label}`,
          text: label,
          hasChildren: list.length > 1,
          nodes: list.map((p) => ({
            id: p.code,
            text: p.label,
            description: p.description,
            disabled: editing && !can(p.code),
          })),
        };
      });
      out.push({
        id: module,
        text: titles[module],
        hasChildren: entities.length > 1,
        nodes: entities,
      });
    }
    return out;
  });
  // Show the whole tree while editing, so every checkbox is reachable; keep
  // the read-only list collapsed and compact.
  const expandedIds = $derived(
    editing ? nodes.flatMap((module) => [module.id, ...(module.nodes ?? []).map((e) => e.id)]) : [],
  );
  // TreeView reports checked parent rows too; keep only real permission codes.
  function sync(event: CustomEvent<{ checkedIds: ReadonlyArray<string | number> }>) {
    permissions = event.detail.checkedIds
      .map(String)
      .filter((id) => items.some((p) => p.code === id));
  }
</script>

{#if editing}
  <!-- svelte-ignore event_directive_deprecated (Carbon dispatches a component check event.) -->
  <TreeView
    labelText="Izin"
    {nodes}
    selectionMode="checkbox"
    checkMode="deep"
    {expandedIds}
    checkedIds={permissions ?? []}
    on:check:change={sync}
  />
{:else}
  {#each nodes as group (group.id)}
    <details class="panel tree">
      <summary>{group.text}</summary>
      <div class="stack">
        {#each group.nodes ?? [] as entity (entity.id)}
          <details
            class="tree"
            open={(entity.nodes ?? []).some((i) => permissions?.includes(i.id))}
          >
            <summary>{entity.text}</summary>
            {#each entity.nodes ?? [] as item (item.id)}
              <div class="permission">
                <span>
                  {item.text}{permissions
                    ? permissions.includes(item.id)
                      ? ' · Diizinkan'
                      : ' · Tidak diizinkan'
                    : ''}
                </span>
                <span class="muted">{item.description}</span><code>{item.id}</code>
              </div>
            {/each}
          </details>
        {/each}
      </div>
    </details>
  {/each}
{/if}

<style>
  summary {
    cursor: pointer;
    font-weight: 600;
    padding-block: 0.25rem;
  }
  details details {
    margin-inline-start: 1rem;
  }
  .permission {
    display: grid;
    gap: var(--cds-spacing-04);
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) minmax(12rem, 1fr);
    align-items: center;
    font-size: 0.875rem;
    line-height: 1.5;
    border-top: 1px solid var(--cds-border-subtle-01);
    padding: var(--cds-spacing-04) 0;
  }
  code {
    overflow-wrap: anywhere;
  }
  @media (max-width: 960px) {
    .permission {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--cds-spacing-02);
    }
  }
</style>
