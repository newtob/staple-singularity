<script lang="ts">
  import * as AlertDialog from "$lib/components/ui/alert-dialog";
  import { Button } from "$lib/components/ui/button";
  import { messageText } from "$lib/engine-adapter";
  import { num } from "$lib/format/use-format.svelte";
  import { game } from "$lib/game.svelte";
  import { act } from "./act";

  const ending = $derived(game.model.ending);
  const award = $derived(game.model.observatory.foldAward);
</script>

<!-- Modal and not dismissible: the player must choose. -->
<AlertDialog.Root bind:open={() => ending.isPending, () => {}}>
  <AlertDialog.Content data-testid="last-fastening">
    <AlertDialog.Header>
      <AlertDialog.Title>{messageText("msg-ending-title")}</AlertDialog.Title>
      <AlertDialog.Description>{messageText("msg-ending-body")}</AlertDialog.Description>
    </AlertDialog.Header>
    <p class="text-xs text-muted-foreground">
      Close the Loop keeps {num(award)} Fold{award === 1 ? "" : "s"} and begins a new run. Let Go leaves the observatory
      open and awards none.
    </p>
    <AlertDialog.Footer>
      <Button variant="outline" data-testid="ending-letgo" onclick={() => act({ kind: "chooseEnding", choice: "letGo" })}>
        Let Go
      </Button>
      <Button data-testid="ending-loop" onclick={() => act({ kind: "chooseEnding", choice: "loop" })}>
        Close the Loop
      </Button>
    </AlertDialog.Footer>
  </AlertDialog.Content>
</AlertDialog.Root>
