<script lang="ts">
  import { tick } from "svelte";
  import { game } from "$lib/game.svelte";

  let scroller = $state<HTMLElement | null>(null);
  const lines = $derived(game.view.log);

  // Follow the newest line.
  $effect(() => {
    void lines.length;
    void tick().then(() => {
      if (scroller !== null) {
        scroller.scrollTop = scroller.scrollHeight;
      }
    });
  });
</script>

<section class="panel-card flex min-h-0 flex-col gap-2 p-3">
  <h2 class="card-t">Log</h2>
  <ol
    bind:this={scroller}
    data-testid="log"
    role="log"
    aria-live="polite"
    aria-label="Event log"
    class="flex max-h-36 min-h-16 flex-col gap-1 overflow-auto text-xs leading-relaxed"
  >
    {#each lines as line, i (line.id)}
      <li class="border-b border-dashed pb-1 last:border-0 {i === lines.length - 1 ? '' : 'text-muted-foreground'}">
        {line.text}
      </li>
    {/each}
  </ol>
</section>
