import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useCaretSteady } from "../src/hooks/useCaretSteady";

describe("useCaretSteady", () => {
  it("toggles steady state around cursor changes", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ index }) => useCaretSteady(index),
      { initialProps: { index: 0 } }
    );

    act(() => {});
    expect(result.current).toBe(true);

    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(result.current).toBe(false);

    rerender({ index: 1 });
    act(() => {});
    expect(result.current).toBe(true);

    vi.useRealTimers();
  });
});
