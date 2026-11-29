<script lang="ts">
  import CosmosCanvas from "$lib/canvas/CosmosCanvas.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as Item from "$lib/components/ui/item";
  import { ENTROPY_MAX } from "$lib/engine-adapter";
  import { label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import Meter from "./parts/Meter.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";

  const m = $derived(game.model);
  const c = $derived(m.cosmos);
  const bindable = $derived(c.regions.filter((r) => r.isBindable));

  function bindRegion(region: number): void {
    const target = c.regions.find((r) => r.id === region);
    const needs = target?.cost !== undefined && c.coherence < target.cost.coherence ? "coherence" : "staples";
    act({ kind: "bindRegion", region }, needs);
  }
</script>

<PanelCard id="cosmos" title="Cosmos">
  {#snippet aside()}
    <span class="text-xs text-muted-foreground tabular-nums">{c.boundCount} / {c.total} bound</span>
  {/snippet}

  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
    <Meter
      testid="coherence"
      label={label("coherence")}
      value={c.coherence}
      max={Math.max(1, c.coherenceCap)}
      text={`${num(c.coherence, 1)} / ${num(c.coherenceCap)}`}
    />
    <Meter testid="entropy" label={label("entropy")} value={c.entropy} max={ENTROPY_MAX} text={`${num(c.entropy, 1)} / ${ENTROPY_MAX}`} />
  </div>
  <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
    <Stat label="Coherence regen" value={`${num(c.coherenceRegen, 1)}/s`} />
    <Stat label="Entropy rate" value={`${num(c.entropyRate, 2)}/s`} />
    <Stat label={label("staples")} value={num(m.res.staples)} />
  </div>

  <CosmosCanvas view={c} onbind={bindRegion} />

  <section class="flex flex-col gap-2" aria-labelledby="bindable-title">
    <h3 class="card-t" id="bindable-title">Ready to bind</h3>
    {#if bindable.length === 0}
      <p class="text-xs text-muted-foreground">{c.isComplete ? "Every region is bound." : "No region is within reach."}</p>
    {:else}
      <Item.Group class="gap-1">
        {#each bindable as region (region.id)}
          {@const cost = region.cost}
          <Item.Root variant="outline" size="sm" data-testid={`region-${region.id}`}>
            <Item.Content>
              <Item.Title>Region {region.id}</Item.Title>
              {#if cost !== undefined}
                <Item.Description class="line-clamp-none tabular-nums">
                  {num(cost.coherence, 1)} {label("coherence")} · {num(cost.staples)} {label("staples")}
                </Item.Description>
              {/if}
            </Item.Content>
            <Item.Actions>
              <Button
                size="sm"
                data-testid={`bind-${region.id}`}
                disabled={cost === undefined || c.coherence < cost.coherence || m.res.staples < cost.staples}
                aria-label={`Bind region ${region.id}`}
                onclick={() => bindRegion(region.id)}
              >
                Bind
              </Button>
            </Item.Actions>
          </Item.Root>
        {/each}
      </Item.Group>
    {/if}
  </section>
  <p class="text-xs text-muted-foreground">
    Each binding lowers entropy by 8. At {ENTROPY_MAX}, the most recent region comes loose and entropy returns to 40.
  </p>
</PanelCard>
