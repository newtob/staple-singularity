<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    id,
    title,
    children,
    aside,
  }: { id: string; title: string; children: Snippet; aside?: Snippet } = $props();
</script>

<section class="panel-card flex min-w-0 flex-col gap-3 p-3 md:p-4" data-testid={`panel-${id}`} aria-labelledby={`panel-title-${id}`}>
  <header class="flex items-center justify-between gap-2">
    <h2 class="card-t" id={`panel-title-${id}`}>{title}</h2>
    {#if aside}{@render aside()}{/if}
  </header>
  {@render children()}
</section>
