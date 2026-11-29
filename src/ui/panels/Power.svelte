<script lang="ts">
  import { CELL_CAPACITY } from "$lib/engine-adapter";
  import { label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import Meter from "./parts/Meter.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Sparkline from "./parts/Sparkline.svelte";
  import Stat from "./parts/Stat.svelte";

  const m = $derived(game.model);
  const p = $derived(m.belt.power);
  const cells = $derived(m.belt.counts.cell);
</script>

<PanelCard id="power" title="Power">
  <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <Stat label="Supply" value={`${num(p.supply, 1)} MW`} testid="power-supply" raw={p.supply} />
    <Stat label="Demand" value={`${num(p.demand, 1)} MW`} testid="power-demand" raw={p.demand} />
    <Stat label="Throttle" value={`${num(p.throttle * 100)}%`} hint={p.throttle < 1 ? "Consumers are limited" : "Unrestricted"} />
    <Stat label={label("stored")} value={num(p.stored)} />
  </div>

  <Sparkline
    title="Power supply and demand, recent history"
    lines={[
      { name: "Supply", values: m.history.supply, tone: "primary" },
      { name: "Demand", values: m.history.demand, tone: "accent" },
    ]}
    format={(v) => `${num(v, 1)} MW`}
  />
  <p class="flex gap-3 text-[0.6875rem] text-muted-foreground">
    <span><span class="font-medium text-primary">&mdash;</span> Supply</span>
    <span><span class="font-medium text-foreground">&mdash;</span> Demand</span>
  </p>

  <Meter
    testid="cell-bar"
    label="Cells"
    value={p.stored}
    max={Math.max(1, p.capacity)}
    text={`${num(p.stored)} / ${num(p.capacity)} MW·s`}
  />
  <p class="text-xs text-muted-foreground">
    {cells} cell{cells === 1 ? "" : "s"} installed, each holding {CELL_CAPACITY} MW·s. A surplus charges them and a
    deficit drains them.
  </p>
</PanelCard>
