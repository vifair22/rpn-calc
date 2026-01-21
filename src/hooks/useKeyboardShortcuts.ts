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
  onHighlightKey?: (value: string) => void;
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
  onHighlightKey,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    function getHighlightKey(key: string) {
      if (key >= "0" && key <= "9") {
        return key;
      }
      if (key === "." || key === "-" || key === "+" || key === "*" || key === "/" || key === "%") {
        return key;
      }
      if (key === "s" || key === "S") {
        return "s";
      }
      if (key === "n" || key === "N") {
        return "n";
      }
      if (key === "Enter" || key === "Backspace" || key === "Delete") {
        return key;
      }
      return null;
    }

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
      const highlightKey = getHighlightKey(key);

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
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        appendInput(key);
        return;
      }

      if (key === ".") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        appendInput(".");
        return;
      }

      if (key === "-") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        applyOp("-");
        return;
      }

      if (key === "+" || key === "*" || key === "/" || key === "%") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        applyOp(key);
        return;
      }

      if (key === "s" || key === "S") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        swapValues();
        return;
      }

      if (key === "n" || key === "N") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        toggleSign();
        return;
      }

      if (key === "Enter") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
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
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        backspaceInput();
        return;
      }

      if (key === "Delete") {
        event.preventDefault();
        if (highlightKey) {
          onHighlightKey?.(highlightKey);
        }
        handleDelete();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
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
    onHighlightKey,
  ]);
}
