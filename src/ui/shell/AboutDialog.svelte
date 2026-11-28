<script lang="ts">
  import { BRAND, CREDIT_AUTHOR, CREDIT_LINE, CREDIT_WORK, CREDITS_URL, REPO_URL, VERSION } from "$lib/about";
  import * as Dialog from "$lib/components/ui/dialog";
  import { ui } from "./ui-state.svelte";
</script>

<Dialog.Root bind:open={ui.aboutOpen}>
  <Dialog.Content data-testid="about-dialog">
    <Dialog.Header>
      <Dialog.Title>About {BRAND}</Dialog.Title>
      <Dialog.Description>An original incremental game. Version {VERSION}.</Dialog.Description>
    </Dialog.Header>
    <p class="text-xs leading-relaxed">
      {CREDIT_LINE}
      <a
        class="underline underline-offset-2"
        data-testid="about-credit-link"
        href={CREDITS_URL}
        target="_blank"
        rel="noopener noreferrer"><em>{CREDIT_WORK}</em></a
      >
      {CREDIT_AUTHOR}
    </p>
    <p class="text-xs">
      <a class="underline underline-offset-2" href={REPO_URL} target="_blank" rel="noopener noreferrer">Source code</a>
    </p>
  </Dialog.Content>
</Dialog.Root>
