import { describe, expect, it } from "vitest";
import { AppError } from "../../src/engine/errors";
import { err, isOk, ok, type Result } from "../../src/engine/result";

describe("Result", () => {
  it("wraps a value with ok()", () => {
    const result: Result<number, string> = ok(1);
    expect(isOk(result)).toBe(true);
    expect(result.ok && result.value).toBe(1);
  });

  it("wraps a failure with err()", () => {
    const result: Result<number, string> = err("nope");
    expect(isOk(result)).toBe(false);
    expect(result.ok ? undefined : result.error).toBe("nope");
  });
});

describe("AppError", () => {
  it("keeps its cause", () => {
    const cause = new Error("root");
    const error = new AppError("bug", { cause });
    expect(error.cause).toBe(cause);
    expect(error.name).toBe("AppError");
  });
});
