import { toast } from "svelte-sonner";

/** Calm status words used as toast titles (specs/04-ui.md §3). */
export const NOTICE_TITLES = {
  nominal: "Nominal",
  advisory: "Advisory",
  caution: "Caution",
  fault: "Fault",
  working: "Working",
} as const;

export type NoticeKind = keyof typeof NOTICE_TITLES;

export function notify(kind: NoticeKind, description: string): string | number {
  const options = { description };
  switch (kind) {
    case "nominal":
      return toast.success(NOTICE_TITLES.nominal, options);
    case "advisory":
      return toast.info(NOTICE_TITLES.advisory, options);
    case "caution":
      return toast.warning(NOTICE_TITLES.caution, options);
    case "fault":
      return toast.error(NOTICE_TITLES.fault, options);
    case "working":
      return toast.loading(NOTICE_TITLES.working, options);
  }
}

export function dismissNotice(id: string | number): void {
  toast.dismiss(id);
}
