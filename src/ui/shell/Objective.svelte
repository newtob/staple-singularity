<script lang="ts">
  import RiCheckLine from "remixicon-svelte/icons/check-line";
  import { Progress } from "$lib/components/ui/progress";
  import { game } from "$lib/game.svelte";

  const objective = $derived(game.model.objective);
</script>

{#if objective !== undefined}
  <section class="panel-card flex shrink-0 flex-col gap-2 p-3" data-testid="objective" aria-label="Objective">
    <h2 class="card-t">{objective.title}</h2>
    <ul class="flex flex-col gap-1.5 text-xs">
      {#each objective.steps as step, i (i)}
        <li class="flex flex-col gap-1" data-testid={`objective-step-${i}`} data-done={step.done ? "true" : "false"}>
          <div class="flex items-center gap-2">
            {#if step.done}<RiCheckLine class="size-3.5 shrink-0" aria-label="Done" />{/if}
            <span class="flex-1 {step.done ? 'text-muted-foreground line-through' : ''}">{step.label}</span>
            <span class="text-muted-foreground tabular-nums">{Math.floor(step.current)} / {step.target}</span>
          </div>
          {#if !step.done}
            <Progress
              value={step.target > 0 ? (step.current / step.target) * 100 : 0}
              max={100}
              aria-label={step.label}
              class="h-1"
            />
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}
