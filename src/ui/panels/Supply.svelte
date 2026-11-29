<script lang="ts">
  import { Badge } from "$lib/components/ui/badge";
  import { Button } from "$lib/components/ui/button";
  import { cr, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";

  const m = $derived(game.model);
  const s = $derived(m.supply);
  const isOpen = $derived(m.market.isOpen);
</script>

<PanelCard id="supply" title="Supply Chain">
  {#if !s.isUnlocked}
    <p class="text-xs text-muted-foreground" data-testid="supply-locked">
      Suppliers become available once the Board grants Procurement Authority.
    </p>
  {:else}
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Stat label="Strip price" value={`${num(s.supplyMult * 100, 1)}%`} hint="of the base lot price" />
      <Stat label="Lot size" value={`${num(s.lotMult * 100)}%`} hint="of the base lot" />
      <Stat label="Credits" value={cr(m.res.credits)} />
    </div>
    <ol class="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3" aria-label="Suppliers">
      {#each s.suppliers as supplier (supplier.n)}
        <li class="flex min-w-0 flex-col gap-2 rounded-md border p-2" data-testid={`supplier-node-${supplier.n}`}>
          <div class="flex items-center justify-between gap-1">
            <span class="text-xs font-medium tracking-wider uppercase">Supplier {supplier.n}</span>
            {#if supplier.isOwned}<Badge variant="secondary">Acquired</Badge>{/if}
          </div>
          <Button
            size="sm"
            data-testid={`supplier-${supplier.n}`}
            disabled={supplier.isOwned || !isOpen || m.res.credits < supplier.cost}
            onclick={() => act({ kind: "acquireSupplier", index: supplier.n - 1 }, "credits")}
          >
            {supplier.isOwned ? "Acquired" : `Acquire · ${cr(supplier.cost)}`}
          </Button>
        </li>
      {/each}
    </ol>
    <p class="text-xs text-muted-foreground">
      Each supplier lowers the strip price by 8 percent and enlarges every lot by half.
    </p>
  {/if}
</PanelCard>
