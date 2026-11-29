<script lang="ts">
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import * as Item from "$lib/components/ui/item";
  import { label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";

  const prestige = $derived(game.model.prestige);
</script>

<section class="flex flex-col gap-2" aria-labelledby="folds-title">
  <div class="flex items-baseline justify-between gap-2">
    <h3 class="card-t" id="folds-title">{label("folds")}</h3>
    <span class="text-lg font-medium tabular-nums" data-testid="folds" data-value={prestige.folds}>{num(prestige.folds)}</span>
  </div>
  <Item.Group class="gap-1">
    {#each prestige.perks as perk (perk.id)}
      <Item.Root variant="outline" size="sm" data-testid={`perk-${perk.id}`}>
        <Item.Content>
          <Item.Title>
            {perk.title}
            <Badge variant="secondary">{perk.level}/{perk.max}</Badge>
          </Item.Title>
          <Item.Description>{perk.description}</Item.Description>
        </Item.Content>
        <Item.Actions>
          <Button
            variant="outline"
            size="sm"
            disabled={perk.cost === undefined || !perk.isAffordable}
            onclick={() => act({ kind: "buyFoldPerk", perk: perk.id }, "folds")}
          >
            {perk.cost === undefined ? "Maximum" : `${num(perk.cost)} Fold${perk.cost === 1 ? "" : "s"}`}
          </Button>
        </Item.Actions>
      </Item.Root>
    {/each}
  </Item.Group>
</section>
