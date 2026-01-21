import { useEffect } from "react";
import type { RefObject } from "react";

type UseKeyboardShortcutsOptions = {
  isDev: boolean;
  view: "calc" | "settings";
  setView: (view: "calc" | "settings") => void;
  inputRef: RefObject<string>;
  cursorRef: RefObject<number>;
  setCursorIndex: (value: number) => void;
  appendInput: (value: string) => void;
  applyOp: (op: string) => void;
  swapValues: () => void;
  toggleSign: () => void;
  pushValue: () => void;
  backspaceInput: () => void;
  handleDelete: () => void;
};

export function useKeyboardShortcuts({
  isDev,
  view,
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
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isDev) {
        const isReloadKey =
          event.key === "F5" ||
          ((event.ctrlKey || event.metaKey) &&
            (event.key === "r" || event.key === "R"));
        if (isReloadKey) {
          event.preventDefault();
          return;
        }
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const { key } = event;

      if (view === "settings") {
        if (key === "Escape") {
          event.preventDefault();
          setView("calc");
        }
        return;
      }

      if (key === "Escape") {
        return;
      }

      if (key >= "0" && key <= "9") {
        event.preventDefault();
        appendInput(key);
        return;
      }

      if (key === ".") {
        event.preventDefault();
        appendInput(".");
        return;
      }

      if (key === "-") {
        event.preventDefault();
        applyOp("-");
        return;
      }

      if (key === "+" || key === "*" || key === "/" || key === "%") {
        event.preventDefault();
        applyOp(key);
        return;
      }

      if (key === "s" || key === "S") {
        event.preventDefault();
        swapValues();
        return;
      }

      if (key === "n" || key === "N") {
        event.preventDefault();
        toggleSign();
        return;
      }

      if (key === "Enter") {
        event.preventDefault();
        pushValue();
        return;
      }

      if (key === "ArrowLeft") {
        event.preventDefault();
        const nextCursor = Math.max(0, cursorRef.current - 1);
        cursorRef.current = nextCursor;
        setCursorIndex(nextCursor);
        return;
      }

      if (key === "ArrowRight") {
        event.preventDefault();
        const nextCursor = Math.min(inputRef.current.length, cursorRef.current + 1);
        cursorRef.current = nextCursor;
        setCursorIndex(nextCursor);
        return;
      }

      if (key === "Home") {
        event.preventDefault();
        cursorRef.current = 0;
        setCursorIndex(0);
        return;
      }

      if (key === "End") {
        event.preventDefault();
        const endIndex = inputRef.current.length;
        cursorRef.current = endIndex;
        setCursorIndex(endIndex);
        return;
      }

      if (key === "Backspace") {
        event.preventDefault();
        backspaceInput();
        return;
      }

      if (key === "Delete") {
        event.preventDefault();
        handleDelete();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isDev,
    view,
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
  ]);
}
