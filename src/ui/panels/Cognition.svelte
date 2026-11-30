<script lang="ts">
  import Compute from "./Compute.svelte";
  import Forecast from "./Forecast.svelte";
</script>

<div class="grid min-w-0 gap-3 xl:grid-cols-2 xl:items-start" data-testid="panel-cognition">
  <Compute />
  <Forecast />
</div>
