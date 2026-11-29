<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { cr, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import MarketClosed from "./parts/MarketClosed.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Sparkline from "./parts/Sparkline.svelte";
  import Stat from "./parts/Stat.svelte";

  const m = $derived(game.model);
  const market = $derived(m.market);

  let threshold = $state("");
  let maxPrice = $state("");
  let isAutoDirty = $state(false);
  $effect(() => {
    if (!isAutoDirty) {
      threshold = String(market.autoBuy.threshold);
      maxPrice = String(market.autoBuy.maxPrice);
    }
  });

  function applyAuto(): void {
    const t = Number.parseFloat(threshold);
    const p = Number.parseFloat(maxPrice);
    if (act({ kind: "setAutoBuy", threshold: t, maxPrice: p })) {
      isAutoDirty = false;
    }
  }
</script>

<PanelCard id="market" title="Market">
  {#if !market.isOpen}
    <MarketClosed />
  {:else}
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label="Lot price" value={cr(market.stripPrice)} />
      <Stat label="Lot size" value={num(market.stripLot)} hint={label("strip")} />
      <Stat label={label("strip")} value={num(m.res.strip)} />
      <Stat label={label("credits")} value={cr(m.res.credits)} />
    </div>

    <Sparkline
      title="Steel strip lot price, recent history"
      lines={[{ name: "Lot price", values: m.history.strip, tone: "primary" }]}
      format={(v) => cr(v)}
    />

    <div class="flex flex-wrap gap-2">
      <Button
        data-testid="buy-strip"
        disabled={m.res.credits < market.stripPrice}
        onclick={() => act({ kind: "buyStrip", lots: 1 }, "credits")}
      >
        Buy 1 lot · {cr(market.stripPrice)}
      </Button>
      <Button
        variant="outline"
        data-testid="buy-strip-10"
        disabled={m.res.credits < market.stripPrice * 10}
        onclick={() => act({ kind: "buyStrip", lots: 10 }, "credits")}
      >
        Buy 10 lots
      </Button>
    </div>

    <div class="flex flex-col gap-2 border-t pt-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-col">
          <span class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Campaign level</span>
          <span class="text-lg font-medium tabular-nums">{market.campaignLevel}</span>
        </div>
        <Button
          data-testid="buy-campaign"
          disabled={m.res.credits < market.campaignCost}
          onclick={() => act({ kind: "buyCampaign" }, "credits")}
        >
          Run campaign · {cr(market.campaignCost)}
        </Button>
      </div>
      <p class="text-xs text-muted-foreground">Each campaign shortens the time between new orders.</p>
    </div>

    <div class="flex flex-col gap-2 border-t pt-3">
      <h3 class="card-t">Auto-buy</h3>
      {#if market.autoBuy.isUnlocked}
        <div class="grid grid-cols-2 gap-2">
          <div class="flex flex-col gap-1">
            <label class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase" for="autobuy-threshold">
              Buy below ({label("strip")})
            </label>
            <Input
              id="autobuy-threshold"
              type="number"
              min="0"
              data-testid="autobuy-threshold"
              bind:value={threshold}
              oninput={() => (isAutoDirty = true)}
            />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase" for="autobuy-max-price">
              Max lot price (cr)
            </label>
            <Input
              id="autobuy-max-price"
              type="number"
              min="0.01"
              step="0.5"
              data-testid="autobuy-max-price"
              bind:value={maxPrice}
              oninput={() => (isAutoDirty = true)}
            />
          </div>
        </div>
        <Button variant="outline" class="self-start" data-testid="autobuy-apply" onclick={applyAuto}>Apply</Button>
      {:else}
        <p class="text-xs text-muted-foreground">Requires the Delegated Purchasing mandate from the Board.</p>
      {/if}
    </div>
  {/if}
</PanelCard>
