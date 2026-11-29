<script lang="ts">
  import { onDestroy } from "svelte";
  import * as Accordion from "$lib/components/ui/accordion";
  import { Badge } from "$lib/components/ui/badge";
  import type { UpgradeCategory } from "$lib/engine-adapter";
  import { game } from "$lib/game.svelte";
  import type { UpgradeRow } from "$lib/view-model";
  import { act } from "./act";
  import PanelCard from "./parts/PanelCard.svelte";
  import UpgradeItem from "./parts/UpgradeItem.svelte";

  const CATEGORIES: readonly { readonly id: UpgradeCategory; readonly name: string }[] = [
    { id: "production", name: "Production" },
    { id: "market", name: "Market" },
    { id: "compute", name: "Compute" },
    { id: "supply", name: "Supply" },
    { id: "autonomy", name: "Autonomy" },
    { id: "belt", name: "Belt" },
    { id: "cosmos", name: "Cosmos" },
  ];

  const rows = $derived(game.model.research);
  const groups = $derived(
    CATEGORIES.map((c) => ({ ...c, rows: rows.filter((r) => r.category === c.id) })).filter((g) => g.rows.length > 0),
  );

  // Every category starts open. "NEW" marks rows that appeared since this panel was last open.
  let open = $state<string[]>(CATEGORIES.map((c) => c.id));
  const seen = new Set<string>(game.seenUpgrades);
  const fresh = (row: UpgradeRow): boolean => row.level === 0 && !seen.has(row.id);

  onDestroy(() => {
    for (const row of game.model.research) {
      game.seenUpgrades.add(row.id);
    }
  });
</script>

<PanelCard id="research" title="Research">
  {#if groups.length === 0}
    <p class="text-xs text-muted-foreground">Nothing is available yet. Research appears as the work allows.</p>
  {:else}
    <Accordion.Root type="multiple" bind:value={open} class="flex flex-col gap-1">
      {#each groups as group (group.id)}
        <Accordion.Item value={group.id} class="border">
          <Accordion.Trigger data-testid={`research-group-${group.id}`}>
            <span class="flex items-center gap-2">
              {group.name}
              <Badge variant="secondary">{group.rows.filter((r) => r.isOwnedOut).length}/{group.rows.length}</Badge>
            </span>
          </Accordion.Trigger>
          <Accordion.Content class="flex flex-col gap-2 p-2">
            {#each group.rows as row (row.id)}
              <UpgradeItem
                {row}
                isNew={fresh(row)}
                testid={`upgrade-${row.id}`}
                onbuy={(needs) => act({ kind: "buyUpgrade", id: row.id }, needs)}
              />
            {/each}
          </Accordion.Content>
        </Accordion.Item>
      {/each}
    </Accordion.Root>
  {/if}
</PanelCard>
