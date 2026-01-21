import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDisplaySizing } from "../src/hooks/useDisplaySizing";

describe("useDisplaySizing", () => {
  it("shrinks font size when content overflows", async () => {
    const display = document.createElement("div");
    Object.defineProperty(display, "scrollWidth", { value: 200, configurable: true });
    Object.defineProperty(display, "clientWidth", { value: 100, configurable: true });

    const ref = { current: display };
    const { result } = renderHook(() => useDisplaySizing("1234567890", ref, true));

    await waitFor(() => {
      expect(result.current).toBe(0.9);
    });
  });
});
