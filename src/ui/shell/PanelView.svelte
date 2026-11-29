<script lang="ts">
  import Automation from "$lib/panels/Automation.svelte";
  import Belt from "$lib/panels/Belt.svelte";
  import Board from "$lib/panels/Board.svelte";
  import Compute from "$lib/panels/Compute.svelte";
  import Cosmos from "$lib/panels/Cosmos.svelte";
  import Desk from "$lib/panels/Desk.svelte";
  import Forecast from "$lib/panels/Forecast.svelte";
  import Market from "$lib/panels/Market.svelte";
  import Orders from "$lib/panels/Orders.svelte";
  import Power from "$lib/panels/Power.svelte";
  import Research from "$lib/panels/Research.svelte";
  import Supply from "$lib/panels/Supply.svelte";
  import type { PanelId } from "./panels";

  let { id }: { id: PanelId } = $props();
</script>

{#if id === "desk"}
  <Desk />
{:else if id === "market"}
  <Market />
{:else if id === "orders"}
  <Orders />
{:else if id === "automation"}
  <Automation />
{:else if id === "compute"}
  <Compute />
{:else if id === "forecast"}
  <Forecast />
{:else if id === "board"}
  <Board />
{:else if id === "research"}
  <Research />
{:else if id === "supply"}
  <Supply />
{:else if id === "belt"}
  <Belt />
{:else if id === "power"}
  <Power />
{:else if id === "cosmos"}
  <Cosmos />
{/if}
