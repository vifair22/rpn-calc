import { renderHook, act } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { useRef, useState } from "react";
import { useStackOps } from "../src/hooks/useStackOps";

const { invoke } = vi.hoisted(() => ({
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

function useStackOpsHarness(initialValue: string) {
  const [inputValue, setInputValue] = useState(initialValue);
  const [cursorIndex, setCursorIndex] = useState(initialValue.length);
  const inputRef = useRef(initialValue);
  const cursorRef = useRef(initialValue.length);
  const stackOps = useStackOps({
    inputValue,
    setInputValue,
    setCursorIndex,
    inputRef,
    cursorRef,
  });
  return {
    inputValue,
    cursorIndex,
    inputRef,
    cursorRef,
    setInputValue,
    setCursorIndex,
    ...stackOps,
  };
}

describe("useStackOps", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("pushes value and clears entry", async () => {
    invoke.mockResolvedValueOnce(["12"]);
    const { result } = renderHook(() => useStackOpsHarness("12"));

    await act(async () => {
      await result.current.pushValue();
    });

    expect(invoke).toHaveBeenCalledWith("push", { value: "12" });
    expect(result.current.stack).toEqual(["12"]);
    expect(result.current.inputValue).toBe("");
    expect(result.current.cursorIndex).toBe(0);
    expect(result.current.inputRef.current).toBe("");
  });

  it("restores entry when apply fails after push", async () => {
    invoke.mockImplementation((command: string) => {
      if (command === "push") {
        return Promise.resolve([]);
      }
      if (command === "apply") {
        return Promise.reject(new Error("division by zero"));
      }
      if (command === "pop") {
        return Promise.resolve({ stack: [], value: null });
      }
      return Promise.resolve([]);
    });
    const { result } = renderHook(() => useStackOpsHarness("5"));

    await act(async () => {
      await result.current.applyOp("/");
    });

    expect(invoke).toHaveBeenCalledWith("pop");
    expect(result.current.inputValue).toBe("5");
    expect(result.current.cursorIndex).toBe(1);
    expect(result.current.error).toBe("Div by 0");
  });

  it("populates entry on pop", async () => {
    invoke.mockResolvedValueOnce({ stack: ["1"], value: "2" });
    const { result } = renderHook(() => useStackOpsHarness(""));

    await act(async () => {
      await result.current.popValue();
    });

    expect(result.current.stack).toEqual(["1"]);
    expect(result.current.inputValue).toBe("2");
    expect(result.current.cursorIndex).toBe(1);
    expect(result.current.inputRef.current).toBe("2");
  });
});
