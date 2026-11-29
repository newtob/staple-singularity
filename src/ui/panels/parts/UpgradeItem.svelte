<script lang="ts">
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import * as Item from "$lib/components/ui/item";
  import type { CostKey } from "$lib/engine-adapter";
  import type { UpgradeRow } from "$lib/view-model";
  import CostTag from "./CostTag.svelte";

  let {
    row,
    isNew = false,
    testid,
    onbuy,
    confirmFirst = false,
  }: {
    row: UpgradeRow;
    isNew?: boolean;
    testid: string;
    onbuy: (needs: CostKey | undefined) => void;
    /** The buy button only opens a confirmation (the caller handles it). */
    confirmFirst?: boolean;
  } = $props();

  const isBlocked = $derived(row.missing.length > 0);
  const lacking = $derived(row.cost.find((c) => c.have < c.amount)?.key);
  const isRepeatable = $derived(row.max > 1);
</script>

<Item.Root variant="outline" size="sm" class="items-start" data-testid={`${testid}-row`}>
  <Item.Content>
    <Item.Title>
      {row.title}
      {#if isNew}<Badge>NEW</Badge>{/if}
      {#if isRepeatable}<Badge variant="secondary">{row.level}/{row.max}</Badge>{/if}
    </Item.Title>
    <Item.Description class="line-clamp-none">{row.description}</Item.Description>
    {#if isBlocked}
      <span class="text-[0.6875rem] text-muted-foreground">Requires: {row.missing.join(", ")}</span>
    {/if}
  </Item.Content>
  <Item.Actions class="flex-col items-end gap-1">
    {#if row.isOwnedOut}
      <Badge variant="secondary" data-testid={`${testid}-owned`}>{isRepeatable ? "Maximum" : "Owned"}</Badge>
    {:else}
      <Button
        size="sm"
        data-testid={testid}
        disabled={isBlocked || !row.isAffordable}
        aria-haspopup={confirmFirst ? "dialog" : undefined}
        onclick={() => onbuy(lacking)}
      >
        {confirmFirst ? "Review" : "Buy"}
      </Button>
      <CostTag parts={row.cost} />
    {/if}
  </Item.Actions>
</Item.Root>
