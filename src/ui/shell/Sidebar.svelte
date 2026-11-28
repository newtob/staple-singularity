<script lang="ts">
  import RiLockLine from "remixicon-svelte/icons/lock-line";
  import { game } from "$lib/game.svelte";
  import { isUnlocked, PANELS } from "./panels";
</script>

<nav class="hidden flex-col gap-1 border-r bg-sidebar p-2 md:flex" aria-label="Panels">
  {#each PANELS as panel (panel.id)}
    {@const unlocked = isUnlocked(panel, game.view.stage)}
    {@const Icon = panel.icon}
    {@const isCurrent = unlocked && game.activePanel === panel.id}
    <button
      type="button"
      data-testid={`sidebar-${panel.id}`}
      aria-disabled={unlocked ? undefined : "true"}
      aria-current={isCurrent ? "page" : undefined}
      class="flex h-9 items-center gap-2 rounded-md px-2 text-left text-xs font-medium tracking-wider uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring {isCurrent
        ? 'bg-accent text-accent-foreground'
        : 'text-muted-foreground'} {unlocked ? 'hover:bg-accent' : 'cursor-not-allowed opacity-50'}"
      onclick={() => {
        if (unlocked) {
          game.setActivePanel(panel.id);
        }
      }}
    >
      <Icon class="size-4 shrink-0" />
      <span class="flex-1 truncate">{panel.label}</span>
      {#if !unlocked}<RiLockLine class="size-3.5" aria-label="Locked" />{/if}
    </button>
  {/each}
</nav>
