import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useEntryInput } from "../src/hooks/useEntryInput";

describe("useEntryInput", () => {
  it("prevents multiple dots and enforces digit limit", () => {
    const { result } = renderHook(() => useEntryInput());

    act(() => {
      for (let i = 0; i < 29; i += 1) {
        result.current.appendInput("1");
      }
      result.current.appendInput("2");
      result.current.appendInput(".");
      result.current.appendInput(".");
    });

    const digits = result.current.inputValue.replace(/\D/g, "");
    expect(digits.length).toBe(29);
    expect(result.current.inputValue.length).toBe(30);
    expect(result.current.inputValue.endsWith(".")).toBe(true);
    expect(result.current.inputValue.split(".").length - 1).toBe(1);
  });

  it("inserts minus only at the start", () => {
    const { result } = renderHook(() => useEntryInput());

    act(() => {
      result.current.appendInput("1");
      result.current.appendInput("2");
    });

    act(() => {
      result.current.setCursorIndex(0);
    });

    act(() => {
      result.current.insertText("-");
    });

    expect(result.current.inputValue).toBe("-12");
    expect(result.current.cursorIndex).toBe(1);
  });
});
