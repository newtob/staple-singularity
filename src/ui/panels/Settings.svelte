<script lang="ts">
  import * as AlertDialog from "$lib/components/ui/alert-dialog";
  import { Button } from "$lib/components/ui/button";
  import { Label } from "$lib/components/ui/label";
  import * as Sheet from "$lib/components/ui/sheet";
  import { Switch } from "$lib/components/ui/switch";
  import { Textarea } from "$lib/components/ui/textarea";
  import * as ToggleGroup from "$lib/components/ui/toggle-group";
  import { game } from "$lib/game.svelte";
  import { previewGlitch } from "$lib/glitch";
  import { notify } from "$lib/shell/notify";
  import { ui } from "$lib/shell/ui-state.svelte";

  let exported = $state("");
  let importText = $state("");
  let isResetOpen = $state(false);
  let isWipeOpen = $state(false);
  let fileInput = $state<HTMLInputElement | null>(null);

  function preview(): void {
    if (!previewGlitch()) {
      notify("advisory", "Motion is reduced, so the glitch effect is shown as this notice instead.");
    }
  }

  function doExport(): void {
    exported = game.exportSave();
  }

  async function copyExport(): Promise<void> {
    try {
      await navigator.clipboard.writeText(exported);
      notify("nominal", "Export copied.");
    } catch {
      notify("caution", "Copying is unavailable. Select the text and copy it manually.");
    }
  }

  function doImport(): void {
    const result = game.importSave(importText);
    if (result.ok) {
      importText = "";
      ui.settingsOpen = false;
    }
  }

  async function onFile(event: Event): Promise<void> {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    const file = input.files?.[0];
    if (file !== undefined) {
      importText = await file.text();
    }
    input.value = "";
  }
</script>

<Sheet.Root bind:open={ui.settingsOpen}>
  <Sheet.Content side="right" class="w-full overflow-auto sm:max-w-md" data-testid="settings-sheet">
    <Sheet.Header>
      <Sheet.Title>Settings</Sheet.Title>
      <Sheet.Description>Display, saves and resets.</Sheet.Description>
    </Sheet.Header>

    <div class="flex flex-col gap-5 px-4 pb-6 text-xs">
      <div class="flex items-center justify-between gap-3">
        <Label for="reduce-motion">Reduce motion</Label>
        <Switch
          id="reduce-motion"
          data-testid="reduce-motion"
          checked={game.settings.reduceMotion}
          onCheckedChange={(v) => game.setReduceMotion(v)}
        />
      </div>

      <div class="flex items-center justify-between gap-3">
        <span>Preview effect</span>
        <Button variant="outline" data-testid="preview-effect" onclick={preview}>Preview effect</Button>
      </div>

      <div class="flex items-center justify-between gap-3">
        <span id="number-format-label">Number format</span>
        <ToggleGroup.Root
          type="single"
          variant="outline"
          aria-labelledby="number-format-label"
          value={game.settings.numberFormat}
          onValueChange={(v) => {
            if (v === "short" || v === "long") {
              game.setNumberFormat(v);
            }
          }}
        >
          <ToggleGroup.Item value="short">Short</ToggleGroup.Item>
          <ToggleGroup.Item value="long">Long</ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>

      <div class="flex flex-col gap-2">
        <span class="card-t">Export</span>
        <Button variant="outline" data-testid="export" onclick={doExport}>Export save</Button>
        {#if exported !== ""}
          <Textarea readonly value={exported} aria-label="Exported save" class="font-mono" rows={4} />
          <Button variant="secondary" onclick={copyExport}>Copy</Button>
        {/if}
      </div>

      <div class="flex flex-col gap-2">
        <span class="card-t">Import</span>
        <Textarea
          data-testid="import-text"
          aria-label="Save to import"
          placeholder="Paste a save starting with SS1:"
          class="font-mono"
          rows={4}
          bind:value={importText}
        />
        <input
          bind:this={fileInput}
          type="file"
          accept=".txt,text/plain"
          class="sr-only"
          aria-label="Choose a save file"
          onchange={onFile}
        />
        <div class="flex gap-2">
          <Button variant="outline" onclick={() => fileInput?.click()}>Choose file</Button>
          <Button data-testid="import-submit" disabled={importText.trim() === ""} onclick={doImport}>Import</Button>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <span class="card-t">Danger zone</span>
        <AlertDialog.Root bind:open={isResetOpen}>
          <AlertDialog.Trigger data-testid="reset-run">
            {#snippet child({ props })}
              <Button {...props} variant="outline">Reset run</Button>
            {/snippet}
          </AlertDialog.Trigger>
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>Reset this run?</AlertDialog.Title>
              <AlertDialog.Description>
                Your current run is discarded. Prestige progress is kept.
              </AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
              <AlertDialog.Action data-testid="reset-run-confirm" onclick={() => {
                game.resetRun();
                isResetOpen = false;
              }}>
                Reset run
              </AlertDialog.Action>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog.Root>

        <AlertDialog.Root bind:open={isWipeOpen}>
          <AlertDialog.Trigger data-testid="wipe-all">
            {#snippet child({ props })}
              <Button {...props} variant="destructive">Wipe everything</Button>
            {/snippet}
          </AlertDialog.Trigger>
          <AlertDialog.Content>
            <AlertDialog.Header>
              <AlertDialog.Title>Wipe everything?</AlertDialog.Title>
              <AlertDialog.Description>
                This deletes your save and all prestige progress. It cannot be undone.
              </AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
              <AlertDialog.Action data-testid="wipe-all-confirm" onclick={() => {
                game.wipeAll();
                isWipeOpen = false;
              }}>
                Wipe everything
              </AlertDialog.Action>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog.Root>
      </div>
    </div>
  </Sheet.Content>
</Sheet.Root>
