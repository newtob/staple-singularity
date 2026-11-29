<script lang="ts">
  let {
    label,
    value,
    raw,
    testid,
    hint,
  }: { label: string; value: string; raw?: number | undefined; testid?: string | undefined; hint?: string | undefined } = $props();
</script>

<div class="flex min-w-0 flex-col">
  <span class="truncate text-[0.6875rem] tracking-wider text-muted-foreground uppercase">{label}</span>
  <span class="truncate text-lg font-medium tabular-nums" data-testid={testid} data-value={raw}>{value}</span>
  {#if hint !== undefined}<span class="truncate text-[0.6875rem] text-muted-foreground">{hint}</span>{/if}
</div>
