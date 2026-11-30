<script lang="ts">
  import { label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import Meter from "./parts/Meter.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";

  const c = $derived(game.model.compute);
</script>

<PanelCard id="compute" title="Compute">
  <Meter
    testid="cycles-meter"
    label={label("cycles")}
    value={c.cycles}
    max={c.cap}
    text={`${num(c.cycles)} / ${num(c.cap)}`}
  />
  <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <Stat label="Rate" value={`${num(c.rate, 1)}/s`} hint={label("cycles")} />
    <Stat label={label("cores")} value={num(c.cores)} testid="cores" raw={c.cores} />
    <Stat label={label("cache")} value={num(c.cache)} testid="cache" raw={c.cache} />
    <Stat label={label("insight")} value={num(c.insight)} testid="insight" raw={c.insight} />
  </div>
  <p class="text-xs text-muted-foreground">
    {label("cores")} raise the cycle rate. {label("cache")} raise the cycle cap. Both are granted by the Board.
  </p>
</PanelCard>
