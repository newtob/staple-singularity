<script lang="ts">
  type Line = { readonly name: string; readonly values: readonly number[]; readonly tone: "primary" | "accent" };
  type Guide = { readonly value: number };

  let {
    lines,
    guides = [],
    title,
    format,
    class: className = "h-24",
  }: {
    lines: readonly Line[];
    guides?: readonly Guide[];
    title: string;
    format: (value: number) => string;
    class?: string;
  } = $props();

  const WIDTH = 200;
  const HEIGHT = 60;
  const PAD = 3;

  const bounds = $derived.by(() => {
    const all = [...lines.flatMap((l) => l.values), ...guides.map((g) => g.value)];
    if (all.length === 0) {
      return { lo: 0, hi: 1 };
    }
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    return hi - lo < 1e-9 ? { lo: lo - 1, hi: hi + 1 } : { lo, hi };
  });

  function y(value: number): number {
    return HEIGHT - PAD - ((value - bounds.lo) / (bounds.hi - bounds.lo)) * (HEIGHT - 2 * PAD);
  }

  function path(values: readonly number[]): string {
    const last = Math.max(1, values.length - 1);
    return values.map((v, i) => `${i === 0 ? "M" : "L"}${((i / last) * WIDTH).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  }

  const recent = (values: readonly number[]): readonly number[] => values.slice(-8);
</script>

<figure class="m-0 flex min-w-0 flex-col gap-1">
  <svg
    viewBox="0 0 {WIDTH} {HEIGHT}"
    preserveAspectRatio="none"
    class="w-full rounded-sm border bg-background {className}"
    role="img"
    aria-label={title}
  >
    {#each guides as guide, i (i)}
      <line x1="0" x2={WIDTH} y1={y(guide.value)} y2={y(guide.value)} stroke="var(--border)" stroke-dasharray="3 3" vector-effect="non-scaling-stroke" />
    {/each}
    {#each lines as line (line.name)}
      <path
        d={path(line.values)}
        fill="none"
        stroke={line.tone === "primary" ? "var(--primary)" : "var(--chart-2, var(--foreground))"}
        stroke-width="1.5"
        vector-effect="non-scaling-stroke"
      />
    {/each}
  </svg>
  <figcaption class="sr-only">
    <table>
      <caption>{title}</caption>
      <thead>
        <tr><th scope="col">Series</th><th scope="col">Latest values, oldest first</th></tr>
      </thead>
      <tbody>
        {#each lines as line (line.name)}
          <tr><th scope="row">{line.name}</th><td>{recent(line.values).map(format).join(", ")}</td></tr>
        {/each}
      </tbody>
    </table>
  </figcaption>
</figure>
