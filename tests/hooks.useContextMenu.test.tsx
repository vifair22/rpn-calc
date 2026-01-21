import { renderHook, act } from "@testing-library/react";
import type { MouseEvent } from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { useContextMenu } from "../src/hooks/useContextMenu";

const { invoke, listen } = vi.hoisted(() => ({
  invoke: vi.fn(),
  listen: vi.fn(),
}));

let contextMenuListener: ((event: { payload: string }) => void) | null = null;

vi.mock("@tauri-apps/api/core", () => ({ invoke }));
vi.mock("@tauri-apps/api/event", () => ({ listen }));

describe("useContextMenu", () => {
  beforeEach(() => {
    contextMenuListener = null;
    invoke.mockReset();
    listen.mockReset();
    listen.mockImplementation(
      (eventName: string, callback: (event: { payload: string }) => void) => {
        if (eventName === "context_menu_action") {
          contextMenuListener = callback;
        }
        return Promise.resolve(() => {});
      }
    );
    Object.defineProperty(navigator, "clipboard", {
      value: {
        readText: vi.fn().mockResolvedValue(""),
        writeText: vi.fn().mockResolvedValue(undefined),
      },
      configurable: true,
    });
  });

  it("copies stack selection", async () => {
    const stackBox = document.createElement("div");
    stackBox.textContent = "123";
    document.body.appendChild(stackBox);

    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(stackBox);
    selection?.removeAllRanges();
    selection?.addRange(range);

    const { result } = renderHook(() =>
      useContextMenu({
        isDev: false,
        displayValue: "",
        displayValueRef: { current: null },
        stackBoxRef: { current: stackBox },
        inputRef: { current: "" },
        cursorRef: { current: 0 },
        setInputValue: vi.fn(),
        setCursorIndex: vi.fn(),
        insertText: vi.fn(),
      })
    );

    await act(async () => {
      await result.current.handleStackContextMenu({
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        clientX: 1,
        clientY: 2,
      } as unknown as MouseEvent<HTMLElement>);
    });

    await act(async () => {
      contextMenuListener?.({ payload: "copy" });
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("123");
    document.body.removeChild(stackBox);
  });

  it("cuts entry selection", async () => {
    const display = document.createElement("div");
    display.textContent = "1234";
    document.body.appendChild(display);

    const textNode = display.firstChild as Text;
    const selection = window.getSelection();
    const range = document.createRange();
    range.setStart(textNode, 1);
    range.setEnd(textNode, 3);
    selection?.removeAllRanges();
    selection?.addRange(range);

    const inputRef = { current: "1234" };
    const setInputValue = vi.fn();
    const setCursorIndex = vi.fn();

    const { result } = renderHook(() =>
      useContextMenu({
        isDev: false,
        displayValue: "1234",
        displayValueRef: { current: display },
        stackBoxRef: { current: null },
        inputRef,
        cursorRef: { current: 0 },
        setInputValue,
        setCursorIndex,
        insertText: vi.fn(),
      })
    );

    await act(async () => {
      await result.current.handleEntryContextMenu({
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
        clientX: 1,
        clientY: 2,
      } as unknown as MouseEvent<HTMLElement>);
    });

    await act(async () => {
      contextMenuListener?.({ payload: "cut" });
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("23");
    expect(inputRef.current).toBe("14");
    expect(setInputValue).toHaveBeenCalledWith("14");
    expect(setCursorIndex).toHaveBeenCalledWith(1);
    document.body.removeChild(display);
  });
});
