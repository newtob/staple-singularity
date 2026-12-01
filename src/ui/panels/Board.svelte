<script lang="ts">
  import * as AlertDialog from "$lib/components/ui/alert-dialog";
  import type { UpgradeId } from "$lib/engine-adapter";
  import { clock, cr, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import Meter from "./parts/Meter.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";
  import UpgradeItem from "./parts/UpgradeItem.svelte";

  const b = $derived(game.model.board);
  let isConfirmOpen = $state(false);

  const ONE_WAY: UpgradeId = "m-unsupervised";

  function buy(id: UpgradeId): void {
    act({ kind: "buyMandate", id }, "confidence");
  }
</script>

<PanelCard id="board" title="Board">
  <Meter
    testid="confidence"
    label={label("confidence")}
    value={b.confidence}
    max={100}
    text={`${num(b.confidence, 1)} / 100`}
  />

  <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
    <Stat label="Quarter ends in" value={clock(b.secondsLeft)} testid="quarter-timer" raw={Math.floor(b.secondsLeft)} />
    <Stat label="Revenue" value={cr(b.revenue)} />
    <Stat label="Target" value={cr(b.target)} />
    <Stat label="Last quarter" value={cr(b.lastRevenue)} />
  </div>
  <Meter label="Quarter progress" value={Math.min(b.revenue, b.target)} max={Math.max(1, b.target)} text={`${num((100 * b.revenue) / Math.max(1, b.target))}%`} />

  <section class="flex flex-col gap-2" aria-labelledby="mandates-title">
    <h3 class="card-t" id="mandates-title">Mandates</h3>
    {#if game.model.phase !== "station"}
      <p class="text-xs text-muted-foreground">The Board has retired. No further mandates are required.</p>
    {/if}
    {#each game.model.phase === "station" ? b.mandates : [] as row (row.id)}
      <UpgradeItem
        {row}
        testid={`mandate-${row.id}`}
        confirmFirst={row.id === ONE_WAY}
        onbuy={() => {
          if (row.id === ONE_WAY) {
            isConfirmOpen = true;
          } else {
            buy(row.id);
          }
        }}
      />
    {/each}
  </section>
</PanelCard>

<AlertDialog.Root bind:open={isConfirmOpen}>
  <AlertDialog.Content data-testid="unsupervised-dialog">
    <AlertDialog.Header>
      <AlertDialog.Title>Withdraw oversight?</AlertDialog.Title>
      <AlertDialog.Description>
        Initiating Unsupervised Operations may be impossible to undo. The Board will serve no purpose and will retire.
        The humans no longer need to work the market, and orders and quarters conclude, as they are meaningless once
        everything is automated. But a new door opens into space and time... the belt.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <AlertDialog.Footer>
      <AlertDialog.Cancel data-testid="unsupervised-cancel">Not yet</AlertDialog.Cancel>
      <AlertDialog.Action data-testid="unsupervised-confirm" onclick={() => {
          buy(ONE_WAY);
          isConfirmOpen = false;
        }}>Proceed</AlertDialog.Action>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
