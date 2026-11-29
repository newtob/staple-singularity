<script lang="ts">
  import { Button } from "$lib/components/ui/button";
  import * as Dialog from "$lib/components/ui/dialog";
  import { type MessageId, messageText } from "$lib/engine-adapter";
  import { game } from "$lib/game.svelte";

  type Card = { readonly title: MessageId; readonly body: MessageId; readonly stage: number };

  const card = $derived.by((): Card | undefined => {
    switch (game.stageCard) {
      case "station":
        return { title: "msg-card-station-title", body: "msg-card-station-body", stage: 2 };
      case "belt":
        return { title: "msg-card-belt-title", body: "msg-card-belt-body", stage: 3 };
      case "beyond":
        return { title: "msg-card-beyond-title", body: "msg-card-beyond-body", stage: 4 };
      default:
        return undefined;
    }
  });
  // Keep the last card's text while the dialog animates closed.
  let shown = $state<Card | undefined>(undefined);
  $effect(() => {
    if (card !== undefined) {
      shown = card;
    }
  });
</script>

<Dialog.Root
  open={card !== undefined}
  onOpenChange={(isOpen) => {
    if (!isOpen) {
      game.dismissStageCard();
    }
  }}
>
  <Dialog.Content data-testid="stage-unlock">
    <Dialog.Header>
      <p class="text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Stage {shown?.stage ?? ""} begins</p>
      <Dialog.Title>{shown === undefined ? "" : messageText(shown.title)}</Dialog.Title>
      <Dialog.Description>{shown === undefined ? "" : messageText(shown.body)}</Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer>
      <Button data-testid="stage-unlock-close" onclick={() => game.dismissStageCard()}>Continue</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
