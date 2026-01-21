import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useEntryInput } from "../src/hooks/useEntryInput";
import { useDeleteHandler } from "../src/hooks/useDeleteHandler";

describe("useDeleteHandler", () => {
  it("deletes forward when cursor is inside input", () => {
    const { result } = renderHook(() => {
      const entry = useEntryInput();
      const clearStack = vi.fn();
      const clearEntry = vi.fn(() => entry.clearEntry());
      const handleDelete = useDeleteHandler({
        inputRef: entry.inputRef,
        cursorRef: entry.cursorRef,
        deleteForwardInput: entry.deleteForwardInput,
        clearEntry,
        clearStack,
      });
      return { entry, handleDelete, clearStack, clearEntry };
    });

    act(() => {
      result.current.entry.appendInput("1");
      result.current.entry.appendInput("2");
      result.current.entry.setCursorIndex(1);
    });

    act(() => {
      result.current.handleDelete();
    });

    expect(result.current.entry.inputValue).toBe("1");
    expect(result.current.clearStack).not.toHaveBeenCalled();
  });

  it("clears stack on double delete with empty entry", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => {
      const entry = useEntryInput();
      const clearStack = vi.fn();
      const clearEntry = vi.fn(() => entry.clearEntry());
      const handleDelete = useDeleteHandler({
        inputRef: entry.inputRef,
        cursorRef: entry.cursorRef,
        deleteForwardInput: entry.deleteForwardInput,
        clearEntry,
        clearStack,
      });
      return { entry, handleDelete, clearStack, clearEntry };
    });

    act(() => {
      result.current.handleDelete();
      result.current.handleDelete();
    });

    expect(result.current.clearStack).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
