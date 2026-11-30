<script lang="ts">
  import { onMount } from "svelte";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { Toaster } from "$lib/components/ui/sonner";
  import { game } from "$lib/game.svelte";
  import { glitch, glitchStageChanged, type Stage } from "$lib/glitch";
  import LastFastening from "$lib/panels/LastFastening.svelte";
  import Log from "$lib/panels/Log.svelte";
  import Observatory from "$lib/panels/Observatory.svelte";
  import Settings from "$lib/panels/Settings.svelte";
  import StageUnlock from "$lib/panels/StageUnlock.svelte";
  import AboutDialog from "$lib/shell/AboutDialog.svelte";
  import Backdrop from "$lib/shell/Backdrop.svelte";
  import BottomNav from "$lib/shell/BottomNav.svelte";
  import Header from "$lib/shell/Header.svelte";
  import { notify } from "$lib/shell/notify";
  import Objective from "$lib/shell/Objective.svelte";
  import PanelView from "$lib/shell/PanelView.svelte";
  import { isUnlocked, PANELS } from "$lib/shell/panels";
  import Sidebar from "$lib/shell/Sidebar.svelte";

  const stage = $derived<Stage>(game.view.stage);

  /** A locked panel (for example after importing an earlier save) falls back to the Desk. */
  const panelId = $derived.by(() => {
    const def = PANELS.find((p) => p.id === game.activePanel);
    return def !== undefined && isUnlocked(def, stage) ? def.id : "desk";
  });

  onMount(() => game.start());

  $effect(() => {
    glitchStageChanged(stage);
  });

  function onGlitch(s: Stage): void {
    // Stage 4 never explains.
    if (s === 2 || s === 3) {
      if (game.dispatch({ kind: "noteGlitch" }).ok) {
        const line = game.view.log.at(-1);
        if (line !== undefined) {
          notify("advisory", line.text);
        }
      }
    }
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.code !== "Space" || event.repeat || event.defaultPrevented) {
      return;
    }
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.closest("input, textarea, select, button, a, [contenteditable], [role='dialog']") !== null)
    ) {
      return;
    }
    event.preventDefault();
    game.dispatch({ kind: "press" });
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div
  class="game"
  data-testid="app-root"
  data-stage={stage}
  {@attach glitch(() => game.view.stage, { onGlitch, isActive: () => game.status === "ready" })}
>
  <Backdrop />
  <div class="gc">
    <Header />
    <Sidebar />
    <main class="gmain flex flex-col gap-3 p-3 md:p-4">
      {#if game.status === "catching-up"}
        <div class="panel-card flex flex-col gap-2 p-4" role="status" data-testid="recalibrating">
          <h2 class="card-t">Recalibrating…</h2>
          <Skeleton class="h-3 w-full" />
          <Skeleton class="h-3 w-2/3" />
        </div>
      {:else}
        <Objective />
        {#if game.view.phase === "epilogue"}
          <Observatory />
        {:else}
          <PanelView id={panelId} />
        {/if}
      {/if}
      <Log />
    </main>
    <BottomNav />
  </div>
</div>

<StageUnlock />
<LastFastening />
<Settings />
<AboutDialog />
<Toaster position="bottom-right" duration={5500} theme={stage === 2 || stage === 3 ? "dark" : "light"} />
