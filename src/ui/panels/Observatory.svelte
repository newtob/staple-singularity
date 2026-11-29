<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { clock, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import FoldPerks from "./FoldPerks.svelte";
  import Stat from "./parts/Stat.svelte";

  const STAGES = [
    { id: "desk", name: "Dawn" },
    { id: "station", name: "Cognition" },
    { id: "belt", name: "Deep Space" },
    { id: "beyond", name: "Beyond the Infinite" },
  ] as const;

  const o = $derived(game.model.observatory);
</script>

<section class="flex min-w-0 flex-col gap-3" data-testid="observatory" aria-labelledby="observatory-title">
  <div class="panel-card flex flex-col gap-3 p-3 md:p-4">
    <h2 class="card-t" id="observatory-title">Observatory</h2>
    <p class="text-xs text-muted-foreground">Everything is fastened. There is nothing left to do, and that is acceptable.</p>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label="Total time" value={clock(o.totalSeconds)} />
      <Stat label={label("staplesTotal")} value={num(o.staplesTotal)} />
      <Stat label="Runs completed" value={num(o.runs)} />
      <Stat label="Folds if looped" value={num(o.foldAward)} />
    </div>
    <Button class="self-start" data-testid="begin-again" onclick={() => act({ kind: "beginAgain" })}>Begin again</Button>
  </div>

  <div class="panel-card flex flex-col gap-2 p-3 md:p-4">
    <h3 class="card-t">Stage times</h3>
    <ul class="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
      {#each STAGES as stage (stage.id)}
        {@const seconds = o.stageSeconds[stage.id]}
        <li>
          <Stat label={stage.name} value={seconds === undefined ? "—" : clock(seconds)} />
        </li>
      {/each}
    </ul>
  </div>

  <div class="panel-card p-3 md:p-4"><FoldPerks /></div>
</section>
