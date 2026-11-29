import { toast } from "svelte-sonner";
import { type MessageId, messageText } from "../engine-adapter";

/** Calm status words used as toast titles (specs/04-ui.md §3). The text lives in the `msg-title-*` messages. */
export const NOTICE_TITLE_IDS = {
  nominal: "msg-title-nominal",
  advisory: "msg-title-advisory",
  caution: "msg-title-caution",
  fault: "msg-title-fault",
  working: "msg-title-working",
} as const satisfies Record<string, MessageId>;

export type NoticeKind = keyof typeof NOTICE_TITLE_IDS;

const title = (kind: NoticeKind): string => messageText(NOTICE_TITLE_IDS[kind]);

export function notify(kind: NoticeKind, description: string): string | number {
  const options = { description };
  switch (kind) {
    case "nominal":
      return toast.success(title("nominal"), options);
    case "advisory":
      return toast.info(title("advisory"), options);
    case "caution":
      return toast.warning(title("caution"), options);
    case "fault":
      return toast.error(title("fault"), options);
    case "working":
      return toast.loading(title("working"), options);
  }
}

export function dismissNotice(id: string | number): void {
  toast.dismiss(id);
}
