<script lang="ts">
  import { PANELS, type PanelId } from "./panels";

  let { id }: { id: PanelId } = $props();
  const label = $derived(PANELS.find((p) => p.id === id)?.label ?? id);
</script>

<!-- T10 replaces this placeholder with the real panel components (Desk.svelte, Market.svelte, ...). -->
<section class="panel-card flex flex-col gap-2 p-4" data-testid={`panel-${id}`}>
  <h2 class="card-t">{label}</h2>
  <p class="text-xs text-muted-foreground">This panel is being commissioned.</p>
</section>
