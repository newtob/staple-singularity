<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import { Progress } from "$lib/components/ui/progress";
  import * as Table from "$lib/components/ui/table";
  import { clock, cr, label, num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";
  import MarketClosed from "./parts/MarketClosed.svelte";
  import PanelCard from "./parts/PanelCard.svelte";

  const m = $derived(game.model);
  const market = $derived(m.market);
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
  {:else if market.orders.length === 0}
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
</PanelCard>
