<script lang="ts">
  import RiAddLine from "remixicon-svelte/icons/add-line";
  import RiSubtractLine from "remixicon-svelte/icons/subtract-line";
  import { Button } from "$lib/components/ui/button";
  import * as InputGroup from "$lib/components/ui/input-group";
  import { Kbd } from "$lib/components/ui/kbd";
  import * as Popover from "$lib/components/ui/popover";
  import { cr, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import FoldPerks from "./FoldPerks.svelte";
  import MarketClosed from "./parts/MarketClosed.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";

  const PRESETS: readonly number[] = [0.04, 0.06, 0.08, 0.1, 0.12, 0.16];
  const STEP = 0.01;

  const m = $derived(game.model);
  const res = $derived(m.res);
  const isOpen = $derived(m.market.isOpen);
  const hasFolds = $derived(m.prestige.runs > 0 || m.prestige.folds > 0);

  let draft = $state("");
  let isEditing = $state(false);
  const shown = $derived(isEditing ? draft : m.market.price.toFixed(2));

  function setPrice(price: number): void {
    if (Number.isFinite(price) && price >= 0.01) {
      act({ kind: "setPrice", price: Math.round(price * 100) / 100 });
    }
  }

  function commitDraft(): void {
    isEditing = false;
    const parsed = Number.parseFloat(draft);
    if (Number.isFinite(parsed)) {
      setPrice(parsed);
    }
  }
</script>

<PanelCard id="desk" title="Desk">
  {#if !isOpen}
    <MarketClosed />
  {/if}

  <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <Stat label={label("staples")} value={num(res.staples)} raw={res.staples} testid="staples-count" />
    <Stat label={label("strip")} value={num(res.strip)} raw={res.strip} testid="strip-count" />
    <Stat label={label("credits")} value={cr(res.credits)} raw={res.credits} testid="credits" hint={isOpen ? undefined : "Frozen"} />
    <Stat
      label={label("reputation")}
      value={num(res.reputation, 1)}
      raw={res.reputation}
      testid="reputation"
      hint={m.phase === "desk" ? `Gate at ${num(m.market.repGate)}` : undefined}
    />
  </div>

  {#if isOpen}
    <Button
      size="lg"
      class="h-12 w-full text-sm"
      data-testid="press"
      disabled={res.strip < 1}
      onclick={() => act({ kind: "press" }, "strip")}
    >
      Make {num(m.market.manualPress)} staple{m.market.manualPress === 1 ? "" : "s"}
      <Kbd class="ml-2">Space</Kbd>
    </Button>

    <div class="flex flex-col gap-1">
      <label class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase" for="price-input">
        Price per staple
      </label>
      <div class="flex items-center gap-2">
        <InputGroup.Root class="max-w-48">
          <InputGroup.Addon align="inline-start">
            <InputGroup.Button
              size="icon-xs"
              aria-label="Lower price"
              disabled={m.market.price <= 0.01}
              onclick={() => setPrice(m.market.price - STEP)}
            >
              <RiSubtractLine />
            </InputGroup.Button>
          </InputGroup.Addon>
          <InputGroup.Input
            id="price-input"
            data-testid="price-input"
            type="number"
            inputmode="decimal"
            min="0.01"
            step="0.01"
            class="text-center tabular-nums"
            value={shown}
            onfocus={() => {
              isEditing = true;
              draft = m.market.price.toFixed(2);
            }}
            oninput={(e: Event) => {
              if (e.currentTarget instanceof HTMLInputElement) {
                draft = e.currentTarget.value;
                const parsed = Number.parseFloat(draft);
                if (Number.isFinite(parsed) && parsed >= 0.01) {
                  setPrice(parsed);
                }
              }
            }}
            onblur={commitDraft}
            onkeydown={(e: KeyboardEvent) => {
              if (e.key === "Enter") {
                commitDraft();
              }
            }}
          />
          <InputGroup.Addon align="inline-end">
            <InputGroup.Text>cr</InputGroup.Text>
            <InputGroup.Button size="icon-xs" aria-label="Raise price" onclick={() => setPrice(m.market.price + STEP)}>
              <RiAddLine />
            </InputGroup.Button>
          </InputGroup.Addon>
        </InputGroup.Root>

        <Popover.Root>
          <Popover.Trigger>
            {#snippet child({ props })}
              <Button {...props} variant="outline" data-testid="price-tuner">Quick tuner</Button>
            {/snippet}
          </Popover.Trigger>
          <Popover.Content class="w-56">
            <p class="mb-2 text-xs text-muted-foreground">Offices pay more. Schools pay less. Binderies pay most.</p>
            <div class="grid grid-cols-3 gap-1">
              {#each PRESETS as preset (preset)}
                <Button variant="outline" size="sm" onclick={() => setPrice(preset)}>{preset.toFixed(2)}</Button>
              {/each}
            </div>
          </Popover.Content>
        </Popover.Root>
      </div>
    </div>
  {/if}

  {#if hasFolds}
    <FoldPerks />
  {/if}
</PanelCard>
