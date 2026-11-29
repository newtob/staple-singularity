<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { Slider } from "$lib/components/ui/slider";
  import * as ToggleGroup from "$lib/components/ui/toggle-group";
  import { clock, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import PanelCard from "./parts/PanelCard.svelte";
  import Sparkline from "./parts/Sparkline.svelte";

  const BUCKET_NAMES: readonly string[] = ["Lowest", "Low", "High", "Highest"];

  const m = $derived(game.model);
  const f = $derived(m.forecast);
  const maxCommit = $derived(Math.max(f.minCommit, Math.floor(m.res.cycles)));
  const canCommit = $derived(f.isOpen && f.pick === undefined && m.res.cycles >= f.minCommit);

  let bucket = $state("");
  let cycles = $state(100);
  const commit = $derived(Math.min(Math.max(cycles, f.minCommit), maxCommit));

  // A new round clears the player's selection.
  let lastRound = $state(0);
  $effect(() => {
    if (f.round !== lastRound) {
      lastRound = f.round;
      bucket = "";
    }
  });

  function submit(): void {
    const index = Number.parseInt(bucket, 10);
    if (Number.isInteger(index)) {
      act({ kind: "commitForecast", bucket: index, cycles: commit }, "cycles");
    }
  }
</script>

<PanelCard id="forecast" title="Forecast">
  {#snippet aside()}
    <span class="text-xs text-muted-foreground tabular-nums" data-testid="forecast-timer">
      {#if f.isOpen}Round open · {clock(f.secondsLeft)}{:else}Next round in {clock(f.secondsToNext)}{/if}
    </span>
  {/snippet}

  <Sparkline
    title="Demand index, last 12 values, with quartile cut points"
    lines={[{ name: "Demand index", values: f.series, tone: "primary" }]}
    guides={f.cuts.map((value) => ({ value }))}
    format={(v) => num(v, 2)}
  />

  <fieldset class="flex flex-col gap-2 border-0 p-0" disabled={!canCommit}>
    <legend class="mb-1 text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
      Where will the next value fall?
    </legend>
    <ToggleGroup.Root type="single" variant="outline" bind:value={bucket} class="grid w-full grid-cols-4" disabled={!canCommit}>
      {#each BUCKET_NAMES as name, i (name)}
        <ToggleGroup.Item value={String(i)} data-testid={`forecast-bucket-${i}`} aria-label={`${name} quartile`}>
          {name}
        </ToggleGroup.Item>
      {/each}
    </ToggleGroup.Root>

    <div class="flex flex-col gap-1">
      <div class="flex items-baseline justify-between text-xs">
        <span class="tracking-wider text-muted-foreground uppercase">Commit {label("cycles")}</span>
        <span class="tabular-nums" data-testid="forecast-cycles">{num(commit)}</span>
      </div>
      <Slider
        type="single"
        min={f.minCommit}
        max={maxCommit}
        step={1}
        bind:value={cycles}
        disabled={!canCommit || maxCommit <= f.minCommit}
        aria-label="Cycles to commit"
      />
    </div>

    <Button data-testid="forecast-commit" class="self-start" disabled={!canCommit || bucket === ""} onclick={submit}>
      Commit
    </Button>
  </fieldset>

  {#if f.pick !== undefined}
    <p class="text-xs" data-testid="forecast-pick">
      Committed {num(f.pick.cycles)} {label("cycles")} to the {BUCKET_NAMES[f.pick.bucket] ?? ""} quartile.
      {f.isAuto ? "The auto-forecaster chose this one." : ""}
    </p>
  {:else if !f.isOpen}
    <p class="text-xs text-muted-foreground">
      A round opens every minute and stays open for thirty seconds. A correct call pays Insight; a missed one returns a
      quarter of the Cycles.
    </p>
  {:else if m.res.cycles < f.minCommit}
    <p class="text-xs text-muted-foreground">At least {num(f.minCommit)} {label("cycles")} are needed to take part.</p>
  {/if}
  {#if f.isAuto}
    <p class="text-xs text-muted-foreground">
      The auto-forecaster commits {num(f.autoCommit)} {label("cycles")} each round when no choice has been made.
    </p>
  {/if}
</PanelCard>
