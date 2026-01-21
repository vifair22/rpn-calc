import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useKeyboardShortcuts } from "../src/hooks/useKeyboardShortcuts";

describe("useKeyboardShortcuts", () => {
  it("maps digit and operator keys", () => {
    const appendInput = vi.fn();
    const applyOp = vi.fn();
    const swapValues = vi.fn();
    const toggleSign = vi.fn();
    const pushValue = vi.fn();
    const backspaceInput = vi.fn();
    const handleDelete = vi.fn();
    const setView = vi.fn();
    const inputRef = { current: "" };
    const cursorRef = { current: 0 };
    const setCursorIndex = vi.fn();

    renderHook(() =>
      useKeyboardShortcuts({
        isDev: true,
        view: "calc",
        setView,
        inputRef,
        cursorRef,
        setCursorIndex,
        appendInput,
        applyOp,
        swapValues,
        toggleSign,
        pushValue,
        backspaceInput,
        handleDelete,
      })
    );

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "7" }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "+" }));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    expect(appendInput).toHaveBeenCalledWith("7");
    expect(applyOp).toHaveBeenCalledWith("+");
    expect(pushValue).toHaveBeenCalled();
  });

  it("closes settings on escape", () => {
    const setView = vi.fn();
    renderHook(() =>
      useKeyboardShortcuts({
        isDev: true,
        view: "settings",
        setView,
        inputRef: { current: "" },
        cursorRef: { current: 0 },
        setCursorIndex: vi.fn(),
        appendInput: vi.fn(),
        applyOp: vi.fn(),
        swapValues: vi.fn(),
        toggleSign: vi.fn(),
        pushValue: vi.fn(),
        backspaceInput: vi.fn(),
        handleDelete: vi.fn(),
      })
    );

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(setView).toHaveBeenCalledWith("calc");
  });
});
