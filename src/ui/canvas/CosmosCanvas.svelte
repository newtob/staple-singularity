<script lang="ts">
  import type { CosmosView } from "$lib/engine-adapter";
  import { compact, label, num } from "$lib/format/use-format.svelte";
  import { drawCosmos, hitRegion } from "./cosmos-renderer";
  import { fitCanvas, readPalette } from "./palette";

  let { view, staples, onbind }: { view: CosmosView; staples: number; onbind: (region: number) => void } = $props();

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

  let tip = $state<{ x: number; y: number; text: string } | undefined>(undefined);

  function onMove(event: MouseEvent): void {
    const el = canvas;
    if (el === null) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const id = hitRegion(view, rect.width, rect.height, x, y);
    const region = id === undefined ? undefined : view.regions.find((r) => r.id === id);
    if (region === undefined) {
      tip = undefined;
      return;
    }
    const text =
      region.cost === undefined ? "Bound" : `${compact(region.cost.staples, 3)} ${label("staples")}`;
    tip = { x, y, text };
  }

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

<!-- Pointer convenience only: every action here is also a real button in the visually hidden table below. -->
<div class="relative mx-auto aspect-[4/3] max-h-[70vh] w-full max-w-[calc(70vh*4/3)]" role="img" aria-label={summary}>
  <canvas
    bind:this={canvas}
    class="size-full rounded-sm border bg-background/60"
    aria-hidden="true"
    onclick={onClick}
    onmousemove={onMove}
    onmouseleave={() => (tip = undefined)}
  ></canvas>
  {#if tip !== undefined}
    <div
      class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-sm border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground tabular-nums shadow-md"
      style:left="{tip.x}px"
      style:top="{Math.max(24, tip.y - 12)}px"
      data-testid="region-tip"
    >
      {tip.text}
    </div>
  {/if}
</div>

<table class="sr-only" data-testid="region-table">
  <caption>Cosmic regions</caption>
  <thead>
    <tr>
      <th scope="col">Region</th><th scope="col">Status</th><th scope="col">Coherence to bind</th><th scope="col">Staples to bind</th><th scope="col">Action</th>
    </tr>
  </thead>
  <tbody>
    {#each view.regions as region (region.id)}
      <tr data-testid={`region-row-${region.id}`}>
        <th scope="row">{region.id}</th>
        <td>{region.isBound ? "Bound" : region.isBindable ? "Ready to bind" : "Out of reach"}</td>
        <td>{region.cost === undefined ? "Not applicable" : num(region.cost.coherence, 1)}</td>
        <td>{region.cost === undefined ? "Not applicable" : num(region.cost.staples)}</td>
        <td>
          {#if region.isBindable}
            <button
              type="button"
              data-testid={`bind-${region.id}`}
              disabled={region.cost === undefined || view.coherence < region.cost.coherence || staples < region.cost.staples}
              onclick={() => onbind(region.id)}>Bind region {region.id}</button
            >
          {/if}
        </td>
      </tr>
    {/each}
  </tbody>
</table>
