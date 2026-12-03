<script lang="ts">
  import RiDownloadLine from "remixicon-svelte/icons/download-line";
  import RiInformationLine from "remixicon-svelte/icons/information-line";
  import RiMenuLine from "remixicon-svelte/icons/menu-line";
  import RiSaveLine from "remixicon-svelte/icons/save-line";
  import RiSettings3Line from "remixicon-svelte/icons/settings-3-line";
  import RiUploadLine from "remixicon-svelte/icons/upload-line";
  import { BRAND } from "$lib/about";
  import { Button } from "$lib/components/ui/button";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { compact } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import Eye from "./Eye.svelte";
  import { notify } from "./notify";
  import { ui } from "./ui-state.svelte";

  const pad = (n: number): string => String(n).padStart(2, "0");

  const clock = $derived.by(() => {
    if (game.view.stage === 4) {
      return "T+ ———";
    }
    const total = Math.floor(game.view.t);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `MISSION T+ ${pad(h)}:${pad(m)}:${pad(s)} · ALL SYSTEMS NOMINAL`;
  });

  function save(): void {
    if (game.saveNow()) {
      notify("nominal", "Game saved.");
    }
  }
</script>

<header class="gtop flex flex-wrap items-center justify-between gap-2 border-b bg-sidebar px-3 py-2 md:px-4">
  <div class="brand flex min-w-0 items-center gap-3">
    <Eye />
    <div class="min-w-0">
      <b class="bn truncate">{BRAND}</b>
      <span class="block text-[0.6875rem] text-muted-foreground">Stage {game.view.stage} / 4</span>
    </div>
  </div>
  <div class="banner order-3 w-full md:order-none md:w-auto" data-testid="mission-clock">{clock}</div>
  <div class="order-2 ml-auto flex gap-3 text-sm font-medium tabular-nums md:order-none md:ml-0">
    <span data-testid="topbar-credits" data-value={game.model.res.credits}>{compact(game.model.res.credits)} Cr</span>
    <span data-testid="topbar-steel" data-value={game.model.res.strip}>{compact(game.model.res.strip)} STEEL</span>
    <span data-testid="topbar-staples" data-value={game.model.res.staples}>
      {compact(game.model.res.staples)} STAPLES
    </span>
  </div>
  <DropdownMenu.Root>
    <DropdownMenu.Trigger data-testid="menu">
      {#snippet child({ props })}
        <Button {...props} variant="outline" size="icon" aria-label="Menu"><RiMenuLine /></Button>
      {/snippet}
    </DropdownMenu.Trigger>
    <DropdownMenu.Content align="end" class="min-w-44">
      <DropdownMenu.Item data-testid="menu-save" onSelect={save}><RiSaveLine /> Save</DropdownMenu.Item>
      <DropdownMenu.Item data-testid="menu-export" onSelect={() => (ui.settingsOpen = true)}>
        <RiDownloadLine /> Export
      </DropdownMenu.Item>
      <DropdownMenu.Item data-testid="menu-import" onSelect={() => (ui.settingsOpen = true)}>
        <RiUploadLine /> Import
      </DropdownMenu.Item>
      <DropdownMenu.Item data-testid="settings-open" onSelect={() => (ui.settingsOpen = true)}>
        <RiSettings3Line /> Settings
      </DropdownMenu.Item>
      <DropdownMenu.Item data-testid="about-open" onSelect={() => (ui.aboutOpen = true)}>
        <RiInformationLine /> About
      </DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Root>
</header>
