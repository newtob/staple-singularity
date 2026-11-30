<script lang="ts">
  import { tick } from "svelte";
  import { game } from "$lib/game.svelte";

  let scroller = $state<HTMLElement | null>(null);
  const lines = $derived(game.view.log);

  // Follow the newest line.
  $effect(() => {
    // The view keeps a fixed number of lines, so the length stops changing; follow the newest line's id instead.
    void lines.at(-1)?.id;
    void tick().then(() => {
      if (scroller !== null) {
        scroller.scrollTop = scroller.scrollHeight;
      }
    });
  });
</script>

<section class="panel-card mt-auto flex shrink-0 flex-col gap-2 p-3" data-testid="log-card">
  <h2 class="card-t">Log</h2>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex: a scrollable region must be keyboard-focusable (axe) -->
  <div
    bind:this={scroller}
    data-testid="log"
    role="log"
    aria-live="polite"
    aria-label="Event log"
    tabindex="0"
    class="max-h-36 min-h-16 overflow-auto text-xs leading-relaxed"
  >
  <ol class="flex flex-col gap-1">
    {#each lines as line, i (line.id)}
      {#if line.marker !== undefined}
        <li class="flex items-center gap-2 pt-1 text-[0.625rem] tracking-wider uppercase" data-testid="log-marker">
          <span class="h-px flex-1 bg-border" aria-hidden="true"></span>
          <span>{line.marker}</span>
          <span class="h-px flex-1 bg-border" aria-hidden="true"></span>
        </li>
      {/if}
      <li class="border-b border-dashed pb-1 last:border-0 {i === lines.length - 1 ? '' : 'text-muted-foreground'}">
        {#if line.speaker === "agent"}<span class="font-semibold">TINE ›</span>{" "}{/if}{line.text}
      </li>
    {/each}
  </ol>
  </div>
</section>
