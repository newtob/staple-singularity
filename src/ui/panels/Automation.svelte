<script lang="ts">
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import * as Item from "$lib/components/ui/item";
  import { cr, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import MarketClosed from "./parts/MarketClosed.svelte";
  import PanelCard from "./parts/PanelCard.svelte";

  const m = $derived(game.model);
  const market = $derived(m.market);
</script>

<PanelCard id="automation" title="Automation">
  {#snippet aside()}
    {#if market.isOpen}
      <span class="text-xs text-muted-foreground tabular-nums">{num(market.pressRate, 1)} {label("staples")}/s</span>
    {/if}
  {/snippet}

  {#if !market.isOpen}
    <MarketClosed />
  {:else}
    <Item.Group class="gap-2">
      <Item.Root variant="outline" data-testid="press-bench">
        <Item.Content>
          <Item.Title>Bench Press <Badge variant="secondary">{market.bench} owned</Badge></Item.Title>
          <Item.Description>Makes 1 staple per second. Runs without being asked.</Item.Description>
        </Item.Content>
        <Item.Actions>
          <Button
            data-testid="buy-bench"
            disabled={!market.isBenchUnlocked || m.res.credits < market.benchCost}
            onclick={() => act({ kind: "buyPress", press: "bench" }, "credits")}
          >
            {market.isBenchUnlocked ? `Buy · ${cr(market.benchCost)}` : "Locked"}
          </Button>
        </Item.Actions>
      </Item.Root>
      <Item.Root variant="outline" data-testid="press-line">
        <Item.Content>
          <Item.Title>Line Press <Badge variant="secondary">{market.line} owned</Badge></Item.Title>
          <Item.Description>
            {market.isLineUnlocked ? "Makes 40 staples per second." : "Requires the Line Press upgrade."}
          </Item.Description>
        </Item.Content>
        <Item.Actions>
          <Button
            data-testid="buy-line"
            disabled={!market.isLineUnlocked || m.res.credits < market.lineCost}
            onclick={() => act({ kind: "buyPress", press: "line" }, "credits")}
          >
            {market.isLineUnlocked ? `Buy · ${cr(market.lineCost)}` : "Locked"}
          </Button>
        </Item.Actions>
      </Item.Root>
    </Item.Group>
  {/if}
</PanelCard>
