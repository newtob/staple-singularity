<script lang="ts">
  import type { CosmosView } from "$lib/engine-adapter";
  import { num } from "$lib/format/use-format.svelte";
  import { drawCosmos, hitRegion } from "./cosmos-renderer";
  import { fitCanvas, readPalette } from "./palette";

  let { view, onbind }: { view: CosmosView; onbind: (region: number) => void } = $props();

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
    drawCosmos(ctx, w, h, snapshot, readPalette(el));
  });

  function onClick(event: MouseEvent): void {
    const el = canvas;
    if (el === null) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const region = hitRegion(view, rect.width, rect.height, event.clientX - rect.left, event.clientY - rect.top);
    if (region !== undefined) {
      const target = view.regions.find((r) => r.id === region);
      if (target?.isBindable === true) {
        onbind(region);
      }
    }
  }

  const summary = $derived(`Cosmic graph: ${view.boundCount} of ${view.total} regions bound.`);
</script>

<!-- Pointer convenience only: every action here is also a real button in the list beside the graph. -->
<div class="aspect-[4/3] w-full" role="img" aria-label={summary}>
  <canvas bind:this={canvas} class="size-full rounded-sm border bg-background/60" aria-hidden="true" onclick={onClick}
  ></canvas>
</div>

<table class="sr-only" data-testid="region-table">
  <caption>Cosmic regions</caption>
  <thead>
    <tr>
      <th scope="col">Region</th><th scope="col">Status</th><th scope="col">Coherence to bind</th><th scope="col">Staples to bind</th>
    </tr>
  </thead>
  <tbody>
    {#each view.regions as region (region.id)}
      <tr data-testid={`region-row-${region.id}`}>
        <th scope="row">{region.id}</th>
        <td>{region.isBound ? "Bound" : region.isBindable ? "Ready to bind" : "Out of reach"}</td>
        <td>{region.cost === undefined ? "Not applicable" : num(region.cost.coherence, 1)}</td>
        <td>{region.cost === undefined ? "Not applicable" : num(region.cost.staples)}</td>
      </tr>
    {/each}
  </tbody>
</table>
