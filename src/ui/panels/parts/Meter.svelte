<script lang="ts">
  import { Progress } from "$lib/components/ui/progress";

  let {
    label,
    value,
    max,
    text,
    testid,
    class: className = "",
  }: { label: string; value: number; max: number; text: string; testid?: string; class?: string } = $props();
</script>

<div class="flex min-w-0 flex-col gap-1 {className}" data-testid={testid} data-value={value} data-max={max}>
  <div class="flex items-baseline justify-between gap-2 text-xs">
    <span class="truncate tracking-wider text-muted-foreground uppercase">{label}</span>
    <span class="tabular-nums">{text}</span>
  </div>
  <Progress {value} {max} aria-label={label} class="h-2" />
</div>
