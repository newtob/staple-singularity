<script lang="ts">
  import BeltCanvas from "$lib/canvas/BeltCanvas.svelte";
  import { Button } from "$lib/components/ui/button";
  import * as ButtonGroup from "$lib/components/ui/button-group";
  import * as Item from "$lib/components/ui/item";
  import type { BeltStructureId } from "$lib/engine-adapter";
  import { label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { BUILD_QUANTITIES, type StructureRow } from "$lib/view-model";
  import { act } from "./act";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";

  const NAMES: Readonly<Record<BeltStructureId, string>> = {
    survey: "Survey Craft",
    rig: "Rig",
    driver: "Mass Driver",
    foundry: "Foundry",
    collector: "Collector",
    cell: "Cell",
  };
  const NOTES: Readonly<Record<BeltStructureId, string>> = {
    survey: "Surveys one sector at a time.",
    rig: "Mines ore from surveyed sectors.",
    driver: "Carries ore to where it is needed.",
    foundry: "Turns ore into staples.",
    collector: "Gathers power.",
    cell: "Stores power for the quieter hours.",
  };

  const m = $derived(game.model);
  const belt = $derived(m.belt);

  const DISMANTLE_QUANTITIES = [1, 10] as const;

  function isDisabled(row: StructureRow, index: number, qty: number): boolean {
    const cost = row.costs[index] ?? Number.POSITIVE_INFINITY;
    return row.isLocked || (qty > 1 && !belt.isBulk) || m.res.staples < cost;
  }
</script>

<PanelCard id="belt" title="Belt">
  {#snippet aside()}
    <span class="text-xs text-muted-foreground tabular-nums">{num(m.res.staples)} {label("staples")}</span>
  {/snippet}

  <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <Stat label={label("ore")} value={num(belt.ore)} testid="ore" raw={belt.ore} />
    <Stat label="Mining" value={`${num(belt.miningRate, 1)} t/s`} hint={`capacity ${num(belt.rigCapacity)}`} />
    <Stat label="Foundry" value={`${num(belt.foundryCapacity)} stp/s`} hint="capacity" />
    <Stat
      label="Attrition risk"
      value={`${num(belt.attritionRisk * 100, 2)}%`}
      hint="per Rig or Mass Driver, each minute"
      testid="attrition-risk"
      raw={belt.attritionRisk}
    />
    <Stat label="Surveyed" value={`${belt.surveyedCount} / ${belt.sectors.length}`} />
  </div>

  <BeltCanvas view={belt} />

  <Item.Group class="gap-2">
    {#each belt.structures as row (row.id)}
      <Item.Root variant="outline" size="sm" data-testid={`structure-${row.id}`}>
        <Item.Content>
          <Item.Title>
            {NAMES[row.id]}
            <span class="text-xs font-normal text-muted-foreground tabular-nums" data-testid={`count-${row.id}`}>× {num(row.count)}</span>
          </Item.Title>
          <Item.Description class="line-clamp-none">
            {row.isLocked ? "Requires the Cell Chemistry upgrade." : NOTES[row.id]}
            {row.power > 0 ? ` Draws ${row.power} MW.` : row.power < 0 ? ` Supplies up to ${-row.power} MW.` : ""}
          </Item.Description>
        </Item.Content>
        <Item.Actions>
          <ButtonGroup.Root aria-label={`Dismantle ${NAMES[row.id]}`}>
            {#each DISMANTLE_QUANTITIES as qty (qty)}
              <Button
                variant="outline"
                size="sm"
                data-testid={`dismantle-${row.id}-${qty}`}
                disabled={row.count < qty}
                aria-label={`Dismantle ${qty} ${NAMES[row.id]}, with no refund`}
                onclick={() => act({ kind: "dismantle", structure: row.id, qty })}
              >
                −{qty}
              </Button>
            {/each}
          </ButtonGroup.Root>
          <ButtonGroup.Root aria-label={`Build ${NAMES[row.id]}`}>
            {#each BUILD_QUANTITIES as qty, index (qty)}
              <Button
                variant="outline"
                size="sm"
                data-testid={`build-${row.id}-${qty}`}
                disabled={isDisabled(row, index, qty)}
                aria-label={`Build ${qty} ${NAMES[row.id]} for ${num(row.costs[index] ?? 0)} staples`}
                onclick={() => act({ kind: "build", structure: row.id, qty }, "staples")}
              >
                +{qty}
              </Button>
            {/each}
          </ButtonGroup.Root>
        </Item.Actions>
      </Item.Root>
    {/each}
  </Item.Group>
  <p class="text-xs text-muted-foreground">
    The next {NAMES.rig} costs {num(belt.structures.find((r) => r.id === "rig")?.costs[0] ?? 0)} staples.
    {belt.isBulk ? "" : "Bulk construction becomes available through research."}
  </p>
</PanelCard>
