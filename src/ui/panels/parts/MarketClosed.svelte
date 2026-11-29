<script lang="ts">
  import * as Alert from "$lib/components/ui/alert";
  import { messageText } from "$lib/engine-adapter";
</script>

<Alert.Root data-testid="market-closed">
  <Alert.Title>Human market closed</Alert.Title>
  <Alert.Description>{messageText("msg-human-market-closed")}</Alert.Description>
</Alert.Root>
