<script lang="ts">
  import RiAddLine from "remixicon-svelte/icons/add-line";
  import RiSubtractLine from "remixicon-svelte/icons/subtract-line";
  import { Button } from "$lib/components/ui/button";
  import * as InputGroup from "$lib/components/ui/input-group";
  import * as Popover from "$lib/components/ui/popover";
  import { Progress } from "$lib/components/ui/progress";
  import * as Table from "$lib/components/ui/table";
  import { clock, cr, label, num } from "$lib/format/use-format.svelte";
  import { game, RECENT_FILL_SECONDS } from "$lib/game.svelte";
  import { act } from "./act";
  import MarketClosed from "./parts/MarketClosed.svelte";
  import PanelCard from "./parts/PanelCard.svelte";

  const m = $derived(game.model);
  const market = $derived(m.market);

  const PRESETS: readonly number[] = [0.04, 0.06, 0.08, 0.1, 0.12, 0.16];
  const STEP = 0.01;

  const CUSTOMER_NAMES: Readonly<Record<string, string>> = { office: "Office", school: "School", bindery: "Bindery" };
  /** Fades one step every 10 s of age: 100% down to about 17% before removal at 60 s. */
  const fillOpacity = (t: number): number => {
    const age = Math.max(0, game.view.t - t);
    return 1 - Math.floor(age / 10) / (RECENT_FILL_SECONDS / 10);
  };

  let draft = $state("");
  let isEditing = $state(false);
  const shown = $derived(isEditing ? draft : market.price.toFixed(2));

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

<PanelCard id="orders" title="Orders">
  {#snippet aside()}
    {#if market.isOpen}
      <span class="text-xs text-muted-foreground tabular-nums">
        {market.orders.length} / {market.orderSlots} slots · {num(m.res.staples)}
        {label("staples")}
      </span>
    {/if}
  {/snippet}

  {#if !market.isOpen}
    <MarketClosed />
  {:else}
    <div class="flex flex-col gap-1">
      <label class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase" for="price-input">
        Set price per staple
      </label>
      <div class="flex items-center gap-2">
        <InputGroup.Root class="max-w-48">
          <InputGroup.Addon align="inline-start">
            <InputGroup.Button
              size="icon-xs"
              aria-label="Lower price"
              disabled={market.price <= 0.01}
              onclick={() => setPrice(market.price - STEP)}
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
              draft = market.price.toFixed(2);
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
            <InputGroup.Button size="icon-xs" aria-label="Raise price" onclick={() => setPrice(market.price + STEP)}>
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

    <div class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-col">
          <span class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Campaign level</span>
          <span class="text-lg font-medium tabular-nums">{market.campaignLevel}</span>
        </div>
        <Button
          data-testid="buy-campaign"
          disabled={m.res.credits < market.campaignCost}
          onclick={() => act({ kind: "buyCampaign" }, "credits")}
        >
          Run campaign · {cr(market.campaignCost)}
        </Button>
      </div>
      <p class="text-xs text-muted-foreground">Each campaign shortens the time between new orders.</p>
    </div>

    {#if market.orders.length === 0}
    <p class="text-xs text-muted-foreground" data-testid="orders-empty">
      No orders are open. Customers place them from time to time, provided the price is agreeable.
    </p>
  {:else}
    <Table.Root>
      <Table.Caption class="sr-only">Open orders</Table.Caption>
      <Table.Header>
        <Table.Row>
          <Table.Head>Customer</Table.Head>
          <Table.Head class="text-right">Quantity</Table.Head>
          <Table.Head class="hidden text-right sm:table-cell">Value</Table.Head>
          <Table.Head>Deadline</Table.Head>
          <Table.Head><span class="sr-only">Action</span></Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {#each market.orders as order (order.id)}
          <Table.Row data-testid={`order-row-${order.id}`}>
            <Table.Cell>{order.customer}</Table.Cell>
            <Table.Cell class="text-right tabular-nums" data-value={order.qty}>{num(order.qty)}</Table.Cell>
            <Table.Cell class="hidden text-right tabular-nums sm:table-cell">{cr(order.value)}</Table.Cell>
            <Table.Cell class="min-w-20">
              <div class="flex flex-col gap-1">
                <Progress value={order.fraction * 100} max={100} aria-label="Time remaining" class="h-1.5" />
                <span class="text-[0.6875rem] text-muted-foreground tabular-nums">{clock(order.secondsLeft)}</span>
              </div>
            </Table.Cell>
            <Table.Cell class="text-right">
              <Button
                size="sm"
                data-testid={`fill-${order.id}`}
                disabled={!order.isFillable}
                aria-label={`Fill order of ${num(order.qty)} staples`}
                onclick={() => act({ kind: "fillOrder", orderId: order.id }, "staples")}
              >
                Fill
              </Button>
            </Table.Cell>
          </Table.Row>
        {/each}
      </Table.Body>
    </Table.Root>
    {#if market.isDispatchClerk}
      <p class="text-xs text-muted-foreground">A dispatch clerk fills orders automatically, oldest deadline first.</p>
    {/if}
    {/if}

    <div class="flex flex-col gap-1 border-t pt-3" data-testid="recent-fills">
      <h3 class="card-t">Recently processed</h3>
      {#if game.recentFills.length === 0}
        <p class="text-xs text-muted-foreground">Orders you fill, or the clerk fills, are listed here for a minute.</p>
      {:else}
        <ul class="flex flex-col gap-0.5 text-xs tabular-nums" aria-live="off">
          {#each game.recentFills as fill (fill.id)}
            <li
              class={game.settings.reduceMotion ? "" : "transition-opacity duration-1000"}
              style:opacity={fillOpacity(fill.t)}
            >
              {CUSTOMER_NAMES[fill.customer] ?? fill.customer} · {num(fill.qty)}
              {label("staples")} · +{cr(fill.revenue)} Cr{fill.isAuto ? " · auto" : ""}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</PanelCard>
