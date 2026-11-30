import { MESSAGES } from "./messages";
import type { MessageId } from "./types";

const MESSAGE_POOLS: ReadonlyMap<MessageId, readonly string[]> = new Map(
  MESSAGES.map((m) => [m.id, [m.text, ...(m.variants ?? [])]]),
);

/** A message's pool: `[text, ...variants]`. Empty for an unknown id. */
export function messagePool(id: MessageId): readonly string[] {
  return MESSAGE_POOLS.get(id) ?? [];
}

/** The catalogue text (placeholders untouched) for `id` at `variant`. Out-of-range or absent variants give variant 0. */
export function messageText(id: MessageId, variant?: number): string {
  const pool = messagePool(id);
  return pool[variant ?? 0] ?? pool[0] ?? id;
}
