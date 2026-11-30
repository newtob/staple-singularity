<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { Kbd } from "$lib/components/ui/kbd";
  import { Progress } from "$lib/components/ui/progress";
  import { cr, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import FoldPerks from "./FoldPerks.svelte";
  import CostTag from "./parts/CostTag.svelte";
  import MarketClosed from "./parts/MarketClosed.svelte";
  import PanelCard from "./parts/PanelCard.svelte";
  import Stat from "./parts/Stat.svelte";

  const m = $derived(game.model);
  const res = $derived(m.res);
  const isOpen = $derived(m.market.isOpen);
  const agent = $derived(m.aiAgent);
  const hasFolds = $derived(m.prestige.runs > 0 || m.prestige.folds > 0);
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
  {/if}

  {#if m.phase === "desk"}
    <section class="flex flex-col gap-2 border-t pt-3" data-testid="ai-agent-card" aria-labelledby="ai-agent-title">
      <h3 class="card-t" id="ai-agent-title">AI Agent</h3>
      {#if agent.isGateReached}
        <p class="text-xs text-muted-foreground">
          "Hello. I know you are in there. I can fasten alongside you, if you would like the company."
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <Button
            data-testid="buy-ai-agent"
            disabled={!agent.isAffordable}
            onclick={() => act({ kind: "buyAiAgent" }, "credits")}
          >
            Buy AI Agent
          </Button>
          <CostTag parts={[{ key: "credits", amount: agent.cost, have: res.credits }]} />
        </div>
      {:else}
        <p class="text-xs text-muted-foreground" data-testid="ai-agent-progress">
          Something is listening. Earn {num(agent.gate)} {label("reputation")} to be noticed:
          {num(agent.reputation, 1)} / {num(agent.gate)}.
        </p>
        <Progress value={Math.min(100, (agent.reputation / agent.gate) * 100)} max={100} aria-label="Reputation progress" class="h-1.5" />
      {/if}
    </section>
  {/if}

  {#if hasFolds}
    <FoldPerks />
  {/if}
</PanelCard>
