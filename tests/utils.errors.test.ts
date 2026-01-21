import { describe, expect, it } from "vitest";
import { isRecoverableError, normalizeError } from "../src/utils/errors";

describe("error utils", () => {
  it("normalizes known errors", () => {
    expect(normalizeError(new Error("division by zero"))).toBe("Div by 0");
    expect(normalizeError("overflow")).toBe("Overflow");
  });

  it("passes through unknown errors", () => {
    expect(normalizeError("something else")).toBe("something else");
  });

  it("detects recoverable errors", () => {
    expect(isRecoverableError("need at least two values")).toBe(true);
    expect(isRecoverableError("division by zero")).toBe(true);
    expect(isRecoverableError("Overflow")).toBe(false);
  });
});
