/** Thrown only for bugs (broken invariants), never for expected failures: use `Result` for those. */
export class AppError extends Error {
  override readonly name = "AppError";

  constructor(message: string, options?: { readonly cause?: unknown }) {
    super(message, options);
  }
}
