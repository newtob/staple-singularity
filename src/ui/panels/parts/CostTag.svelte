<script lang="ts">
  import { cr, num, shortLabel } from "$lib/format/use-format.svelte";
  import type { CostPart } from "$lib/view-model";

  let { parts }: { parts: readonly CostPart[] } = $props();
</script>

<span class="inline-flex flex-wrap gap-x-2 text-[0.6875rem] tabular-nums">
  {#each parts as part (part.key)}
    <span class={part.have < part.amount ? "text-muted-foreground" : ""}>
      {part.key === "credits" ? cr(part.amount) : num(part.amount)}
      {shortLabel(part.key)}
    </span>
  {/each}
</span>
