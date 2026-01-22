import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useStackScroll } from "../src/hooks/useStackScroll";

describe("useStackScroll", () => {
  it("scrolls to bottom when stack changes", () => {
    const stackBox = document.createElement("div");
    Object.defineProperty(stackBox, "scrollHeight", { value: 120, configurable: true });
    stackBox.scrollTop = 0;
    const ref = { current: stackBox };

    const { rerender } = renderHook(
      ({ stack }) => useStackScroll(stack, ref),
      { initialProps: { stack: [] as string[] } }
    );

    rerender({ stack: ["1"] });

    expect(stackBox.scrollTop).toBe(120);
  });
});
