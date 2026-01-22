import { renderHook, act } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { useErrorTimeout } from "../src/hooks/useErrorTimeout";

describe("useErrorTimeout", () => {
  it("clears error after timeout", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => {
      const [error, setError] = useState<string | null>(null);
      useErrorTimeout(error, setError);
      return { error, setError };
    });

    act(() => {
      result.current.setError("Oops");
    });

    expect(result.current.error).toBe("Oops");

    act(() => {
      vi.advanceTimersByTime(2500);
    });

    expect(result.current.error).toBeNull();
    vi.useRealTimers();
  });
});
