<script lang="ts">
  import type { BeltView } from "$lib/engine-adapter";
  import { num } from "$lib/format/use-format.svelte";
  import { drawBelt } from "./belt-renderer";
  import { fitCanvas, readPalette } from "./palette";

  let { view }: { view: BeltView } = $props();

  let canvas = $state<HTMLCanvasElement | null>(null);
  let size = $state(0);

  $effect(() => {
    if (canvas === null) {
      return;
    }
    const observer = new ResizeObserver(() => {
      size += 1;
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  });

  $effect(() => {
    void size;
    const el = canvas;
    const snapshot = view;
    const ctx = el?.getContext("2d");
    if (el === null || ctx === null || ctx === undefined) {
      return;
    }
    const { w, h } = fitCanvas(el);
    drawBelt(ctx, w, h, snapshot, readPalette(el));
  });

  const summary = $derived(`Belt ring: ${view.surveyedCount} of ${view.sectors.length} sectors surveyed.`);
</script>

<div class="mx-auto aspect-square w-full max-w-72" role="img" aria-label={summary}>
  <canvas bind:this={canvas} class="size-full" aria-hidden="true"></canvas>
</div>

<table class="sr-only" data-testid="sector-table">
  <caption>Belt sectors</caption>
  <thead>
    <tr><th scope="col">Sector</th><th scope="col">Status</th><th scope="col">Reserve (tonnes)</th></tr>
  </thead>
  <tbody>
    {#each view.sectors as sector (sector.id)}
      <tr>
        <th scope="row">{sector.id + 1}</th>
        <td>{sector.isSurveyed ? "Surveyed" : "Unsurveyed"}</td>
        <td>{sector.oreReserve === undefined ? "Unknown" : num(sector.oreReserve)}</td>
      </tr>
    {/each}
  </tbody>
</table>
