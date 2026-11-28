<script lang="ts">
  import RiLockLine from "remixicon-svelte/icons/lock-line";
  import RiMore2Line from "remixicon-svelte/icons/more-2-line";
  import * as Drawer from "$lib/components/ui/drawer";
  import { game } from "$lib/game.svelte";
  import PanelView from "./PanelView.svelte";
  import { BOTTOM_NAV_IDS, isUnlocked, PANELS, type PanelId } from "./panels";
  import { ui } from "./ui-state.svelte";

  const bottom = PANELS.filter((p) => BOTTOM_NAV_IDS.includes(p.id));
  const more = PANELS.filter((p) => !BOTTOM_NAV_IDS.includes(p.id));

  function select(id: PanelId): void {
    game.setActivePanel(id);
    ui.systemsOpen = false;
  }
</script>

<nav class="flex border-t bg-sidebar md:hidden" aria-label="Panels" data-testid="bottom-nav">
  {#each bottom as panel (panel.id)}
    {@const unlocked = isUnlocked(panel, game.view.stage)}
    {@const Icon = panel.icon}
    {@const isCurrent = unlocked && game.activePanel === panel.id && panel.id !== "research"}
    <button
      type="button"
      data-testid={`bottom-nav-${panel.id}`}
      aria-disabled={unlocked ? undefined : "true"}
      aria-current={isCurrent ? "page" : undefined}
      class="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[0.625rem] tracking-wider uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring {unlocked
        ? isCurrent
          ? 'text-accent-foreground'
          : 'text-muted-foreground'
        : 'opacity-50'}"
      onclick={() => {
        if (!unlocked) {
          return;
        }
        if (panel.id === "research") {
          ui.researchOpen = true;
        } else {
          game.setActivePanel(panel.id);
        }
      }}
    >
      {#if unlocked}<Icon class="size-5" />{:else}<RiLockLine class="size-5" aria-label="Locked" />{/if}
      <span class="truncate">{panel.label}</span>
    </button>
  {/each}
  <button
    type="button"
    data-testid="bottom-nav-more"
    class="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[0.625rem] tracking-wider text-muted-foreground uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
    onclick={() => (ui.systemsOpen = true)}
  >
    <RiMore2Line class="size-5" /><span>More</span>
  </button>
</nav>

<Drawer.Root bind:open={ui.researchOpen}>
  <Drawer.Content data-testid="research-drawer">
    <Drawer.Header>
      <Drawer.Title>Research and Upgrades</Drawer.Title>
      <Drawer.Description class="sr-only">Research and upgrade options</Drawer.Description>
    </Drawer.Header>
    <div class="max-h-[60dvh] overflow-auto px-4 pb-6"><PanelView id="research" /></div>
  </Drawer.Content>
</Drawer.Root>

<Drawer.Root bind:open={ui.systemsOpen}>
  <Drawer.Content data-testid="systems-drawer">
    <Drawer.Header>
      <Drawer.Title>Panels</Drawer.Title>
      <Drawer.Description class="sr-only">Choose a panel</Drawer.Description>
    </Drawer.Header>
    <ul class="grid gap-1 px-4 pb-6">
      {#each more as panel (panel.id)}
        {@const unlocked = isUnlocked(panel, game.view.stage)}
        <li>
          <button
            type="button"
            aria-disabled={unlocked ? undefined : "true"}
            class="flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-xs tracking-wider uppercase {unlocked
              ? 'hover:bg-accent'
              : 'cursor-not-allowed opacity-50'}"
            onclick={() => unlocked && select(panel.id)}
          >
            <span class="flex-1">{panel.label}</span>
            {#if !unlocked}<RiLockLine class="size-4" aria-label="Locked" />{/if}
          </button>
        </li>
      {/each}
    </ul>
  </Drawer.Content>
</Drawer.Root>
